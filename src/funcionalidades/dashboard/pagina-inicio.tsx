// Inicio = Dashboard (docs/UI-UX.md §5.2, todos los roles). GET /dashboard?anio&mes del periodo elegido (en la URL):
// tarjetas de stock por producto al cierre del mes (TN, S/ y costo promedio, con sus compras y ventas del mes), totales
// del mes, alertas con acceso directo a la pantalla que las resuelve, la toma de inventario del año y el gráfico de
// toneladas por mes (diferido: recharts no entra en el paquete inicial). La API calcula todo; aquí solo se muestra.
import { lazy, Suspense, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CircleCheckIcon, ClipboardListIcon, PlusIcon } from 'lucide-react'
import { rutaDeAlerta, periodoDeUrl, TEXTO_ENLACE_ALERTA } from './utilidades'
import { useDashboard, type AlertaDashboard, type CantidadCosto, type Dashboard, type StockDashboard } from '@/api/dashboard'
import { useReporte } from '@/api/reportes'
import { RAIZ_MODULO } from '@/app/paginas'
import { useTituloPagina } from '@/app/titulo-pagina'
import { ChipEstadoPeriodo } from '@/componentes/comunes/chip-estado-periodo'
import { Cifra } from '@/componentes/comunes/cifra'
import { EncabezadoPagina } from '@/componentes/comunes/encabezado-pagina'
import { EstadoError } from '@/componentes/comunes/estado-error'
import { IconoAlerta } from '@/componentes/comunes/icono-alerta'
import { SelectorPeriodo } from '@/componentes/comunes/selector-periodo'
import { Button } from '@/componentes/ui/button'
import { Skeleton } from '@/componentes/ui/skeleton'
import { mensajeDeError } from '@/lib/errores'
import { formatearEntero, formatearFecha, formatearPeriodo, nombreMes } from '@/lib/formato'
import { usePuede } from '@/lib/roles'
import { useSesion } from '@/lib/sesion'

const GraficoToneladas = lazy(() => import('./grafico-toneladas').then((m) => ({ default: m.GraficoToneladas })))

const TARJETA = 'flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground'

function Dato({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{termino}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}

/** "40.0000 TN · S/ 48,000.00" (cantidad y costo del mes). */
function CantidadYCosto({ valor, prefijoCosto = '' }: { valor: CantidadCosto; prefijoCosto?: string }) {
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-1">
      <span><Cifra tipo="toneladas" valor={valor.cantidad} /> TN</span>
      <span aria-hidden="true">·</span>
      <span>{prefijoCosto}<Cifra tipo="soles" valor={valor.costo} /></span>
    </span>
  )
}

function TarjetaStock({ stock }: { stock: StockDashboard }) {
  return (
    <article className={TARJETA} aria-labelledby={`stock-${stock.productoId}`}>
      <div>
        <h3 id={`stock-${stock.productoId}`} className="font-semibold">{stock.productoCodigo}</h3>
        <p className="text-xs text-muted-foreground">{stock.descripcion}</p>
      </div>
      <dl className="flex flex-col gap-1 text-sm">
        <Dato termino="Stock"><span className="text-base font-semibold"><Cifra tipo="toneladas" valor={stock.cantidad} /> TN</span></Dato>
        <Dato termino="Valor"><Cifra tipo="soles" valor={stock.costoTotal} /></Dato>
        <Dato termino="Costo promedio">S/ <Cifra tipo="cu" valor={stock.costoUnitario} /> /TN</Dato>
      </dl>
      <dl className="flex flex-col gap-1 border-t pt-2 text-xs">
        <Dato termino="Compras del mes"><CantidadYCosto valor={stock.compras} /></Dato>
        <Dato termino="Ventas del mes"><CantidadYCosto valor={stock.ventas} prefijoCosto="costo " /></Dato>
      </dl>
    </article>
  )
}

function Alertas({ datos }: { datos: Dashboard }) {
  const { alertas, anio } = datos
  return (
    <section aria-labelledby="titulo-alertas" className={TARJETA}>
      <h2 id="titulo-alertas" className="font-semibold">
        Alertas de {anio}{alertas.length > 0 && <span className="font-normal text-muted-foreground"> ({formatearEntero(alertas.length)})</span>}
      </h2>
      {alertas.length === 0 ? (
        <p className="inline-flex items-center gap-2 text-sm">
          <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0 text-success" />
          Sin alertas en {anio}: no hay nada pendiente.
        </p>
      ) : (
        <ul className="flex flex-col divide-y text-sm">
          {alertas.map((alerta, i) => <FilaAlerta key={`${alerta.tipo}-${i}`} alerta={alerta} />)}
        </ul>
      )}
    </section>
  )
}

function FilaAlerta({ alerta }: { alerta: AlertaDashboard }) {
  const ruta = rutaDeAlerta(alerta)
  const texto = TEXTO_ENLACE_ALERTA[alerta.tipo] ?? 'Ir a la pantalla'
  // Dónde está: producto, comprobante y mes que manda la API (el mensaje no siempre los dice).
  const contexto = [alerta.productoCodigo, alerta.documento, alerta.mes ? `${nombreMes(alerta.mes)} ${alerta.anio}` : null]
    .filter(Boolean).join(' · ')
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <IconoAlerta codigo={alerta.tipo} />
        <p>{alerta.mensaje}</p>
        {contexto && <p className="text-xs text-muted-foreground">{contexto}</p>}
      </div>
      {ruta && (
        <Link to={ruta} aria-label={`${texto}: ${alerta.mensaje}${contexto ? ` (${contexto})` : ''}`}
          className="shrink-0 rounded-sm text-sm font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
          {texto}
        </Link>
      )}
    </li>
  )
}

