import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PaginaInicio } from './pagina-inicio'
import { periodoDeUrl, rutaDeAlerta } from './utilidades'
import { solicitar } from '@/api/cliente'
import type { AlertaDashboard, Dashboard } from '@/api/dashboard'
import { ErrorApi } from '@/lib/errores'
import { reiniciarSesionParaPruebas } from '@/lib/sesion'
import { crearApiFalsa, renderizarEnRuta } from '@/pruebas/api-falsa'
import { toneladasDemo } from '@/pruebas/libros-demo'

vi.mock('@/api/cliente', () => ({ solicitar: vi.fn() }))
vi.mock('@/lib/formato', async (original) => ({ ...(await original<typeof import('@/lib/formato')>()), hoyIso: () => '2026-03-25' }))
// recharts no se dibuja en jsdom: el gráfico diferido se reemplaza por una figura simple.
vi.mock('./grafico-toneladas', () => ({
  GraficoToneladas: ({ anio }: { anio: number }) => <figure aria-label={`Gráfico de toneladas ${anio}`} />,
}))

const api = crearApiFalsa()

// Solo datos de demostración (docs/UI-UX.md §10).
const cc = (cantidad: string, costo: string) => ({ cantidad, costo })

const alerta = (datos: Partial<AlertaDashboard> = {}): AlertaDashboard => ({
  tipo: 'LIBRO_PENDIENTE_IMPRESION', mensaje: 'El libro 12.1 de febrero de 2026 aún no se imprime.', anio: 2026, mes: 2,
  productoId: null, productoCodigo: null, comprobanteId: null, documento: null, enlace: '/libros/12-1?anio=2026&mes=2',
  ...datos,
})

function dashboardDemo(datos: Partial<Dashboard> = {}): Dashboard {
  return {
    anio: 2026, mes: 3, periodo: '2026-03', estadoMes: 'ABIERTO',
    stock: [
      {
        productoId: 1, productoCodigo: 'FIERRO', descripcion: 'CHATARRA DE FIERRO DEMO', cantidad: '120.5000',
        costoTotal: '7230.0000000000', costoUnitario: '60.0000000000', compras: cc('100.0000', '6000.0000000000'),
        ventas: cc('90.0000', '5400.0000000000'),
      },
      {
        productoId: 2, productoCodigo: 'INOXIDABLE', descripcion: 'CHATARRA INOXIDABLE DEMO', cantidad: '45.2500',
        costoTotal: '72400.0000000000', costoUnitario: '1600.0000000000', compras: cc('0.0000', '0'), ventas: cc('0.0000', '0'),
      },
    ],
    stockTotal: cc('165.7500', '79630.0000000000'),
    comprasMes: cc('100.0000', '6000.0000000000'),
    ventasMes: cc('90.0000', '5400.0000000000'),
    alertas: [
      alerta(),
      alerta({
        tipo: 'STOCK_NEGATIVO', mensaje: 'El saldo de FIERRO queda negativo (-2.5000 TN).', productoId: 1, productoCodigo: 'FIERRO',
        mes: 3, comprobanteId: 'comp-2', documento: '01-E001-46', enlace: '/kardex?productoId=1&anio=2026&mes=3',
      }),
    ],
    totales: { LIBRO_PENDIENTE_IMPRESION: 1, STOCK_NEGATIVO: 1 },
    tomaInventario: { registrada: false, ultima: null, recordarDesdeMes: 11 },
    ...datos,
  }
}

beforeEach(() => {
  vi.mocked(solicitar).mockImplementation(api.solicitar)
  api.en('GET', '/dashboard', dashboardDemo())
  api.en('GET', '/reportes/toneladas', toneladasDemo())
})

afterEach(() => {
  api.reiniciar()
  reiniciarSesionParaPruebas()
  vi.clearAllMocks()
})

const abrir = (roles: string[] = ['inventario:CONTADOR'], ruta = '/inventario') =>
  renderizarEnRuta(<PaginaInicio />, { ruta, patron: '/inventario', roles })

