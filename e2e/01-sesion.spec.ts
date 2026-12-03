// Sesión: login de la contadora con la marca de demostración y el aviso de cuenta demo compartida.
import { randomBytes } from 'node:crypto'
import { expect, ingresarPorPantalla, passwordDe, test } from './apoyo.ts'

const ETIQUETA_DEMO = 'DEMOSTRACIÓN · datos ficticios'

test.describe('Sesión con cuentas demo', () => {
  test('la contadora ingresa y la etiqueta DEMOSTRACIÓN se ve en el login y en la barra superior', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByText(ETIQUETA_DEMO, { exact: true })).toBeVisible()

    await ingresarPorPantalla(page, 'contadora')
    await expect(page.getByRole('button', { name: /^Menú de usuario: / })).toBeVisible()
    await expect(page.getByText(ETIQUETA_DEMO, { exact: true })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Secciones del módulo', exact: true })).toBeVisible()
  })

  test('cambiar la contraseña de una cuenta demo muestra CUENTA_DEMO_COMPARTIDA y la sesión sigue abierta', async ({ sesion }) => {
    const { page } = await sesion('contadora')
    await page.goto('/inventario')
    await page.getByRole('button', { name: /^Menú de usuario: / }).click()
    await page.getByRole('menuitem', { name: 'Cambiar contraseña', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Cambiar contraseña', exact: true })).toBeVisible()

    // Contraseña nueva al azar, solo en memoria: la API demo la rechaza y no llega a guardarse.
    const nueva = `E2e-${randomBytes(12).toString('hex')}`
    await page.getByLabel('Contraseña actual', { exact: true }).fill(passwordDe('contadora'))
    await page.getByLabel('Contraseña nueva', { exact: true }).fill(nueva)
    await page.getByLabel('Repite la contraseña nueva', { exact: true }).fill(nueva)
    const [respuesta] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/auth/cambiar-password')),
      page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click(),
    ])
    expect(respuesta.status()).toBe(403)
    const aviso = 'Esta es una cuenta de demostración compartida: su contraseña no se puede cambiar.'
    await expect(page.getByRole('alert').filter({ hasText: aviso })).toHaveText(aviso)

    // No cierra la sesión: «Volver» lleva al inicio del módulo.
    await page.getByRole('link', { name: 'Volver', exact: true }).click()
    await expect(page).toHaveURL(/\/inventario$/)
    await expect(page.getByRole('button', { name: /^Menú de usuario: / })).toBeVisible()
  })
})