const ESTADO_TOMA = { BORRADOR: 'en borrador', CERRADA: 'cerrada' } as const

function TomaDelAnio({ datos }: { datos: Dashboard }) {
  const puedeGestionar = usePuede('tomas:gestionar')
  const { tomaInventario: toma, anio } = datos
  return (
    <section aria-labelledby="titulo-toma" className={TARJETA}>
      <h2 id="titulo-toma" className="inline-flex items-center gap-2 font-semibold">
        <ClipboardListIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        Toma de inventario {anio}
      </h2>
      {toma.registrada && toma.ultima ? (
        <p className="text-sm">
          Última toma: <span className="tabular-nums">{formatearFecha(toma.ultima.fecha)}</span>, {ESTADO_TOMA[toma.ultima.estado]}.{' '}
          <Link className="underline underline-offset-2" to={`${RAIZ_MODULO}/toma-inventario/${toma.ultima.id}`}>Ver la toma</Link>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Aún no hay toma de inventario en {anio}. Se recomienda hacerla desde {nombreMes(toma.recordarDesdeMes).toLowerCase()}.{' '}
          {puedeGestionar && (
            <Link className="text-foreground underline underline-offset-2" to={`${RAIZ_MODULO}/toma-inventario/nueva`}>Registrar una toma</Link>
          )}
        </p>
      )}
    </section>
  )
}

function Grafico({ anio }: { anio: number }) {
  const toneladas = useReporte('toneladas', anio)
  return (
    <section aria-labelledby="titulo-grafico" className={TARJETA}>
      <h2 id="titulo-grafico" className="font-semibold">Toneladas por mes, {anio} (compras y ventas)</h2>
      {toneladas.isError ? (
        <EstadoError mensaje={mensajeDeError(toneladas.error)} alReintentar={() => void toneladas.refetch()} />
      ) : !toneladas.data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <GraficoToneladas anio={anio} meses={toneladas.data.enToneladas.meses} />
        </Suspense>
      )}
    </section>
  )
}

function Esqueleto() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Cargando el resumen…</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    </div>
  )
}

export function PaginaInicio() {
  useTituloPagina('Inicio')
  const { usuario } = useSesion()
  const [parametros, setParametros] = useSearchParams()
  const { anio, mes } = periodoDeUrl(parametros)
  const dashboard = useDashboard(anio, mes)
  const puedeComprar = usePuede('compras:registrar')
  const periodo = formatearPeriodo(anio, mes)
  const d = dashboard.data

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina
        titulo="Inicio"
        descripcion={`Hola${usuario?.nombre ? `, ${usuario.nombre}` : ''}. Resumen del inventario de ${periodo}.`}
        acciones={d && <ChipEstadoPeriodo estado={d.estadoMes} prefijo={periodo} />}
      />
      <SelectorPeriodo anio={anio} mes={mes}
        alCambiarAnio={(a) => setParametros({ anio: String(a), mes: String(mes) }, { replace: true })}
        alCambiarMes={(m) => setParametros({ anio: String(anio), mes: String(m ?? mes) }, { replace: true })} />

      {dashboard.isError ? (
        <EstadoError mensaje={mensajeDeError(dashboard.error)} alReintentar={() => void dashboard.refetch()} />
      ) : !d ? (
        <Esqueleto />
      ) : (
        <>
          <section aria-labelledby="titulo-stock" className="flex flex-col gap-3">
            <h2 id="titulo-stock" className="text-base font-semibold">Stock al cierre de {periodo}</h2>
            {d.stock.length === 0 ? (
              <div className={TARJETA}>
                <p className="text-sm text-muted-foreground">Aún no hay productos con movimientos hasta {periodo}.</p>
                {puedeComprar && (
                  <Button asChild className="w-fit">
                    <Link to={`${RAIZ_MODULO}/compras/nueva`}><PlusIcon aria-hidden="true" />Registrar compra</Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {d.stock.map((s) => <TarjetaStock key={s.productoId} stock={s} />)}
              </div>
            )}
          </section>

          <section aria-labelledby="titulo-mes" className={TARJETA}>
            <h2 id="titulo-mes" className="sr-only">Totales de {periodo}</h2>
            <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">Stock total</dt>
                <dd className="font-medium"><CantidadYCosto valor={d.stockTotal} /></dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">Compras del mes</dt>
                <dd className="font-medium"><CantidadYCosto valor={d.comprasMes} /></dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">Ventas del mes</dt>
                <dd className="font-medium"><CantidadYCosto valor={d.ventasMes} prefijoCosto="costo " /></dd>
              </div>
            </dl>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <Alertas datos={d} />
              <TomaDelAnio datos={d} />
            </div>
            <Grafico anio={anio} />
          </div>
        </>
      )}
    </div>
  )
}