describe('Dashboard (Inicio)', () => {
  it('consulta el mes en curso y muestra una tarjeta por producto con TN, S/, costo promedio y el mes', async () => {
    abrir()
    const fierro = (await screen.findByRole('heading', { name: 'FIERRO' })).closest('article') as HTMLElement
    expect(api.hechas('GET', '/dashboard')[0].ruta).toBe('/dashboard?anio=2026&mes=3')
    expect(within(fierro).getByText('CHATARRA DE FIERRO DEMO')).toBeInTheDocument()
    expect(within(fierro).getByText('Stock').nextElementSibling).toHaveTextContent('120.5000 TN')
    expect(within(fierro).getByText('Valor').nextElementSibling).toHaveTextContent('S/ 7,230.00')
    expect(within(fierro).getByText('Costo promedio').nextElementSibling).toHaveTextContent('S/ 60.00 /TN')
    expect(within(fierro).getByText('Compras del mes').nextElementSibling).toHaveTextContent('100.0000 TN·S/ 6,000.00')
    expect(within(fierro).getByText('Ventas del mes').nextElementSibling).toHaveTextContent('90.0000 TN·costo S/ 5,400.00')
    expect(screen.getByRole('heading', { name: 'INOXIDABLE' })).toBeInTheDocument()
    expect(screen.getByText('Stock total').nextElementSibling).toHaveTextContent('165.7500 TN·S/ 79,630.00')
    expect(screen.getByText('Marzo 2026 ·')).toBeInTheDocument()
  })

  it('alertas con su mensaje y el acceso directo a la pantalla que las resuelve (bajo /inventario)', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: /^Alertas de 2026/ })).toHaveTextContent('(2)')
    expect(screen.getByRole('link', { name: /^Ir al libro 12\.1: El libro 12\.1 de febrero/ }))
      .toHaveAttribute('href', '/inventario/libros/12-1?anio=2026&mes=2')
    // El kardex lee ?producto= y resalta la fila del comprobante (#comprobante-<id>); se ve dónde está la alerta.
    expect(screen.getByRole('link', { name: /^Ver en el kardex: El saldo de FIERRO queda negativo.*\(FIERRO · 01-E001-46 · Marzo 2026\)$/ }))
      .toHaveAttribute('href', '/inventario/kardex?anio=2026&mes=3&producto=1#comprobante-comp-2')
    expect(screen.getByText('FIERRO · 01-E001-46 · Marzo 2026')).toBeInTheDocument()
    expect(screen.getByText('Stock negativo')).toBeInTheDocument()
  })

  it('sin alertas lo dice con ícono y texto', async () => {
    api.en('GET', '/dashboard', dashboardDemo({ alertas: [], totales: {} }))
    abrir()
    expect(await screen.findByText('Sin alertas en 2026: no hay nada pendiente.')).toBeInTheDocument()
  })

  it('vacío: sin productos con movimientos, CONTADOR ve «Registrar compra» y CONSULTA no', async () => {
    api.en('GET', '/dashboard', dashboardDemo({ stock: [] }))
    const { unmount } = abrir()
    expect(await screen.findByText('Aún no hay productos con movimientos hasta Marzo 2026.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar compra' })).toHaveAttribute('href', '/inventario/compras/nueva')
    unmount()
    abrir(['inventario:CONSULTA'])
    expect(await screen.findByText('Aún no hay productos con movimientos hasta Marzo 2026.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Registrar compra' })).not.toBeInTheDocument()
  })

  it('toma de inventario: sin toma en el año lo recuerda; A y C ven el enlace para registrarla', async () => {
    const { unmount } = abrir()
    expect(await screen.findByText(/Aún no hay toma de inventario en 2026\. Se recomienda hacerla desde noviembre\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar una toma' })).toHaveAttribute('href', '/inventario/toma-inventario/nueva')
    unmount()
    abrir(['inventario:ASISTENTE'])
    await screen.findByText(/Aún no hay toma de inventario en 2026/)
    expect(screen.queryByRole('link', { name: 'Registrar una toma' })).not.toBeInTheDocument()
  })

  it('toma de inventario registrada: enlaza a la última', async () => {
    api.en('GET', '/dashboard', dashboardDemo({
      tomaInventario: { registrada: true, ultima: { id: 'toma-1', fecha: '2026-03-31', estado: 'CERRADA' }, recordarDesdeMes: 11 },
    }))
    abrir()
    expect(await screen.findByText((_, elemento) => elemento?.tagName === 'P'
      && (elemento.textContent ?? '').startsWith('Última toma: 31/03/2026, cerrada.'))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver la toma' })).toHaveAttribute('href', '/inventario/toma-inventario/toma-1')
  })

  it('cambiar el mes en el selector consulta ese periodo', async () => {
    abrir()
    await screen.findByRole('heading', { name: 'FIERRO' })
    await userEvent.selectOptions(screen.getByLabelText('Mes'), '2')
    await waitFor(() => expect(api.hechas('GET', '/dashboard').map((l) => l.ruta)).toContain('/dashboard?anio=2026&mes=2'))
  })

  it('el gráfico de toneladas se carga diferido con el reporte del año', async () => {
    abrir()
    expect(await screen.findByRole('figure', { name: 'Gráfico de toneladas 2026' })).toBeInTheDocument()
    expect(api.hechas('GET', '/reportes/toneladas')[0].ruta).toBe('/reportes/toneladas?anio=2026')
  })

  it('error: mensaje en español y Reintentar', async () => {
    api.en('GET', '/dashboard', () => { throw new ErrorApi(429, 'DEMASIADAS_SOLICITUDES', 'x') })
    abrir()
    expect(await screen.findByText('Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.')).toBeInTheDocument()
    api.en('GET', '/dashboard', dashboardDemo())
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'FIERRO' })).toBeInTheDocument()
  })
})

