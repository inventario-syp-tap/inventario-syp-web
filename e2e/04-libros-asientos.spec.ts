// Libro 12.1 en PDF y exportación del asiento a WinConta de un mes cerrado.
import { readFile } from 'node:fs/promises'
import type { Download } from '@playwright/test'
import { expect, hoyLima, nombrePeriodo, test, type ApiE2e } from './apoyo.ts'

type PeriodoConVentas = { anio: number; mes: number; estado: string; ventasTn: string }

async function primerosBytes(descarga: Download, cantidad: number): Promise<string> {
  const ruta = await descarga.path()
  return (await readFile(ruta)).subarray(0, cantidad).toString('latin1')
}

const conVentas = (p: PeriodoConVentas) => !/^0*(\.0*)?$/.test(p.ventasTn.replace('-', ''))

async function mesesDe(api: ApiE2e, anio: number) {
  return (await api.get<{ meses: PeriodoConVentas[] }>(`/periodos?anio=${anio}`)).meses
}

test('descarga el PDF del libro 12.1 del mes en curso', async ({ sesion }) => {
  const { page } = await sesion('contadora')
  const hoy = hoyLima()
  const anio = Number(hoy.slice(0, 4))
  const mes = Number(hoy.slice(5, 7))
  await page.goto(`/inventario/libros/12-1?anio=${anio}&mes=${mes}`)

  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `Descargar PDF del libro 12.1 de ${nombrePeriodo(anio, mes)}`, exact: true }).click(),
  ])
  expect(descarga.suggestedFilename()).toMatch(/\.pdf$/)
  expect(await primerosBytes(descarga, 5)).toBe('%PDF-')
})

test('exporta a WinConta el asiento de costo de ventas de un mes cerrado', async ({ sesion }) => {
  const { page, api } = await sesion('contadora')
  const anioActual = Number(hoyLima().slice(0, 4))

  // Un mes cerrado con ventas (este año o el anterior). Si no hay, se cierra por la API el primer mes abierto de este
  // año (solo ese se puede cerrar) si tiene ventas, y al final se reabre: la base queda como estaba (salvo el
  // historial de exportaciones).
  let elegido: PeriodoConVentas | undefined
  for (const anio of [anioActual, anioActual - 1]) {
    elegido ??= (await mesesDe(api, anio)).findLast((p) => p.estado === 'CERRADO' && conVentas(p))
  }
  let cerradoPorLaPrueba = false
  if (!elegido) {
    const primerAbierto = (await mesesDe(api, anioActual)).find((p) => p.estado === 'ABIERTO')
    elegido = primerAbierto && conVentas(primerAbierto) ? primerAbierto : undefined
    expect(elegido, 'No hay un mes cerrado con ventas: corre antes 02-operaciones o ejecuta `pnpm run db:demo`.').toBeDefined()
    await api.post(`/periodos/${elegido!.anio}/${elegido!.mes}/cerrar`)
    cerradoPorLaPrueba = true
  }
  const { anio, mes } = elegido!
  const periodo = nombrePeriodo(anio, mes)

  try {
    await page.goto(`/inventario/asientos?anio=${anio}&mes=${mes}`)
    await page.getByRole('button', { name: `Exportar a WinConta el asiento de costo de ventas de ${periodo}`, exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: new RegExp(`^Exportar a WinConta · .* · ${periodo}$`) })
    await dialogo.getByLabel('N.° de asiento', { exact: true }).fill('0001')
    await dialogo.getByLabel('Tipo de cambio', { exact: true }).fill('3.750')
    const [descarga] = await Promise.all([
      page.waitForEvent('download'),
      dialogo.getByRole('button', { name: 'Exportar y descargar', exact: true }).click(),
    ])
    expect(descarga.suggestedFilename()).toMatch(/\.xlsx$/)
    expect(await primerosBytes(descarga, 2)).toBe('PK') // un .xlsx es un ZIP
    await expect(dialogo).toBeHidden()
  } finally {
    if (cerradoPorLaPrueba) {
      await api.post(`/periodos/${anio}/${mes}/reabrir`, { motivo: 'Prueba E2E: se reabre el mes cerrado para exportar el asiento' })
    }
  }
})
