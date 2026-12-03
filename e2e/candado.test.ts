// Prueba unitaria (Vitest) del candado de las E2E: solo localhost; nunca la nube ni producción.
import { describe, expect, it } from 'vitest'
import { API_E2E_POR_DEFECTO, WEB_E2E_POR_DEFECTO, esUrlLocal, problemasDelCandado } from './candado.ts'

describe('candado de las E2E', () => {
  it.each(['http://localhost:3000', 'http://127.0.0.1:5174', 'https://localhost', 'http://[::1]:3000'])(
    'acepta la URL local %s', (url) => {
      expect(esUrlLocal(url)).toBe(true)
    })

  it.each([
    'https://api-nube.ejemplo.invalid', 'http://192.168.1.10:3000', 'http://localhost.ejemplo.invalid',
    'http://127.0.0.1.ejemplo.invalid', 'ftp://localhost', 'localhost:3000', '',
  ])('rechaza %s', (url) => {
    expect(esUrlLocal(url)).toBe(false)
  })

  it('sin problemas con los valores por defecto', () => {
    expect(problemasDelCandado({ web: WEB_E2E_POR_DEFECTO, api: API_E2E_POR_DEFECTO })).toEqual([])
  })

  it('explica en español qué URL no es local', () => {
    const problemas = problemasDelCandado({ web: 'https://web-nube.ejemplo.invalid', api: 'https://api-nube.ejemplo.invalid' })
    expect(problemas).toHaveLength(2)
    expect(problemas[0]).toContain('E2E_BASE_URL apunta a "https://web-nube.ejemplo.invalid"')
    expect(problemas[1]).toContain('API_PROXY_TARGET apunta a "https://api-nube.ejemplo.invalid"')
    expect(problemas[1]).toContain('nunca contra la demo en la nube ni contra producción')
  })
})
