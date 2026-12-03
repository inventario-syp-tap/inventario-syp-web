// Paridad con Excel (docs/UI-UX.md §5.20, solo ADMIN): pensada para la contadora y la sustentación. Usa la misma
// respuesta de GET /importacion/paridad que Importación (campos `mensual` y `libro121` del S12), sin tocar esa
// pantalla. Por año y producto: los meses con SI, compras, ventas, mermas y SF del Excel frente al sistema (✓ por
// celda, como la manda la API), los asientos del año y las diferencias conocidas del libro 12.1 con su motivo y
// decisión. La consulta tarda de 1 a 3 minutos: solo se ejecuta al pulsar «Verificar paridad». En la base de
// demostración no hay Excel de referencia: aviso en lugar de las tablas (también ante 409 NO_DISPONIBLE_EN_DEMO).
import { useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { CircleCheckIcon, CircleXIcon, ListChecksIcon, SearchIcon } from 'lucide-react'
import { camposPresentes, opcionesDeParidad, type Unidad } from './utilidades'
import { CLAVES } from '@/api/claves'
import { verificarParidad, type Paridad } from '@/api/importacion'
import type { components } from '@/api/esquema'
import { useEsDemo } from '@/api/salud'
import { useTituloPagina } from '@/app/titulo-pagina'
import { Aviso } from '@/componentes/comunes/aviso'
import { CampoSelect } from '@/componentes/comunes/campo-select'
import { EncabezadoPagina } from '@/componentes/comunes/encabezado-pagina'
import { EstadoError } from '@/componentes/comunes/estado-error'
import { Button } from '@/componentes/ui/button'
import { Label } from '@/componentes/ui/label'
import { Skeleton } from '@/componentes/ui/skeleton'
import { Spinner } from '@/componentes/ui/spinner'
import { codigoDeError, mensajeDeError } from '@/lib/errores'
import { formatearDecimal, formatearDiferencia, formatearEntero, leerDiferencia, nombreMes } from '@/lib/formato'

type ValorMensual = components['schemas']['ValorMensualDto']
type DiferenciaConocida = components['schemas']['DiferenciaConocidaDto']

const AVISO_DEMO = 'En la base de demostración no hay Excel de referencia: la paridad solo se verifica con la base de la empresa.'
const BLOQUEADO = 'aria-disabled:pointer-events-none aria-disabled:opacity-50'

const formatear = (valor: string, unidad: Unidad) => formatearDecimal(valor, unidad === 'TN' ? 4 : 2)

// La diferencia puede llegar en notación científica: se muestra como en Importación (visible y en palabras).
function Diferencia({ valor }: { valor: string }) {
  const visible = formatearDiferencia(valor)
  const hablado = leerDiferencia(valor)
  if (visible === hablado) return <span className="tabular-nums">{visible}</span>
  return (
    <span className="tabular-nums">
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{hablado}</span>
    </span>
  )
}

/** Celda Excel vs sistema: ✓ y el valor si coinciden; ✗ con los dos valores y la diferencia si no. */
function CeldaComparada({ valor, unidad }: { valor: ValorMensual | undefined; unidad: Unidad }) {
  if (!valor) return <span className="text-muted-foreground">—</span>
  if (valor.coincide) {
    return (
      <span className="inline-flex items-center justify-end gap-1">
        <CircleCheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-success" />
        <span className="tabular-nums">{formatear(valor.sistema, unidad)}</span>
        <span className="sr-only"> (coincide con el Excel)</span>
      </span>
    )
  }
  return (
    <span className="flex flex-col items-end gap-0.5 text-xs">
      <span className="inline-flex items-center gap-1 font-medium">
        <CircleXIcon aria-hidden="true" className="size-3.5 shrink-0 text-destructive" />
        No coincide
      </span>
      <span>Excel <span className="tabular-nums">{formatear(valor.excel, unidad)}</span></span>
      <span>Sistema <span className="tabular-nums">{formatear(valor.sistema, unidad)}</span></span>
      <span>Dif. <Diferencia valor={valor.diferencia} /></span>
    </span>
  )
}

function TablaMensual({ meses, unidad, titulo }: { meses: Paridad['mensual']; unidad: Unidad; titulo: string }) {
  const campos = camposPresentes(meses).filter((c) => c.unidad === unidad)
  if (campos.length === 0) return null
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-[44rem] text-sm">
        <caption className="sr-only">{titulo}: Excel frente al sistema por mes</caption>
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="px-3 py-2 text-left">Mes</th>
            {campos.map((c) => <th key={c.campo} scope="col" className="px-3 py-2 text-right">{c.titulo} ({unidad})</th>)}
          </tr>
        </thead>
        <tbody>
          {meses.map((m) => (
            <tr key={m.mes} className="border-t align-top">
              <th scope="row" className="px-3 py-2 text-left font-normal">{nombreMes(m.mes)}</th>
              {campos.map((c) => (
                <td key={c.campo} className="px-3 py-2 text-right">
                  <CeldaComparada valor={m.valores.find((v) => v.campo === c.campo)} unidad={unidad} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EstadoConocida({ diferencia }: { diferencia: DiferenciaConocida }) {
  if (diferencia.vigente) {
    return (
      <span className="inline-flex items-center gap-1">
        <CircleCheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-success" />
        Explicada
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1">
      <SearchIcon aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
      Ya no aparece: revisar
    </span>
  )
}

function DiferenciasLibro({ diferencias, paridad }: { diferencias: DiferenciaConocida[]; paridad: Paridad }) {
  const { nuevas, resueltas } = paridad.libro121
  return (
    <section aria-labelledby="titulo-libro" className="flex flex-col gap-2">
      <h2 id="titulo-libro" className="text-base font-semibold">Libro 12.1: diferencias conocidas</h2>
      <p className="text-sm text-muted-foreground">
        Diferencias entre el libro impreso y el que imprime el sistema, cada una con su motivo y la decisión que la explica.
        En todos los años: {formatearEntero(nuevas)} {nuevas === 1 ? 'diferencia nueva' : 'diferencias nuevas'} sin explicar y{' '}
        {formatearEntero(resueltas)} {resueltas === 1 ? 'conocida que ya no aparece' : 'conocidas que ya no aparecen'}.
      </p>
      {nuevas > 0 && (
        <Aviso tono="advertencia" titulo={`${formatearEntero(nuevas)} ${nuevas === 1 ? 'diferencia nueva' : 'diferencias nuevas'} en el libro 12.1`}>
          No están en la lista de diferencias conocidas: revísalas en Importación (detalle de la paridad).
        </Aviso>
      )}
      {diferencias.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin diferencias conocidas para este año y producto.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full min-w-[52rem] text-sm">
            <caption className="sr-only">Diferencias conocidas del libro 12.1 con su motivo y decisión</caption>
            <thead className="bg-muted text-left">
              <tr>
                <th scope="col" className="px-3 py-2">Mes</th>
                <th scope="col" className="px-3 py-2">Línea</th>
                <th scope="col" className="px-3 py-2">Campo</th>
                <th scope="col" className="px-3 py-2">Libro impreso</th>
                <th scope="col" className="px-3 py-2">Sistema</th>
                <th scope="col" className="px-3 py-2">Motivo</th>
                <th scope="col" className="px-3 py-2">Decisión</th>
                <th scope="col" className="px-3 py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {diferencias.map((d, i) => (
                <tr key={`${d.mes}-${d.linea}-${d.campo}-${i}`} className="border-t align-top">
                  <td className="px-3 py-2">{nombreMes(d.mes)}</td>
                  <td className="px-3 py-2 tabular-nums">{d.linea === '0' ? 'Cabecera' : d.linea}</td>
                  <td className="px-3 py-2 font-mono text-xs">{d.campo}</td>
                  <td className="px-3 py-2 font-mono text-xs">{d.valorLibro || '—'}</td>
                  <td className="px-3 py-2 font-mono text-xs">{d.valorSistema || '—'}</td>
                  <td className="px-3 py-2">{d.motivo}</td>
                  <td className="px-3 py-2 font-mono text-xs">{d.decision}</td>
                  <td className="px-3 py-2"><EstadoConocida diferencia={d} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Resultado({ paridad }: { paridad: Paridad }) {
  const id = useId()
  const [parametros, setParametros] = useSearchParams()
  const { anios, productos } = opcionesDeParidad(paridad)
  const anioUrl = Number.parseInt(parametros.get('anio') ?? '', 10)
  const anio = anios.includes(anioUrl) ? anioUrl : anios[0]
  const producto = productos.includes(parametros.get('producto') ?? '') ? (parametros.get('producto') as string) : productos[0]

  if (anio === undefined || producto === undefined) {
    return <p className="text-sm text-muted-foreground">La verificación no devolvió años ni productos para comparar.</p>
  }

  const cambiar = (siguiente: { anio?: number; producto?: string }) => setParametros(
    { anio: String(siguiente.anio ?? anio), producto: siguiente.producto ?? producto }, { replace: true },
  )
  const meses = paridad.mensual.filter((m) => m.anio === anio && m.productoCodigo === producto).sort((a, b) => a.mes - b.mes)
  const valores = meses.flatMap((m) => m.valores)
  const distintos = valores.filter((v) => !v.coincide).length
  const asientos = paridad.asientos.find((a) => a.anio === anio)?.asientos
  const conocidas = paridad.libro121.diferenciasConocidas
    .filter((d) => d.anio === anio && d.productoCodigo === producto)
    .sort((a, b) => a.mes - b.mes)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-anio`}>Año</Label>
          <CampoSelect id={`${id}-anio`} className="w-28" value={String(anio)}
            opciones={anios.map((a) => ({ valor: String(a), texto: String(a) }))}
            onChange={(e) => cambiar({ anio: Number.parseInt(e.target.value, 10) })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-producto`}>Producto</Label>
          <CampoSelect id={`${id}-producto`} className="w-48" value={producto}
            opciones={productos.map((p) => ({ valor: p, texto: p }))}
            onChange={(e) => cambiar({ producto: e.target.value })} />
        </div>
      </div>

      {distintos === 0 && valores.length > 0 ? (
        <Aviso tono="exito" titulo={`${anio} · ${producto}: ${valores.length === 1 ? 'el valor coincide' : `los ${formatearEntero(valores.length)} valores coinciden`} con el Excel`}>
          Saldo inicial, compras, ventas, mermas y saldo final (TN y S/) de cada mes, con tolerancia 0.000001.
        </Aviso>
      ) : valores.length > 0 ? (
        <Aviso tono="advertencia" titulo={`${anio} · ${producto}: ${formatearEntero(distintos)} de ${formatearEntero(valores.length)} valores no coinciden con el Excel`}>
          Las celdas con ✗ muestran el valor del Excel, el del sistema y la diferencia (sistema − Excel).
        </Aviso>
      ) : null}

      <section aria-labelledby="titulo-mensual" className="flex flex-col gap-3">
        <h2 id="titulo-mensual" className="text-base font-semibold">Detalle mensual: Excel frente al sistema</h2>
        {meses.length === 0 ? (
          <p className="text-sm text-muted-foreground">El Excel de referencia no tiene meses de {producto} en {anio}.</p>
        ) : (
          <>
            <h3 className="text-sm font-medium">Cantidades (TN)</h3>
            <TablaMensual meses={meses} unidad="TN" titulo={`Cantidades en TN de ${producto}, ${anio}`} />
            <h3 className="text-sm font-medium">Importes (S/)</h3>
            <TablaMensual meses={meses} unidad="S/" titulo={`Importes en S/ de ${producto}, ${anio}`} />
          </>
        )}
      </section>

      {asientos && (
        <section aria-labelledby="titulo-asientos" className="flex flex-col gap-1 text-sm">
          <h2 id="titulo-asientos" className="text-base font-semibold">Asientos de {anio}</h2>
          <p className="inline-flex items-center gap-1">
            {asientos.guardado.diferencias + asientos.motor.diferencias === 0
              ? <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0 text-success" />
              : <CircleXIcon aria-hidden="true" className="size-4 shrink-0 text-destructive" />}
            {formatearEntero(asientos.guardado.comparados)} importes comparados · {formatearEntero(asientos.guardado.diferencias)}{' '}
            con diferencia en la base y {formatearEntero(asientos.motor.diferencias)} al recalcular.
          </p>
        </section>
      )}

      <DiferenciasLibro diferencias={conocidas} paridad={paridad} />
    </div>
  )
}

export function PaginaParidad() {
  useTituloPagina('Paridad con Excel')
  const esDemo = useEsDemo()
  const refBoton = useRef<HTMLButtonElement>(null)
  const [verificada, setVerificada] = useState(false)
  // Misma consulta (y caché) que Importación: pesada, solo al pulsar el botón.
  const paridad = useQuery({ queryKey: CLAVES.paridad, queryFn: verificarParidad, enabled: false, retry: false })
  const verificar = () => {
    if (paridad.isFetching) return
    setVerificada(true)
    void paridad.refetch()
  }
  const demo = esDemo || codigoDeError(paridad.error) === 'NO_DISPONIBLE_EN_DEMO'

  // Se anuncia el inicio y también el final (el resultado aparece fuera de esta región).
  const anuncio = (() => {
    if (paridad.isFetching) return 'Verificando la paridad. Puede tardar de 1 a 3 minutos.'
    if (!verificada) return ''
    if (paridad.isError) return 'Terminó la verificación de paridad con un aviso; revísalo.'
    if (paridad.data) {
      const total = paridad.data.totalDiferencias
      return total === 0
        ? 'Terminó la verificación de paridad: todo coincide.'
        : `Terminó la verificación de paridad: ${formatearEntero(total)} ${total === 1 ? 'diferencia' : 'diferencias'} en total.`
    }
    return ''
  })()

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina
        titulo="Paridad con Excel"
        descripcion="Compara, mes a mes, lo que calcula el sistema con el Excel de la contadora, y explica las diferencias conocidas del libro 12.1."
        acciones={!demo && (
          <Button ref={refBoton} type="button" aria-disabled={paridad.isFetching || undefined} className={BLOQUEADO} onClick={verificar}>
            {paridad.isFetching ? <Spinner aria-hidden="true" /> : <ListChecksIcon aria-hidden="true" />}
            {paridad.isFetching ? 'Verificando paridad…' : 'Verificar paridad'}
          </Button>
        )}
      />
      <div aria-live="polite" className={paridad.isFetching ? 'text-sm text-muted-foreground' : 'sr-only'}>
        {anuncio && <p>{anuncio}</p>}
      </div>

      {demo ? (
        <Aviso tono="advertencia" titulo="No disponible en la base de demostración">{AVISO_DEMO}</Aviso>
      ) : paridad.isFetching && !paridad.data ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
        </div>
      ) : paridad.isError ? (
        <EstadoError mensaje={mensajeDeError(paridad.error)} alReintentar={() => { refBoton.current?.focus(); verificar() }} />
      ) : paridad.data ? (
        <Resultado paridad={paridad.data} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Pulsa «Verificar paridad» para comparar el sistema con el Excel de referencia por año y producto.
        </p>
      )}
    </div>
  )
}
