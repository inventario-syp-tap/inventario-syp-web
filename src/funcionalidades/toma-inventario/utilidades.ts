// Utilidades de la toma de inventario sin componentes: pasos del asistente y textos de las acciones.
// (Desde el S12, «Volver a calcular» usa POST /tomas-inventario/:id/recalcular sobre la misma toma.)

export const PASOS = ['Fecha y responsable', 'Cantidades contadas', 'Diferencias', 'Acciones y cierre'] as const

export const TEXTO_ACCION = { MERMA: 'Merma (13)', AJUSTE: 'Ajuste (28)', NINGUNA: 'Ninguna' } as const
