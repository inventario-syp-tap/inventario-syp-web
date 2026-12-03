// Permisos por rol: CONSULTA no ve acciones de escritura; ADMIN ve Auditoría y Respaldo.
import { expect, hoyLima, test } from './apoyo.ts'

test('consulta.demo no ve botones ni enlaces de escritura', async ({ sesion }) => {
  const { page } = await sesion('consulta')
  const anio = hoyLima().slice(0, 4)

  await page.goto('/inventario')
  const menu = page.getByRole('navigation', { name: 'Secciones del módulo', exact: true })
  await expect(menu.getByRole('link', { name: 'Kardex', exact: true })).toBeVisible()
  for (const pagina of ['Compra', 'Venta', 'Merma', 'Ajuste', 'Excel contadora', 'Usuarios', 'Auditoría', 'Respaldo']) {
    await expect(menu.getByRole('link', { name: pagina, exact: true })).toHaveCount(0)
  }

  await page.goto(`/inventario/periodos?anio=${anio}`)
  await expect(page.getByRole('group').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /^(Cerrar|Reabrir) / })).toHaveCount(0)

  await page.goto(`/inventario/asientos?anio=${anio}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Exportar a WinConta/ })).toHaveCount(0)

  await page.goto('/inventario/toma-inventario')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /Nueva toma/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Nueva toma/ })).toHaveCount(0)

  // Escribir la dirección a mano tampoco sirve: vuelve al inicio con el aviso.
  await page.goto('/inventario/compras/nueva')
  await expect(page).toHaveURL(/\/inventario$/)
  await expect(page.getByText('No tienes permiso para ver esa página', { exact: true })).toBeVisible()
})

test('admin.demo ve Auditoría y Respaldo y puede abrirlas', async ({ sesion }) => {
  const { page } = await sesion('admin')
  await page.goto('/inventario')
  const menu = page.getByRole('navigation', { name: 'Secciones del módulo', exact: true })

  await menu.getByRole('link', { name: 'Auditoría', exact: true }).click()
  await expect(page).toHaveURL(/\/inventario\/auditoria/)
  await expect(page.getByRole('heading', { level: 1, name: 'Auditoría', exact: true })).toBeVisible()

  await menu.getByRole('link', { name: 'Respaldo', exact: true }).click()
  await expect(page).toHaveURL(/\/inventario\/respaldo/)
  await expect(page.getByRole('heading', { level: 1, name: 'Respaldo', exact: true })).toBeVisible()
})
