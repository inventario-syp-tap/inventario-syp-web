// Estado de la API (GET /salud). Solo se usa para saber si es el despliegue de demostración (D-35).
import { useQuery } from '@tanstack/react-query'
import { obtenerSalud } from './auth'
import { CLAVES } from './claves'

/**
 * true solo si /salud responde `demo: true`. Si el campo no viene, es false o la consulta falla: false
 * (producción nunca muestra la marca por un error). Se consulta una vez por sesión del navegador.
 */
export function useEsDemo(): boolean {
  const { data } = useQuery({
    queryKey: CLAVES.salud,
    queryFn: obtenerSalud,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
  return data?.demo === true
}
