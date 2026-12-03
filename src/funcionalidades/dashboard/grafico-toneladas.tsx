// Gráfico del dashboard (docs/UI-UX.md §5.2): toneladas compradas y vendidas por mes del año, del reporte de
// toneladas (GET /reportes/toneladas, total de productos). Se carga diferido (React.lazy) para que recharts no entre en
// el paquete inicial. Mismo patrón que el gráfico de margen: barras agrupadas, un solo eje (TN), colores --chart-2 y
// --chart-3 (ya validados en ambos temas), leyenda, tooltip con el texto exacto de la API y la tabla con las mismas
// cifras debajo (vista accesible). Los valores se pasan a number con big.js SOLO para dibujar: no se calcula nada.
import Big from 'big.js'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ToneladasMes } from '@/api/reportes'
import { formatearToneladas, nombreMes } from '@/lib/formato'

type Punto = { mes: string; compras: number; ventas: number; textoCompras: string; textoVentas: string }

const aNumeroParaDibujar = (valor: string) => {
  try {
    return new Big(valor).toNumber()
  } catch {
    return 0
  }
}

const COMPACTO = new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 })

function Ayuda({ active, payload }: { active?: boolean; payload?: readonly { payload?: Punto }[] }) {
  const punto = payload?.[0]?.payload
  if (!active || !punto) return null
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="font-medium">{punto.mes}</p>
      <p>Compras: <span className="tabular-nums">{punto.textoCompras} TN</span></p>
      <p>Ventas: <span className="tabular-nums">{punto.textoVentas} TN</span></p>
    </div>
  )
}

export function GraficoToneladas({ anio, meses }: { anio: number; meses: readonly ToneladasMes[] }) {
  const delAnio = meses
    .filter((m): m is ToneladasMes & { mes: number } => m.mes !== null)
    .sort((a, b) => a.mes - b.mes)
  if (delAnio.length === 0) {
    return <p className="text-sm text-muted-foreground">Aún no hay compras ni ventas en {anio}.</p>
  }
  const datos: Punto[] = delAnio.map((m) => ({
    mes: nombreMes(m.mes).slice(0, 3),
    compras: aNumeroParaDibujar(m.compras),
    ventas: aNumeroParaDibujar(m.ventas),
    textoCompras: formatearToneladas(m.compras),
    textoVentas: formatearToneladas(m.ventas),
  }))
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">Toneladas compradas y vendidas por mes, {anio}. Las cifras están en la tabla que sigue.</figcaption>
      <div className="h-64 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="mes" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              tickFormatter={(valor: number) => COMPACTO.format(valor)} />
            <Tooltip content={<Ayuda />} cursor={{ fill: 'var(--muted)' }} />
            <Legend wrapperStyle={{ fontSize: 12 }} formatter={(valor: string) => <span className="text-foreground">{valor}</span>} />
            <Bar dataKey="compras" name="Compras (TN)" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Bar dataKey="ventas" name="Ventas (TN)" fill="var(--chart-3)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
          Ver las cifras del gráfico
        </summary>
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">Toneladas compradas y vendidas por mes, {anio}</caption>
          <thead>
            <tr className="text-left text-muted-foreground">
              <th scope="col" className="py-1 font-medium">Mes</th>
              <th scope="col" className="py-1 text-right font-medium">Compras (TN)</th>
              <th scope="col" className="py-1 text-right font-medium">Ventas (TN)</th>
            </tr>
          </thead>
          <tbody>
            {delAnio.map((m, i) => (
              <tr key={m.mes} className="border-t">
                <th scope="row" className="py-1 text-left font-normal">{nombreMes(m.mes)}</th>
                <td className="py-1 text-right tabular-nums">{datos[i].textoCompras}</td>
                <td className="py-1 text-right tabular-nums">{datos[i].textoVentas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
