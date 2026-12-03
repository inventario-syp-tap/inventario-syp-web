// Periodos: cerrar un mes y reabrirlo con motivo. Solo se cierra un mes con el anterior cerrado y solo se reabre el
// último cerrado (UI-UX §5.9): se usa el PRIMER mes abierto del año en curso, y la prueba lo deja abierto, como estaba.
import { expect, hoyLima, nombrePeriodo, periodosDe, test } from './apoyo.ts'

test('cierra un mes abierto y lo reabre con motivo', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const anio = Number(hoyLima().slice(0, 4))
  const mes = (await periodosDe(api, anio)).find((p) => p.estado === 'ABIERTO')
  expect(mes, `No hay meses abiertos en ${anio}: ejecuta \`pnpm run db:demo\` en la API.`).toBeDefined()
  const nombre = nombrePeriodo(anio, mes!.mes)

  await page.goto(`/inventario/periodos?anio=${anio}`)
  const tarjeta = page.getByRole('group', { name: nombre })

  // Cerrar
  await tarjeta.getByRole('button', { name: `Cerrar ${nombre}` }).click()
  const cierre = page.getByRole('alertdialog', { name: `Cerrar ${nombre}` })
  await expect(cierre).toBeVisible()
  await cierre.getByRole('button', { name: `Cerrar ${nombre}` }).click()
  await expect(cierre).toBeHidden()
  await expect(tarjeta.getByText(/Cerrado el \d{2}\/\d{2}\/\d{4}/)).toBeVisible()
  expect((await periodosDe(api, anio)).find((p) => p.mes === mes!.mes)?.estado).toBe('CERRADO')

  // Reabrir: el motivo es obligatorio.
  await tarjeta.getByRole('button', { name: `Reabrir ${nombre}` }).click()
  const reapertura = page.getByRole('dialog', { name: `Reabrir ${nombre}` })
  await reapertura.getByRole('button', { name: 'Reabrir' }).click()
  await expect(reapertura.getByLabel('Motivo')).toHaveAttribute('aria-invalid', 'true')
  await reapertura.getByLabel('Motivo').fill('Prueba E2E: reapertura para verificar el flujo de cierre')
  await reapertura.getByRole('button', { name: 'Reabrir' }).click()
  await expect(page.getByText(`${nombre} reabierto`)).toBeVisible()
  await expect(tarjeta.getByRole('button', { name: `Cerrar ${nombre}` })).toBeVisible()
  expect((await periodosDe(api, anio)).find((p) => p.mes === mes!.mes)?.estado).toBe('ABIERTO')
})
