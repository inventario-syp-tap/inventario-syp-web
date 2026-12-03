# Manual de usuario — Sistema de Inventario S&P (módulo Inventario)

> Trabajo de Aplicación Profesional de Enrique Valdez Alva y Lenyn Mitchel Rodriguez Benites.
> Todas las cifras, nombres y capturas de este manual son **de demostración** ("PROVEEDOR DEMO S.A.C.", "CLIENTE DEMO S.A.C.", cuentas `*.demo@syp.invalid`). Las capturas se toman solo de la base de demostración y se registran en `docs/archivos-revisados.txt`. Donde dice **[CAPTURA: …]** va la imagen correspondiente.

## Contenido

1. [Antes de empezar](#1-antes-de-empezar)
2. [Para la contadora y el asistente](#2-para-la-contadora-y-el-asistente)
   - 2.1 Registrar una compra · 2.2 Registrar una venta o exportación · 2.3 Registrar una merma o desmedro · 2.4 Registrar un ajuste · 2.5 Consultar, editar o anular comprobantes · 2.6 Consultar el kardex · 2.7 Cerrar (y reabrir) un mes · 2.8 Imprimir el libro 12.1 · 2.9 Exportar el asiento a WinConta · 2.10 Toma de inventario · 2.11 Reportes · 2.12 Libro 13.1, control de tonelaje y saldos iniciales
3. [Para el administrador](#3-para-el-administrador)
   - 3.1 Usuarios · 3.2 Configuración · 3.3 Auditoría · 3.4 Respaldo
4. [Mensajes frecuentes y qué hacer](#4-mensajes-frecuentes-y-qué-hacer)
5. [Atajos de teclado y accesibilidad](#5-atajos-de-teclado-y-accesibilidad)

---

## 1. Antes de empezar

### 1.1 Quién puede hacer qué

| Rol | Puede |
|---|---|
| **ADMIN** (administrador) | Todo: además, usuarios, configuración completa, importación, paridad, auditoría y respaldo. |
| **CONTADOR** (contadora) | Registrar compras, ventas, mermas y ajustes; editar y anular; cerrar y reabrir meses; imprimir el libro 12.1; exportar asientos; tomas de inventario; configuración del libro 12.1 y de WinConta. |
| **ASISTENTE** | Registrar compras y ventas, y editar las que registró él mismo; consultar todo lo demás. |
| **CONSULTA** | Solo ver: dashboard, kardex, libros, reportes, asientos, periodos. |

Si una acción no aparece en la pantalla, es porque tu rol no la permite. Si escribes a mano la dirección de una pantalla sin permiso, el sistema vuelve al inicio con el aviso "No tienes permiso para ver esa página".

### 1.2 Ingresar al sistema

1. Abre la dirección del sistema en el navegador (Chrome, Edge o Firefox actualizados).
2. Escribe tu **Correo** y tu **Contraseña** y pulsa **Ingresar**.
3. La primera vez (o después de que el administrador restablezca tu contraseña) el sistema te pide **cambiarla**: escribe la actual, la nueva (mínimo 12 caracteres; una frase larga es mejor) y repítela.

[CAPTURA: login.png]

- Si el servidor estaba en reposo, verás "Conectando con el servidor… (puede tardar hasta 1 minuto)". Es normal en el plan gratuito: espera sin recargar.
- Tras 5 intentos fallidos la cuenta se bloquea 15 minutos.
- En la **versión de demostración** aparece la etiqueta **DEMOSTRACIÓN · datos ficticios** y las cuentas demo no pueden cambiar su contraseña ("Esta es una cuenta de demostración compartida: su contraseña no se puede cambiar.").

### 1.3 La pantalla principal

- **Menú lateral** (izquierda): Inicio, Operaciones, Inventario, Libros y reportes, Contabilidad y control, Maestros y Administración. Se pliega a íconos con el botón de la barra superior.
- **Barra superior**: el mes en curso con su estado (Abierto / Cerrado) y el **menú de usuario** (Cambiar contraseña, Tema claro/oscuro, Salir).
- **Inicio (dashboard)**: una tarjeta por producto con stock (TN), valor (S/) y costo promedio; compras y ventas del mes; **alertas** del año con un enlace a la pantalla que las resuelve; la última toma de inventario y el gráfico de toneladas por mes.

[CAPTURA: dashboard.png]

### 1.4 Cómo se escriben los números y las fechas

- Toneladas con 4 decimales (`10.5000`), soles con 2 (`S/ 1,234.56`), tipo de cambio con 3 (`3.750`). Puedes escribir el decimal con **punto o coma**; el sistema lo normaliza.
- Fechas en formato **dd/mm/aaaa**.
- Los importes que ves al llenar un formulario son una **vista previa**: el valor oficial lo calcula el servidor al guardar (promedio ponderado).
- Los negativos se muestran con signo menos, en rojo y con el ícono ⛔.

---

## 2. Para la contadora y el asistente

### 2.1 Registrar una compra

*Operaciones → Compra* (ADMIN, CONTADOR, ASISTENTE).

1. **Proveedor**: escribe el RUC o parte de la razón social y elígelo de la lista. Si no existe, pulsa **+ Nuevo** (el RUC se valida al escribirlo).
2. **Serie** (por ejemplo `F001`) y **Número** (`123`; el sistema lo muestra como `F001-0000123`).
3. **Fecha de emisión** (por defecto, hoy) y **Establecimiento**.
4. Opcional, en *Referencias*: guía de remisión, ticket de balanza, placa y observación.
5. Por cada línea: **Producto**, **Descripción / calidad**, **Cantidad TN** y **Costo S/ x TN (sin IGV)**. Con **Alt+N** agregas otra línea.
6. Revisa el total (vista previa) y pulsa **Guardar** (**Ctrl+Enter**).

[CAPTURA: compra-formulario.png]

Al guardar aparece "Compra F001-0000123 registrada · kardex recalculado" con el enlace **Ver kardex**, y se abre el detalle del comprobante.

- Si el mes está cerrado, la fecha se marca en rojo y no se puede guardar: pide reabrirlo (2.7).
- Si ya existe ese número para el proveedor: "Ya existe la factura F001-0000123 de este proveedor."

### 2.2 Registrar una venta o exportación

*Operaciones → Venta* (ADMIN, CONTADOR, ASISTENTE).

1. **Cliente** (para boletas sin identificar, "CLIENTES VARIOS").
2. **Comprobante**: 01 Factura o 03 Boleta. **Operación**: 01 Venta nacional o 17 Exportación (la exportación requiere factura).
3. **Moneda**: PEN o USD. Con USD, el **tipo de cambio** de la fecha de emisión es obligatorio.
4. Serie, número, fecha y establecimiento, como en la compra.
5. Por línea: producto, descripción, cantidad y **valor de venta sin IGV**. Debajo de cada línea verás "Disponible al dd/mm/aaaa: … TN · costo estimado S/ …".
6. **Guardar**.

[CAPTURA: venta-formulario.png]

**Stock negativo.** Si la cantidad supera lo disponible, la línea avisa **«Queda en negativo (… TN)»**. Al guardar, según la política de la empresa:
- *Permitir con alerta*: aparece el diálogo **"El stock quedará en negativo"** con el producto, la fecha, lo disponible y el saldo resultante. **Registrar de todos modos** guarda la venta (queda una alerta en el dashboard y en el kardex); **Cancelar** no guarda nada y te deja corregir el formulario.
- *Bloquear*: "No hay stock suficiente…" y no se puede guardar.

[CAPTURA: venta-stock-negativo.png]

### 2.3 Registrar una merma o desmedro

*Operaciones → Merma* (ADMIN, CONTADOR).

1. **Tipo**: 13 Merma o 14 Desmedro.
2. Merma: **año del informe técnico** (el documento queda `00-IT-<año>`). Desmedro: el documento (`00-AD-0001`) lo asigna el sistema.
3. Fecha, establecimiento y líneas (producto, descripción y cantidad; sin precio: se valoriza al costo promedio vigente).
4. **Sustento** (obligatorio): datos del informe técnico (merma) o del acta de destrucción (desmedro).
5. **Guardar**. La merma va en un asiento aparte del costo de ventas.

[CAPTURA: merma-formulario.png]

### 2.4 Registrar un ajuste

*Operaciones → Ajuste* (ADMIN, CONTADOR). Operación 28; el documento interno `00-AI-0001` lo asigna el sistema.

1. Fecha, establecimiento y **sustento** (acta de toma de inventario).
2. Por línea: **Movimiento** entrada o salida. Una entrada puede valorizarse **al costo promedio** o **con un costo informado**; una salida siempre va al promedio.
3. **Guardar**.

[CAPTURA: ajuste-formulario.png]

> Los ajustes y mermas que salen de una **toma de inventario** se generan solos desde la toma (2.10).

### 2.5 Consultar, editar o anular comprobantes

*Operaciones → Comprobantes* (todos ven).

- Filtra por fechas, naturaleza (compra, venta, merma, ajuste), tercero, producto, estado o busca por serie-número.
- **Ver** abre el detalle con sus líneas, quién lo registró y su efecto en el kardex.
- **Editar** (mes abierto): ADMIN y CONTADOR, todo; el ASISTENTE, solo las compras y ventas que registró.
- **Anular** (ADMIN, CONTADOR): pide el **motivo** y recalcula el kardex. Los anulados se ven tachados con el motivo.

[CAPTURA: comprobantes-lista.png]

### 2.6 Consultar el kardex

*Inventario → Kardex* (todos).

1. Elige **Producto**, **Año** y **Mes** (o *Todo el año*). Los filtros quedan en la dirección: puedes guardarla como favorito.
2. La tabla muestra, como el Excel: Fecha, Comprobante, Operación, Tercero, **Entradas**, **Salidas** y **Saldo** (cantidad, costo unitario y total), con el SALDO INICIAL arriba y el subtotal del mes abajo.
3. Íconos de alerta en la última columna: ⛔ stock negativo, ↕ fecha anterior al movimiento previo, ⚠ saldo cero con costo.
4. Haz clic en una fila para ver el comprobante. **Reordenar** (ADMIN, CONTADOR): ↑/↓ solo dentro de la misma fecha, con confirmación (cambia el costo promedio).
5. **PDF 13.1** y **Excel** descargan el libro valorizado con esos filtros.

[CAPTURA: kardex.png]

Desde una alerta del dashboard ("Ver en el kardex") llegas al producto y mes de la alerta con **la fila resaltada** y el foco en ella.

### 2.7 Cerrar (y reabrir) un mes

*Inventario → Periodos* (todos ven; ADMIN y CONTADOR cierran y reabren).

Cada tarjeta muestra el mes, su estado, los movimientos, las toneladas compradas y vendidas («Por producto»), el estado del **libro 12.1** y del **asiento**.

**Cerrar un mes** (solo si el anterior está cerrado):
1. Pulsa **Cerrar mes** en la tarjeta.
2. Lee el diálogo: si hay saldos negativos se listan (no impiden el cierre).
3. Confirma con **Cerrar <mes>**. La tarjeta pasa a "Cerrado el dd/mm/aaaa por …".

[CAPTURA: periodos-cerrar.png]

- Si hay movimientos con **saldo cero y costo**, el sistema no cierra y los lista con enlace al kardex para corregirlos.
- Un mes cerrado ya no admite registrar, editar, anular ni reordenar.

**Reabrir** (solo el último mes cerrado): pulsa **Reabrir**, escribe el **motivo** (obligatorio) y confirma. Si ya habías impreso el libro o exportado el asiento, quedarán como **⚠ Desactualizado** cuando algo cambie: vuelve a imprimir o exportar después de cerrar otra vez.

[CAPTURA: periodos-reabrir.png]

ADMIN: **Cerrar en bloque** (desde–hasta). **Cierre anual** (ADMIN, CONTADOR; desde Periodos): con los 12 meses cerrados, propone el saldo inicial del año siguiente; si ya existe uno distinto, eliges reemplazarlo o conservarlo.

### 2.8 Imprimir el libro 12.1

*Libros y reportes → Libro 12.1* (todos ven; ADMIN y CONTADOR registran la impresión).

1. Elige **Año**, **Mes** y **Producto** (o Todos). La vista previa imita la hoja A4 horizontal.
2. La primera vez, imprime la **Página de prueba de márgenes** en papel común y compárala con una hoja legalizada (ajusta márgenes en *Configuración → Libro 12.1*).
3. Pulsa **Descargar PDF** e imprímelo en las hojas legalizadas (sin folio: ya vienen numeradas).
4. Pulsa **Registrar impresión** (solo meses cerrados) con una observación opcional. El estado pasa a **✓ Impreso dd/mm/aaaa**.

[CAPTURA: libro-12-1.png]

- Con el mes **abierto**, el PDF sale con la marca **BORRADOR**: no lo imprimas en hojas legalizadas hasta cerrar el mes.
- Si los datos cambian después de imprimir: **⚠ Impresión desactualizada: vuelve a imprimir**.

### 2.9 Exportar el asiento a WinConta

*Contabilidad y control → Asientos* (todos ven; ADMIN y CONTADOR exportan).

1. Elige **Año** y **Mes** y la pestaña: Costo de ventas, Mermas, Desmedros o Ajustes.
2. Revisa la tabla **Cuenta · Debe · Haber** con sus totales y "✓ Cuadra", y en «Reglas aplicadas» qué regla generó cada línea.
3. Pulsa **Exportar a WinConta** (solo con el mes cerrado), escribe el **N.° de asiento** (4 dígitos, p. ej. `0001`) y el **tipo de cambio** (p. ej. `3.750`) y pulsa **Exportar y descargar**. Se descarga el `.xlsx` de 19 columnas para importarlo en WinConta.

[CAPTURA: asientos-winconta.png]

- **"Falta regla contable"**: hay movimientos sin regla vigente; configúrala en *Maestros → Reglas contables* (ADMIN, CONTADOR) y vuelve a exportar.
- El **historial de exportaciones** del año muestra cada exportación como ✓ Vigente, ⚠ Desactualizado (vuelve a exportar) o Reemplazada.

### 2.10 Toma de inventario

*Contabilidad y control → Toma de inventario* (todos ven; ADMIN y CONTADOR la hacen). Se recomienda una al año (el dashboard lo recuerda desde noviembre).

1. **Nueva toma** → paso 1: fecha, responsable (nombre o cargo) y observación.
2. Paso 2: escribe la **cantidad contada (pesada)** de cada producto y pulsa **Calcular diferencias**.
3. Paso 3: revisa por producto el saldo del sistema a esa fecha, lo contado y la diferencia (↓ Faltante, ↑ Sobrante, = Sin diferencia; "Dentro de la tolerancia").
4. Paso 4: por cada diferencia elige **Merma (13)** (solo faltantes, con el sustento del informe técnico), **Ajuste (28)** (sustento del acta) o **Ninguna** (con observación) y pulsa **Resolver diferencias**: se generan los comprobantes, enlazados desde la toma.
5. **Cerrar toma** (con confirmación).

[CAPTURA: toma-inventario-pasos.png]

- Si el kardex cambió después de registrar la toma: "El kardex cambió…" con **Volver a calcular**.
- Una toma en borrador sin decisiones se puede **Recalcular** o **Anular** (con motivo).

### 2.11 Reportes

*Libros y reportes* (todos ven).

- **Toneladas** y **Costo de ventas**: tablas por mes y producto como las hojas del Excel, con su fila TOTAL; botón para descargar el Excel.
- **Resumen anual**: inventario inicial, compras, ventas, mermas y saldo final por producto, en TN y S/.
- **Margen**: ventas − costo de ventas = margen y % por producto y mes, con gráfico (y «Ver las cifras del gráfico» en tabla).
- **Excel contadora** (ADMIN, CONTADOR): el `.xlsx` del año con sus hojas de siempre.

[CAPTURA: reportes-toneladas.png]

### 2.12 Libro 13.1, control de tonelaje y saldos iniciales

- **Libro 13.1** (valorizado): filtros como el kardex y descarga en PDF o Excel. "Detallado" solo para ADMIN y CONTADOR.
- **Control de tonelaje**: los 12 meses con las toneladas reportadas, las compras del kardex y la **diferencia** (resaltada con ícono y texto). ADMIN y CONTADOR registran o editan el reporte de un mes; todos descargan el Excel.
- **Saldos iniciales**: saldo inicial por año y producto (origen: Importación, Cierre anual o Manual; ⚠ si quedó desactualizado). ADMIN y CONTADOR pueden registrar un saldo manual con motivo.

[CAPTURA: control-tonelaje.png]

---

## 3. Para el administrador

### 3.1 Usuarios

*Administración → Usuarios* (solo ADMIN).

1. **Nuevo usuario**: correo, nombre y roles (ADMIN, CONTADOR, ASISTENTE, CONSULTA).
2. El sistema muestra **una sola vez** la contraseña temporal, con botón **Copiar** y el aviso "No se volverá a mostrar". Entrégala por un canal seguro; vence a las 72 horas y el usuario debe cambiarla al ingresar.
3. **Editar** nombre y roles, **Desactivar** (cierra sus sesiones) o **Restablecer contraseña** (genera otra temporal), siempre con confirmación.

[CAPTURA: usuarios.png]

- Un administrador no puede quitarse su propio rol ni desactivarse; el sistema nunca queda sin ADMIN.

### 3.2 Configuración

*Administración → Configuración* (ADMIN; CONTADOR solo las pestañas Libro 12.1 y WinConta). Cada pestaña se guarda por separado.

| Pestaña | Qué se configura |
|---|---|
| **Empresa** | Datos de la empresa (solo lectura) y la **política de stock negativo**: *Permitir con alerta* o *Bloquear*. |
| **Libro 12.1** | Modo por año (agrupado o detallado), decimales, márgenes, reserva del sello y recordatorio de impresión. |
| **WinConta** | Subdiario, Tip.CP, Cod.CP, razón social, T.D. y plantillas de número y glosa. |
| **Toma de inventario** | Recordatorio anual y tolerancia de diferencia (TN). |

[CAPTURA: configuracion.png]

También en Maestros (ADMIN): **Establecimientos** (código de 4 dígitos y texto para el libro), **Productos** y **Reglas contables** (también CONTADOR).

### 3.3 Auditoría

*Administración → Auditoría* (solo ADMIN, solo lectura).

- **Cambios**: quién cambió qué y cuándo (usuario, acción, entidad, registro y motivo). **Ver detalle** muestra la tabla Campo · Antes · Después; lo que cambió lleva fondo suave, ícono y el texto "Cambió".
- **Accesos**: ingresos correctos y fallidos, bloqueos, salidas, cambios de contraseña y **sesión reutilizada (posible robo)**.
- Filtra por fechas (Desde, Hasta), usuario y, según la pestaña, entidad y acción o tipo de evento y correo. Los filtros quedan en la dirección.

[CAPTURA: auditoria.png]

### 3.4 Respaldo

*Administración → Respaldo* (solo ADMIN).

- **Descargar respaldo completo** (`.dump`, se restaura con `pg_restore`) y **Exportar datos a Excel**.
- Cada botón pide confirmación ("Entiendo, descargar"): los archivos contienen datos de la empresa y de personas. **Guárdalos fuera de GitHub** (Drive u OneDrive de la empresa).
- Límite: 3 descargas por minuto; cada descarga queda registrada en Auditoría.

[CAPTURA: respaldo.png]

Recomendación: un respaldo completo después de cada cierre de mes.

---

## 4. Mensajes frecuentes y qué hacer

| Mensaje | Qué hacer |
|---|---|
| Conectando con el servidor… (puede tardar hasta 1 minuto) | Espera: el servidor estaba en reposo. |
| El mes de marzo de 2026 está cerrado: no se puede registrar ni modificar. | Cambia la fecha o pide reabrir el mes (2.7). |
| Primero cierra el mes anterior. | Cierra los meses en orden. |
| Solo se puede reabrir el último mes cerrado. | Reabre primero los meses posteriores. |
| Otro usuario modificó estos datos al mismo tiempo. | Pulsa **Reintentar**: se recargan los datos (no se reenvía nada) y repite tu cambio si sigue haciendo falta. |
| El servidor no respondió a tiempo. Si estabas guardando algo, revisa si se registró antes de repetirlo. | Busca el comprobante en Comprobantes antes de volver a registrarlo. |
| Hay movimientos sin regla contable… | *Maestros → Reglas contables*. |
| Ese mes aún no está cerrado: el archivo se genera después de cerrarlo en Periodos. | Cierra el mes y vuelve a descargar. |
| Llegaste al límite de descargas por minuto. | Espera un minuto. |
| Tu sesión terminó. Vuelve a ingresar. | La sesión dura 12 horas desde el ingreso. |

---

## 5. Atajos de teclado y accesibilidad

| Atajo | Dónde | Qué hace |
|---|---|---|
| **Ctrl+Enter** | Formularios de registro y Nueva toma | Guardar / avanzar o calcular |
| **Alt+N** | Compra, venta, merma, ajuste | Agregar una línea |
| **/** | Tablas con búsqueda | Ir a la búsqueda |
| **Tab / Shift+Tab** | Todas | Moverse entre controles (el foco siempre es visible) |
| **Esc** | Diálogos | Cerrar sin guardar |

- Todo se puede usar solo con el teclado y con lector de pantalla (NVDA). Los estados nunca se indican solo con color: siempre hay ícono y texto.
- Tema claro u oscuro desde el menú de usuario; ambos cumplen el contraste WCAG 2.2 AA.
