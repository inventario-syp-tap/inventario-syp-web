// Dashboard (docs/CONTRATO-API.md §6.7, todos los roles): stock por producto al cierre del mes, compras y ventas del
// mes, alertas con su enlace y la toma de inventario del año. La API calcula todo; aquí solo se muestra.
import { useQuery } from '@tanstack/react-query'
import { CLAVES } from './claves'
import { solicitar } from './cliente'
import type { components } from './esquema'
import { consultaUrl } from './terceros'

export type Dashboard = components['schemas']['DashboardDto']
export type StockDashboard = components['schemas']['StockDashboardDto']
export type AlertaDashboard = components['schemas']['AlertaDashboardDto']
export type CantidadCosto = components['schemas']['CantidadCostoDto']

export const consultarDashboard = (anio: number, mes: number) => solicitar<Dashboard>(`/dashboard${consultaUrl({ anio, mes })}`)

export function useDashboard(anio: number, mes: number) {
  return useQuery({ queryKey: [...CLAVES.dashboard, anio, mes], queryFn: () => consultarDashboard(anio, mes) })
}
