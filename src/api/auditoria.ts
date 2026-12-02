// Auditoría (docs/CONTRATO-API.md §6.7, solo ADMIN, solo lectura): bitácora de cambios y eventos de acceso, paginados
// por la API. Las fechas desde/hasta son días de Lima (AAAA-MM-DD), ambos incluidos.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CLAVES } from './claves'
import { solicitar } from './cliente'
import type { components, operations } from './esquema'
import { consultaUrl } from './terceros'

type RegistroAuditoriaDto = components['schemas']['RegistroAuditoriaDto']
/**
 * El OpenAPI describe antes/después como objeto libre y openapi-typescript lo genera como Record<string, never>
 * (sin campos posibles). En la práctica son los campos del registro: se tipan como Record<string, unknown>.
 */
export type RegistroAuditoria = Omit<RegistroAuditoriaDto, 'antes' | 'despues'> & {
  antes: Record<string, unknown> | null
  despues: Record<string, unknown> | null
}
export type PaginaAuditoria = Omit<components['schemas']['PaginaAuditoriaDto'], 'datos'> & { datos: RegistroAuditoria[] }
export type EventoAcceso = components['schemas']['EventoAccesoDto']
export type PaginaAccesos = components['schemas']['PaginaAccesosDto']
export type TipoEventoAcceso = EventoAcceso['tipo']

export type FiltrosCambios = NonNullable<operations['AuditoriaController_listar']['parameters']['query']>
export type FiltrosAccesos = NonNullable<operations['AuditoriaController_accesos']['parameters']['query']>

export const listarCambios = (filtros: FiltrosCambios) => solicitar<PaginaAuditoria>(`/auditoria${consultaUrl(filtros)}`)

export const listarAccesos = (filtros: FiltrosAccesos) => solicitar<PaginaAccesos>(`/auditoria/accesos${consultaUrl(filtros)}`)

// keepPreviousData: al cambiar de página la tabla no parpadea a vacío mientras llega la siguiente.
export function useCambios(filtros: FiltrosCambios) {
  return useQuery({ queryKey: [...CLAVES.auditoria, 'cambios', filtros], queryFn: () => listarCambios(filtros), placeholderData: keepPreviousData })
}

export function useAccesos(filtros: FiltrosAccesos) {
  return useQuery({ queryKey: [...CLAVES.auditoria, 'accesos', filtros], queryFn: () => listarAccesos(filtros), placeholderData: keepPreviousData })
}
