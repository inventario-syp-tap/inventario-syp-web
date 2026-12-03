# Sistema de Inventario S&P — frontend

Aplicación web para llevar el **inventario permanente valorizado** de una empresa comercializadora de chatarra metálica: registro de compras, ventas, exportaciones, mermas y ajustes; consulta del kardex por promedio ponderado; cierre de periodos; **Registro del Inventario Permanente en Unidades Físicas (Formato 12.1 SUNAT)** listo para hojas legalizadas; reportes; y exportación del asiento contable.

Trabajo de Aplicación Profesional (TAP) de **Enrique Valdez Alva** y **Lenyn Mitchel Rodriguez Benites**.

> Este repositorio contiene **solo el frontend** y no incluye datos reales. La API, la lógica de costos y los datos son privados.

**Tecnologías:** React 19 · Vite 8 · TypeScript 5.9 · Tailwind CSS 4 · shadcn/ui · React Router 8 · TanStack Query y Table · react-hook-form + zod · Vitest · Playwright · pnpm 12 · Vercel.

## Requisitos
- Windows 11, macOS o Linux con **Node.js 24 LTS** y **pnpm 12.10.1** (`corepack enable` o `npm install -g pnpm@12.10.1`). Nunca npm ni yarn para instalar dependencias.
- Para usar la aplicación en local: la API (repositorio privado) levantada en `http://localhost:3000`.

## Instalar y ejecutar
```powershell
pnpm install
Copy-Item .env.example .env   # solo API_PROXY_TARGET (destino del proxy /api); el frontend no tiene secretos
pnpm run dev                  # http://localhost:5173 → /api se reenvía a la API local
```
Para ver la aplicación con datos ficticios, levanta la API en modo demostración (`pnpm run db:demo` y `pnpm run start:demo` en el repositorio de la API) e ingresa con una cuenta `*.demo@syp.invalid`.

## Probar
```powershell
pnpm run lint
pnpm test                 # Vitest + Testing Library (unitarias y de componentes)
pnpm run test:cov         # con cobertura
pnpm run build
pnpm run revisar:datos    # el repo público no contiene datos reales
pnpm run verificar:todo   # todo lo anterior + la prueba de los hooks (lo que corre el CI)
```

### Pruebas E2E (Playwright)
Recorren la aplicación real en Chromium contra la **API local en modo demostración**. No están en el CI (necesitan la API levantada) y **solo corren contra localhost**: si la web o la API configuradas no son locales, o si la API no responde `demo: true`, se detienen.

```powershell
# Una vez: el navegador de Playwright
pnpm exec playwright install chromium

# Terminal 1 (repositorio de la API): base demo limpia y API en modo demo
pnpm run db:demo
pnpm run start:demo

# Terminal 2 (este repo): contraseñas de las cuentas demo solo en variables de entorno de esta terminal
$env:E2E_PASSWORD = Read-Host "Contraseña demo"
$env:E2E_ADMIN_PASSWORD = Read-Host "Contraseña de admin.demo"
pnpm run test:e2e
pnpm exec playwright show-report   # informe HTML (opcional)
```
Ejecuta `pnpm run db:demo` antes de cada corrida: las pruebas registran compras, ventas, cierres y exportaciones. Detalle en [`docs/AVANCE.md`](./docs/AVANCE.md) (Sprint 13).

## Desplegar
- **Producción (Vercel):** proyecto conectado a la rama `main`. `vercel.json` instala pnpm 12.10.1, compila con `pnpm run build` y reenvía `/api/inventario/*` a la API en Render (mismo origen: la cookie de sesión funciona sin CORS). También define la CSP y las cabeceras de seguridad. No hay variables de entorno que configurar.
- **Demostración (Vercel):** un segundo proyecto (`inventario-syp-web-demo`) creado desde este mismo repo con Root Directory `despliegue/demo`. Habla con la API de demostración (datos ficticios) y muestra la marca «DEMOSTRACIÓN · datos ficticios». Producción no cambia. Pasos del panel y comprobaciones: [`docs/DESPLIEGUE-DEMO.md`](./docs/DESPLIEGUE-DEMO.md).
- **Red local de la empresa:** `infra/Dockerfile` (compila la web y la sirve con Caddy; la imagen la construye el `docker-compose.yml` del repositorio de la API) e `infra/Caddyfile` (HTTPS con la CA interna de Caddy, mismas cabeceras y reenvío de `/api/inventario/*` al contenedor de la API).
- La API gratuita duerme tras 15 minutos sin uso: la primera llamada puede tardar ~1 minuto (la web muestra "Conectando con el servidor…").

## Documentación
- [`docs/MANUAL-DE-USUARIO.md`](./docs/MANUAL-DE-USUARIO.md): manual para la contadora, el asistente y el administrador.
- [`docs/UI-UX.md`](./docs/UI-UX.md): diseño, pantallas, mensajes y accesibilidad.
- [`docs/CONTRATO-API.md`](./docs/CONTRATO-API.md): contrato con la API.
- [`docs/AVANCE.md`](./docs/AVANCE.md): bitácora por sprint.

## Licencia
Software propietario. **Todos los derechos reservados.** Que el repositorio sea público no concede ninguna licencia de uso (ver [`LICENSE`](./LICENSE)).
