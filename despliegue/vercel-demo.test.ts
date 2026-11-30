// El proyecto demo de Vercel (Root Directory despliegue/demo, D-35) debe ser idéntico al de producción salvo el
// destino de la API y los comandos que suben a la raíz del repo. Así la CSP y las cabeceras nunca se desincronizan.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Rewrite = { source: string; destination: string }
type ConfigVercel = {
  installCommand: string
  buildCommand: string
  outputDirectory: string
  framework?: string | null
  rewrites: Rewrite[]
  headers: unknown[]
}

const leerJson = <T>(ruta: string): T => JSON.parse(readFileSync(ruta, 'utf8')) as T

const produccion = leerJson<ConfigVercel>('vercel.json')
const demo = leerJson<ConfigVercel>('despliegue/demo/vercel.json')
const { packageManager } = leerJson<{ packageManager: string }>('package.json')

const API_PRODUCCION = 'https://inventario-syp-api.onrender.com/api/inventario/:path*'
const API_DEMO = 'https://inventario-syp-api-demo.onrender.com/api/inventario/:path*'

describe('vercel.json del proyecto demo (D-35)', () => {
  it('producción sigue apuntando a la API de producción', () => {
    expect(produccion.rewrites[0]).toEqual({ source: '/api/inventario/:path*', destination: API_PRODUCCION })
  })

  it('el demo apunta a la API demo por el mismo origen (rewrite, no CORS: la cookie de refresh sigue funcionando)', () => {
    expect(demo.rewrites[0]).toEqual({ source: '/api/inventario/:path*', destination: API_DEMO })
  })

  it('los demás rewrites y todas las cabeceras (CSP incluida) son idénticos a producción', () => {
    expect(demo.rewrites.slice(1)).toEqual(produccion.rewrites.slice(1))
    expect(demo.headers).toEqual(produccion.headers)
  })

  it('instala la versión de pnpm del campo packageManager de package.json (sin fijarla a mano)', () => {
    expect(packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/)
    expect(demo.installCommand).toContain(`npm install -g "$(node -p "require('./package.json').packageManager")"`)
    expect(demo.installCommand).not.toMatch(/pnpm@\d/)
    expect(demo.installCommand).toMatch(/^cd \.\.\/\.\. && /)
    expect(demo.installCommand).toMatch(/pnpm install --frozen-lockfile$/)
  })

  it('producción instala la misma versión de pnpm que packageManager', () => {
    const version = /npm install -g (pnpm@[\d.]+)/.exec(produccion.installCommand)?.[1]
    expect(version).toBe(packageManager)
  })

  it('compila en la raíz del repo y deja la salida dentro del Root Directory', () => {
    expect(demo.buildCommand).toBe(`cd ../.. && pnpm run build --outDir despliegue/demo/${demo.outputDirectory}`)
    expect(demo.outputDirectory).toBe('dist')
  })
})
