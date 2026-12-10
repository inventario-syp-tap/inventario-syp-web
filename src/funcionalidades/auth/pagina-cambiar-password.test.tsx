import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { PaginaCambiarPassword } from './pagina-cambiar-password'
import { cambiarPassword } from '@/api/auth'
import { ErrorApi } from '@/lib/errores'
import { establecerSesion, reiniciarSesionParaPruebas } from '@/lib/sesion'
import { usuarioDemo } from '@/pruebas/falsos'

vi.mock('@/api/auth', () => ({ cambiarPassword: vi.fn(), cerrarSesion: vi.fn() }))
const cambiarPasswordSimulado = vi.mocked(cambiarPassword)

function renderizar() {
  establecerSesion('token-demo', usuarioDemo())
  const router = createMemoryRouter(
    [
      { path: '/cambiar-password', element: <PaginaCambiarPassword /> },
      { path: '/inventario', element: <p>Pantalla de inicio</p> },
    ],
    { initialEntries: ['/cambiar-password'] },
  )
  render(<RouterProvider router={router} />)
}

afterEach(() => {
  reiniciarSesionParaPruebas()
  vi.clearAllMocks()
})

describe('Cambiar contraseña', () => {
  it('S13: 422 PASSWORD_CONTIENE_CORREO muestra el mensaje en español y no sale de la pantalla', async () => {
    cambiarPasswordSimulado.mockRejectedValue(new ErrorApi(422, 'PASSWORD_CONTIENE_CORREO', 'texto de la API'))
    renderizar()
    await userEvent.type(screen.getByLabelText('Contraseña actual'), 'clave-actual-demo')
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'frase-larga-de-prueba-demo')
    await userEvent.type(screen.getByLabelText('Repite la contraseña nueva'), 'frase-larga-de-prueba-demo')
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña no puede contener tu correo.')
    expect(cambiarPasswordSimulado).toHaveBeenCalledWith({ actual: 'clave-actual-demo', nueva: 'frase-larga-de-prueba-demo' })
    expect(screen.queryByText('Pantalla de inicio')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cambiar contraseña' })).toBeEnabled()
  })
})
