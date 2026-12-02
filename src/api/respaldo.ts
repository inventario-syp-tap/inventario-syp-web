// Respaldo (docs/CONTRATO-API.md §6.7, solo ADMIN): respaldo completo (.dump de pg_dump) y exportación de los datos a
// Excel. Los dos archivos contienen datos personales; la API limita a 3 descargas por minuto y audita cada una.
import { descargarArchivo } from './descargas'
import type { OpcionesSolicitud } from './cliente'

/**
 * Son GET, pero caros: cada intento lanza otro pg_dump (o arma el Excel) y gasta el límite de 3 por minuto. Por eso no
 * se repiten solos ante un 504 o un tiempo agotado (`idempotente: false` → SIN_RESPUESTA); los 502/503 del servidor
 * dormido sí, porque la API no los recibió. Cada intento espera hasta 4 minutos (una base grande tarda).
 */
export const OPCIONES_RESPALDO: OpcionesSolicitud = { idempotente: false, tiempoMs: 240_000 }

export const descargarRespaldo = () => descargarArchivo('/respaldo/descargar', 'inventario-syp.dump', OPCIONES_RESPALDO)

export const exportarDatos = () => descargarArchivo('/respaldo/exportar-datos', 'inventario-syp.xlsx', OPCIONES_RESPALDO)
