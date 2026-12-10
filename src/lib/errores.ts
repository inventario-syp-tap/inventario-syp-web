// Errores de la API ({ codigo, mensaje, detalle }) → mensajes en español de docs/UI-UX.md §6.
import { formatearFecha, formatearToneladas, nombreMes } from './formato'

export type Detalle = Record<string, unknown>

export class ErrorApi extends Error {
  readonly status: number
  readonly codigo: string
  readonly detalle: Detalle | undefined
  readonly requestId: string | undefined

  constructor(status: number, codigo: string, mensaje: string, detalle?: Detalle, requestId?: string) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.status = status
    this.codigo = codigo
    this.detalle = detalle
    this.requestId = requestId
  }
}

/** Códigos propios del cliente (no vienen de la API). */
export const SIN_RESPUESTA = 'SIN_RESPUESTA'
export const SIN_CONEXION = 'SIN_CONEXION'

type Plantilla = string | ((d: Detalle, e: ErrorApi) => string)

const texto = (d: Detalle, clave: string): string | undefined => {
  const valor = d[clave]
  return typeof valor === 'string' || typeof valor === 'number' ? String(valor) : undefined
}

/**
 * 409 PERIODO_CERRADO con el mes de `detalle.mes`/`detalle.anio` o, si no vienen, de `detalle.fecha`
 * (la fecha del comprobante): "El mes de marzo de 2026 está cerrado: no se puede registrar ni modificar. …".
 */
function mensajePeriodoCerrado(d: Detalle): string {
  const fecha = /^(\d{4})-(\d{2})/.exec(texto(d, 'fecha') ?? '')
  const mes = Number.parseInt(texto(d, 'mes') ?? fecha?.[2] ?? '', 10)
  const anio = texto(d, 'anio') ?? fecha?.[1]
  const nombre = Number.isFinite(mes) && mes >= 1 && mes <= 12
    ? ` de ${nombreMes(mes).toLowerCase()}${anio ? ` de ${anio}` : ''}`
    : ''
  return `El mes${nombre} está cerrado: no se puede registrar ni modificar. Pide reabrirlo si necesitas cambiarlo.`
}

/** ORDEN_EN_CONFLICTO y CONFLICTO_CONCURRENTE: la API no guardó nada; "Reintentar" vuelve a cargar los datos. */
export const MENSAJE_CONFLICTO = 'Otro usuario modificó estos datos al mismo tiempo.'

/** true si el error es un conflicto entre usuarios (se vuelve a cargar, nunca se reenvía a ciegas). */
export const esConflicto = (error: unknown): boolean => {
  const codigo = codigoDeError(error)
  return codigo === 'ORDEN_EN_CONFLICTO' || codigo === 'CONFLICTO_CONCURRENTE'
}

/** "2026-03" (detalle.periodo o detalle.anio + detalle.mes) → "marzo de 2026"; null si no viene. */
function nombrePeriodo(d: Detalle): string | null {
  const lista = Array.isArray(d.periodos) && typeof d.periodos[0] === 'string' ? d.periodos[0] : undefined
  const periodo = /^(\d{4})-(\d{2})$/.exec(texto(d, 'periodo') ?? lista ?? '')
  const anio = periodo?.[1] ?? texto(d, 'anio')
  const mes = Number.parseInt(periodo?.[2] ?? texto(d, 'mes') ?? '', 10)
  if (!anio || !Number.isFinite(mes) || mes < 1 || mes > 12) return null
  return `${nombreMes(mes).toLowerCase()} de ${anio}`
}