describe('utilidades del dashboard', () => {
  it('periodoDeUrl: el de la URL, o el mes en curso (diciembre si el año ya pasó)', () => {
    expect(periodoDeUrl(new URLSearchParams('anio=2025&mes=7'))).toEqual({ anio: 2025, mes: 7 })
    expect(periodoDeUrl(new URLSearchParams(''))).toEqual({ anio: 2026, mes: 3 })
    expect(periodoDeUrl(new URLSearchParams('anio=2025'))).toEqual({ anio: 2025, mes: 12 })
    expect(periodoDeUrl(new URLSearchParams('anio=2026&mes=13'))).toEqual({ anio: 2026, mes: 3 })
  })

  it('rutaDeAlerta: solo rutas internas del módulo', () => {
    expect(rutaDeAlerta({ enlace: '/periodos?anio=2026' })).toBe('/inventario/periodos?anio=2026')
    expect(rutaDeAlerta({ enlace: '//sitio-externo.invalid/x' })).toBeNull()
    expect(rutaDeAlerta({ enlace: 'https://sitio-externo.invalid' })).toBeNull()
    expect(rutaDeAlerta({ enlace: '/\\sitio-externo.invalid' })).toBeNull()
  })

  it('rutaDeAlerta: el kardex abre el producto, año y mes de la alerta y resalta el comprobante', () => {
    const negativo = { anio: 2026, mes: 3, productoId: 7, comprobanteId: 'comp-9' }
    expect(rutaDeAlerta({ ...negativo, enlace: '/kardex?productoId=7&anio=2026&mes=3' }))
      .toBe('/inventario/kardex?anio=2026&mes=3&producto=7#comprobante-comp-9')
    // Si el enlace no trae el producto o el mes, se completan con los campos de la misma alerta.
    expect(rutaDeAlerta({ ...negativo, enlace: '/kardex?anio=2026' }))
      .toBe('/inventario/kardex?anio=2026&producto=7&mes=3#comprobante-comp-9')
    // Sin datos en la alerta no se inventa nada.
    expect(rutaDeAlerta({ enlace: '/kardex?anio=2026', productoId: null, mes: null, comprobanteId: null }))
      .toBe('/inventario/kardex?anio=2026')
  })

  it('rutaDeAlerta: libro 12.1 con productoId → producto; asientos, periodos, saldos y toma pasan tal cual', () => {
    expect(rutaDeAlerta({ enlace: '/libros/12-1?anio=2026&mes=2&productoId=3' })).toBe('/inventario/libros/12-1?anio=2026&mes=2&producto=3')
    expect(rutaDeAlerta({ enlace: '/libros/12-1?anio=2026&mes=2' })).toBe('/inventario/libros/12-1?anio=2026&mes=2')
    for (const enlace of ['/asientos?anio=2026&mes=2', '/periodos?anio=2026', '/saldos-iniciales?anio=2026', '/toma-inventario?anio=2026']) {
      expect(rutaDeAlerta({ enlace })).toBe(`/inventario${enlace}`)
    }
  })
})
