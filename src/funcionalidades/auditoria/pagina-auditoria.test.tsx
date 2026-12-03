import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PaginaAuditoria } from './pagina-auditoria'
import { compararCambios, consultaAccesos, textoDeValor } from './utilidades'
import type { EventoAcceso, RegistroAuditoria } from '@/api/auditoria'
import { solicitar } from '@/api/cliente'
import { ErrorApi } from '@/lib/errores'
import { reiniciarSesionParaPruebas } from '@/lib/sesion'
import { crearApiFalsa, renderizarEnRuta } from '@/pruebas/api-falsa'

vi.mock('@/api/cliente', () => ({ solicitar: vi.fn() }))

const api = crearApiFalsa()

// Solo datos de demostración (docs/UI-UX.md §10): usuarios *.demo@syp.invalid e IP de documentación (192.0.2.x).
const registro = (datos: Partial<RegistroAuditoria> = {}): RegistroAuditoria => ({
  id: '1024', creadoEn: '2026-03-31T20:00:00.000Z', usuarioId: 'u-1', usuario: 'Contadora Demo', accion: 'ANULAR',
  entidad: 'Comprobante', entidadId: '0b6f2c1e-9a8d-4c7b-b6a5-1234567890ab',
  antes: { estado: 'REGISTRADO', serie: 'E001' },
  despues: { estado: 'ANULADO', serie: 'E001' },
  motivo: 'DOCUMENTO DUPLICADO DEMO', ip: '192.0.2.10', userAgent: 'Navegador demo', requestId: 'req-demo-1',
  ...datos,
})

const evento = (datos: Partial<EventoAcceso> = {}): EventoAcceso => ({
  id: '512', creadoEn: '2026-03-31T13:00:00.000Z', tipo: 'LOGIN_FALLIDO', usuarioId: null, usuario: null,
  email: 'contadora.demo@syp.invalid', ip: '192.0.2.20', userAgent: 'Navegador demo', ...datos,
})

const usuariosDemo = {
  datos: [{
    id: 'u-1', email: 'contadora.demo@syp.invalid', nombre: 'Contadora Demo', roles: ['CONTADOR'], activo: true,
    debeCambiarPassword: false, passwordTemporalExpira: null, bloqueado: false, ultimoAcceso: null,
  }],
  total: 1, pagina: 1, tamano: 100,
}

beforeEach(() => {
  vi.mocked(solicitar).mockImplementation(api.solicitar)
  api.en('GET', '/auditoria', { datos: [registro()], total: 1, pagina: 1, tamano: 50 })
  api.en('GET', '/auditoria/accesos', { datos: [evento()], total: 1, pagina: 1, tamano: 50 })
  api.en('GET', '/usuarios', usuariosDemo)
})

afterEach(() => {
  api.reiniciar()
  reiniciarSesionParaPruebas()
  vi.clearAllMocks()
})

const abrir = (ruta = '/inventario/auditoria') =>
  renderizarEnRuta(<PaginaAuditoria />, { ruta, patron: '/inventario/auditoria', roles: ['inventario:ADMIN'] })

const rutasDe = (ruta: string) => api.hechas('GET', ruta).map((l) => l.ruta)

