// Pruebas E2E (Sprint 13). Se corren con `pnpm run test:e2e` (scripts/e2e.mjs), contra la API LOCAL en modo demo.
// No están en el CI: necesitan la API levantada (pasos en docs/AVANCE.md, Sprint 13).
import { defineConfig, devices } from '@playwright/test'
import { API_E2E_POR_DEFECTO, WEB_E2E_POR_DEFECTO, problemasDelCandado } from './e2e/candado.ts'

const web = process.env.E2E_BASE_URL || WEB_E2E_POR_DEFECTO
const api = process.env.API_PROXY_TARGET || API_E2E_POR_DEFECTO

// Segundo candado, por si alguien llama a `playwright test` sin scripts/e2e.mjs.
const problemas = problemasDelCandado({ web, api })
if (problemas.length > 0) throw new Error(`Pruebas E2E detenidas:\n- ${problemas.join('\n- ')}`)

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts', // e2e/candado.test.ts es de Vitest

  // Un solo proceso y en orden: las pruebas comparten la base demo y una sesión por cuenta (la API admite 5 logins
  // por minuto y la cookie de refresh rota en cada uso: no se puede copiar entre contextos).
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './e2e/preparar.ts',
  use: {
    baseURL: web,
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    acceptDownloads: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Servidor de Vite propio, en un puerto propio y con el destino de la API ya revisado: nunca reutiliza un
    // `pnpm run dev` abierto que podría apuntar a otra API.
    command: `pnpm exec vite --port ${new URL(web).port || '80'} --strictPort`,
    url: web,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { API_PROXY_TARGET: api },
  },
})
