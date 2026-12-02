import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PaginaParidad } from './pagina-paridad'
import { camposPresentes, describirCampo, opcionesDeParidad } from './utilidades'
import { solicitar } from '@/api/cliente'
import { verificarParidad, type Paridad } from '@/api/importacion'
import { ErrorApi } from '@/lib/errores'
import { reiniciarSesionParaPruebas } from '@/lib/sesion'
import { crearApiFalsa, renderizarEnRuta } from '@/pruebas/api-falsa'

vi.mock('@/api/cliente', () => ({ solicitar: vi.fn() }))
vi.mock('@/api/importacion', () => ({ verificarParidad: vi.fn() }))
const paridadSimulada = vi.mocked(verificarParidad)

const api = crearApiFalsa()

// Solo datos ficticios (D-*): los códigos y cifras reales vienen de la API y nunca se escriben aquí.
const valor = (campo: string, excel: string, sistema = excel, diferencia = '0') =>
  ({ campo, excel, sistema, diferencia, coincide: diferencia === '0' })

const camino = (comparados: number, diferencias = 0) => ({ comparados, diferencias })

function paridadDemo(cambios: Partial<Paridad> = {}): Paridad {
  return {
    filas: [],
    asientos: [{ anio: 2024, asientos: { guardado: camino(24), motor: camino(24) } }],
    maxima: { guardado: '0', motor: '0' },
    alertas: {},
    detalle: [],
    totalDiferencias: 1,
    mensual: [
      {
        anio: 2024, mes: 1, productoCodigo: 'D-PRODUCTO-1',
        valores: [valor('si_cantidad', '10'), valor('compras_cantidad', '5.5'), valor('si_costo', '1000'), valor('costo_ventas', '200')],
      },
      {
        anio: 2024, mes: 2, productoCodigo: 'D-PRODUCTO-1',
        valores: [valor('si_cantidad', '15.5'), valor('compras_cantidad', '2', '2.25', '0.25'), valor('si_costo', '1500'), valor('costo_ventas', '0')],
      },
      { anio: 2025, mes: 1, productoCodigo: 'D-PRODUCTO-2', valores: [valor('si_cantidad', '1')] },
    ],
    libro121: {
      diferenciasConocidas: [
        {
          anio: 2024, mes: 1, productoCodigo: 'D-PRODUCTO-1', linea: '0', referencia: '', campo: 'unidad_medida_t6',
          valorLibro: 'TN', valorSistema: 'TNE', motivo: 'Código de unidad de la Tabla 6 de SUNAT', decision: 'D-04', vigente: true,
        },
        {
          anio: 2024, mes: 2, productoCodigo: 'D-PRODUCTO-1', linea: '3', referencia: '', campo: 'cantidad',
          valorLibro: '1.0', valorSistema: '1.0000', motivo: 'Decimales del libro demo', decision: 'D-99', vigente: false,
        },
      ],
      nuevas: 0,
      resueltas: 1,
    },
    ...cambios,
  }
}

beforeEach(() => {
  vi.mocked(solicitar).mockImplementation(api.solicitar)
  api.en('GET', '/salud', { estado: 'ok', version: '0.1.0', hora: '2026-03-25T12:00:00.000Z', demo: false })
  paridadSimulada.mockResolvedValue(paridadDemo())
})

afterEach(() => {
  api.reiniciar()
  reiniciarSesionParaPruebas()
  vi.clearAllMocks()
})

const abrir = (ruta = '/inventario/paridad') => renderizarEnRuta(<PaginaParidad />, { ruta, patron: '/inventario/paridad', roles: ['inventario:ADMIN'] })

async function verificar() {
  await userEvent.click(await screen.findByRole('button', { name: 'Verificar paridad' }))
}

