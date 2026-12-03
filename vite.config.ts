/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { configDefaults } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Prefijo '' para leer API_PROXY_TARGET (sin VITE_): solo lo usa el servidor de desarrollo, nunca llega al navegador.
  const entorno = loadEnv(mode, process.cwd(), '')
  const destinoApi = entorno.API_PROXY_TARGET || 'http://localhost:3000'

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      proxy: {
        '/api': { target: destinoApi, changeOrigin: true },
      },
    },
    preview: {
      proxy: {
        '/api': { target: destinoApi, changeOrigin: true },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/pruebas/configurar.ts'],
      css: false,
      restoreMocks: true,
      // Las pruebas de formularios escriben con user-event tecla por tecla: con la PC cargada superaban los 5 s
      // por defecto (también las del S7). 15 s evita falsos fallos sin ocultar cuelgues reales.
      testTimeout: 15_000,
      // Sin límite, Vitest abre un proceso por núcleo (23 en la PC de 24 núcleos): con la PC ocupada se ahogaban
      // entre ellos y fallaban al azar pruebas que pasan solas (S12). 6 procesos tardan casi lo mismo.
      maxWorkers: 6,
      // Las E2E de Playwright (e2e/*.spec.ts) no son de Vitest: se corren con `pnpm run test:e2e`.
      exclude: [...configDefaults.exclude, 'e2e/**/*.spec.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/componentes/ui/**', 'src/api/esquema.d.ts', 'src/main.tsx', 'src/**/*.test.{ts,tsx}'],
      },
    },
  }
})
