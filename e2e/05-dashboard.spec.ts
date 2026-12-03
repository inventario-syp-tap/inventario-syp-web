// Dashboard: la alerta de stock negativo lleva al Kardex con la fila del comprobante resaltada.
import { expect, hoyLima, literal, numeroUnico, primerProducto, primerTercero, test, type ApiE2e } from './apoyo.ts'

type Alerta = { tipo: string; mensaje: string; comprobanteId: string | null }

async function alertasStockNegativo(api: ApiE2e, anio: number, mes: number) {
  const { alertas } = await api.get<{ alertas: Alerta[] }>(`/dashboard?anio=${anio}&mes=${mes}`)
  return alertas.filter((a) => a.tipo === 'STOCK_NEGATIVO' && a.comprobanteId)
}

test('la alerta de stock negativo abre el Kardex con la fila resaltada', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const hoy = hoyLima()
  const anio = Number(hoy.slice(0, 4))
  const mes = Number(hoy.slice(5, 7))

  // Si la base demo no trae ninguna, se crea una venta confirmada que deja el stock en negativo (por la API: la
  // prueba de la pantalla de venta con stock negativo es la de 02-operaciones, que la cancela).
  let alertas = await alertasStockNegativo(api, anio, mes)
  if (alertas.length === 0) {
    const producto = await primerProducto(api)
    const cliente = await primerTercero(api, 'CLIENTE')
    const [establecimiento] = (await api.get<Array<{ id: number; activo: boolean }>>('/establecimientos')).filter((e) => e.activo)
    await api.post('/comprobantes/ventas', {
      fecha: hoy, establecimientoId: establecimiento!.id, serie: 'F001', numero: numeroUnico(5), terceroId: cliente.id,
      tipoComprobante: '01', tipoOperacion: '01', moneda: 'PEN', confirmarStockNegativo: true,
      lineas: [{ productoId: producto.id, descripcion: 'Prueba E2E: stock negativo', cantidad: '99999', valorVentaUnitario: '1500' }],
    })
    alertas = await alertasStockNegativo(api, anio, mes)
  }
  const alerta = alertas[0]
  expect(alerta, 'La API no generó la alerta STOCK_NEGATIVO').toBeDefined()

  await page.goto(`/inventario?anio=${anio}&mes=${mes}`)
  await page.getByRole('link', { name: literal(`Ver en el kardex: ${alerta!.mensaje}`) }).first().click()

  await expect(page).toHaveURL(new RegExp(`/inventario/kardex\\?.*#comprobante-${alerta!.comprobanteId}`))
  const fila = page.locator('tr[aria-current="true"]')
  await expect(fila).toHaveCount(1)
  await expect(fila).toBeVisible()
  await expect(fila).toBeFocused()
})
