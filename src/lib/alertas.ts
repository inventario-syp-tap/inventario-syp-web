// Textos de las alertas del kardex y del dashboard (docs/UI-UX.md §4 y §5.2): los usa IconoAlerta y los resúmenes en texto.
export const TEXTO_ALERTA: Record<string, string> = {
  STOCK_NEGATIVO: 'Stock negativo',
  FECHA_FUERA_DE_ORDEN: 'Fecha anterior al movimiento previo',
  SALDO_CERO_CON_COSTO: 'Saldo cero con costo',
  SI_DESACTUALIZADO: 'Saldo inicial desactualizado',
  LIBRO_PENDIENTE_IMPRESION: 'Libro 12.1 pendiente de impresión',
  // S12: alertas del dashboard
  LIBRO_DESACTUALIZADO: 'Libro 12.1 desactualizado',
  ASIENTO_NO_EXPORTADO: 'Asiento sin exportar',
  ASIENTO_DESACTUALIZADO: 'Asiento desactualizado',
  MES_ANTERIOR_ABIERTO: 'Mes anterior abierto',
  TOMA_INVENTARIO_PENDIENTE: 'Toma de inventario pendiente',
}

/** Texto de una alerta (para listas y lectores de pantalla); un código desconocido se muestra tal cual. */
export const textoAlerta = (codigo: string) => TEXTO_ALERTA[codigo] ?? codigo
