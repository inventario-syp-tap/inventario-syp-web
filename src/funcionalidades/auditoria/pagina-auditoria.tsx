// Auditoría (docs/UI-UX.md §5.21, solo ADMIN, solo lectura). Dos pestañas:
//  - Cambios (GET /auditoria): fecha, usuario, acción, entidad, registro y motivo; «Ver detalle» abre el antes/después.
//  - Accesos (GET /auditoria/accesos): ingresos, fallidos, bloqueos, refresh reutilizado y cambios de contraseña.
// La pestaña, los filtros y la página viven en la URL (se pueden compartir y sobreviven a recargar). La API pagina.
import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import {
  BanIcon, CircleCheckIcon, CircleXIcon, EyeIcon, KeyRoundIcon, LogOutIcon, ShieldAlertIcon, TimerOffIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { DialogoDetalleCambio } from './dialogo-detalle-cambio'
import { FiltrosAuditoria, type ValoresFiltros } from './filtros-auditoria'
import {
  CAMPOS_FILTRO, consultaAccesos, consultaCambios, pestanaDeUrl, TEXTO_EVENTO, valoresDeFiltro, type Pestana,
} from './utilidades'
import { useAccesos, useCambios, type EventoAcceso, type RegistroAuditoria, type TipoEventoAcceso } from '@/api/auditoria'
import { useTituloPagina } from '@/app/titulo-pagina'
import { EncabezadoPagina } from '@/componentes/comunes/encabezado-pagina'
import { EstadoError } from '@/componentes/comunes/estado-error'
import { TablaDatos, type ColumnaTabla } from '@/componentes/comunes/tabla-datos'
import { Button } from '@/componentes/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/componentes/ui/tabs'
import { mensajeDeError } from '@/lib/errores'
import { formatearFechaHora } from '@/lib/formato'

const ICONO_EVENTO: Record<TipoEventoAcceso, { icono: LucideIcon; clase: string }> = {
  LOGIN_OK: { icono: CircleCheckIcon, clase: 'text-success' },
  LOGIN_FALLIDO: { icono: CircleXIcon, clase: 'text-warning' },
  BLOQUEO: { icono: BanIcon, clase: 'text-destructive' },
  LOGOUT: { icono: LogOutIcon, clase: 'text-muted-foreground' },
  REFRESH_REUTILIZADO: { icono: ShieldAlertIcon, clase: 'text-destructive' },
  CAMBIO_PASSWORD: { icono: KeyRoundIcon, clase: 'text-success' },
  CAMBIO_PASSWORD_FALLIDO: { icono: KeyRoundIcon, clase: 'text-warning' },
  PASSWORD_TEMPORAL_VENCIDA: { icono: TimerOffIcon, clase: 'text-warning' },
}

function TipoEvento({ tipo }: { tipo: TipoEventoAcceso }) {
  const { icono: Icono, clase } = ICONO_EVENTO[tipo] ?? { icono: CircleXIcon, clase: 'text-muted-foreground' }
  return (
    <span className="inline-flex items-center gap-1">
      <Icono aria-hidden="true" className={cn('size-3.5 shrink-0', clase)} />
      {TEXTO_EVENTO[tipo] ?? tipo}
    </span>
  )
}

const FechaHora = ({ valor }: { valor: string }) => <span className="tabular-nums whitespace-nowrap">{formatearFechaHora(valor)}</span>

function PestanaCambios({ parametros, alCambiarPagina }: { parametros: URLSearchParams; alCambiarPagina: (pagina: number) => void }) {
  const consulta = consultaCambios(parametros)
  const cambios = useCambios(consulta)
  const [elegido, setElegido] = useState<RegistroAuditoria | undefined>()
  const [abierto, setAbierto] = useState(false)
  const disparador = useRef<HTMLElement | null>(null)

  const columnas = useMemo<ColumnaTabla<RegistroAuditoria>[]>(() => [
    { id: 'fecha', encabezado: 'Fecha y hora', celda: (r) => <FechaHora valor={r.creadoEn} /> },
    { id: 'usuario', encabezado: 'Usuario', celda: (r) => r.usuario ?? <span className="text-muted-foreground">Sistema</span> },
    { id: 'accion', encabezado: 'Acción', celda: (r) => <span className="font-mono text-xs">{r.accion}</span> },
    { id: 'entidad', encabezado: 'Entidad', celda: (r) => r.entidad },
    {
      id: 'registro',
      encabezado: 'Registro',
      celda: (r) => (r.entidadId
        ? <span className="font-mono text-xs" title={r.entidadId}>{r.entidadId.length > 12 ? `${r.entidadId.slice(0, 8)}…` : r.entidadId}</span>
        : <span className="text-muted-foreground">—</span>),
    },
    { id: 'motivo', encabezado: 'Motivo', celda: (r) => r.motivo ?? <span className="text-muted-foreground">—</span> },
    {
      id: 'detalle',
      encabezado: 'Detalle',
      celda: (r) => (
        <Button type="button" variant="ghost" size="sm"
          aria-label={`Ver detalle: ${r.accion} ${r.entidad} del ${formatearFechaHora(r.creadoEn)}`}
          onClick={(e) => { disparador.current = e.currentTarget; setElegido(r); setAbierto(true) }}>
          <EyeIcon aria-hidden="true" />Ver detalle
        </Button>
      ),
    },
  ], [])

  if (cambios.isError) return <EstadoError mensaje={mensajeDeError(cambios.error)} alReintentar={() => void cambios.refetch()} />
  return (
    <>
      <TablaDatos
        titulo="Bitácora de cambios"
        columnas={columnas}
        datos={cambios.data?.datos}
        idFila={(r) => r.id}
        cargando={cambios.isPending}
        vacio="No hay cambios con esos filtros."
        paginacionServidor={{
          pagina: consulta.pagina ?? 1,
          tamano: consulta.tamano ?? 50,
          total: cambios.data?.total ?? 0,
          alCambiarPagina,
        }}
      />
      <DialogoDetalleCambio registro={elegido} abierto={abierto} alCambiarAbierto={setAbierto} focoAlCerrar={disparador} />
    </>
  )
}

function PestanaAccesos({ parametros, alCambiarPagina }: { parametros: URLSearchParams; alCambiarPagina: (pagina: number) => void }) {
  const consulta = consultaAccesos(parametros)
  const accesos = useAccesos(consulta)

  const columnas = useMemo<ColumnaTabla<EventoAcceso>[]>(() => [
    { id: 'fecha', encabezado: 'Fecha y hora', celda: (e) => <FechaHora valor={e.creadoEn} /> },
    { id: 'tipo', encabezado: 'Evento', celda: (e) => <TipoEvento tipo={e.tipo} /> },
    { id: 'usuario', encabezado: 'Usuario', celda: (e) => e.usuario ?? <span className="text-muted-foreground">—</span> },
    { id: 'email', encabezado: 'Correo', celda: (e) => e.email ?? <span className="text-muted-foreground">—</span> },
    { id: 'ip', encabezado: 'IP', celda: (e) => <span className="font-mono text-xs">{e.ip ?? '—'}</span> },
    {
      id: 'navegador',
      encabezado: 'Navegador',
      celda: (e) => (e.userAgent
        ? <span className="block max-w-56 truncate text-xs" title={e.userAgent}>{e.userAgent}</span>
        : <span className="text-muted-foreground">—</span>),
    },
  ], [])

  if (accesos.isError) return <EstadoError mensaje={mensajeDeError(accesos.error)} alReintentar={() => void accesos.refetch()} />
  return (
    <TablaDatos
      titulo="Eventos de acceso"
      columnas={columnas}
      datos={accesos.data?.datos}
      idFila={(e) => e.id}
      cargando={accesos.isPending}
      vacio="No hay eventos de acceso con esos filtros."
      paginacionServidor={{
        pagina: consulta.pagina ?? 1,
        tamano: consulta.tamano ?? 50,
        total: accesos.data?.total ?? 0,
        alCambiarPagina,
      }}
    />
  )
}

export function PaginaAuditoria() {
  useTituloPagina('Auditoría')
  const [parametros, setParametros] = useSearchParams()
  const pestana = pestanaDeUrl(parametros)

  const cambiarPestana = (siguiente: string) => setParametros(siguiente === 'accesos' ? { pestana: 'accesos' } : {}, { replace: true })
  const cambiarPagina = (pagina: number) => {
    const nuevos = new URLSearchParams(parametros)
    nuevos.set('pagina', String(pagina))
    setParametros(nuevos)
  }
  const filtrar = (valores: ValoresFiltros) => {
    const nuevos = new URLSearchParams(pestana === 'accesos' ? { pestana: 'accesos' } : {})
    for (const campo of CAMPOS_FILTRO[pestana]) {
      const valor = valores[campo as keyof ValoresFiltros]?.trim()
      if (valor) nuevos.set(campo, valor)
    }
    setParametros(nuevos)
  }

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina
        titulo="Auditoría"
        descripcion="Quién hizo qué y cuándo (solo lectura). Contiene datos personales: no la compartas fuera del equipo."
      />
      <Tabs value={pestana} onValueChange={cambiarPestana} className="flex flex-col gap-4">
        <TabsList aria-label="Bitácoras" className="w-fit">
          <TabsTrigger value="cambios">Cambios</TabsTrigger>
          <TabsTrigger value="accesos">Accesos</TabsTrigger>
        </TabsList>
        {(['cambios', 'accesos'] as const satisfies readonly Pestana[]).map((p) => (
          <TabsContent key={p} value={p} className="flex flex-col gap-4">
            {p === pestana && (
              <>
                {/* La clave reinicia el formulario cuando los filtros de la URL cambian por fuera (Limpiar, atrás). */}
                <FiltrosAuditoria key={`${p}:${CAMPOS_FILTRO[p].map((c) => parametros.get(c) ?? '').join('|')}`}
                  pestana={p} valores={valoresDeFiltro(parametros, p)} alFiltrar={filtrar} />
                {p === 'cambios'
                  ? <PestanaCambios parametros={parametros} alCambiarPagina={cambiarPagina} />
                  : <PestanaAccesos parametros={parametros} alCambiarPagina={cambiarPagina} />}
              </>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