describe('Auditoría — cambios', () => {
  it('lista la bitácora de cambios (usuario, acción, entidad, motivo) con la primera página', async () => {
    abrir()
    const fila = (await screen.findByText('DOCUMENTO DUPLICADO DEMO')).closest('tr') as HTMLElement
    expect(fila).toHaveTextContent('Contadora Demo')
    expect(fila).toHaveTextContent('ANULAR')
    expect(fila).toHaveTextContent('Comprobante')
    expect(rutasDe('/auditoria')[0]).toBe('/auditoria?pagina=1&tamano=50')
  })

  it('«Ver detalle» muestra antes y después, marcando con ícono y texto los campos que cambiaron', async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /^Ver detalle: ANULAR Comprobante/ }))
    const dialogo = await screen.findByRole('dialog', { name: 'ANULAR · Comprobante' })
    expect(within(dialogo).getByText('Antes y después: 1 de 2 campos cambiaron')).toBeInTheDocument()
    const estado = within(dialogo).getByRole('row', { name: /^estado/ })
    expect(estado).toHaveTextContent('REGISTRADO')
    expect(estado).toHaveTextContent('ANULADO')
    expect(estado).toHaveTextContent('Cambió')
    expect(within(dialogo).getByRole('row', { name: /^serie/ })).not.toHaveTextContent('Cambió')
    expect(within(dialogo).getByText('192.0.2.10')).toBeInTheDocument()
    await userEvent.click(within(dialogo).getAllByRole('button', { name: 'Cerrar' })[0])
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('filtros: «hasta» anterior a «desde» se avisa junto al campo y no consulta', async () => {
    abrir()
    await screen.findByText('DOCUMENTO DUPLICADO DEMO')
    const filtros = screen.getByRole('form', { name: 'Filtros de cambios' })
    await userEvent.type(within(filtros).getByLabelText('Desde'), '2026-03-31')
    await userEvent.type(within(filtros).getByLabelText('Hasta'), '2026-03-01')
    await userEvent.click(within(filtros).getByRole('button', { name: 'Filtrar' }))
    expect(await within(filtros).findByText('«Hasta» no puede ser anterior a «Desde».')).toBeInTheDocument()
    expect(within(filtros).getByLabelText('Hasta')).toHaveAttribute('aria-invalid', 'true')
    expect(rutasDe('/auditoria')).toHaveLength(1)
  })

  it('filtros válidos: consulta con fechas, usuario y acción (en mayúsculas) desde la página 1', async () => {
    const { router } = abrir('/inventario/auditoria?pagina=3')
    await screen.findByText('DOCUMENTO DUPLICADO DEMO')
    const filtros = screen.getByRole('form', { name: 'Filtros de cambios' })
    await userEvent.type(within(filtros).getByLabelText('Desde'), '2026-03-01')
    await userEvent.type(within(filtros).getByLabelText('Hasta'), '2026-03-31')
    await within(filtros).findByRole('option', { name: 'Contadora Demo (contadora.demo@syp.invalid)' })
    await userEvent.selectOptions(within(filtros).getByLabelText('Usuario'), 'u-1')
    await userEvent.type(within(filtros).getByLabelText('Acción'), 'anular')
    await userEvent.click(within(filtros).getByRole('button', { name: 'Filtrar' }))
    await waitFor(() => expect(rutasDe('/auditoria')).toContain(
      '/auditoria?desde=2026-03-01&hasta=2026-03-31&usuarioId=u-1&accion=ANULAR&pagina=1&tamano=50',
    ))
    expect(router.state.location.search).toBe('?desde=2026-03-01&hasta=2026-03-31&usuarioId=u-1&accion=ANULAR')
  })

  it('paginación del servidor: «Siguiente» pide la página 2', async () => {
    api.en('GET', '/auditoria', { datos: [registro()], total: 120, pagina: 1, tamano: 50 })
    abrir()
    expect(await screen.findByText(/Página 1 de 3 · 120 registros/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(rutasDe('/auditoria')).toContain('/auditoria?pagina=2&tamano=50'))
  })

  it('vacío y error', async () => {
    api.en('GET', '/auditoria', { datos: [], total: 0, pagina: 1, tamano: 50 })
    const { unmount } = abrir()
    expect(await screen.findByText('No hay cambios con esos filtros.')).toBeInTheDocument()
    unmount()
    api.en('GET', '/auditoria', () => { throw new ErrorApi(400, 'VALIDACION', 'x') })
    abrir()
    expect(await screen.findByText('Revisa los campos marcados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })
})

describe('Auditoría — accesos', () => {
  it('la pestaña Accesos consulta los eventos de acceso y muestra el tipo con ícono y texto', async () => {
    const { router } = abrir()
    await screen.findByText('DOCUMENTO DUPLICADO DEMO')
    await userEvent.click(screen.getByRole('tab', { name: 'Accesos' }))
    const fila = (await screen.findByText('Ingreso fallido', { selector: 'td span' })).closest('tr') as HTMLElement
    expect(fila).toHaveTextContent('contadora.demo@syp.invalid')
    expect(fila).toHaveTextContent('192.0.2.20')
    expect(router.state.location.search).toBe('?pestana=accesos')
    expect(rutasDe('/auditoria/accesos')[0]).toBe('/auditoria/accesos?pagina=1&tamano=50')
  })

  it('filtra por tipo de evento y correo', async () => {
    abrir('/inventario/auditoria?pestana=accesos')
    await screen.findByText('Ingreso fallido', { selector: 'td span' })
    const filtros = screen.getByRole('form', { name: 'Filtros de accesos' })
    await userEvent.selectOptions(within(filtros).getByLabelText('Tipo de evento'), 'BLOQUEO')
    await userEvent.type(within(filtros).getByLabelText('Correo'), 'contadora.demo@syp.invalid')
    await userEvent.click(within(filtros).getByRole('button', { name: 'Filtrar' }))
    await waitFor(() => expect(rutasDe('/auditoria/accesos')).toContain(
      '/auditoria/accesos?email=contadora.demo%40syp.invalid&tipo=BLOQUEO&pagina=1&tamano=50',
    ))
  })
})

describe('utilidades de auditoría', () => {
  it('compararCambios une los campos y marca los que cambiaron (también los que aparecen o desaparecen)', () => {
    expect(compararCambios({ a: 1, b: 'x' }, { a: 2, c: null })).toEqual([
      { campo: 'a', antes: '1', despues: '2', cambio: true },
      { campo: 'b', antes: 'x', despues: '—', cambio: true },
      { campo: 'c', antes: '—', despues: '—', cambio: false },
    ])
    expect(compararCambios(null, { estado: 'BORRADOR' })).toEqual([{ campo: 'estado', antes: '—', despues: 'BORRADOR', cambio: true }])
  })

  it('textoDeValor: objetos como JSON y vacíos visibles', () => {
    expect(textoDeValor({ x: 1 })).toBe('{"x":1}')
    expect(textoDeValor('')).toBe('(vacío)')
    expect(textoDeValor(false)).toBe('false')
  })

  it('consultaAccesos ignora un tipo desconocido en la URL', () => {
    expect(consultaAccesos(new URLSearchParams('tipo=OTRO&pagina=0'))).toEqual({ pagina: 1, tamano: 50 })
  })
})
