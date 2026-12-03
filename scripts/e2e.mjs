#!/usr/bin/env node
// `pnpm run test:e2e` — corre las pruebas E2E de Playwright (e2e/) con dos candados antes de abrir el navegador:
//   1. Contraseñas: se leen SOLO de las variables de entorno E2E_PASSWORD (contadora, asistente y consulta demo) y
//      E2E_ADMIN_PASSWORD (admin.demo). Nunca se escriben en el código ni en archivos. Si falta alguna, se detiene.
//   2. Solo localhost: la web (E2E_BASE_URL) y la API (API_PROXY_TARGET, de la variable de entorno o de .env*, igual
//      que el servidor de Vite) deben ser localhost, 127.0.0.1 o [::1]. Nunca la demo en la nube ni producción.
// Además, e2e/preparar.ts exige que la API responda `demo: true` en /salud.
// Argumentos extra pasan a Playwright: `pnpm run test:e2e -- e2e/01-sesion.spec.ts --headed`.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { loadEnv } from 'vite'
import { API_E2E_POR_DEFECTO, WEB_E2E_POR_DEFECTO, problemasDelCandado } from '../e2e/candado.ts'

function detener(lineas) {
  // Las líneas que empiezan con espacios son comandos: van sin viñeta.
  const texto = lineas.map((l) => (l.startsWith(' ') ? `  ${l}` : `  - ${l}`))
  console.error(['', '✗ Pruebas E2E detenidas:', ...texto, ''].join('\n'))
  process.exit(1)
}

const faltan = ['E2E_PASSWORD', 'E2E_ADMIN_PASSWORD'].filter((nombre) => !process.env[nombre])
if (faltan.length > 0) {
  detener([
    faltan.length === 1 ? `Falta la variable de entorno ${faltan[0]}.` : `Faltan las variables de entorno ${faltan.join(' y ')}.`,
    'E2E_PASSWORD es la contraseña de las cuentas demo (contadora, asistente y consulta) y E2E_ADMIN_PASSWORD la de admin.demo.',
    'En PowerShell, sin dejarlas escritas en ningún archivo:',
    '    $env:E2E_PASSWORD = Read-Host "Contraseña demo"',
    '    $env:E2E_ADMIN_PASSWORD = Read-Host "Contraseña de admin.demo"',
    'Pasos completos en docs/AVANCE.md (Sprint 13, "Cómo correr las E2E").',
  ])
}

// Misma lectura que vite.config.ts: la variable de entorno manda sobre los archivos .env*.
const entorno = loadEnv('development', process.cwd(), '')
const web = process.env.E2E_BASE_URL || WEB_E2E_POR_DEFECTO
const api = entorno.API_PROXY_TARGET || API_E2E_POR_DEFECTO
const problemas = problemasDelCandado({ web, api })
if (problemas.length > 0) detener([...problemas, 'Quita esa configuración (o abre otra terminal) y vuelve a intentarlo.'])

console.error(`E2E contra la web ${web} y la API ${api} (ambas locales).`)
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli')
const resultado = spawnSync(process.execPath, [cli, 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, E2E_BASE_URL: web, API_PROXY_TARGET: api },
})
process.exit(resultado.status ?? 1)
