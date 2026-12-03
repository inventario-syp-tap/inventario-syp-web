// Candado de seguridad de las pruebas E2E: solo corren contra la web y la API de ESTA PC (localhost).
// Nunca contra la demo en la nube ni contra producción: las E2E registran compras, ventas, cierres y exportaciones.
// Lo usan scripts/e2e.mjs (antes de lanzar Playwright) y playwright.config.ts (por si alguien llama a Playwright
// directamente). Solo sintaxis que Node puede quitar sola (erasableSyntaxOnly): scripts/e2e.mjs lo importa sin compilar.

/** Web que levanta Playwright para las E2E (puerto propio: nunca reutiliza un `pnpm run dev` abierto). */
export const WEB_E2E_POR_DEFECTO = 'http://localhost:5174'
/** API local en modo demo (`pnpm run start:demo` en inventario-syp-api). */
export const API_E2E_POR_DEFECTO = 'http://localhost:3000'

const ANFITRIONES_LOCALES = new Set(['localhost', '127.0.0.1', '[::1]'])

/** true solo para http(s)://localhost, 127.0.0.1 o [::1] (con cualquier puerto). */
export function esUrlLocal(texto: string): boolean {
  try {
    const url = new URL(texto)
    return (url.protocol === 'http:' || url.protocol === 'https:') && ANFITRIONES_LOCALES.has(url.hostname)
  } catch {
    return false
  }
}

export type UrlsE2e = { web: string; api: string }

/** Lista de problemas en español; vacía si las dos URL son locales. */
export function problemasDelCandado({ web, api }: UrlsE2e): string[] {
  const problemas: string[] = []
  if (!esUrlLocal(web)) {
    problemas.push(`E2E_BASE_URL apunta a "${web}". Las E2E solo corren contra la web local (por defecto ${WEB_E2E_POR_DEFECTO}).`)
  }
  if (!esUrlLocal(api)) {
    problemas.push(
      `API_PROXY_TARGET apunta a "${api}" (variable de entorno o archivo .env*). Las E2E solo corren contra la API local `
      + `en modo demo (por defecto ${API_E2E_POR_DEFECTO}); nunca contra la demo en la nube ni contra producción.`,
    )
  }
  return problemas
}
