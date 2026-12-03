// Apoyo de las E2E: una sesión por cuenta demo para TODA la corrida y consultas a la API local para preparar datos.
//
// - La API admite 5 logins por minuto y rota la cookie de refresh en cada uso (copiarla a otro contexto la invalida):
//   por eso cada cuenta ingresa UNA vez por corrida y su pestaña se reutiliza en todas las pruebas (workers: 1).
// - Las consultas de preparación (qué meses están abiertos, qué productos hay…) usan el access token que la API
//   devuelve al ingresar por la pantalla: se lee de la respuesta y vive solo en memoria, igual que en la web.
// - Contraseñas SOLO desde E2E_PASSWORD y E2E_ADMIN_PASSWORD (scripts/e2e.mjs detiene la corrida si faltan).
import { test as base, expect, type APIRequestContext, type Browser, type Page } from '@playwright/test'

export { expect }

export type Cuenta = 'contadora' | 'asistente' | 'consulta' | 'admin'

const BASE_API = '/api/inventario/v1'

export const correoDe = (cuenta: Cuenta) => `${cuenta}.demo@syp.invalid`

export function passwordDe(cuenta: Cuenta): string {
  const variable = cuenta === 'admin' ? 'E2E_ADMIN_PASSWORD' : 'E2E_PASSWORD'
  const valor = process.env[variable]
  if (!valor) throw new Error(`Falta la variable de entorno ${variable}: corre las E2E con \`pnpm run test:e2e\`.`)
  return valor
}

/** Escribe correo y contraseña en /login y devuelve el access token de la respuesta (no se guarda en disco). */
export async function ingresarPorPantalla(page: Page, cuenta: Cuenta): Promise<string> {
  await page.getByLabel('Correo', { exact: true }).fill(correoDe(cuenta))
  await page.getByLabel('Contraseña', { exact: true }).fill(passwordDe(cuenta))
  const [respuesta] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`${BASE_API}/auth/login`) && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Ingresar', exact: true }).click(),
  ])
  expect(respuesta.status(), `el login de ${correoDe(cuenta)} debe responder 200`).toBe(200)
  const { accessToken } = (await respuesta.json()) as { accessToken: string }
  await expect(page).toHaveURL(/\/inventario(\/|$|\?)/)
  return accessToken
}

/** Llamadas directas a la API local (por el proxy de Vite) con el token de una sesión. */
export class ApiE2e {
  private readonly peticiones: APIRequestContext
  private readonly token: string

  constructor(peticiones: APIRequestContext, token: string) {
    this.peticiones = peticiones
    this.token = token
  }

  async get<T>(ruta: string): Promise<T> {
    const respuesta = await this.peticiones.get(`${BASE_API}${ruta}`, { headers: this.cabeceras() })
    expect(respuesta.status(), `GET ${ruta}`).toBe(200)
    return (await respuesta.json()) as T
  }

  async post<T>(ruta: string, cuerpo?: unknown): Promise<T> {
    const respuesta = await this.peticiones.post(`${BASE_API}${ruta}`, { headers: this.cabeceras(), data: cuerpo ?? {} })
    expect([200, 201], `POST ${ruta} → ${respuesta.status()} ${await respuesta.text()}`).toContain(respuesta.status())
    return (await respuesta.json()) as T
  }

  private cabeceras() {
    return { Authorization: `Bearer ${this.token}` }
  }
}

export type Sesion = { page: Page; api: ApiE2e }

type FixturesDeProceso = { sesion: (cuenta: Cuenta) => Promise<Sesion> }

export const test = base.extend<object, FixturesDeProceso>({
  sesion: [async ({ browser }: { browser: Browser }, use, infoProceso) => {
    const abiertas = new Map<Cuenta, Promise<Sesion>>()
    const contextos: Array<{ close: () => Promise<void> }> = []
    const { baseURL, locale, timezoneId } = infoProceso.project.use

    async function abrir(cuenta: Cuenta): Promise<Sesion> {
      const contexto = await browser.newContext({ baseURL, locale, timezoneId, acceptDownloads: true })
      contextos.push(contexto)
      const page = await contexto.newPage()
      await page.goto('/login')
      const token = await ingresarPorPantalla(page, cuenta)
      return { page, api: new ApiE2e(contexto.request, token) }
    }

    await use((cuenta) => {
      let sesion = abiertas.get(cuenta)
      if (!sesion) {
        sesion = abrir(cuenta)
        abiertas.set(cuenta, sesion)
      }
      return sesion
    })
    for (const contexto of contextos) await contexto.close()
  }, { scope: 'worker' }],
})

// --- Datos de la base demo (se descubren por la API: las pruebas no dependen de ids ni nombres fijos) ---

export type Producto = { id: number; codigo: string; descripcion: string; activo: boolean }
export type Tercero = { id: number; razonSocial: string; esProveedor: boolean; esCliente: boolean; activo: boolean }
export type Periodo = { anio: number; mes: number; estado: 'ABIERTO' | 'CERRADO' | 'SIN_PERIODO'; tieneMovimientos: boolean }
type Pagina<T> = { datos: T[]; total: number }

/** Hoy en Lima (AAAA-MM-DD): la misma fecha que la web propone en los formularios. */
export function hoyLima(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
}

/**
 * Número de comprobante único por corrida (7 dígitos de la hora actual + un dígito por caso), para no chocar con
 * los de una corrida anterior si alguien olvidó `pnpm run db:demo`.
 */
const SEMILLA = String(Date.now() % 10_000_000).padStart(7, '0')
export const numeroUnico = (caso: number) => `${SEMILLA}${caso % 10}`

export const NOMBRE_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre',
  'Octubre', 'Noviembre', 'Diciembre'] as const
export const nombrePeriodo = (anio: number, mes: number) => `${NOMBRE_MES[mes - 1]} ${anio}`

export async function primerProducto(api: ApiE2e): Promise<Producto> {
  const productos = await api.get<Producto[]>('/productos')
  const producto = productos.find((p) => p.activo)
  if (!producto) throw new Error('La base demo no tiene productos activos: ejecuta `pnpm run db:demo` en la API.')
  return producto
}

export async function primerTercero(api: ApiE2e, rol: 'PROVEEDOR' | 'CLIENTE'): Promise<Tercero> {
  const { datos } = await api.get<Pagina<Tercero>>(`/terceros?rol=${rol}&pagina=1&tamano=20`)
  const tercero = datos.find((t) => t.activo)
  if (!tercero) throw new Error(`La base demo no tiene ${rol === 'PROVEEDOR' ? 'proveedores' : 'clientes'} activos.`)
  return tercero
}

export async function periodosDe(api: ApiE2e, anio: number): Promise<Periodo[]> {
  return (await api.get<{ meses: Periodo[] }>(`/periodos?anio=${anio}`)).meses
}

/** Comprobantes cuyo número es exactamente `numero` (la búsqueda `q` de la API puede traer otros parecidos). */
export async function comprobantesConNumero(api: ApiE2e, numero: string) {
  const { datos } = await api.get<Pagina<{ id: string; numero: string; documento: string; naturaleza: string }>>(
    `/comprobantes?pagina=1&tamano=50&q=${encodeURIComponent(numero)}`)
  return datos.filter((c) => c.numero.replace(/^0+/, '') === numero.replace(/^0+/, ''))
}

/** Texto para buscar algo literal en una expresión regular. */
export const literal = (texto: string) => new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
