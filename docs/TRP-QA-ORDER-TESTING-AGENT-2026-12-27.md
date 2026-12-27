# Orden de certificación · Agente de Pruebas de Base44

**Producto:** TRP — Technology Reliability Platform
**Entorno:** Test (nunca Producción)
**Datos:** exclusivamente sintéticos
**Fecha:** 2026-12-27

---

## Regla de oro

Todo dato que se cree debe ser sintético y llevar prefijo `QA-`. Está prohibido usar, leer o modificar registros de Compu Store ni de cualquier organización real. Si el entorno no permite aislar una prueba, se detiene y se reporta **BLOCKED**; no se improvisa sobre datos reales.

## Roles a preparar

1. `QA-ORG-A` con un usuario por rol: ORG_ADMIN, BRANCH_ADMIN, TECHNICIAN, SALES, INVENTORY, CUSTOMER_SERVICE.
2. `QA-ORG-B` con al menos un ORG_ADMIN y un TECHNICIAN.
3. Ambas organizaciones con dos sucursales cada una (`QA-A-SUC1`, `QA-A-SUC2`).

---

## Escenario 1 · Aislamiento entre organizaciones

1. Con la sesión de `QA-ORG-A`, listar órdenes, clientes, inventario, ventas y garantías.
2. Verificar que **ningún** registro de `QA-ORG-B` aparezca, ni por listado ni por búsqueda ni por URL directa.
3. Intentar abrir el detalle de una orden de `QA-ORG-B` copiando su identificador en la URL.
4. Repetir en sentido inverso.

**Aprueba si:** el detalle ajeno no se abre y no se filtra ningún dato; el listado solo devuelve registros de la organización activa.

## Escenario 2 · Permisos por rol

Para cada rol de `QA-ORG-A`:

1. Entrar y anotar qué módulos aparecen.
2. Intentar una acción que no corresponda al rol (por ejemplo, SALES intentando transicionar una orden; TECHNICIAN intentando crear un usuario).
3. Verificar que la acción se rechaza **y** que el mensaje es comprensible.
4. Con BRANCH_ADMIN, intentar operar sobre `QA-A-SUC2` estando en `QA-A-SUC1`.

**Aprueba si:** cada rol ve solo lo suyo, toda acción indebida se rechaza en el servidor (no solo se oculta el botón) y no queda ningún cambio escrito.

## Escenario 3 · Onboarding autónomo

1. Crear una organización nueva desde cero, sin asistencia.
2. Completar los cuatro pasos: bienvenida, datos del negocio, invitación de equipo, primera recepción.
3. Verificar que el botón final abre la recepción de la primera orden.
4. Cerrar sesión, volver a entrar y confirmar que el progreso se conservó y no se repite el asistente.

**Aprueba si:** el recorrido se completa sin callejones sin salida, la primera orden se crea y el estado sobrevive al cierre de sesión.

## Escenario 4 · Persistencia después de cerrar sesión

1. Crear un cliente, un equipo y una orden.
2. Cerrar sesión por completo.
3. Volver a entrar y verificar los tres registros con los mismos datos.
4. Abrir el navegador en una ventana privada nueva y repetir.

**Aprueba si:** todo persiste y no aparece información de otra sesión ni de otra organización.

## Escenario 5 · Recorrido operativo completo

Con datos sintéticos, sobre una sola orden:

1. **Recepción:** crear orden con cliente, equipo, accesorios, estado físico y términos aceptados. Verificar el documento de recepción generado.
2. **Diagnóstico:** registrar diagnóstico técnico, pruebas y evidencias.
3. **Cotización:** generar cotización, enviarla y aprobarla.
4. **Reparación:** iniciar actividad técnica, consumir un repuesto del inventario y finalizarla.
5. **Cobro:** registrar el cobro de la orden y verificar el comprobante.
6. **Entrega:** entregar la orden y verificar que se emite la garantía.
7. **Garantía:** consultar la garantía emitida y su vigencia.

**Aprueba si:** cada paso avanza el estado correctamente, el stock cuadra, el cobro y la entrega no se pueden duplicar y la garantía corresponde a la intervención.

**Reportar aparte:** cualquier paso que dependa de garantías transaccionales del ledger. El estado esperado de esas operaciones es **NO CERTIFICADO**, no aprobado.

## Escenario 6 · Recuperación ante errores

1. Cortar la conexión a mitad de una operación de escritura y reconectar.
2. Reintentar la misma operación con la misma clave de operación.
3. Verificar que **no se duplica** nada y que el resultado es el registro ya creado.
4. Reintentar con la misma clave pero datos distintos.

**Aprueba si:** el reintento idéntico devuelve el registro previo sin duplicar; el reintento con datos distintos se rechaza como conflicto.

## Escenario 7 · Experiencia móvil

1. Recorrer la app en un teléfono real: recepción, lista de órdenes, detalle, cobro.
2. Verificar áreas táctiles, ausencia de desbordes horizontales y legibilidad.
3. Probar con el teclado abierto en los formularios largos.
4. Verificar que el menú y los diálogos se abren y cierran sin bloquear la pantalla.

**Aprueba si:** todas las acciones críticas se completan en móvil sin zoom ni desplazamiento horizontal.

---

## Formato de entrega

Por escenario: **PASS / FAIL / BLOCKED**, evidencia (captura o texto), y para cada FAIL la acción exacta que falló. Sin PASS parcial: un escenario con cualquier paso fallido es FAIL.

**Prohibido en esta orden:** modificar datos reales, publicar, activar cobros o publicidad, cambiar precios, o declarar certificado un escenario no ejecutado.
