import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EtiquetaDemo } from './etiqueta-demo'
import { solicitar } from '@/api/cliente'
import { crearApiFalsa } from '@/pruebas/api-falsa'

vi.mock('@/api/cliente', () => ({ solicitar: vi.fn() }))

const api = crearApiFalsa()

beforeEach(() => {
  vi.mocked(solicitar).mockImplementation(api.solicitar)
})

afterEach(() => {
  api.reiniciar()
  vi.clearAllMocks()
})

function montar() {
  const clienteConsultas = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={clienteConsultas}><p>Contenido</p><EtiquetaDemo /></QueryClientProvider>)
}

const salud = { estado: 'ok', version: '0.1.0', hora: '2026-11-30T12:00:00.000Z' }

describe('Etiqueta de demostración (D-35)', () => {
  it('con demo: true muestra el texto (no solo color)', async () => {
    api.en('GET', '/salud', { ...salud, demo: true })
    montar()
    expect(await screen.findByRole('status')).toHaveTextContent('DEMOSTRACIÓN · datos ficticios')
  })

  it('con demo: false no muestra nada', async () => {
    api.en('GET', '/salud', { ...salud, demo: false })
    montar()
    await waitFor(() => expect(api.hechas('GET', '/salud')).toHaveLength(1))
    expect(screen.queryByText(/DEMOSTRACIÓN/)).not.toBeInTheDocument()
  })

  it('si el campo demo no viene (API anterior) no muestra nada', async () => {
    api.en('GET', '/salud', salud)
    montar()
    await waitFor(() => expect(api.hechas('GET', '/salud')).toHaveLength(1))
    expect(screen.queryByText(/DEMOSTRACIÓN/)).not.toBeInTheDocument()
  })

  it('si /salud falla no muestra nada', async () => {
    api.en('GET', '/salud', () => { throw new Error('sin red') })
    montar()
    await waitFor(() => expect(api.hechas('GET', '/salud')).toHaveLength(1))
    expect(screen.getByText('Contenido')).toBeInTheDocument()
    expect(screen.queryByText(/DEMOSTRACIÓN/)).not.toBeInTheDocument()
  })
})
