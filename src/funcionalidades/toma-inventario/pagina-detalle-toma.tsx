// Detalle de una toma de inventario (todos ven): datos, paso 3 (diferencias: saldo del sistema a la fecha, contado,
// diferencia y tipo, todo calculado por la API) y paso 4 (A, C): acciones por producto y «Resolver», y luego
// «Cerrar toma». Enlaces a la merma y al ajuste generados. Una toma reemplazada por otra posterior de la misma fecha
// (S11: «Volver a calcular» creaba otra) ya no se resuelve: se enlaza a la nueva.
// S12 (D-36): en una toma en BORRADOR sin decisiones ni comprobantes, A y C pueden «Recalcular» (el saldo del sistema
// a la fecha, sobre la misma toma; también lo usa «Volver a calcular» del paso 4) y «Anular» (motivo obligatorio).
// Una toma ANULADA muestra quién, cuándo y por qué, y ya no ofrece acciones.
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeftIcon, BanIcon, LockIcon, RefreshCwIcon } from 'lucide-react'
import { EstadoToma, Pasos, TipoDiferencia, TituloPaso } from './componentes-toma'
import { FormularioResolver } from './formulario-resolver'
import { TEXTO_ACCION } from './utilidades'
import { CLAVES } from '@/api/claves'
import {
  anularToma, cerrarToma, lineasConDiferencia, recalcularToma, tomaModificable, tomasReemplazadas, useToma, useTomas,
  type RecalculoToma, type Toma,
} from '@/api/tomas-inventario'
import { RAIZ_MODULO } from '@/app/paginas'
import { useTituloPagina } from '@/app/titulo-pagina'
import { Aviso } from '@/componentes/comunes/aviso'
import { Cifra } from '@/componentes/comunes/cifra'
import { DialogoConfirmacion } from '@/componentes/comunes/dialogo-confirmacion'
import { EncabezadoPagina } from '@/componentes/comunes/encabezado-pagina'
import { EstadoError } from '@/componentes/comunes/estado-error'
import { Button } from '@/componentes/ui/button'
import { Skeleton } from '@/componentes/ui/skeleton'
import { Spinner } from '@/componentes/ui/spinner'
import { useDialogo } from '@/hooks/use-dialogo'
import { codigoDeError, mensajeDeError } from '@/lib/errores'
import { formatearFecha, formatearFechaHora } from '@/lib/formato'
import { anioActual } from '@/lib/periodos'
import { usePuede } from '@/lib/roles'

const RUTA = `${RAIZ_MODULO}/toma-inventario`

/** Botón bloqueado con aria-disabled (no `disabled`, para no perder el foco): también se ve atenuado. */
const BLOQUEADO = 'aria-disabled:pointer-events-none aria-disabled:opacity-50'

/** Errores que significan que la toma cambió en el servidor: se vuelve a cargar. */
const RECARGAN_LA_TOMA = new Set(['TOMA_YA_RESUELTA', 'TOMA_YA_CERRADA', 'TOMA_ANULADA', 'TOMA_CON_DIFERENCIAS_PENDIENTES'])

/** Resultado de «Recalcular»: qué saldos del sistema cambiaron (antes → ahora), o que ninguno cambió. */
function ResultadoRecalculo({ recalculo, toma }: { recalculo: RecalculoToma; toma: Toma }) {
  const cambiadas = recalculo.lineas.filter((l) => l.cambio)
  if (cambiadas.length === 0) {
    return (
      <Aviso tono="info" titulo="Toma recalculada: ningún saldo cambió">
        El saldo del sistema a la fecha de la toma sigue igual; las diferencias no cambiaron.
      </Aviso>
    )
  }
  const producto = (id: number) => toma.lineas.find((l) => l.productoId === id)?.productoCodigo ?? `Producto ${id}`
  return (
    <Aviso tono="info" titulo={`Toma recalculada: cambió el saldo de ${cambiadas.length === 1 ? '1 producto' : `${cambiadas.length} productos`}`}>
      <ul className="flex flex-col gap-0.5">
        {cambiadas.map((l) => (
          <li key={l.productoId}>
            {producto(l.productoId)}: sistema <Cifra tipo="toneladas" valor={l.cantidadSistemaAnterior} /> →{' '}
            <Cifra tipo="toneladas" valor={l.cantidadSistema} /> TN · diferencia <Cifra tipo="toneladas" valor={l.diferencia} /> TN
          </li>
        ))}
      </ul>
      <p className="mt-1">Lo contado no cambia. Revisa las diferencias y las acciones del paso 4.</p>
    </Aviso>
  )
}

