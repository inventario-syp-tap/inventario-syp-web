# Despliegue del proyecto demo en Vercel (D-35)

La web de demostración es un **segundo proyecto de Vercel** creado desde este mismo repositorio y la rama `main`. Habla con la API demo (`https://inventario-syp-api-demo.onrender.com`, base de datos ficticios). La web de producción **no cambia**: sigue usando el `vercel.json` de la raíz, que reenvía a `https://inventario-syp-api.onrender.com`.

## Cómo funciona

| | Producción | Demo |
|---|---|---|
| Proyecto de Vercel | `inventario-syp-web` | `inventario-syp-web-demo` |
| Root Directory | (raíz del repo) | `despliegue/demo` |
| Configuración que lee | `vercel.json` | `despliegue/demo/vercel.json` |
| `/api/inventario/*` se reenvía a | `https://inventario-syp-api.onrender.com` | `https://inventario-syp-api-demo.onrender.com` |
| Marca «DEMOSTRACIÓN · datos ficticios» | no (la API no responde `demo: true`) | sí (`GET /salud` → `demo: true`) |

- **Mismo origen.** El navegador solo llama a `https://<dominio-del-proyecto>/api/inventario/v1/...` y Vercel lo reenvía con un *rewrite*, igual que en producción. Por eso la cookie HttpOnly de refresh funciona sin CORS y la CSP (`connect-src 'self'`) no cambia.
- **El build se hace en la raíz del repo.** Vercel permite por defecto que el build salga del Root Directory con `cd ../..` (ajuste «Include files outside the root directory in the Build Step»). El comando `pnpm run build --outDir despliegue/demo/dist` ejecuta `tsc -b && vite build --outDir despliegue/demo/dist`: pnpm agrega `--outDir` al final del script, así que lo recibe `vite build`. Esto se probó en local y genera `despliegue/demo/dist/index.html`. La salida queda dentro del Root Directory (`outputDirectory: "dist"`).
- **pnpm.** El `installCommand` instala la versión del campo `packageManager` de `package.json` (hoy `pnpm@12.10.1`), sin fijarla a mano, y luego ejecuta `pnpm install --frozen-lockfile`.
- **Sin variables de entorno.** El destino de la API está en `despliegue/demo/vercel.json`. Es una URL pública y no es un secreto.
- **No se desincronizan.** La prueba `despliegue/vercel-demo.test.ts` exige que los dos `vercel.json` sean idénticos (rewrites, CSP y demás cabeceras), salvo el destino de la API y los comandos. También exige que el demo instale la versión de `packageManager` y que producción fije esa misma versión. Si se cambia una cabecera en un archivo, hay que cambiarla también en el otro.
- **La marca de demostración.** La web consulta `GET /salud` una vez (`src/api/salud.ts`). Solo si la respuesta trae `demo: true`, muestra la marca en la barra superior y en la pantalla de inicio de sesión (`src/componentes/comunes/etiqueta-demo.tsx`). Si `demo` es `false`, no viene o la consulta falla, no muestra nada.
- **Las cuentas demo son compartidas.** Si alguien intenta cambiar o restablecer su contraseña, la API responde 403 `CUENTA_DEMO_COMPARTIDA` y la web muestra «Esta es una cuenta de demostración compartida: su contraseña no se puede cambiar.»

## Pasos en el panel de Vercel (una sola vez)

1. En Vercel: **Add New… → Project → Import Git Repository** y elegir `inventario-syp-tap/inventario-syp-web`. Es el mismo repo que el proyecto de producción.
2. **Project Name:** `inventario-syp-web-demo`. El dominio será `https://inventario-syp-web-demo.vercel.app`.
3. **Root Directory:** pulsar **Edit** y elegir `despliegue/demo`.
4. **Framework Preset:** `Other`. El `vercel.json` de la carpeta ya trae `"framework": null`.
5. **Build and Output Settings:** dejar **sin override** el Build Command, el Output Directory y el Install Command. Se toman de `despliegue/demo/vercel.json`.
6. **Environment Variables:** ninguna.
7. Pulsar **Deploy**.
8. Después del primer despliegue, en **Settings**:
   - **Build and Deployment → Node.js Version:** `24.x`. El Root Directory no tiene `package.json`, así que Vercel no ve el `engines` de la raíz.
   - **Build and Deployment → Root Directory:** comprobar que **«Include files outside the root directory in the Build Step»** está **activado**. Es el valor por defecto; si está desactivado, el `cd ../..` falla.
   - **Git → Production Branch:** `main`.
   - Si cambiaste la versión de Node, vuelve a desplegar con **Deployments → … → Redeploy**.

## Comprobaciones después del despliegue

1. En el log del build de Vercel aparecen `pnpm install --frozen-lockfile` sin errores, `tsc -b && vite build --outDir despliegue/demo/dist` y `✓ built`.
2. `https://inventario-syp-web-demo.vercel.app/api/inventario/v1/salud` responde `{"estado":"ok",...,"demo":true}`. La primera vez puede tardar ~1 min porque Render despierta la API.
3. La pantalla de inicio de sesión muestra la marca **«DEMOSTRACIÓN · datos ficticios»**.
4. Ingresar con una cuenta demo (por ejemplo `contadora.demo@syp.invalid`) y **recargar la página** (F5): la sesión sigue abierta. Eso prueba que la cookie de refresh pasa por el rewrite.
5. Menú de usuario → **Cambiar contraseña**: aparece «Esta es una cuenta de demostración compartida: su contraseña no se puede cambiar.»
6. La web de producción (`inventario-syp-web`) **no** muestra la marca y su `/api/inventario/v1/salud` no trae `demo: true`.

## Cómo deshacerlo

Basta con borrar el proyecto `inventario-syp-web-demo` en Vercel. Producción no depende de `despliegue/demo/`.
