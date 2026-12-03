// Operaciones: registrar una compra y una venta, y una venta que dejaría stock negativo (se CANCELA: no se guarda).
// Las tres usan la fecha de hoy (la que propone el formulario): la compra deja stock para la venta normal.
import type { Page } from '@playwright/test'
import {
  comprobantesConNumero, expect, hoyLima, literal, numeroUnico, periodosDe, primerProducto, primerTercero, test,
  type Producto, type Tercero,
} from './apoyo.ts'

test.describe.configure({ mode: 'serial' })

let producto: Producto
let proveedor: Tercero
let cliente: Tercero

test.beforeAll(async ({ sesion }) => {
  const { api } = await sesion('contadora')
  const hoy = hoyLima()
  const mes = (await periodosDe(api, Number(hoy.slice(0, 4)))).find((p) => p.mes === Number(hoy.slice(5, 7)))
  expect(mes?.estado, `El mes de hoy (${hoy.slice(0, 7)}) está cerrado en la base demo: ejecuta \`pnpm run db:demo\`.`)
    .not.toBe('CERRADO')
  producto = await primerProducto(api)
  proveedor = await primerTercero(api, 'PROVEEDOR')
  cliente = await primerTercero(api, 'CLIENTE')
})

async function elegirTercero(page: Page, rol: 'Proveedor' | 'Cliente', tercero: Tercero) {
  await page.getByRole('combobox', { name: rol, exact: true }).click()
  await page.getByPlaceholder('RUC, DNI o razón social…', { exact: true }).fill(tercero.razonSocial)
  await page.getByRole('option', { name: literal(tercero.razonSocial) }).first().click()
}

async function llenarCabecera(page: Page, numero: string) {
  await page.getByLabel('Serie', { exact: true }).fill('F001')
  await page.getByLabel('Número', { exact: true }).fill(numero)
  const establecimiento = page.getByLabel('Establecimiento', { exact: true })
  if ((await establecimiento.inputValue()) === '') await establecimiento.selectOption({ index: 1 })
}

async function llenarLinea(page: Page, { cantidad, precio, etiquetaPrecio }: { cantidad: string; precio: string; etiquetaPrecio: string }) {
  await page.getByLabel('Producto de la línea 1', { exact: true }).selectOption({ label: `${producto.codigo} · ${producto.descripcion}` })
  await page.getByLabel('Descripción de la línea 1', { exact: true }).fill('Prueba E2E')
  await page.getByLabel('Cantidad en TN de la línea 1', { exact: true }).fill(cantidad)
  await page.getByLabel(`${etiquetaPrecio}, línea 1`, { exact: true }).fill(precio)
}

test('registra una compra y abre su detalle', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const numero = numeroUnico(1)
  await page.goto('/inventario/compras/nueva')
  await elegirTercero(page, 'Proveedor', proveedor)
  await llenarCabecera(page, numero)
  await llenarLinea(page, { cantidad: '10', precio: '1000', etiquetaPrecio: 'Costo S/ x TN (sin IGV)' })
  await expect(page.getByText(/Total 10\.0000 TN · S\/ 10,000\.00/)).toBeVisible()

  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText(/Compra F001-\d+ registrada/)).toBeVisible()
  await expect(page).toHaveURL(/\/inventario\/comprobantes\/[^/]+$/)
  expect(await comprobantesConNumero(api, numero)).toHaveLength(1)
})

test('registra una venta con el stock disponible a la vista', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const numero = numeroUnico(2)
  await page.goto('/inventario/ventas/nueva')
  await elegirTercero(page, 'Cliente', cliente)
  await llenarCabecera(page, numero)
  await llenarLinea(page, { cantidad: '1', precio: '1500', etiquetaPrecio: 'Valor de venta S/ x TN (sin IGV)' })
  await expect(page.getByText(/Disponible al \d{2}\/\d{2}\/\d{4}: /)).toBeVisible()
  await expect(page.getByText(/Queda en negativo/)).toHaveCount(0)

  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText(/Venta F001-\d+ registrada/)).toBeVisible()
  await expect(page).toHaveURL(/\/inventario\/comprobantes\/[^/]+$/)
  expect(await comprobantesConNumero(api, numero)).toHaveLength(1)
})

test('una venta que deja stock negativo avisa «Queda en negativo», pide confirmar y al cancelar no se guarda', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const numero = numeroUnico(3)
  await page.goto('/inventario/ventas/nueva')
  await elegirTercero(page, 'Cliente', cliente)
  await llenarCabecera(page, numero)
  await llenarLinea(page, { cantidad: '99999', precio: '1500', etiquetaPrecio: 'Valor de venta S/ x TN (sin IGV)' })
  await expect(page.getByText(/Queda en negativo \(-[\d,]+\.\d{4} TN\)/)).toBeVisible()

  const [respuesta] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/comprobantes/ventas') && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Guardar', exact: true }).click(),
  ])
  expect(respuesta.status()).toBe(409)
  const dialogo = page.getByRole('alertdialog', { name: 'El stock quedará en negativo', exact: true })
  await expect(dialogo).toBeVisible()
  await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialogo).toBeHidden()

  // Sigue en el formulario y la API no registró nada con ese número.
  await expect(page).toHaveURL(/\/inventario\/ventas\/nueva$/)
  expect(await comprobantesConNumero(api, numero)).toHaveLength(0)
})