const MENSAJES: Record<string, Plantilla> = {
  VALIDACION: 'Revisa los campos marcados.',
  NO_AUTENTICADO: 'Tu sesión terminó. Vuelve a ingresar.',
  SIN_PERMISO: 'No tienes permiso para esta acción.',
  NO_ENCONTRADO: 'No encontramos ese registro (quizá fue anulado).',
  PERIODO_CERRADO: (d) => mensajePeriodoCerrado(d),
  PERIODO_ANTERIOR_ABIERTO: 'Primero cierra el mes anterior.',
  PERIODO_POSTERIOR_CERRADO: 'Solo se puede reabrir el último mes cerrado.',
  STOCK_INSUFICIENTE: (d, e) => {
    const fecha = texto(d, 'fecha')
    const disponible = texto(d, 'disponible') ?? texto(d, 'disponibleAntes')
    const producto = texto(d, 'producto') ?? texto(d, 'productoCodigo')
    if (!fecha || !disponible) return e.message || 'No hay stock suficiente.'
    return `No hay stock suficiente${producto ? ` de ${producto}` : ''} al ${formatearFecha(fecha)} (disponible ${formatearToneladas(disponible)} TN).`
  },
  STOCK_NEGATIVO_REQUIERE_CONFIRMACION: 'Esta operación deja el stock en negativo. Confírmala para registrarla de todos modos.',
  COMPROBANTE_DUPLICADO: 'Ya existe ese comprobante de este tercero.',
  RUC_INVALIDO: 'El RUC no es válido (revisa los 11 dígitos).',
  DOCUMENTO_INVALIDO: 'El documento no tiene el formato correcto.',
  SUSTENTO_REQUERIDO: 'Indica el sustento (informe técnico o acta).',
  PRECIO_VENTA_REQUERIDO: 'Indica el valor de venta sin IGV de cada línea.',
  TIPO_CAMBIO_REQUERIDO: 'Para ventas en dólares indica el tipo de cambio de la fecha de emisión.',
  SALDO_INICIAL_INEXISTENTE: (d) => {
    const anio = Number.parseInt(texto(d, 'anio') ?? texto(d, 'fecha')?.slice(0, 4) ?? '', 10)
    return Number.isFinite(anio)
      ? `Falta el saldo inicial de ${anio}: haz el cierre anual de ${anio - 1}.`
      : 'Falta el saldo inicial del año: haz el cierre anual del año anterior.'
  },
  ORDEN_EN_CONFLICTO: MENSAJE_CONFLICTO,
  CONFLICTO_CONCURRENTE: MENSAJE_CONFLICTO,
  TERCERO_INEXISTENTE: 'Ese cliente o proveedor no existe o está inactivo.',
  ESTABLECIMIENTO_INEXISTENTE: 'Ese establecimiento no existe o está inactivo.',
  CIERRE_ANUAL_INCOMPLETO: 'Cierra los 12 meses antes del cierre anual.',
  CIERRE_CON_SALDO_CERO_CON_COSTO: (d) => {
    const nombre = nombrePeriodo(d)
    return `No se puede cerrar ${nombre ?? 'el mes'}: hay movimientos con saldo cero y costo. Revísalos en el kardex (lista abajo).`
  },
  SALDO_INICIAL_REQUIERE_CONFIRMACION: (d) => {
    const anio = texto(d, 'anioSiguiente') ?? texto(d, 'anio')
    return `El saldo inicial${anio ? ` de ${anio}` : ' del año siguiente'} ya existe y es distinto. Elige si lo reemplazas o lo conservas.`
  },
  PERIODO_FUTURO: 'Ese mes aún no llega: no se puede cerrar un mes posterior al mes en curso.',
  PERIODO_ANTERIOR_AL_INICIO: 'Ese mes es anterior al primer periodo registrado en el sistema: no hay nada que cerrar.',
  PERIODO_NO_CERRADO: 'Ese mes no está cerrado: no hay nada que reabrir.',
  SALDO_INICIAL_YA_EXISTE: (d) => {
    const anio = texto(d, 'anio')
    const producto = texto(d, 'productoCodigo') ?? texto(d, 'producto')
    return `Ya existe un saldo inicial${producto ? ` de ${producto}` : ' de ese producto'}${anio ? ` para ${anio}` : ''}. Edítalo desde la tabla.`
  },
  VIGENCIA_SUPERPUESTA: 'Ya existe una regla vigente en esas fechas para el mismo tipo, producto y operación. Cierra la anterior con "vigente hasta".',
  VIGENCIA_INVALIDA: 'La vigencia no es válida: usa AAAA-MM y que "vigente hasta" no sea anterior a "vigente desde".',
  OPERACION_NO_CORRESPONDE: 'La operación no corresponde al tipo de asiento (costo de ventas: 01 o 17 · merma: 13 · desmedro: 14 · ajustes: 28).',
  PRODUCTO_INEXISTENTE: 'Ese producto no existe o está inactivo.',
  CODIGO_SUNAT_INVALIDO: 'Uno de los códigos SUNAT (Tabla 5, 6 o 14) no es válido.',
  CUENTA_INVALIDA: 'La cuenta contable debe tener de 2 a 12 dígitos.',
  TERCERO_DUPLICADO: 'Ya existe un cliente o proveedor con ese documento.',
  TERCERO_PROTEGIDO: '"CLIENTES VARIOS" no puede cambiar de documento ni de nombre.',
  PRODUCTO_DUPLICADO: 'Ya existe un producto con ese código.',
  ESTABLECIMIENTO_DUPLICADO: 'Ya existe un establecimiento con ese código.',
  COMPROBANTE_ANULADO: 'Ese comprobante está anulado: ya no se puede editar ni mover.',
  REORDEN_FUERA_DE_FECHA: 'Solo se puede mover dentro de la misma fecha.',
  HISTORICO_YA_CARGADO: 'El histórico 2024–2026 ya está cargado en esta base.',
  NO_DISPONIBLE_EN_DEMO: 'No disponible en la base de demostración.',
  REGLA_CONTABLE_FALTANTE: 'Hay movimientos sin regla contable: configúrala en Maestros → Reglas contables.',
  ASIENTO_VACIO: 'Este asiento no tiene líneas en el mes: no hay nada que exportar.',
  TOMA_DESACTUALIZADA: 'El kardex cambió después de registrar esta toma: las diferencias ya no son las del saldo actual. Vuelve a calcularla.',
  TOMA_CON_DIFERENCIAS_PENDIENTES: 'Todavía hay productos con diferencia sin una acción. Resuélvelos antes de cerrar la toma.',
  TOMA_YA_CERRADA: 'Esta toma ya está cerrada: no se puede modificar.',
  TOMA_YA_RESUELTA: 'Las diferencias de esta toma ya se resolvieron.',
  TOMA_ANULADA: 'Esta toma está anulada: ya no se puede modificar.',
  RESPALDO_NO_DISPONIBLE:
    'El respaldo completo no está disponible en este servidor: necesita la conexión directa a la base de datos. Mientras tanto, usa «Exportar datos a Excel».',
  RESPALDO_FALLIDO: 'No se pudo generar el respaldo en el servidor. Intenta de nuevo en unos minutos; si continúa, avisa al soporte técnico.',
  ACCION_NO_CORRESPONDE: 'La acción no corresponde a la diferencia: la merma solo se usa con faltantes.',
  OBSERVACION_REQUERIDA: 'Indica una observación para los productos que quedan sin acción.',
  CREDENCIALES_INVALIDAS: 'Correo o contraseña incorrectos. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos.',
  DEMASIADAS_SOLICITUDES: 'Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.',
  CUENTA_DEMO_COMPARTIDA: 'Esta es una cuenta de demostración compartida: su contraseña no se puede cambiar.',
  CAMBIO_PASSWORD_REQUERIDO: 'Debes cambiar tu contraseña antes de continuar.',
  PASSWORD_CONTIENE_CORREO: 'La contraseña no puede contener tu correo.',
  ERROR_INTERNO: (_d, e) =>
    `Ocurrió un error inesperado. Intenta de nuevo; si continúa, avisa al administrador${e.requestId ? ` (código ${e.requestId})` : ''}.`,
  [SIN_RESPUESTA]: 'El servidor no respondió a tiempo. Si estabas guardando algo, revisa si se registró antes de repetirlo.',
  [SIN_CONEXION]: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
}

