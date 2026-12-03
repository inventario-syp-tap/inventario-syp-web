// Utilidades de Auditoría sin componentes: filtros en la URL, textos de los eventos de acceso y la comparación
// antes/después de un cambio (solo para mostrar qué campos cambiaron; no interpreta los datos).
import type { FiltrosAccesos, FiltrosCambios, TipoEventoAcceso } from '@/api/auditoria'

export type Pestana = 'cambios' | 'accesos'

export const TAMANO_PAGINA = 50

/** Campos de filtro de cada pestaña tal como van en la URL (y en la consulta a la API). */
export const CAMPOS_FILTRO: Record<Pestana, readonly string[]> = {
  cambios: ['desde', 'hasta', 'usuarioId', 'entidad', 'accion'],
  accesos: ['desde', 'hasta', 'usuarioId', 'tipo', 'email'],
}

export const pestanaDeUrl = (parametros: URLSearchParams): Pestana => (parametros.get('pestana') === 'accesos' ? 'accesos' : 'cambios')

const paginaDeUrl = (parametros: URLSearchParams) => {
  const pagina = Number.parseInt(parametros.get('pagina') ?? '', 10)
  return Number.isInteger(pagina) && pagina >= 1 ? pagina : 1
}

/** Solo los filtros con valor (los vacíos no viajan a la API). */
function filtrosDeUrl(parametros: URLSearchParams, pestana: Pestana): Record<string, string> {
  const filtros: Record<string, string> = {}
  for (const campo of CAMPOS_FILTRO[pestana]) {
    const valor = parametros.get(campo)?.trim()
    if (valor) filtros[campo] = valor
  }
  return filtros
}

export function consultaCambios(parametros: URLSearchParams): FiltrosCambios {
  return { ...filtrosDeUrl(parametros, 'cambios'), pagina: paginaDeUrl(parametros), tamano: TAMANO_PAGINA }
}

export function consultaAccesos(parametros: URLSearchParams): FiltrosAccesos {
  const { tipo, ...resto } = filtrosDeUrl(parametros, 'accesos')
  return {
    ...resto,
    ...(tipo && tipo in TEXTO_EVENTO ? { tipo: tipo as TipoEventoAcceso } : {}),
    pagina: paginaDeUrl(parametros),
    tamano: TAMANO_PAGINA,
  }
}

export const valoresDeFiltro = (parametros: URLSearchParams, pestana: Pestana): Record<string, string> =>
  Object.fromEntries(CAMPOS_FILTRO[pestana].map((campo) => [campo, parametros.get(campo) ?? '']))

export const TEXTO_EVENTO: Record<TipoEventoAcceso, string> = {
  LOGIN_OK: 'Ingreso correcto',
  LOGIN_FALLIDO: 'Ingreso fallido',
  BLOQUEO: 'Cuenta bloqueada',
  LOGOUT: 'Salida',
  REFRESH_REUTILIZADO: 'Sesión reutilizada (posible robo)',
  CAMBIO_PASSWORD: 'Cambio de contraseña',
  CAMBIO_PASSWORD_FALLIDO: 'Cambio de contraseña fallido',
  PASSWORD_TEMPORAL_VENCIDA: 'Contraseña temporal vencida',
}

/** Sugerencias para los filtros de texto (la API filtra por el valor exacto; se puede escribir otro). */
export const ENTIDADES_SUGERIDAS = [
  'Comprobante', 'Periodo', 'TomaInventario', 'SaldoInicial', 'Producto', 'Tercero', 'ReglaContable', 'Establecimiento',
  'Configuracion', 'Usuario', 'ControlTonelaje', 'AsientoExportado', 'Importacion', 'Respaldo',
] as const

export const ACCIONES_SUGERIDAS = [
  'CREAR', 'EDITAR', 'ANULAR', 'CERRAR', 'REABRIR', 'RECALCULAR', 'REORDENAR', 'RESOLVER', 'IMPORTAR', 'EXPORTAR', 'RESPALDAR',
] as const

export type CampoCambiado = { campo: string; antes: string; despues: string; cambio: boolean }

/** Texto de un valor guardado en la bitácora: objetos y listas como JSON, null como "—". */
export function textoDeValor(valor: unknown): string {
  if (valor === null || valor === undefined) return '—'
  if (typeof valor === 'string') return valor === '' ? '(vacío)' : valor
  if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor)
  return JSON.stringify(valor)
}

/**
 * Une los campos de antes y después (en el orden en que aparecen) y marca los que cambiaron. Compara el texto que se
 * muestra, así que "12.5000" y 12.5 cuentan como distintos: la bitácora guarda exactamente lo que se escribió.
 */
export function compararCambios(antes: Record<string, unknown> | null, despues: Record<string, unknown> | null): CampoCambiado[] {
  const campos = [...new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})])]
  return campos.map((campo) => {
    const textoAntes = antes ? textoDeValor(antes[campo]) : '—'
    const textoDespues = despues ? textoDeValor(despues[campo]) : '—'
    return { campo, antes: textoAntes, despues: textoDespues, cambio: textoAntes !== textoDespues }
  })
}
