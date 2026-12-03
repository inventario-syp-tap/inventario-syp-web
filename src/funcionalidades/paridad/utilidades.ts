// Utilidades de Paridad con Excel sin componentes: columnas del detalle mensual y filtros por año y producto. La API
// compara (tolerancia 0.000001) y manda `coincide`; aquí solo se ordena y se filtra lo que llega.
import type { Paridad } from '@/api/importacion'

export type Unidad = 'TN' | 'S/'

/** Columnas conocidas del detalle mensual, en el orden del Excel de la contadora. */
export const CAMPOS_MENSUALES: readonly { campo: string; titulo: string; unidad: Unidad }[] = [
  { campo: 'si_cantidad', titulo: 'SALDO INICIAL', unidad: 'TN' },
  { campo: 'compras_cantidad', titulo: 'COMPRAS', unidad: 'TN' },
  { campo: 'ventas_cantidad', titulo: 'VENTAS', unidad: 'TN' },
  { campo: 'mermas_cantidad', titulo: 'MERMAS', unidad: 'TN' },
  { campo: 'sf_cantidad', titulo: 'SALDO FINAL', unidad: 'TN' },
  { campo: 'si_costo', titulo: 'SALDO INICIAL', unidad: 'S/' },
  { campo: 'compras_costo', titulo: 'COMPRAS', unidad: 'S/' },
  { campo: 'costo_ventas', titulo: 'COSTO DE VENTAS', unidad: 'S/' },
  { campo: 'mermas_costo', titulo: 'MERMAS', unidad: 'S/' },
  { campo: 'sf_costo', titulo: 'SALDO FINAL', unidad: 'S/' },
]

/** Un campo que la web todavía no conoce se muestra con su nombre; si termina en _costo o es costo_*, en S/. */
export function describirCampo(campo: string): { campo: string; titulo: string; unidad: Unidad } {
  return CAMPOS_MENSUALES.find((c) => c.campo === campo)
    ?? { campo, titulo: campo.toUpperCase(), unidad: /costo/.test(campo) ? 'S/' : 'TN' }
}

/** Años y productos presentes en la respuesta (del detalle mensual, de las filas y de las diferencias conocidas). */
export function opcionesDeParidad(paridad: Paridad): { anios: number[]; productos: string[] } {
  const anios = new Set<number>()
  const productos = new Set<string>()
  for (const fila of [...paridad.filas, ...paridad.mensual, ...paridad.libro121.diferenciasConocidas]) {
    anios.add(fila.anio)
    productos.add(fila.productoCodigo)
  }
  return { anios: [...anios].sort((a, b) => a - b), productos: [...productos].sort() }
}

/** Campos del detalle mensual de la selección, en el orden conocido y los desconocidos al final. */
export function camposPresentes(meses: Paridad['mensual']): ReturnType<typeof describirCampo>[] {
  const presentes = new Set(meses.flatMap((m) => m.valores.map((v) => v.campo)))
  const conocidos = CAMPOS_MENSUALES.filter((c) => presentes.has(c.campo))
  const otros = [...presentes].filter((campo) => !CAMPOS_MENSUALES.some((c) => c.campo === campo)).sort().map(describirCampo)
  return [...conocidos, ...otros]
}