export function PaginaDetalleToma() {
  useTituloPagina('Detalle de la toma')
  const { id } = useParams()
  const toma = useToma(id)
  const anio = toma.data ? Number.parseInt(toma.data.fecha.slice(0, 4), 10) : anioActual()
  const delAnio = useTomas(anio)
  const puedeGestionar = usePuede('tomas:gestionar')
  const clienteConsultas = useQueryClient()
  const confirmar = useDialogo()
  const anular = useDialogo()
  const [errorCierre, setErrorCierre] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const refTitulo = useRef<HTMLHeadingElement>(null)
  const refPaso4 = useRef<HTMLHeadingElement>(null)

  // Al resolver, el formulario (con el botón que tenía el foco) se desmonta: el foco pasa al título del paso 4,
  // donde ahora está «Cerrar toma».
  const listaParaCerrar = toma.data
    ? toma.data.estado === 'BORRADOR' && (toma.data.resuelta || lineasConDiferencia(toma.data).length === 0)
    : null
  const listaAntes = useRef(listaParaCerrar)
  useEffect(() => {
    if (listaAntes.current === false && listaParaCerrar === true) refPaso4.current?.focus()
    listaAntes.current = listaParaCerrar
  }, [listaParaCerrar])

  const cierre = useMutation({
    mutationFn: (idToma: string) => cerrarToma(idToma),
    onSuccess: () => {
      toast.success('Toma de inventario cerrada')
      setErrorCierre(null)
      void clienteConsultas.invalidateQueries({ queryKey: CLAVES.tomas })
      void clienteConsultas.invalidateQueries({ queryKey: CLAVES.dashboard })
      // El botón «Cerrar toma» desaparece: el foco pasa al título.
      refTitulo.current?.focus()
    },
    onError: (error) => {
      const codigo = codigoDeError(error)
      if (codigo === 'TOMA_YA_CERRADA' || codigo === 'TOMA_CON_DIFERENCIAS_PENDIENTES') {
        void clienteConsultas.invalidateQueries({ queryKey: CLAVES.tomas })
      }
      setErrorCierre(mensajeDeError(error))
    },
  })

  const alFallarAccion = (error: unknown) => {
    if (RECARGAN_LA_TOMA.has(codigoDeError(error) ?? '')) void clienteConsultas.invalidateQueries({ queryKey: CLAVES.tomas })
    setErrorAccion(mensajeDeError(error))
  }

  // Recalcular (botón del encabezado y «Volver a calcular» del paso 4): la misma toma con el saldo actual del kardex.
  // Desde el paso 4, si algún saldo cambió el formulario vuelve a nacer y su botón desaparece: el foco pasa al título
  // del paso 4 (que no se desmonta), justo debajo del aviso con los saldos que cambiaron.
  const recalculo = useMutation({
    mutationFn: ({ idToma }: { idToma: string; desdePaso4: boolean }) => recalcularToma(idToma),
    onMutate: () => setErrorAccion(null),
    onSuccess: (resultado, { desdePaso4 }) => {
      clienteConsultas.setQueryData([...CLAVES.tomas, 'id', resultado.toma.id], resultado.toma)
      void clienteConsultas.invalidateQueries({ queryKey: CLAVES.tomas })
      void clienteConsultas.invalidateQueries({ queryKey: CLAVES.dashboard })
      toast.success(resultado.lineasCambiadas === 0 ? 'Toma recalculada: ningún saldo cambió' : 'Toma recalculada con el saldo actual del kardex')
      if (desdePaso4 && resultado.lineasCambiadas > 0) refPaso4.current?.focus()
    },
    onError: alFallarAccion,
  })

  const anulacion = useMutation({
    mutationFn: ({ idToma, motivo }: { idToma: string; motivo: string }) => anularToma(idToma, motivo),
    onMutate: () => setErrorAccion(null),
    onSuccess: (anulada) => {
      clienteConsultas.setQueryData([...CLAVES.tomas, 'id', anulada.id], anulada)
      void clienteConsultas.invalidateQueries({ queryKey: CLAVES.tomas })
      void clienteConsultas.invalidateQueries({ queryKey: CLAVES.dashboard })
      toast.success('Toma de inventario anulada')
      // Los botones Recalcular y Anular desaparecen: el foco pasa al título.
      refTitulo.current?.focus()
    },
    onError: alFallarAccion,
  })

  if (toma.isError) {
    return (
      <div className="flex flex-col gap-4">
        <EncabezadoPagina titulo="Toma de inventario" />
        <EstadoError mensaje={mensajeDeError(toma.error)} alReintentar={() => void toma.refetch()} />
        <Link className="w-fit text-sm underline underline-offset-2" to={RUTA}>Volver a las tomas</Link>
      </div>
    )
  }
  if (!toma.data) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Cargando la toma…</span>
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const t = toma.data
  const reemplazo = tomasReemplazadas(delAnio.data ?? []).get(t.id)
  const conDiferencia = lineasConDiferencia(t)
  const cerrada = t.estado === 'CERRADA'
  const anulada = t.estado === 'ANULADA'
  const sePuedeCerrar = t.estado === 'BORRADOR' && (t.resuelta || conDiferencia.length === 0)
  const gestionable = puedeGestionar && t.estado === 'BORRADOR' && !reemplazo
  const modificable = gestionable && tomaModificable(t)
  const ocupado = recalculo.isPending || anulacion.isPending
  const titulo = `Toma del ${formatearFecha(t.fecha)}`

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina
        titulo={titulo}
        refTitulo={refTitulo}
        descripcion={<EstadoToma toma={t} reemplazadaPor={reemplazo} />}
        acciones={(
          <>
            {modificable && (
              <>
                <Button type="button" variant="outline" className={BLOQUEADO} aria-disabled={ocupado || undefined}
                  onClick={() => { if (!ocupado) recalculo.mutate({ idToma: t.id, desdePaso4: false }) }}>
                  {recalculo.isPending ? <Spinner aria-hidden="true" /> : <RefreshCwIcon aria-hidden="true" />}
                  {recalculo.isPending ? 'Recalculando…' : 'Recalcular'}
                </Button>
                <Button type="button" variant="outline" className={`text-destructive ${BLOQUEADO}`} aria-disabled={ocupado || undefined}
                  onClick={(e) => { if (!ocupado) anular.abrir(undefined, e.currentTarget) }}>
                  <BanIcon aria-hidden="true" />
                  Anular
                </Button>
              </>
            )}
            <Button asChild variant="outline">
              <Link to={`${RUTA}?anio=${anio}`}><ArrowLeftIcon aria-hidden="true" />Volver a las tomas</Link>
            </Button>
          </>
        )}
      />
      {!anulada && <Pasos actual={sePuedeCerrar ? 4 : 3} completo={cerrada} />}

      {anulada && (
        <Aviso tono="info" titulo="Toma anulada">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <dt>Anulada por</dt>
            <dd className="text-foreground">{t.anuladaPor ?? '—'}</dd>
            <dt>Fecha y hora</dt>
            <dd className="tabular-nums text-foreground">{formatearFechaHora(t.anuladaEn)}</dd>
            <dt>Motivo</dt>
            <dd className="text-foreground">{t.motivoAnulacion ?? '—'}</dd>
          </dl>
          <p className="mt-1">El kardex no cambió. Si hace falta, registra una toma nueva.</p>
        </Aviso>
      )}
      {errorAccion && (
        <EstadoError mensaje={errorAccion}
          alReintentar={recalculo.isError ? () => recalculo.mutate({ idToma: t.id, desdePaso4: false }) : undefined} />
      )}
      {/* Solo mientras falte resolver: después ya no corresponde "revisa las acciones del paso 4". */}
      {recalculo.data && recalculo.data.toma.id === t.id && t.estado === 'BORRADOR' && !t.resuelta && <ResultadoRecalculo recalculo={recalculo.data} toma={t} />}

      <dl className="grid max-w-2xl grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Fecha</dt>
        <dd className="tabular-nums">{formatearFecha(t.fecha)}</dd>
        <dt className="text-muted-foreground">Responsable</dt>
        <dd>{t.responsable}</dd>
        {t.observacion && (<><dt className="text-muted-foreground">Observación</dt><dd>{t.observacion}</dd></>)}
        <dt className="text-muted-foreground">Registrada</dt>
        <dd>{formatearFechaHora(t.creadoEn)}{t.creadoPor ? ` · ${t.creadoPor}` : ''}</dd>
      </dl>

      {reemplazo && (
        <Aviso tono="info" titulo={`Reemplazada por la toma del ${formatearFechaHora(reemplazo.creadoEn)}`}>
          Esta toma quedó desactualizada y se volvió a calcular.{' '}
          <Link className="text-foreground underline underline-offset-2" to={`${RUTA}/${reemplazo.id}`}>Ir a la toma vigente</Link>
        </Aviso>
      )}

      <section className="flex flex-col gap-2">
        {/* Una toma anulada ya no sigue los pasos: solo se ve lo que se registró. */}
        {anulada
          ? <h2 className="text-base font-semibold">Diferencias registradas</h2>
          : <TituloPaso numero={3}>Diferencias</TituloPaso>}
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full min-w-[48rem] text-sm">
            <caption className="sr-only">Diferencias de la toma del {formatearFecha(t.fecha)}: saldo del sistema, contado y diferencia en TN</caption>
            <thead className="bg-muted">
              <tr className="text-left">
                <th scope="col" className="px-3 py-2">Producto</th>
                <th scope="col" className="px-3 py-2 text-right">Sistema (TN)</th>
                <th scope="col" className="px-3 py-2 text-right">Contado (TN)</th>
                <th scope="col" className="px-3 py-2 text-right">Diferencia (TN)</th>
                <th scope="col" className="px-3 py-2">Tipo</th>
                <th scope="col" className="px-3 py-2">Acción</th>
              </tr>
            </thead>
            <tbody>
              {t.lineas.map((l) => (
                <tr key={l.productoId} className="border-t align-top">
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    <span className="font-medium">{l.productoCodigo}</span>
                    <span className="block text-xs text-muted-foreground">{l.productoDescripcion}</span>
                  </th>
                  <td className="px-3 py-2 text-right"><Cifra tipo="toneladas" valor={l.cantidadSistema} /></td>
                  <td className="px-3 py-2 text-right"><Cifra tipo="toneladas" valor={l.cantidadContada} /></td>
                  <td className="px-3 py-2 text-right"><Cifra tipo="toneladas" valor={l.diferencia} /></td>
                  <td className="px-3 py-2"><TipoDiferencia linea={l} /></td>
                  <td className="px-3 py-2">
                    {l.accion ? (
                      <span className="flex flex-col">
                        <span>{TEXTO_ACCION[l.accion]}</span>
                        {l.comprobante && (
                          <Link className="w-fit font-mono text-xs underline underline-offset-2" to={`${RAIZ_MODULO}/comprobantes/${l.comprobante.id}`}>
                            {l.comprobante.documento}
                          </Link>
                        )}
                        {l.observacion && <span className="text-xs text-muted-foreground">{l.observacion}</span>}
                      </span>
                    ) : <span className="text-muted-foreground">{anulada ? 'Sin acción (toma anulada)' : l.tipoDiferencia === 'SIN_DIFERENCIA' ? '—' : 'Pendiente'}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {t.comprobantes.length > 0 && (
        <section className="flex flex-col gap-1 text-sm">
          <h2 className="font-medium">Comprobantes generados</h2>
          <ul className="flex flex-col gap-0.5">
            {t.comprobantes.map((c) => (
              <li key={c.id}>
                {c.naturaleza === 'MERMA' ? 'Merma' : 'Ajuste'}:{' '}
                <Link className="font-mono underline underline-offset-2" to={`${RAIZ_MODULO}/comprobantes/${c.id}`}>{c.documento}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {gestionable && (
        <section className="flex flex-col gap-3">
          <TituloPaso numero={4} refTitulo={refPaso4}>Acciones y cierre</TituloPaso>
          {!sePuedeCerrar ? (
            // La clave cambia si el recálculo movió algún saldo: el formulario vuelve a nacer con las diferencias nuevas.
            <FormularioResolver key={`${t.id}:${t.lineas.map((l) => l.cantidadSistema).join('|')}`} toma={t}
              volverACalcular={{ ejecutar: () => recalculo.mutate({ idToma: t.id, desdePaso4: true }), pendiente: recalculo.isPending }} />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {conDiferencia.length === 0
                  ? 'No hay diferencias con el sistema: la toma se puede cerrar directamente.'
                  : 'Todas las diferencias tienen su acción. Cierra la toma para terminar.'}
              </p>
              {errorCierre && <EstadoError mensaje={errorCierre} />}
              <div>
                <Button type="button" aria-disabled={cierre.isPending || undefined}
                  onClick={(e) => { if (!cierre.isPending) confirmar.abrir(undefined, e.currentTarget) }}>
                  <LockIcon aria-hidden="true" />
                  Cerrar toma
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      <DialogoConfirmacion
        abierto={confirmar.abierto}
        alCambiarAbierto={confirmar.cambiarAbierto}
        titulo={`Cerrar la ${titulo.toLowerCase()}`}
        descripcion="La toma quedará cerrada y ya no se podrá modificar. Los comprobantes generados no cambian."
        textoConfirmar="Cerrar toma"
        alConfirmar={() => cierre.mutate(t.id)}
        focoAlCerrar={confirmar.disparador}
      />
      <DialogoConfirmacion
        abierto={anular.abierto}
        alCambiarAbierto={anular.cambiarAbierto}
        titulo={`Anular la ${titulo.toLowerCase()}`}
        descripcion="La toma quedará ANULADA con el motivo, sin comprobantes y sin cambios en el kardex. No se puede deshacer."
        textoConfirmar="Anular toma"
        motivo="obligatorio"
        destructiva
        alConfirmar={(motivo) => anulacion.mutate({ idToma: t.id, motivo })}
        focoAlCerrar={anular.disparador}
      />
    </div>
  )
}