/** Código de la API de un error cualquiera (null si no es ErrorApi). */
export const codigoDeError = (error: unknown): string | null => (error instanceof ErrorApi ? error.codigo : null)

/**
 * Campos marcados por un 400 VALIDACION (`detalle.campos`), para mostrarlos junto a cada campo.
 * El OpenAPI no fija su forma: se acepta `{ campo: "mensaje" | ["mensaje"] }` o `[{ campo, mensaje }]`.
 */
export function camposConError(error: unknown): Record<string, string> {
  if (!(error instanceof ErrorApi) || error.codigo !== 'VALIDACION') return {}
  const campos = error.detalle?.campos
  const resultado: Record<string, string> = {}
  if (Array.isArray(campos)) {
    for (const item of campos) {
      if (item && typeof item === 'object' && 'campo' in item && typeof item.campo === 'string') {
        resultado[item.campo] = 'mensaje' in item && typeof item.mensaje === 'string' ? item.mensaje : 'Revisa este campo.'
      }
    }
  } else if (campos && typeof campos === 'object') {
    for (const [campo, valor] of Object.entries(campos)) {
      const mensaje = Array.isArray(valor) ? valor.find((v) => typeof v === 'string') : valor
      resultado[campo] = typeof mensaje === 'string' ? mensaje : 'Revisa este campo.'
    }
  }
  return resultado
}

/** Mensaje para mostrar al usuario a partir de cualquier error. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorApi) {
    const plantilla = MENSAJES[error.codigo]
    if (typeof plantilla === 'function') return plantilla(error.detalle ?? {}, error)
    if (plantilla) return plantilla
    return error.message || 'Ocurrió un error inesperado. Intenta de nuevo.'
  }
  return 'Ocurrió un error inesperado. Intenta de nuevo.'
}
