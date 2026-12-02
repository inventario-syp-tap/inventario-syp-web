// Utilidades del dashboard sin componentes: el periodo elegido (en la URL) y el destino de cada alerta.
import type { AlertaDashboard } from '@/api/dashboard'
import { RAIZ_MODULO } from '@/app/paginas'
import { hoyIso } from '@/lib/formato'
import { anioActual, anioDeUrl } from '@/lib/periodos'

/**
 * Año y mes de la URL (?anio&mes). Sin mes: el mes en curso de Lima si es el año en curso, o diciembre si el año ya
 * pasó (lo mismo que hace la API por defecto).
 */
export function periodoDeUrl(parametros: URLSearchParams): { anio: number; mes: number } {
  const anio = anioDeUrl(parametros)
  const mesUrl = Number.parseInt(parametros.get('mes') ?? '', 10)
  if (Number.isInteger(mesUrl) && mesUrl >= 1 && mesUrl <= 12) return { anio, mes: mesUrl }
  const mesEnCurso = Number.parseInt(hoyIso().slice(5, 7), 10)
  return { anio, mes: anio >= anioActual() ? mesEnCurso : 12 }
}

/** Texto del enlace de cada tipo de alerta: dice a qué pantalla lleva. */
export const TEXTO_ENLACE_ALERTA: Record<AlertaDashboard['tipo'], string> = {
  STOCK_NEGATIVO: 'Ver en el kardex',
  FECHA_FUERA_DE_ORDEN: 'Ver en el kardex',
  SALDO_CERO_CON_COSTO: 'Ver en el kardex',
  SI_DESACTUALIZADO: 'Ir a saldos iniciales',
  LIBRO_PENDIENTE_IMPRESION: 'Ir al libro 12.1',
  LIBRO_DESACTUALIZADO: 'Ir al libro 12.1',
  ASIENTO_NO_EXPORTADO: 'Ir a asientos',
  ASIENTO_DESACTUALIZADO: 'Ir a asientos',
  MES_ANTERIOR_ABIERTO: 'Ir a periodos',
  TOMA_INVENTARIO_PENDIENTE: 'Ir a toma de inventario',
}

/**
 * Ruta de la pantalla de una alerta: la API la manda relativa al módulo ("/kardex?productoId=1&anio=2026&mes=3") y la
 * web antepone /inventario. Solo se aceptan rutas internas que empiezan con una sola "/" (nunca "//otro-sitio" ni
 * "https://…"); si no, la alerta se muestra sin enlace.
 */
export function rutaDeAlerta(enlace: string): string | null {
  return /^\/(?![/\\])/.test(enlace) ? `${RAIZ_MODULO}${enlace}` : null
}