describe('Paridad con Excel', () => {
  it('no consulta sola (tarda minutos): espera «Verificar paridad»', async () => {
    abrir()
    expect(await screen.findByText(/Pulsa «Verificar paridad» para comparar/)).toBeInTheDocument()
    expect(paridadSimulada).not.toHaveBeenCalled()
  })

  it('por año y producto: meses con Excel frente al sistema, ✓ por celda y el detalle de lo que no coincide', async () => {
    abrir()
    await verificar()
    expect(await screen.findByText('2024 · D-PRODUCTO-1: 1 de 8 valores no coinciden con el Excel')).toBeInTheDocument()
    // El final también se anuncia (el resultado aparece fuera de la región viva).
    expect(screen.getByText('Terminó la verificación de paridad: 1 diferencia en total.')).toBeInTheDocument()
    const tn = screen.getByRole('table', { name: /Cantidades en TN de D-PRODUCTO-1, 2024/ })
    expect(within(tn).getByRole('columnheader', { name: 'SALDO INICIAL (TN)' })).toBeInTheDocument()
    const enero = within(tn).getByRole('row', { name: /^Enero/ })
    expect(within(enero).getByText('10.0000')).toBeInTheDocument()
    expect(within(enero).getAllByText('(coincide con el Excel)')).toHaveLength(2)
    const febrero = within(tn).getByRole('row', { name: /^Febrero/ })
    expect(within(febrero).getByText('No coincide')).toBeInTheDocument()
    expect(within(febrero).getByText('2.0000')).toBeInTheDocument()
    expect(within(febrero).getByText('2.2500')).toBeInTheDocument()
    const soles = screen.getByRole('table', { name: /Importes en S\/ de D-PRODUCTO-1, 2024/ })
    expect(within(soles).getByRole('columnheader', { name: 'COSTO DE VENTAS (S/)' })).toBeInTheDocument()
    expect(within(soles).getAllByText('1,000.00')).toHaveLength(1)
  })

  it('asientos del año y diferencias conocidas del libro 12.1 con motivo y decisión', async () => {
    abrir()
    await verificar()
    expect(await screen.findByText(/24 importes comparados · 0 con diferencia en la base y 0 al recalcular/)).toBeInTheDocument()
    const libro = screen.getByRole('table', { name: /Diferencias conocidas del libro 12\.1/ })
    const unidad = within(libro).getByRole('row', { name: /unidad_medida_t6/ })
    expect(unidad).toHaveTextContent('Cabecera')
    expect(unidad).toHaveTextContent('TNE')
    expect(unidad).toHaveTextContent('Código de unidad de la Tabla 6 de SUNAT')
    expect(unidad).toHaveTextContent('D-04')
    expect(unidad).toHaveTextContent('Explicada')
    expect(within(libro).getByRole('row', { name: /Decimales del libro demo/ })).toHaveTextContent('Ya no aparece: revisar')
  })

  it('cambiar el año y el producto filtra el detalle (y queda en la URL)', async () => {
    const { router } = abrir()
    await verificar()
    await screen.findByText(/2024 · D-PRODUCTO-1/)
    await userEvent.selectOptions(screen.getByLabelText('Año'), '2025')
    await userEvent.selectOptions(screen.getByLabelText('Producto'), 'D-PRODUCTO-2')
    expect(await screen.findByText('2025 · D-PRODUCTO-2: el valor coincide con el Excel')).toBeInTheDocument()
    expect(screen.getByText('Sin diferencias conocidas para este año y producto.')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.search).toBe('?anio=2025&producto=D-PRODUCTO-2'))
  })

  it('409 NO_DISPONIBLE_EN_DEMO: aviso claro en lugar de las tablas', async () => {
    paridadSimulada.mockRejectedValue(new ErrorApi(409, 'NO_DISPONIBLE_EN_DEMO', 'x'))
    abrir()
    await verificar()
    expect(await screen.findByText('No disponible en la base de demostración')).toBeInTheDocument()
    expect(screen.getByText(/no hay Excel de referencia/)).toBeInTheDocument()
  })

  it('con la API en modo demostración (/salud demo: true) avisa desde el inicio y no ofrece el botón', async () => {
    api.en('GET', '/salud', { estado: 'ok', version: '0.1.0', hora: '2026-03-25T12:00:00.000Z', demo: true })
    abrir()
    expect(await screen.findByText('No disponible en la base de demostración')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Verificar paridad' })).not.toBeInTheDocument()
  })

  it('otro error: mensaje y Reintentar', async () => {
    paridadSimulada.mockRejectedValueOnce(new ErrorApi(500, 'ERROR_INTERNO', '', undefined, 'abc-123'))
    abrir()
    await verificar()
    expect(await screen.findByText(/Ocurrió un error inesperado.*código abc-123/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText(/2024 · D-PRODUCTO-1/)).toBeInTheDocument()
  })
})

describe('utilidades de paridad', () => {
  it('años y productos presentes; campos en el orden del Excel y los desconocidos al final', () => {
    expect(opcionesDeParidad(paridadDemo())).toEqual({ anios: [2024, 2025], productos: ['D-PRODUCTO-1', 'D-PRODUCTO-2'] })
    const campos = camposPresentes([{ anio: 2024, mes: 1, productoCodigo: 'X', valores: [valor('otro_costo', '1'), valor('sf_cantidad', '1'), valor('si_cantidad', '1')] }])
    expect(campos.map((c) => c.campo)).toEqual(['si_cantidad', 'sf_cantidad', 'otro_costo'])
    expect(describirCampo('otro_costo')).toEqual({ campo: 'otro_costo', titulo: 'OTRO_COSTO', unidad: 'S/' })
  })
})
