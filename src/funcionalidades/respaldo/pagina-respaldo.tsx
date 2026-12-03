// Respaldo (docs/UI-UX.md §5.22, solo ADMIN). Dos tarjetas: «Descargar respaldo» (.dump completo, para restaurar con
// pg_restore) y «Exportar datos a Excel» (una hoja por tabla). Los dos archivos tienen datos personales: se confirma
// antes de descargar con el aviso de guardarlos con cuidado. Errores que se quedan a la vista hasta reintentar:
// 409 RESPALDO_NO_DISPONIBLE (el servidor no tiene la conexión directa), 503 RESPALDO_FALLIDO (pg_dump falló; el
// cliente no lo repite solo) y 429 (límite de 3 descargas por minuto). El botón queda bloqueado mientras descarga.
import { useId, useRef, useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { DatabaseBackupIcon, DownloadIcon, FileSpreadsheetIcon, ShieldAlertIcon } from 'lucide-react'
import { descargarRespaldo, exportarDatos } from '@/api/respaldo'
import { useTituloPagina } from '@/app/titulo-pagina'
import { Aviso } from '@/componentes/comunes/aviso'
import { DialogoConfirmacion } from '@/componentes/comunes/dialogo-confirmacion'
import { EncabezadoPagina } from '@/componentes/comunes/encabezado-pagina'
import { EstadoError } from '@/componentes/comunes/estado-error'
import { Button } from '@/componentes/ui/button'
import { Spinner } from '@/componentes/ui/spinner'
import { ErrorApi, SIN_RESPUESTA, codigoDeError, mensajeDeError } from '@/lib/errores'

const MENSAJE_LIMITE_RESPALDO =
  'Llegaste al límite de 3 descargas de respaldo por minuto. Espera un minuto y vuelve a intentarlo.'

/** Mensaje de un respaldo o exportación que falló. */
function mensajeDeRespaldo(error: unknown): string {
  if (error instanceof ErrorApi && (error.status === 429 || codigoDeError(error) === 'DEMASIADAS_SOLICITUDES')) return MENSAJE_LIMITE_RESPALDO
  if (codigoDeError(error) === 'SIN_PERMISO') return 'Solo un administrador puede descargar respaldos.'
  // 504 o tiempo agotado: no se repite solo (cada intento cuenta para el límite).
  if (codigoDeError(error) === SIN_RESPUESTA) {
    return 'El servidor tardó demasiado en generar el archivo. Espera un minuto y vuelve a intentarlo (cada intento cuenta para el límite de 3 por minuto).'
  }
  return mensajeDeError(error)
}

const AVISO_DATOS = 'Contiene datos personales y de la empresa (clientes, proveedores, usuarios y movimientos). Guárdalo fuera de GitHub, en el Drive u OneDrive de la empresa, y no lo envíes por correo ni chat.'

type Props = {
  titulo: string
  descripcion: ReactNode
  icono: ReactNode
  textoBoton: string
  tituloConfirmacion: string
  descargar: () => Promise<string>
}

function TarjetaDescarga({ titulo, descripcion, icono, textoBoton, tituloConfirmacion, descargar }: Props) {
  const id = useId()
  const [confirmando, setConfirmando] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  const descarga = useMutation({
    mutationFn: descargar,
    onSuccess: (nombre) => toast.success(`Descarga lista: ${nombre}. Guárdala en un lugar seguro.`),
  })

  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground" aria-labelledby={`${id}-titulo`}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 text-muted-foreground">{icono}</span>
        <div className="flex flex-col gap-1">
          <h2 id={`${id}-titulo`} className="font-semibold">{titulo}</h2>
          <p className="text-sm text-muted-foreground">{descripcion}</p>
        </div>
      </div>
      <div>
        <Button ref={boton} type="button" aria-disabled={descarga.isPending || undefined} aria-busy={descarga.isPending || undefined}
          className="aria-disabled:cursor-wait aria-disabled:opacity-60"
          onClick={() => { if (!descarga.isPending) setConfirmando(true) }}>
          {descarga.isPending ? <Spinner aria-hidden="true" /> : <DownloadIcon aria-hidden="true" />}
          {descarga.isPending ? 'Generando…' : textoBoton}
        </Button>
      </div>
      <div aria-live="polite" className="sr-only">{descarga.isPending ? `Generando: ${titulo}. Puede tardar un momento.` : ''}</div>
      {descarga.isError && <EstadoError mensaje={mensajeDeRespaldo(descarga.error)} alReintentar={() => setConfirmando(true)} />}
      <DialogoConfirmacion
        abierto={confirmando}
        alCambiarAbierto={setConfirmando}
        titulo={tituloConfirmacion}
        descripcion={AVISO_DATOS}
        textoConfirmar="Entiendo, descargar"
        alConfirmar={() => descarga.mutate()}
        focoAlCerrar={boton}
      />
    </article>
  )
}

export function PaginaRespaldo() {
  useTituloPagina('Respaldo')
  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina titulo="Respaldo" descripcion="Copias de seguridad de la base de datos del inventario." />
      <Aviso tono="advertencia" titulo="Los archivos contienen datos personales">
        <span className="inline-flex items-start gap-1">
          <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Guárdalos fuera de GitHub (Drive u OneDrive de la empresa) y con acceso solo para quien lo necesite. Se permiten
          3 descargas por minuto y cada una queda registrada en Auditoría.
        </span>
      </Aviso>
      <div className="grid gap-4 md:grid-cols-2">
        <TarjetaDescarga
          titulo="Respaldo completo"
          descripcion="Archivo .dump con toda la base (inventario y usuarios). Sirve para restaurarla con pg_restore si algo sale mal."
          icono={<DatabaseBackupIcon className="size-5" />}
          textoBoton="Descargar respaldo"
          tituloConfirmacion="¿Descargar el respaldo completo?"
          descargar={descargarRespaldo}
        />
        <TarjetaDescarga
          titulo="Datos en Excel"
          descripcion="Una hoja por tabla (maestros, comprobantes, movimientos, periodos…) con los valores exactos. Para revisar o archivar; no sirve para restaurar."
          icono={<FileSpreadsheetIcon className="size-5" />}
          textoBoton="Exportar datos a Excel"
          tituloConfirmacion="¿Exportar los datos a Excel?"
          descargar={exportarDatos}
        />
      </div>
    </div>
  )
}
