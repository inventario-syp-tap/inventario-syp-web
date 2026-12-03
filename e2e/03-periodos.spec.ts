// Periodos: cerrar un mes y reabrirlo con motivo. Solo se cierra un mes con el anterior cerrado y solo se reabre el
// último cerrado (UI-UX §5.9): se usa el PRIMER mes abierto del año en curso, y la prueba lo deja abierto, como estaba.
import { expect, hoyLima, nombrePeriodo, periodosDe, test } from './apoyo.ts'

// Nombres accesibles reales (árbol de accesibilidad de la pantalla):
//   tarjeta  → group "Marzo 2026" (a la vista solo "Marzo"; el año va para lectores de pantalla)
//   botones  → "Cerrar mes de Marzo 2026" (texto visible «Cerrar mes», WCAG 2.5.3) y "Reabrir Marzo 2026"
//              (texto visible «Reabrir»)
//   diálogos → alertdialog "Cerrar Marzo 2026" con el botón "Cerrar Marzo 2026"; dialog "Reabrir Marzo 2026" con
//              el campo "Motivo" y el botón "Reabrir"

test('cierra un mes abierto y lo reabre con motivo', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const anio = Number(hoyLima().slice(0, 4))
  const mes = (await periodosDe(api, anio)).find((p) => p.estado === 'ABIERTO')
  expect(mes, `No hay meses abiertos en ${anio}: ejecuta \`pnpm run db:demo\` en la API.`).toBeDefined()
  const nombre = nombrePeriodo(anio, mes!.mes)

  await page.goto(`/inventario/periodos?anio=${anio}`)
  const tarjeta = page.getByRole('group', { name: nombre, exact: true })

  // Cerrar
  await tarjeta.getByRole('button', { name: `Cerrar mes de ${nombre}`, exact: true }).click()
  const cierre = page.getByRole('alertdialog', { name: `Cerrar ${nombre}`, exact: true })
  await expect(cierre).toBeVisible()
  await cierre.getByRole('button', { name: `Cerrar ${nombre}`, exact: true }).click()
  await expect(cierre).toBeHidden()
  await expect(tarjeta.getByText(/Cerrado el \d{2}\/\d{2}\/\d{4}/)).toBeVisible()
  expect((await periodosDe(api, anio)).find((p) => p.mes === mes!.mes)?.estado).toBe('CERRADO')

  // Reabrir: el motivo es obligatorio.
  await tarjeta.getByRole('button', { name: `Reabrir ${nombre}`, exact: true }).click()
  const reapertura = page.getByRole('dialog', { name: `Reabrir ${nombre}`, exact: true })
  await reapertura.getByRole('button', { name: 'Reabrir', exact: true }).click()
  await expect(reapertura.getByLabel('Motivo', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  await reapertura.getByLabel('Motivo', { exact: true }).fill('Prueba E2E: reapertura para verificar el flujo de cierre')
  await reapertura.getByRole('button', { name: 'Reabrir', exact: true }).click()
  await expect(page.getByText(`${nombre} reabierto`, { exact: true })).toBeVisible()
  await expect(tarjeta.getByRole('button', { name: `Cerrar mes de ${nombre}`, exact: true })).toBeVisible()
  expect((await periodosDe(api, anio)).find((p) => p.mes === mes!.mes)?.estado).toBe('ABIERTO')
})
