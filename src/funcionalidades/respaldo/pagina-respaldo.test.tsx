import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { PaginaRespaldo } from './pagina-respaldo'
import { descargarRespaldo, exportarDatos } from '@/api/respaldo'
import { ErrorApi } from '@/lib/errores'
import { reiniciarSesionParaPruebas } from '@/lib/sesion'
import { renderizarConSesion } from '@/pruebas/api-falsa'

vi.mock('@/api/respaldo', () => ({ descargarRespaldo: vi.fn(), exportarDatos: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
const respaldoSimulado = vi.mocked(descargarRespaldo)
const exportarSimulado = vi.mocked(exportarDatos)

afterEach(() => {
  reiniciarSesionParaPruebas()
  vi.clearAllMocks()
})

const abrir = () => renderizarConSesion(<PaginaRespaldo />, ['inventario:ADMIN'])

/** Pulsa el botón de la tarjeta y confirma en el diálogo (que repite el aviso de datos personales). */
async function descargar(boton: string) {
  await userEvent.click(screen.getByRole('button', { name: boton }))
  const dialogo = await screen.findByRole('alertdialog')
  expect(within(dialogo).getByText(/Contiene datos personales/)).toBeInTheDocument()
  expect(within(dialogo).getByText(/Guárdalo fuera de GitHub/)).toBeInTheDocument()
  await userEvent.click(within(dialogo).getByRole('button', { name: 'Entiendo, descargar' }))
}

describe('Respaldo', () => {
  it('avisa que los archivos tienen datos personales y del límite de 3 por minuto', () => {
    abrir()
    expect(screen.getByText('Los archivos contienen datos personales')).toBeInTheDocument()
    expect(screen.getByText(/Se permiten\s+3 descargas por minuto/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar respaldo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar datos a Excel' })).toBeInTheDocument()
  })

  it('«Descargar respaldo» pide confirmación antes de descargar y avisa al terminar', async () => {
    respaldoSimulado.mockResolvedValue('inventario-syp_2026-03-25_1030.dump')
    abrir()
    await userEvent.click(screen.getByRole('button', { name: 'Descargar respaldo' }))
    const dialogo = await screen.findByRole('alertdialog', { name: '¿Descargar el respaldo completo?' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(respaldoSimulado).not.toHaveBeenCalled()
    await descargar('Descargar respaldo')
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Descarga lista: inventario-syp_2026-03-25_1030.dump. Guárdala en un lugar seguro.'))
    expect(respaldoSimulado).toHaveBeenCalledTimes(1)
  })

  it('mientras descarga, el botón queda bloqueado ("Generando…") y no se repite', async () => {
    let terminar: (nombre: string) => void = () => {}
    exportarSimulado.mockImplementation(() => new Promise((resolver) => { terminar = resolver }))
    abrir()
    await descargar('Exportar datos a Excel')
    const generando = await screen.findByRole('button', { name: 'Generando…' })
    expect(generando).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(generando)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    terminar('inventario-syp_2026-03-25_1030.xlsx')
    expect(await screen.findByRole('button', { name: 'Exportar datos a Excel' })).toBeInTheDocument()
    expect(exportarSimulado).toHaveBeenCalledTimes(1)
  })

  it.each([
    [new ErrorApi(409, 'RESPALDO_NO_DISPONIBLE', 'x'), /^El respaldo completo no está disponible en este servidor/],
    [new ErrorApi(503, 'RESPALDO_FALLIDO', 'x'), /^No se pudo generar el respaldo en el servidor/],
    [new ErrorApi(429, 'DEMASIADAS_SOLICITUDES', 'x'), /^Llegaste al límite de 3 descargas de respaldo por minuto/],
    [new ErrorApi(0, 'SIN_RESPUESTA', 'x'), /^El servidor tardó demasiado en generar el archivo/],
  ])('error %s: mensaje entendible que queda a la vista, con Reintentar', async (error, mensaje) => {
    respaldoSimulado.mockRejectedValue(error)
    abrir()
    await descargar('Descargar respaldo')
    expect(await screen.findByText(mensaje)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
  })
})
