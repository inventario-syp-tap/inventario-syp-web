// Antes de las E2E (Playwright ya levantó la web): la API debe responder y estar en MODO DEMO (`/salud` → demo: true).
// Si responde sin `demo: true` (por ejemplo, una API local con datos reales), las pruebas no empiezan.
import type { FullConfig } from '@playwright/test'

const ESPERA_MAXIMA_MS = 90_000

export default async function preparar(config: FullConfig): Promise<void> {
  const web = config.projects[0]?.use.baseURL
  if (!web) throw new Error('Falta baseURL en playwright.config.ts.')
  const url = `${web}/api/inventario/v1/salud`
  const limite = Date.now() + ESPERA_MAXIMA_MS
  let ultimoError = ''
  while (Date.now() < limite) {
    try {
      const respuesta = await fetch(url)
      if (respuesta.ok) {
        const salud = (await respuesta.json()) as { demo?: boolean }
        if (salud.demo === true) return
        throw new Error(
          'La API local NO está en modo demo (/salud no trae demo: true). Las E2E escriben en la base: levántala con '
          + '`pnpm run db:demo` y `pnpm run start:demo` en inventario-syp-api.',
        )
      }
      ultimoError = `respondió ${respuesta.status}`
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('La API local NO')) throw error
      ultimoError = error instanceof Error ? error.message : String(error)
    }
    await new Promise((resolver) => setTimeout(resolver, 2_000))
  }
  throw new Error(
    `La API no respondió en ${url} (${ultimoError}). Levántala en otra terminal con \`pnpm run start:demo\` `
    + '(después de `pnpm run db:demo`) en inventario-syp-api.',
  )
}
