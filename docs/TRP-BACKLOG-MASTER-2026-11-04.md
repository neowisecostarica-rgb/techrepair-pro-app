# TRP · BACKLOG MAESTRO ÚNICO — 26/11/2026

## Reordenamiento estratégico aprobado por Dirección

La secuencia vigente es: 1) producto y arquitectura funcional; 2) datos, integridad y funcionamiento; 3) UX/UI; 4) internacionalización y engagement; 5) endurecimiento integral de seguridad; 6) QA E2E y certificación comercial. Los IDs y estados de la cola inferior se conservan; este orden sustituye únicamente las secuencias anteriores. Mantener controles existentes y contener exposiciones confirmadas durante todo el trabajo. MB-07/#13 continúa P0 abierto: la integridad transaccional debe resolverse durante la construcción y antes de operaciones reales. MB-12 y MB-13 permanecen pendientes; MB-15 sigue diferido. No habilitar usuarios públicos, cobros, efectos externos ni datos reales por el cierre de una fase.

Continuidad: base oficial 422f9a6c26f0539d816ed0a42ec8fdbaa922009f, checkpoint previo 6b0e21d8a946f2a98420630c. Checkpoint de integración 6b0e298c87ffb1b3dda6db2a / 00f39720e16cb9178c3e6a7ef7231cc12c871ee3. Contrato de asignación: expectativa obsoleta de impersonación no verificada reemplazada por rechazo sin mutación; 22/22 PASS en modelo local. Smart Intake: contrato ajustado para denegar impersonación no verificada y reflejar CALLER_MEMBERSHIP_INACTIVE; 23 escenarios y 12 comprobaciones de código PASS en simulación. Falta prueba positiva autenticada de impersonación autorizada y runtime. Persistencia de certificación y cambios de entitlements requieren verificar alcance de sincronización de recursos en runtime antes de aplicarlos; no hay certificación comercial activa. El contrato CRM rechaza 403 al intentar atribuir autoridad mediante campos editables; prueba focalizada 8/8 PASS en 00f3972, sin QA autenticado. Los demás contratos fallidos, matriz de módulos y planes, MB-07/#13, MB-12 y MB-13 permanecen pendientes. Sin publicación ni datos reales.

Autoridad: ZEUS / Dirección General. App 695d708948469128f473d080. Repo techrepair-pro-app.
Corte fuente comprobado: 0e7fc5f17fb6681a0993a2ec3e81adff39dd0f68.
Esta sección es la única cola operativa vigente; el histórico debajo es evidencia, no una segunda cola. Los IDs anteriores son alias de las filas siguientes. No se cierran issues ni se certifica runtime por documentación.

## Directrices vigentes
Production First: implementar en principal, recuperar selectivamente candidatos útiles, no crear laboratorios ni ramas. No promover cuarentena exclusiva de QA ni copiar datos. Dirección realiza deploy público. Preservar históricos Compu Store; no cobros, correos, invitaciones, facturas fiscales reales de prueba ni infraestructura de pago sin autorización. QA integral al final; controles mínimos por cambio. Revenue First: entrega funcional Compu Store primero; separar lanzamiento general e internacional. No repetir auditorías cerradas.

## Dirección General TRP APP — continuidad 30/11/2026
Por instrucción expresa de Dirección, este chat dirige exclusivamente TRP APP y su backend. TRP WEB se trabaja en su chat independiente; únicamente coordinar contratos, catálogo y dependencias APP–WEB, sin intervenir WEB desde aquí. Mantener TRP-MEGA-FINAL-001, NEO-CONTROL-001, NEO-REV-003 y Revenue First, un escritor por recurso, reutilización de código y evidencias, skills pertinentes, QA integral al final y una sola cola operativa. Pedir decisión únicamente por acceso o autorización indispensable. Checkpoint recuperado 6b0d934913cea788a60462ec / 64763ca (preview ready), evidencia en docs/TRP-CONTINUITY-2026-1129.md. MB-07/#13 abierto; MB-12 BLOCKED; MB-13 NO-GO operativo; MB-08 pendiente de conciliación. Próximo gate: acceso read-only a Core histórico, persistencia dedicada y ensayo autenticado aislado. No tocar eva-db, reactivar techrepairpro-core, modificar datos reales, contratar, publicar, activar cobros ni consumir Builder IA. No se modifica código funcional en esta consolidación.

## Programa de cierre aprobado · tres MEGAS
MEGA 01 Cierre funcional: MB-08/09/10/14. MEGA 02 Integración y seguridad: MB-07/07B/11 y dependencias pendientes de MEGA 01. MEGA 03 QA, correcciones y entrega: MB-12/13. MB-15 diferido. Este agrupamiento reemplaza la secuencia anterior sin duplicar pendientes. No agregar alcance.
Avance: configuración de frecuencia, hora, zona horaria y entrega interna de informes, por tenant/ámbito/período, revisiones append-only y RLS cerrada. Motor scheduler no activo: requiere principal autorizado, clave durable por ocurrencia, control de concurrencia y QA. Sin registros reales ni envío.

## Cola única de ejecución (P0 bloqueante; P1 entrega; P2 posterior)
| ID canónico | Prioridad / estado | Alcance restante y aceptación | Alias históricos |
|---|---|---|---|
| MB-07 | P0 parcial/bloqueado | Ledger durable UNIQUE tenant+operación, reserva/commit/estado incierto, hash actor/sucursal/payload, replay Enterprise cross-branch, outbox y conciliación; gate efectos externos incl. correo/invitaciones/workflows; concurrencia real y recuperación. CAS cooperativo y candidatos no son atomicidad. Decidir persistencia autorizada sin costes implícitos. | #13 P0-AUD-01, A4.1–3, RF-SEC-001, MB-AUD |
| MB-07B | P0 parcial | Identidad multiempresa/multisucursal, scope y proyección SALES sin costo/margen/edición; Super Admin y roles; revisar replays y membresías, revocación. QA autenticado al MB-12, no debilitar permisos. | #12 SEC-013, #15 COM-QA, MB-01/02 históricos, RF-QA-001 |
| MB-08 | P0 parcial | Caja apertura/arqueo/cierre y movimientos, gastos, abonos proveedores con writer soberano, conciliación de venta/stock/cobro, reintentos y cancelación lógica; reactivar abonos solo tras garantía durable; validar alta factura y discrepancias históricas. Resumen cobros existente no es saldo de caja. | POS-008/009, POS-CONCILIATION, QA-05, QA-FUNC.3 |
| MB-09 | P0 parcial | Contrato monetario por documento, moneda histórica sin inferencia, impuestos/decimales/formatos/DTO públicos; eliminar CRC e IVA fijo cuando corresponda; comprobante interno vs emisión fiscal real, integración autorizada y normativa aplicable. Internacional bloqueado hasta certificar monedas. | A5.3c–e, monetaryContract, monetaryHistoryReview |
| MB-10 | P1 parcial | Completar UX Hoy/Negocio/Operación, móvil, gráficos, cola, Calidad/Reciclaje, estados vacíos; anuncios: montaje lateral, formatos adaptables, política backend/consentimiento/plan, kill switch y no espacio en planes pagos; integrar NEOWISE Ads central sin trackers ni activación previa. | MB-04 histórico, UX-RESTANTES, RF-07/A06, MB-10A |
| MB-11 | P0 pendiente | Respaldo y reconciliación de Compu Store read-only (OT, ventas, stock, usuarios, auditoría histórica); verificar técnico sin vínculo y organización sin sucursal/duplicados sin mutar. Importador multihoja ya en código: QA vista previa 132 filas/10 hojas, N/A y costos ausentes, serie persistida, búsqueda SKU/barcode; no reimportar sin autorización. | AUD-HISTORICAL, USR-TECH-UNLINKED, IMPORT-004/005, QA-01, CODEX-LEGACY-ZIP-001 si ZIP recuperado |
| MB-14 | P1 parcial | Centro ejecutivo Business/Corporate ya en fuente; completar permisos independientes CEO/CFO/Gerencia, métricas correctas y paginadas, moneda/fecha/estado histórico, selección sucursal, objetivos/alertas editables, generación periódica/historial/PDF; entrega automática opt-in y efectos seguros; EVA futura. Corregir discrepancias de campos/schema y verificar registro de ruta/función. | MB-14A–F |
| MB-12 | P0 pendiente | Una sola ronda QA final autenticada: CRM→cotización/proforma→venta/stock/caja/recibo→OT recepción/diagnóstico/reparación/repuestos/calidad/entrega/garantía/seguimiento. Roles negativos multiempresa/sucursal, 403 financiero/500 OT/429, concurrencia y replay, importador, onboarding recuperación durable, invitaciones y multi-org, Ejecutivo/Ads y responsive/i18n. No escribir datos reales de clientes; identidad/dataset/efectos seguros antes de pruebas de escritura. Sin nuevo laboratorio; no certificar aislamiento por selector solamente. | QA-01..09, A1–A5, RF-QA-001, E2E-OT-001, COMPU-QA |
| MB-13 | P0 pendiente | Conciliar fuente, bundles, versión backend y URL publicada; build/QA final, checklist rollback, aceptación Compu Store y GO explícito. Dirección publica. | MB-06/MB-RELEASE históricos, RF-09 |
| MB-15 | P2 diferido | Community HOLD hasta GO y coste/entitlements/privacidad; packaging/licencias, catálogo/precios no publicar sin ratificación, web comercial, Instagram configurable y CTA voluntario, UGC Rodri, prospectos y métricas; conciliación ingresos/costos RF-08, sin Live ni contactos automáticos. | A6–A8, RF-07/08/09, TRP-BETA/VENTAS, roadmap comercial |

Orden: MB-07/07B → MB-08/09 → MB-10/11/14 (independientes en paralelo conceptual) → MB-12 → MB-13; MB-15 posterior. Si falta dependencia avanzar en otro bloque sin marcar cerrado.

## Ejecución paralela aprobada · 26/11
MEGA A = MB-07/07B; MEGA B = MB-08/09; MEGA C = MB-10; MEGA D = MB-11/14; MEGA E = MB-12; MEGA F = MB-13; MEGA G = MB-15 diferido. Frentes coordinados en principal, no agentes autónomos ni ramas. Avanzar tareas compatibles sin esperar dependencias bloqueadas.
Avance de este lote: Gastos lectura explícita, fecha civil, guard de registro, errores, eliminación no disponible y validación backend; Ads montaje lateral escritorio aún policy null; Ejecutivo actividades por relación OT, saldo nominal registrado de proveedores, impresión nativa del navegador (no PDF certificado). Sin datos reales modificados. Ledger durable, cierre caja, facturación, automatización e historial ejecutivo pendientes. QA runtime final pendiente.

Lote 1137760: arqueo preliminar no persistente por día/sucursal, bloquea ventas mixtas o no confirmadas; operationalGateway informa completitud; Finanzas/Gastos/AP consumen flag; Ejecutivo 24h. Lote siguiente: PDF nativo jsPDF desde respuesta confirmada y perspectiva seleccionada; objetivos manuales no persistentes para seis métricas de conteo. No equivale a historial, metas compartidas, scheduler ni cierre contable. QA visual/backend pendiente.

Lote Ejecutivo persistencia: entidades ExecutiveReportSnapshot y ExecutiveTargetRevision con RLS cerrada; acciones getExecutiveReport para historial reciente (20), generación manual y objetivos por tenant/ámbito/período; historial de revisiones append-only, alertas en consulta. Typecheck/lint PASS. No certificación de schema o función en runtime, concurrencia de revisiones, deduplicación durable, programación ni envío. No se crearon registros reales.

Cierre compatible MEGA 01/02: Super Admin Comercial incorpora preview local Ads con formatos y exclusiones; no política comercial persistente ni activación. Ejecutivo valida sucursal activa, tenant, registros duplicados y fechas; gastos 24h no disponibles. Finanzas limita fuentes a 500 y rechaza cobertura incierta, valida tenant/fechas/importes; margen sigue estimado. Typecheck/lint PASS. Diferir decisiones de infraestructura transaccional, proveedor fiscal, QA autenticado y publicación al cierre; no declarar resueltos.

Lotes Enterprise/efectos externos: 44b5481 corrige ámbito de sucursal, replay legado no verificable responde 409, cierre con cobertura incompleta bloqueado; fuente editable, entry y bundle reconciliados. manageOrgUser invite e identityGateway adminCreateOrganization requieren TRP_EXTERNAL_EFFECTS_MODE=PRODUCTION antes de efectos o escritura de esa acción; modo ausente bloquea. No se cambió configuración de entorno ni se enviaron invitaciones. QA de runtime y ledger durable pendientes; verificar comportamiento de onboarding en sesión final. Typecheck/lint PASS.

MEGA 01 último lote: CashCountDraft + manageCashDraft con persistencia de declaraciones preliminares por empresa/sucursal/fecha y recuperación UI; no representa apertura, movimiento ni cierre real. AdConfigurationRevision + manageAdConfiguration (SUPER_ADMIN sin impersonación), configuración por organización en Comercial y planes, active:false obligatorio; no consentimientos ficticios ni conexión publicitaria. Ejecutivo: cálculo puro de ocurrencia civil para horario configurado, sin generación automática ni escritura. Transferir dependencias transaccionales, activación Ads, facturación fiscal y scheduler a MEGA 02/03 como pendientes explícitos; MEGA 01 cierre de construcción compatible, NO-GO funcional completo. Typecheck/lint/build frontend verificados antes del último ajuste; repetir controles mínimos. No registros reales ni publicación.

## Evidencia preservada / no repetir
- MB-01 promoción QA-002 CP 6b084a59c7a6406771f5d089 / 1d689f8; 57/57 focalizadas. Taller/repuestos/calidad CP 6b084de16db8d8460233ddbd / 92479cb; guard local y confirmación respuestas.
- Postventa/AP/CRM CP 6b085894c7666da3d3cdacc0 / 7984cf0; resumen cobros CP 6b0873d22a8594e7f2a3d23c / fd08ca5; protección backend AP CP 6b087ba4b6400b19c05c3888 / 1ced957.
- Ads CP 6b08812496844c77289c1ef5 / 20cf2d6 (policy null, sin anuncios). Ejecutivo CP 6b088a3da7fa567cf27d4f7f / 885b04d (fuente, sin QA runtime). Typecheck/lint últimos reportados PASS, no afirmar cobertura global ni E2E.
- UX-NAV-001 cerrado; CRM, proforma, importador y correcciones anteriores no reconstruir. Preservar pruebas históricas sin sumarlas como certificación. Laboratorios históricos solo referencia; #12/#13/#15 registrados abiertos, estado remoto no consultado hoy.
- CEOs: agenda maestra docs/CEOS-PORTAFOLIO-AGENDA-MAESTRA-2026-11-23.md, RF-DG-SYNC-002 y RF-09. Una referencia ejecutiva a esta cola, no duplicar acciones. Checkpoint documental no equivale a sincronización de entidades CEOs ni release.
- Dictamen actual: NO-GO funcional hasta P0 y QA. El presente corte es consolidación documental, no implementación adicional.

---

# HISTÓRICO INMUTABLE DE CONTINUIDAD (NO USAR COMO COLA ACTIVA)

# TRP — BACKLOG MAESTRO Y CHECKPOINT DE CONTINUIDAD
**ID:** TRP-BACKLOG-MASTER-2026-11-04  
**Corte:** miércoles 2026-11-04, Costa Rica  
**Proyecto:** TRP, Base44 app 695d708948469128f473d080  
**GitHub:** neowisecostarica-rgb/techrepair-pro-app  
**Código candidato antes de esta consolidación:** 75e244a154c4ca0f3a8df63626c0bd4b9149fac0  
**Estado de release:** NO-GO general. No confundir checkpoint, código en editor o tests con aplicación publicada/QA de navegador.

## Decisiones operativas ratificadas
- **Comercial primero**: CRM → cotizaciones/proformas → inventario → venta/cobro → comprobante; luego OT recepción → entrega.
- Beta privada con fecha objetivo viernes **2026-11-06**, condicionada a seguridad y E2E. No prometer entrega como GO sin evidencia.
- **Jueves 2026-11-05:** probar importación con Excel real. No importar datos sin previsualización, categorías, sucursal, precios, existencias y duplicados verificados.
- No repetir auditorías estáticas ni suites ya aprobadas sin cambio relevante. Realizar QA final integrado, con pruebas aisladas y mínimo esfuerzo necesario.
- No Publish/deploy, mutaciones reales COMPU STORE, cobros, cambios de usuarios/roles, ni nuevos proveedores o costes sin autorización.
- Reutilizar entidades, componentes y flujos existentes. No crear vistas duplicadas. No hardcodear precios.

## Separación ejecutiva de trabajo — 04-nov (vigente)

**Regla:** Construcción/ajustes en código ahora; la aceptación funcional se agrupa en un QA final. Cada cambio sustancial sí exige build y contratos mínimos. No confundir «trabajo inmediato» con aprobación del release. Orden recomendado: MB-01 → MB-02 → MB-03 → MB-04 → MB-05 → MB-06; si un bloque depende de evidencia o permisos, avanzar al siguiente sin simular cierre.

### A. MEGABLOQUES EJECUTABLES AHORA (sin mutar datos reales)
| ID | Qué construir o corregir | Entregable inmediato | Limitación |
|---|---|---|---|
| MB-01 | Auditar brechas de Super Admin y completar únicamente los controles faltantes, reutilizando consola, RBAC y servicios actuales | Código candidato, pruebas de contrato, checkpoint | No cambiar roles reales ni impersonar fuera de permisos autorizados |
| MB-02 | Alinear capacidades, rutas, roles BRANCH_ADMIN/INVENTORY/CUSTOMER_SERVICE/TECHNICIAN y sucursales | Código o inventario de brechas con evidencia, pruebas acotadas | QA auténtico de roles queda en QA-06 |
| MB-03 | Completar flujos faltantes de recepción → OT → diagnóstico → reparación → QA → entrega, sin duplicar pantallas | Ajustes de código, casos de negocio documentados, checkpoint | No tocar órdenes reales ni simular E2E PASS |
| MB-04 | Corregir UX comprobable: alertas de órdenes antiguas, estados vacíos/graficación y catalogación de servicios; reutilizar lo existente | Mejoras justificadas y backlog separado de observaciones no confirmadas | No inventar causas a partir de video; no cambiar clasificación ni datos del cliente automáticamente |
| MB-05 | Resolver el **diseño y factibilidad** de P0-AUD-01 con capacidades existentes: primitiva atómica, contrato y costes, sin falsos cierres | Decisión técnica documentada, prototipo o pruebas de modelo aislado | Implementación runtime y proveedor externo requieren aprobación; riesgo sigue bloqueado |
| MB-06 | Conciliar versiones GitHub/Base44, preparar guía QA única y candidato de beta, sin publicar | Checkpoint maestro, matriz de cambios y checklist | Publish/deploy y GO requieren autorización y QA final |

### B. RESERVAR PARA QA CON EVIDENCIA
| ID | Validación pendiente | Dependencia / fecha |
|---|---|---|
| QA-01 | Excel real: mapeo, precio, tipo, categorías, sucursal, duplicados, vista previa e importación solo si autorizada | Jueves 05-nov |
| QA-02 | Inventario SALES frente a OWNER, sin exponer costo ni ajustes al vendedor; GitHub #15 | Navegador autenticado, lectura solamente |
| QA-03 | Conversión de prospecto a cliente y CRM | Navegador con fixture aislado para escritura |
| QA-04 | Cotizaciones: aprobación, enlace, proforma PDF y estado de envío | Lectura en cuentas reales; mutaciones solo en aislado |
| QA-05 | Caja: productos/servicios, stock, doble confirmación, pago y comprobante | Datos ficticios aislados; nunca COMPU STORE |
| QA-06 | Roles, denegaciones y aislamiento multiempresa/multisucursal; GitHub #12 | Identidad QA estable y membresías canónicas; BLOQUEADO |
| QA-07 | Taller completo: recepción a entrega | Entorno aislado y flujo coherente |
| QA-08 | Auditoría atómica bajo concurrencia: escritores concurrentes/reintentos y filas únicas; GitHub #13 | Primitiva transaccional en runtime autorizada; BLOQUEADO |
| QA-09 | Regresión final multirol, evidencia de versiones y decisión Publish/GO | QA-02..08 según alcance de beta, autorización expresa |

### NO REABRIR / SIN REPETICIONES
- UX-NAV-001 scroll entre módulos TRP: cerrado con confirmación de Dirección General.
- COM-IMPORT-001..003, proforma PDF, CRM-006, QUOTE-007, POS-008 y POS-009: correcciones implementadas y respaldadas; **solo les falta QA funcional**, no rediseño por defecto.
- Issues abiertos en GitHub: #12, #13, #15. No cerrarlos por build ni por pruebas en memoria.
- El Excel real es QA-01 de mañana, no un trabajo de hoy.
- Prioridad comercial y beta 06-nov mantienen dictamen **NO-GO** si P0-AUD-01 permanece abierto.

## Avance MB-01 Super Admin — 04-nov (posterior al split)

- **Reutilización confirmada:** Consola `src/pages/Saas.jsx` existente con administración de organizaciones, entitlements/planes, sucursales, usuarios, auditoría, salud y control de piloto; `TenantManageDialog` mantiene las acciones por organización. `AdminReset` está deshabilitado intencionalmente y **no se reactivó**.
- **Brecha corregida — MB-01A (código PASS):** Cuando `identityGateway.adminOverview` fallaba, `Saas.jsx` usaba `data = {}` y presentaba contadores vacíos como si fueran datos válidos. Ahora la consola principal muestra carga, error explícito y botón de reintento; las acciones y métricas no se renderizan hasta disponer de una consulta válida. Sin modificar funciones de backend, permisos o usuarios.
- **Evidencia:** `scripts/verify-superadmin-overview-fail-closed.test.mjs` 1/1 PASS, lifecycle Super Admin 5/5 PASS, navegación 8/8 PASS, CRM seguridad 8/8 PASS, Vite build PASS.
- **Estado MB-01:** PARCIAL, no finalizado funcionalmente. Requiere QA de consola con Super Admin real, validación de respuestas backend y de errores de consultas secundarias (Branches/OT/Garantías), y verificación de controles sensibles sin efectuar mutaciones productivas. No declarar consola integral GO.
- **Siguientes acciones:** revisar la consistencia de los estados de carga/error de métricas secundarias, continuar MB-02 en código, y agrupar QA de roles en QA-06. Ningún nuevo módulo o vista duplicada.

## Avance MB-01B — Integridad de métricas secundarias de Super Admin (04-nov)
- **Código corregido:** consultas de sucursales, órdenes, garantías y partners ahora distinguen cargando/error/sin datos; indicadores de integridad global muestran «—» cuando alguna consulta de salud no está verificada, no presentan un falso cero. Incluye aviso de módulos sin verificar y reintento selectivo.
- **Preparación de tenants:** la cantidad de sucursales y la condición «Lista» no se declaran como válidas si falla la consulta de sucursales; tabla refleja «Sin verificar», no «0».
- **Partners:** formulario no intenta usar lista no disponible y deshabilita selección si la consulta falló.
- **Pruebas:** test específico `scripts/verify-superadmin-secondary-read-state.test.mjs` PASS, lifecycle Super Admin 5/5 PASS, navegación 8/8 PASS, build PASS.
- **Estado:** MB-01A + MB-01B código completado; MB-01 conserva QA funcional de Super Admin pendiente. No ejecutar acciones administrativas reales para probar ni afirmar beta GO. Continuar MB-02 roles/permisos o cerrar brechas de código acreditadas.

## MB-02A — Alineación real de navegación y roles (04-nov)
- Revisión acotada de menú `src/config/menuConfig.js`, `PageGuard` y capacidades de `roleCapabilities.ts` de ORG_ADMIN, BRANCH_ADMIN, TECHNICIAN, SALES, INVENTORY y CUSTOMER_SERVICE.
- **Corrección concreta:** Garantías se ofrecía a CUSTOMER_SERVICE mediante `DELIVERY_OPERATIONS`, pero `VentasGarantias` solo admite ORG_ADMIN, BRANCH_ADMIN y SALES. Se agregó `tenantRoles` a ese ítem y se aplicó la restricción en el filtro compartido de menú. **No se cambiaron capacidades ni permisos de backend.**
- **Diferencias NO corregidas sin decisión de producto:** Dashboard de técnico admite acceso directo pero no se ofrece en menú; rutas Enterprise son protegidas y no están anunciadas por los presets estándar. No ampliar privilegios automáticamente.
- Pruebas: `verify-mb02-warranties-role-alignment.test.mjs` PASS, navegación 8/8 PASS, flujo comercial 16/16 PASS, compilación PASS.
- **MB-02 estado:** avance de código PASS acotado, QA de roles reales pendiente en QA-06; issue #15 Inventario SALES sigue abierto hasta navegador; #12 y #13 siguen bloqueantes.
- No se modificaron usuarios, organizaciones, pedidos ni datos COMPU STORE, ni Publish/deploy.

## MB-03A — Órdenes de taller: error de carga visible y recuperación (04-nov)
- Se revisaron las pantallas existentes `OrdenesTrabajo.jsx`, `ExpedienteOT.jsx`, la función `createWorkOrder` y la máquina de estados. La recepción ya contaba con correlación e idempotencia; **no se reimplementó ni se creó una pantalla nueva**.
- **Brecha corregida:** una falla de `listWorkOrders` se representaba como `ordenes=[]` sin diferenciar entre vacío legítimo y consulta fallida. Ahora la vista principal presenta un aviso de error con reintento y evita mostrar lista/Kanban/«No hay órdenes» o contadores falsamente vacíos durante el error.
- Pruebas: `scripts/verify-mb03-orders-error-state.test.mjs` PASS; recepción atómica 24/24 PASS; comercial 16/16 PASS; compilación PASS.
- **Estado MB-03:** parcial, no validado en navegador; recepción→diagnóstico→reparación→entrega E2E (QA-07) sigue pendiente con fixtures aislados. No tocar órdenes COMPU STORE ni publicar.
- Seguir con una brecha concreta del expediente/diagnóstico (MB-03B), sin repetir contrato de recepción salvo regresión.

## MB-03B — Expediente OT: errores separados y consulta por empresa (04-nov)
- **Hallazgo corregido:** una falla de lectura de OrdenTrabajo se mostraba como «Expediente no encontrado», confundiendo caída temporal del servicio con OT inexistente o acceso denegado.
- **Código:** `src/pages/ExpedienteOT.jsx` ahora distingue error de consulta, ausencia de OT y contexto de otra organización. Agrega mensaje de error y reintento; consulta principal `OrdenTrabajo.filter` incluye `organization_id: effectiveOrgId` y la caché incorpora el tenant. Conserva guard multitenant y controles de capacidades de expediente.
- **Evidencia:** `scripts/verify-mb03-expediente-read-error.test.mjs` PASS; compilación PASS, flujo comercial 16/16, recepción atómica 24/24, navegación 8/8 PASS.
- **Estado:** código MB-03B cerrado; QA autenticado, diagnóstico/entrega en navegador y E2E con fixtures aislados aún **PENDIENTES**. No modificar órdenes COMPU STORE ni hacer Publish.
- **Próximo trabajo:** MB-03C buscar brecha real de diagnóstico, preparación de reparación o entrega sin reabrir recepción que ya superó contratos.

## MB-03C — Diagnóstico técnico: estado de lectura verificable (04-nov)
- **Hallazgo:** ExpedienteTecnico trataba los fallos de consulta del DMR y diagnóstico como «Sin DMR»/«Sin diagnóstico», dando la impresión incorrecta de que faltaban documentos en órdenes reales.
- **Corrección:** `src/components/expediente/ExpedienteTecnico.jsx` ahora distingue cargando, error de consulta y ausencia real para DMR y DiagnosticoTecnico; alerta de disponibilidad para documento diagnóstico y evidencias; botón de reintento de consultas fallidas. Se reutilizó el expediente existente, sin cambios de estados de OT ni mutaciones.
- **Evidencia:** `scripts/verify-mb03-technical-read-state.test.mjs` PASS, build PASS, `test:commercial-flow` 16/16 PASS, `test:delivery-atomicity` 35/35 PASS.
- **Estado:** MB-03C código PASS; QA de diagnóstico/reparación/entrega en navegador y E2E-OT-001 siguen pendientes. No se publicaron cambios ni se alteraron órdenes COMPU STORE.
- **Continuidad:** avanzar con MB-04 UX operativa o completar brechas justificadas de taller; no recrear módulos ni ejecutar QA E2E hasta el bloque previsto.

## MB-04A — Operación: órdenes atrasadas independientes del período de gráficas (04-nov)
- **Hallazgo corregido:** el panel `Operacion.jsx` filtraba las OTs por fecha de creación antes de calcular los atrasos, y ocultaba órdenes antiguas activas (como las vistas en la grabación) cuando se seleccionaba mes/semana.
- **Cambio:** conservar la consulta de órdenes de empresa/sucursal para calcular OTs activas, demoradas, en cola y técnicos con carga; aplicar el rango de fechas **solo** a las gráficas históricas que requieren período. El error de la consulta de OTs ahora muestra alerta y reintento, evitando interpretar un fallo como «0 atrasos».
- **Evidencia:** `scripts/verify-mb04-overdue-orders-period.test.mjs` PASS, navegación 8/8 PASS, Vite build PASS.
- **Limitación pendiente:** la consulta actual `OrdenTrabajo.filter(query, '-created_date', 500)` obtiene como máximo 500 órdenes. La mejora evita pérdida por filtro local, pero **no garantiza cobertura histórica total en organizaciones mayores**. Revisar paginación/backend apropiado y compatibilidad durante QA; no declarar exhaustividad.
- **Estado:** MB-04A código PASS; QA navegador/estadísticas reales pendiente. No se alteraron OTs ni se publicó.
- **Continuación:** MB-04B revisar si otras gráficas vacías corresponden a datos/período/carga o a un defecto demostrable; no inventar resultados.

## MB-04B — Gráficas y KPIs operativos confiables (04-nov)
- **Causa corregida:** el gráfico Carga por Técnico aún recorría `ordenesTrabajo` filtradas por fecha de creación, aunque los indicadores de carga actual y atraso debían conservar las OTs abiertas anteriores al período. Ahora usa `todasLasOrdenes` ya limitadas por empresa/sucursal/técnico; las gráficas históricas por estado conservan el período seleccionado.
- **Estados de carga/error:** cotizaciones pendientes y garantías por vencer distinguen consulta cargando/error de valor numérico real; muestran «—» mientras no haya resultado verificado y permiten reintentar los indicadores fallidos.
- **Aislamiento de sucursal:** garantía activa se consulta por empresa y sucursal efectiva (BRANCH_ADMIN fijo / selector ORG_ADMIN), no por todas las sucursales mientras el tablero indica una sola.
- **Validaciones:** `scripts/verify-mb04-operational-metrics.test.mjs` 2/2 PASS, navegación 8/8 PASS, Vite build PASS.
- **Límites:** consultas Base44 paginadas hasta 500; no declarar recuentos históricos exhaustivos por encima del límite. QA de datos reales, filtros y estados vacíos pendiente, sin editar órdenes. No publicado.
- **Estado:** MB-04A y MB-04B código PASS; MB-04 requiere QA visual y análisis de clasificación del catálogo «MANTENIMIENTO» antes de cierre funcional.

## Avance MB-05A — Adaptador transaccional candidato, SIN despliegue (04-nov)
- Revisión del escritor `base44/functions/_shared/auditEvent.ts` y ADR actual: el patrón `findExisting` → `AuditEvent.create` sigue **NO ATÓMICO**. La prueba `npm run test:audit-concurrency-boundary` volvió a reproducir dos filas bajo concurrencia; su PASS es prueba de defecto, **NO** solución.
- Se preparó `scripts/candidates/atomicAuditLedgerCandidate.ts` (CANDIDATO AISLADO, fuera de funciones backend vivas). Implementa digest SHA-256 canónico para campos inmutables, `INSERT ... ON CONFLICT ... DO NOTHING RETURNING` + lectura posterior para distinguir idempotencia de colisión; sin datos sensibles en el payload de ejemplo; falla cerrado si no existe conexión autorizada, la lectura es ambigua o cae el almacén.
- Pruebas `scripts/verify-p0-aud-01-candidate.test.mjs`: **4/4 PASS de lógica simulada**, incl. 8 llamadas concurrentes a simulación con restricción UNIQUE, dos empresas, colisión incompatible y caída. Modelo transaccional independiente SQLite 8 escritores PASS; prueba de identidad actual 9/9 PASS; build PASS. **Ninguna demuestra atomicidad PostgreSQL/Base44 real**.
- No se contrató ni conectó PostgreSQL, Render ni ningún proveedor externo; no se agregaron secretos, no se modificó `appendAuditEvent` productivo ni clones empaquetados; no se tocaron organizaciones ni registros reales. Los scripts son preparación de implementación, no mitigación P0 activa.
- **Dictamen: BLOQUEADO / NO-GO para auditoría concurrente.** Para cerrar #13 es imprescindible autorizar/configurar una base con restricción UNIQUE verificable o encontrar en Base44 una primitiva de escritura condicional/única realmente documentada y probada en runtime, integrar el escritor en todos los comandos con efectos de negocio, revisar fail-closed/reconciliación, y contar filas en un test concurrente real. No habilitar cobros reales basándose en las simulaciones.
- Orden de continuidad: MB-06 preparación de candidato y QA sin publicación; resolver decisión de persistencia antes del GO. El piloto sin efectos auditables no sustituye el criterio de liberación.

## MB-06 — Preparación de beta y QA único (04-nov)
- **Candidato fuente:** `1c1c8c2bb5f2ed9b7c1217d62e0f7541e49e2528` confirmado en GitHub y Base44 main; `get_app_status=ready`. La referencia local `remotes/github/main` estaba obsoleta; no hay indicio de merge pendiente por esa referencia.
- **Entregable maestro:** [`TRP-MB-06-BETA-CANDIDATE-QA-2026-11-04.md`](TRP-MB-06-BETA-CANDIDATE-QA-2026-11-04.md) con QA-01..09, bloqueos, evidencia exigida y plan de reversión.
- **Límite:** SHA de editor no valida versión backend efectiva, sin QA visual/E2E y sin publicación. Issues GitHub #12, #13, #15 permanecen abiertos; **NO-GO** para operaciones reales. Excel real pendiente jueves 05-nov.
- **Estado MB-06:** paquete documental y conciliación de fuente completados; liberación NO AUTORIZADA. No abrir una rama/PR de pruebas sin necesidad o autorización.

## Correcciones guardadas entre 2026-11-04 y este corte
| ID | Cambio | Evidencia / checkpoint | Estado correcto |
|---|---|---|---|
| COM-IMPORT-001 | Importador de productos y servicios (.csv/.xlsx), vista previa, mapeo, duplicados, confirmación | 6aeb5dbc77c245073cd31b87 | Implementado; importación real pendiente |
| COM-IMPORT-002 | Plantilla Excel .xlsx auténtica, columnas, ejemplos y hoja «Cómo usar» | 6aeb606f90f8fb83f7ff5678 | Código/build PASS |
| COM-IMPORT-003 | Duplicados reforzados, más campos, límite de archivo, prueba XLSX de ida/vuelta | 6aeb6174fd978da578485256 | Contratos PASS; QA con Excel real 05-nov |
| COM-QUOTE-PDF | Proforma PDF desde Cotizaciones y gestión cliente; generador común; corrección jsPDF; creación de dos PDFs con fixture | 6aeb636f045056ed04dac43c | PDF generado PASS; QA visual pendiente |
| UX-NAV-001 | Reset del scroll al cambiar módulo, respetando hash y scroll interno; tooltip de nombres truncados | 6aeb6c5a49e873f648c863fe | CERRADO en TRP con confirmación visual de Dirección General; otros SaaS no modificados |
| COM-CRM-006 | Conversión prospecto → cliente solo cierra tras éxito; previene doble clic y preserva formulario ante error | 6aeb6e68025ce9a020c44f1d | Código PASS; QA E2E pendiente |
| COM-QUOTE-007 | Preparar cotización / copiar enlace con errores diferenciados y bloqueo de clic repetido | 6aeb6fda96da1649eb3dcf6c | Código PASS; QA E2E pendiente; no equivale a envío real al cliente |
| POS-008 | Caja deja de auto-crear artículo diagnóstico y precio fijo ₡10.000 al abrir | 6aeb71148b9a0f7f121a4190 | Código PASS; QA visual pendiente |
| POS-009 | Bloqueo sincrónico de doble confirmación de venta; clave idempotente retenida | 6aeb72d44e13ab200e7471a1 | Código PASS; QA de concurrencia en runtime pendiente |
| COM-QA-002 | SALES consulta stock y precios sin costos, márgenes ni edición | 6aea60dcf531da81176fa1b5 | Contratos PASS; navegador/issue #15 pendiente |
| SEC-020 | Paneles SALES y OWNER vuelven a abrir después de corregir null.split | 6aea334ebebd14e65eecc39e | Confirmación visual de apertura, no de E2E |

## Backlog priorizado vigente
| Prioridad | ID | Trabajo pendiente | Estado | Criterio para cerrar |
|---|---|---|---|---|
| P0 | SEC-QA-015 / GitHub #15 | QA navegador Inventario SALES (lectura: stock/precio sin costo, margen ni controles) y contraste OWNER | PENDIENTE QA | Capturas y navegación con roles reales, sin cambios de registros |
| P0 | SEC-QA-COM | Revisar en navegador CRM, Cotizaciones, Proformas, Caja, recibos y alternancia SALES/OWNER | PENDIENTE QA | Recorrido solo lectura y permisos negativos evidenciados |
| P0 | SEC-013 / GitHub #12 | Identidad de prueba estable, dataset realmente aislado y QA multiempresa/multisucursal | BLOQUEADO | Membresías válidas, acceso positivo/negativo, capturas y logs sin usar COMPU STORE |
| P0 | P0-AUD-01 / GitHub #13 | AuditEvent con unicidad atómica entre escritores concurrentes | BLOQUEADO / NO-GO | Primitiva transaccional autorizada y probada en runtime con colisiones, múltiples organizaciones y reintentos |
| P0 | E2E-001 | Prospecto → cliente → cotización → aprobación → inventario → venta → pago → comprobante | PENDIENTE; depende de #12 y de autorización de prueba | Datos ficticios en entorno aislado, no contratos de código exclusivamente |
| P0 | RELEASE-001 | Conciliar código GitHub, checkpoint/editor Base44, funciones backend runtime, y publicar candidato | PENDIENTE / NO AUTORIZADO | SHA y versión verificables, QA de release y autorización explícita |
| 05-nov | COM-IMPORT-QA | Cargar Excel real, revisar detección de columnas, categorías, sucursal, precios, stock, duplicados y errores | PROGRAMADO PARA MAÑANA | Validación de vista previa y autorización previa a cualquier importación |
| P1 | COM-QUOTE-UX-QA | Ver proforma PDF final, conversión CRM y preparar/copiar enlace en navegador | PENDIENTE QA | Interfaz y PDFs revisados; sin envío real |
| P1 | POS-QA | Caja consulta artículos/servicios configurados, no auto-crea diagnóstico ni genera doble confirmación | PENDIENTE QA | Test de pantalla sobre datos ficticios/sin cobro |
| P1 | ADM-001 | Consola Super Admin: roles, alcance, usuarios y controles globales | PENDIENTE validación funcional | Matriz de permisos y flujos críticos verificados |
| P1 | SEC-001 | BRANCH_ADMIN, INVENTORY, CUSTOMER_SERVICE, TECHNICIAN, cambios de sesión y límites por organización | PENDIENTE QA | Accesos positivos y denegaciones comprobados |
| P1 | OT-001 | Recepción → OT → diagnóstico → reparación → prueba QA → entrega | PENDIENTE E2E | Recorrido real con fixtures aislados y evidencias |
| P2 | UX-VIDEO-002 | Validar órdenes antiguas de cola, gráficos vacíos, CRM sin leads, clasificación «MANTENIMIENTO» | OBSERVACIÓN NO CONFIRMADA | Diagnóstico read-only y decisión de producto, sin inferir defectos |
| P2 | UX-OTROS-SAAS | Aplicar patrón scroll-top a otros SaaS según su router | FUERA DE ALCANCE TRP | Abrir trabajos separados; no asumir despliegue transversal |

## Issues GitHub confirmados abiertos al corte
- [#12 SEC-013 — identidad QA aislada](https://github.com/neowisecostarica-rgb/techrepair-pro-app/issues/12).
- [#13 P0-AUD-01 — unicidad AuditEvent](https://github.com/neowisecostarica-rgb/techrepair-pro-app/issues/13).
- [#15 COM-QA — Inventario SALES/OWNER](https://github.com/neowisecostarica-rgb/techrepair-pro-app/issues/15).
- No cerrar automáticamente estos issues a partir de resultados estáticos ni de la revisión visual parcial.

## Orden de cierre recomendado
1. **Hoy:** cerrar lo documental y preparar checklist único de QA solo lectura (#15 y CRM/Cotizaciones/Caja), sin repetir tests.
2. **Jueves 05-nov:** importar la lista real SOLO tras previsualización validada; registrar PASS/FAIL real.
3. Resolver método seguro de prueba multiempresa (#12), ejecutar E2E aislado de una vez y cerrar gates.
4. Resolver auditoría atómica (#13) sin solución aparente ni nuevo coste no aprobado.
5. Conciliar SHA/editor/funciones desplegadas y dictaminar beta GO condicionado o NO-GO según evidencia.
6. Solo entonces autorización expresa de Publish/deploy.

## Referencias para la siguiente sesión
- docs/TRP-AUDIT-MASTER-STATUS-2026-11-03.md (historial completo)
- docs/TRP-CHECKPOINT-PAUSA-2026-11-03.md (historial de pausa, supersedido operativamente por este backlog)
- docs/TRP-UX-NAV-001-VIDEO-SCROLL-2026-11-04.md
- docs/TRP-P0-AUD-01-ATOMIC-LEDGER-ADR-2026-11-03.md
- GitHub issues #12, #13, #15


## Continuidad y cierre documental — jueves 05-nov-2026 (MB-06B)
- **Fuente actual comprobada:** Base44 main `e14995d522086675cf0c27ae119deb1adab0ac4e`, `get_app_status=ready`, `git status --short` limpio al iniciar esta sesión. Cambios posteriores al candidato funcional `1c1c8c2` afectan solo documentos (`TRP-P0-AUD-01` ADR, MB-06, README, AGENTS, backlog), según `git log --name-only`; **no prueban despliegue backend ni QA**.
- **Cierre MB-06B:** conciliación documental de SHA y clasificación ejecutiva de pendientes, sin recrear vistas, repetir suites aprobadas ni tocar datos. MB-06 preparación permanece COMPLETADA; release NO-GO y no autorizado.
- **Sin reaperturas:** UX-NAV-001 CERRADO; COM-IMPORT-001..003, COM-QUOTE-PDF, COM-CRM-006, COM-QUOTE-007, POS-008/009 y MB-01A/B, MB-02A, MB-03A/B/C, MB-04A/B permanecen implementados según evidencia del 04-nov. No declarar QA funcional PASS a partir de contratos.
- **QA mínima agrupada:** (1) Excel real: solo previsualización hasta autorización, columnas/precio/stock/tipo/sucursal/duplicados; (2) SALES/OWNER inventario, CRM, cotización/PDF y Caja en lectura; (3) cuando #12 permita fixture aislado, una sola ronda E2E Comercial+OT y pruebas negativas multirol; (4) #13 concurrencia REAL antes de operaciones sensibles; (5) matriz 1440/390 y conciliación runtime, decisión final.
- **Bloqueantes conservados:** #12 identidad y membresía aislada, #13 unicidad atómica auditada en runtime, #15 inventario SALES/OWNER navegador; no cerrar issues sin evidencia. Excel real NO RECIBIDO en esta sesión, no se afirmó previsualización.
- **Límites:** cero Publish/deploy, cero registros de COMPU STORE modificados, cero cambios de usuarios/roles o cobros. **Próximo avance seguro:** QA solo lectura y previsualización de Excel aportado por Dirección General, mientras la decisión sobre persistencia atómica queda pendiente de validación técnica/autorización.


## QA-01 · Análisis sin importación de Excel real (05-nov-2026)
**Fuente revisada:** `Stock In House Proveedores Octubre 2026.xlsx` aportado por Dirección General. **Solo lectura; no importado ni subido a TRP.**
- 10 hojas / 129 filas de artículos: HDDs 72, Laptops 14, CPUS 6, Monitores 14, Combos 4, Insumos 10, POS 2, Encapsulador 2, Docking Stations 3, Quemadores 2.
- Cantidad numérica solo en 73 filas (72 HDD y 1 CPU); 56 registros con `N/A`. **No interpretar N/A como 0**, ni inventario de terceros como existencia propia.
- **DEFECTO DE COMPATIBILIDAD ACTUAL:** `src/components/inventario/ImportarCatalogo.jsx` usa `readXlsxFile(file)` sin navegación de hojas, lee solo primera hoja; el libro no tiene una columna `Nombre`, sino combinaciones de marca/modelo/tipo/capacidad/serie/especificaciones, y los encabezados varían de ubicación por hoja. La lógica vigente mapearía `Tipo` a clase Producto/Servicio, aunque en varias hojas significa NUEVO/REF. No es importable directamente con seguridad.
- **Brechas de mapeo:** `numero_serie` existe en `base44/entities/Inventario.jsonc` pero no en `COLUMNS`/`ALIASES` ni en `itemData` del importador; `Especificaciones` requiere decisión de guardar en `descripcion` o campos técnicos estructurados; NUEVO/REF no es atributo de condición del esquema; Contacto del proveedor necesita decisión de relación con catálogo Proveedores; combos necesitan semántica de kits; distinguir precio de proveedor/costo vs precio de venta.
- **Acción sugerida de megabloque sin datos reales:** extensión del importador existente para múltiples hojas, detector de formato por hoja, nombre compuesto, precio origen vs venta, disponibilidad externa vs stock propio, serial/condición, mapeo de proveedor y vista previa de cada hoja; reglas con valores ausentes no deben generar existencias, costos ni precios falsos. Reutilizar entidades/servicios, no crear vistas duplicadas.
- **Estado QA-01:** ANÁLISIS ESTRUCTURAL PASS; PREVISUALIZACIÓN EN TRP NO VERIFICADA; IMPORTACIÓN NO AUTORIZADA. Requiere decidir origen de precios, propiedad del stock y destino de cada hoja antes de cambiar/importar.


### Decisión producto — búsqueda por código del cliente (05-nov-2026)
- **Regla aprobada:** `codigo_interno` TRP es identificador técnico y NO debe servir como búsqueda comercial. El cliente define su SKU; código de barras externo también puede utilizarse para buscar/escáner. El nombre sigue buscable.
- **Corrección acotada hecha:** `src/pages/Inventario.jsx` excluye `codigo_interno` del filtro de búsqueda; conserva `sku`, `codigo_barras` y `nombre`. Generación interna y visualización de código no se modificaron; no se afectó backend ni datos.
- **Validación técnica:** `verify-commercial-menu-route-alignment.mjs` PASS y `npm run build` exit 0. QA en navegador pendiente; no publicar. Revisar por separado cualquier buscador de Caja/POS y garantizar consistencia antes del release, sin ampliar esta corrección silenciosamente.
- **Aclaración adicional del Excel:** por indicación de Dirección General, Precio es precio de venta público y cantidades son existencias propias (cuando se informan); N/A no equivale a 0. Costo unitario no se deduce del precio de venta.

## TRP-IMPORT-004 — Cierre de código / continuidad 05-nov-2026
- **Evidencia definitiva**: `docs/TRP-IMPORT-004-CHECKPOINT-2026-11-05.md`.
- **Resultado**: parser multihoja integrado al importador existente; 15/15 pruebas sintéticas PASS y compilación Vite PASS; sin importaciones ni registros reales. Lectura local del Excel aportado: 10 hojas, **132 filas** (corrige apuntes previos de 129), 132 precios de venta, 76 cantidades numéricas y **ningún costo de compra**. No completar automáticamente esos valores.
- **Implementado en fuente**: lectura multihoja, normalización por hoja y fila, nombres compuestos, categoría existente, sucursal explícita, SKU y barcode de cliente separados del código interno TRP, número de serie independiente, control de duplicados, N/A y costo desconocido bloqueados, plantilla XLSX extendida.
- **Bloqueo**: actualización del servicio `createInventoryItem` para persistir serie quedó en código fuente pero la herramienta Base44 rechazó la aplicación al backend por imports compartidos `../_shared/*`; runtime NO VERIFICADO, NO cerrar ese gate.
- **QA reservada**: abrir archivo real en la interfaz con rol autorizado, confirmar 132 filas y conteos por hoja sin importación; revisar ventas/POS y búsqueda, categorías/sucursal y datos faltantes; no cargar a COMPU STORE.
- **Estado**: TRP-IMPORT-004 CÓDIGO PARCIALMENTE COMPLETADO / QA BLOQUEADA, RELEASE NO-GO; #12, #13, #15 continúan abiertos. No publicar ni habilitar operaciones reales.

## TRP-IMPORT-005 — 05-nov-2026
Diagnóstico de bloqueo de bundling cerrado: los imports `../_shared/*` existentes quedan fuera del ámbito permitido por el empaquetador de edición Base44. Candidato de bundle aislado esbuild: 8/8 comprobaciones PASS, 83760 bytes, import externo único del SDK y cero rutas relativas. Pruebas de importador 15/15 PASS. Fuente productiva conservada; archivo candidato temporal en `/tmp`, **no desplegado**. No hubo escrituras de COMPU STORE. Ver `docs/TRP-IMPORT-005-CHECKPOINT-2026-11-05.md`. **Estado: solución técnica candidata PASS; runtime NO VERIFICADO; NO-GO.** Continuar con validación aislada y QA real; no cerrar #12/#13/#15.

---

## ACTUALIZACIÓN MAESTRA — SÁBADO 07-NOV-2026 · PRE-QA COMPU STORE

**Este apartado reemplaza el estado operativo antiguo de las secciones del 04–05 nov; conserva el historial anterior solo como referencia.** Estado de MAIN al cierre previo: `d522311a47bfe85e4abfee8d83cb4b3929981879`. Fuentes de verdad actualizadas: `docs/TRP-PRE-QA-COMPUSTORE-MEGABLOCKS-2026-11-07.md`, `docs/TRP-CODEX-LEGACY-ZIP-COMPARISON-2026-11-07.md` y checkpoint de MAIN del 07-nov.

### Cerrado / no repetir
- [x] **MB-AUD**: bloqueo CAS de auditoría por organización implementado y registrado en 23 consumidores de backend. Simulación concurrente PASS y prueba nativa Base44 `update_entities` con dos solicitantes: 1 éxito/1 rechazado. Cubre el defecto read-then-create entre escritores cooperantes; no equivale a índice UNIQUE ni transacción ACID.
- [x] **MB-INVENTARIO**: 4/4 registros actuales de Compu Store correctamente asignados a sucursal Tres Ríos; cantidades verificadas 1/0/0/0; no reimportar ni tocar precios/stock.
- [x] **MB-CAJA**: versiones backend de ventas y anulación registradas; 29/29 pruebas de venta atómica PASS; 16 ventas pagadas históricas conservadas.
- [x] **MB-USUARIOS-COMERCIALES**: ORG_ADMIN, BRANCH_ADMIN y SALES activos, con user_id y usuario Base44 coincidente; dos TECHNICIAN también vinculados.
- [x] **MB-RELEASE**: paquetes de función reconciliados; API de despliegue aceptó versión del checkpoint; URL pública redirige correctamente a login; Base44 MAIN READY. No afirmar UX QA.
- [x] **MB-CODEX-PREP**: encargo de auditoría diferencial ZIP antiguo vs MAIN redactado y guardado, sin ejecutar la comparación.

### Pendientes de verdad — trabajar por evidencia, no repetir contratos
| Prioridad | ID | Pendiente | Responsable / criterio de cierre |
|---|---|---|---|
| P0 | COMPU-QA-2026-11-09 | QA real de Compu Store el lunes 9-nov: CRM→cotización→proforma→Caja, inventario visible, PDF, búsqueda, cobro/reintento y permisos positivos/negativos | Compu Store reporta PASS/FAIL con evidencia; nosotros corregimos defectos |
| P0 | P0-AUD-01 / #13 | Verificar CAS de auditoría en flujo **runtime real** e identificar limitaciones de lease y ausencia de UNIQUE/ACID; revisar trazabilidad de nuevas ventas | Ingeniería/QA de Compu Store, sin asumir exactly-once absoluto |
| P0 | QA-IDENTIDAD / #12 | Recorrido autenticado multiusuario y aislamiento por sucursal/organización; el testing agent previo quedó atascado en onboarding | QA real de roles, sin creación improvisada de cuentas ni duplicación de pruebas |
| P0 | COM-QA / #15 | Revisar por interfaz que SALES vea stock/precio pero no costo/margen ni edición; verificar OWNER/ORG_ADMIN | Capturas reales y permisos efectivos |
| P1 | USR-TECH-UNLINKED | Tercera membresía TECHNICIAN aparece `active`, pero carece de `user_id` y no coincide con User de Base44 | Determinar si es invitación pendiente o cuenta obsoleta; vincular únicamente al usuario correcto con autorización |
| P1 | AUD-HISTORICAL | La consulta a AuditEvent de Compu Store devolvió cero eventos aunque existen 16 ventas `pagada` | Distinguir datos previos del backend de nuevos eventos; no modificar ni fabricar historial |
| P1 | INVENTARIO-EXCEL-REAL | 10 hojas/132 filas de archivo histórico: QA de previsualización, series, SKU, proveedores, N/A, costos ausentes, stocks y duplicados; no reimportar al tenant de Compu Store | Cliente decide si se realizará importación futura, con respaldo y autorización |
| P1 | POS-CONCILIATION | Comprobar reintentos, cancelación lógica de borradores, cobros y reserva/consumo de stock bajo datos ficticios y sesión autorizada | QA lunes; cero escrituras no autorizadas |
| P1 | OT-E2E-001 | Flujo Taller: recepción→OT→diagnóstico→cotización→reparación→prueba→entrega | QA funcional después del comercial |
| P1 | CODEX-LEGACY-ZIP-001 | Comparar primeros ZIP con MAIN para detectar funciones perdidas, reemplazadas o retiradas por seguridad | Codex; obtener ZIP original (no disponible como ZIP en Biblioteca); reporte diferencial, sin merge/deploy |
| P2 | UX-RESTANTES | Revisar presentación móvil, navegación, tabla en cola, gráficos vacíos y consultas paginadas | Abrir defectos concretos solo si QA los reproduce |

### Correcciones directas en MAIN — 18-nov-2026
- **Typecheck:** de 3.149 a 379 diagnósticos (-2.770; 88,0 % menos) al declarar props reales de componentes UI compartidos: Button, Card, Input, Label, Textarea, Badge, Alert, Tabs, Select, Table, Dialog, Toast, AlertDialog y DropdownMenu. No se desactivó `checkJs` ni se suprimieron archivos con `@ts-nocheck`.
- **Corrección funcional Cotizaciones:** `FormularioCotizacion` ahora pasa `effectiveOrgId={organizationId}` a `CrearClienteRapido`; antes enviaba `userAccount` y el componente exigía `effectiveOrgId`, por lo que impedía crear un cliente nuevo desde una cotización.
- **Corrección funcional Taller:** `DashboardOrgAdmin` ahora proporciona a `RecentOrders` un manejador para abrir `/expediente/:id`; antes la tarjeta aceptaba clic pero no navegaba por ausencia de callback.
- **Regresión técnica:** Vite build PASS, ESLint PASS, contrato flujo comercial 16/16 PASS y contrato integridad comercial 12/12 PASS. Sin Publish, datos, permisos, backend ni Render modificados.
- **Pendiente:** 379 diagnósticos de tipos/lógica y QA de navegador autenticado de ambos recorridos. No confundir reducción de diagnósticos con igual número de bugs de negocio resueltos; NO-GO general sin los gates históricos.

### Checkpoint para continuar
- Código: `d522311a47bfe85e4abfee8d83cb4b3929981879`, previo al apunte documental histórico; para estado actualizado usar checkpoint Base44 de 18-nov.
- Enlace publicado: `https://tech-repair-pro-f473d080.base44.app`.
- **PLAN CRITERIO:** cerrar por megabloques en MAIN, reutilizar controles probados, conservar inventario Compu Store y no repetir suites sin cambios. No declarar QA aprobado por el cliente en su nombre.

## Actualización de continuidad — viernes 20-nov-2026 · Prioridades P0/P1 y protección del SOT

**Este apartado es el corte operativo más reciente; los bloques históricos anteriores no se borran ni se reinterpretan.** Leer [TRP-CONTINUIDAD-P0-P1-2026-11-20.md](TRP-CONTINUIDAD-P0-P1-2026-11-20.md) para la matriz integral de producto y el handoff paralelo a la web comercial. La definición oficial del producto sigue siendo MB2 del 15-sep; OT/Expediente y flujo F0–F8 intocables.

- **P0 código corregido:** React Query 429 conserva control de reintento y se repararon dos errores TS2339 de tipado en `src/lib/query-client.js`; `typecheck`, `lint`, `build` PASS. Controles de consultas OT 9/9 y backend 429 8/8 PASS en modelo/contrato. Fuente backend del checkpoint previo ya incluía deduplicación de contexto en `operationalGateway` y respuesta 429/Retry-After en tres gateways; la versión runtime aún requiere reconciliación. Ninguna función backend se editó en esta sesión.
- **P0 auditoría:** test de concurrencia heredado estaba desfasado respecto a CAS por organización. Reemplazado el fixture del test (no writer productivo): 3/3 PASS de modelo, incluyendo escenario negativo sin CAS verdaderamente atómico que **duplica**. P0-AUD-01 #13 **NO-GO**, no existe verificación de unicidad durable ACID.
- **P0 datos/OT:** 39 OTs históricas de Compu Store preservadas y visibles en captura autenticada reciente. El problema de cuota `entity_list` estaba probado en logs; el 403 de métricas financieras se investiga por separado. No se borró ni importó ningún registro.
- **P0 QA y seguridad:** #12 fixture/identidad sintética, #15 Inventario SALES/OWNER, pruebas multitenant/roles, validación de efectos externos, E2E comercial y técnico, reconciliación backend/editor/publicado y autorización de release **PENDIENTES**. Sin Publish, infraestructura nueva, cobros, emails ni mutaciones de Compu Store.
- **P1:** onboarding hacia primera OT, coherencia visual Hoy/Negocio/Operación, QA Super Admin, importación Excel multihoja en vista previa, reportes a escala (evitar truncamiento por límites) y contextualización de Calidad/Reciclaje sin borrar capacidades. Continúan en desarrollo/QA, no certificados en runtime.
- **Roadmap:** MB3 branding/posicionamiento, MB4 packaging, MB5 web comercial en otro chat, MB6 piloto, MB7 runtime/cutover, MB8 QA humano E2E, MB9 publicación autorizada. No crear un roadmap paralelo ni inventar pricing.
- **Regresiones:** SDK 58 firmas, identidad 7/7, autorización 9 grupos, CRM 8/8, flujo 16/16, comercial 12/12, inventario 22/22, venta 29/29, seguridad 7/7 + round2 13/13, sesión 10/10, Super Admin 5/5, policy 12/12, recepción 24/24, entrega 35/35, CAS modelo 3/3; todos PASS en fuente/fixtures. No confundir con QA autenticado.


## Continuidad A1 NEOWISE Quality Engineering — 2026-11-23
- App oficial 695d708948469128f473d080, baseline 3b5b74f (actualización de paquetes sobre b6e1f8f). Se preservan definición MB2, roadmap y todos los pendientes previos.
- Skills realmente consultadas: `neowise-zeus-orchestrator` y `neowise-web-qa` como procedimientos documentales del Skills Hub, `base44-remote-dev` como skill de proveedor. Activación nativa NEOWISE no confirmada.
- Typecheck (alcance jsconfig, no global), lint, build PASS. Regresiones: seguridad round2 13/13, policy 12/12, sesión 10/10, comercial 16/16, venta 29/29, entrega PASS, presupuesto OT 9/9, concurrencia de modelo PASS (NO certifica atomicidad durable).
- De 13 suites FAIL del 19-nov, 4 ya pasaban; 9 fallaban al inicio. Se corrigieron exclusivamente tres scripts de contrato: tokens públicos (8/8), notificaciones (6/6), provisión (6/6), mediante patrones independientes de comillas y conteo de invocaciones await sin incluir declaración; no se alteró backend. Quedan seis FAIL por triage: enterprise-asset-control, enterprise-offboarding, enterprise-onboarding, enterprise-mutation-audit, enterprise-branch-isolation, enterprise-subject-matching. No calificarlos como bugs productivos sin evidencia.
- P0 sin cierre: #13 unicidad durable de auditoría, #12 E2E sintético y efectos externos, #15 QA autenticado de Inventario SALES/OWNER, 403 métricas y reconciliación runtime. No ejecutar Testing Agent con seed de PII ni mutar Compu Store. NO-GO release.
- Nueva dirección aprobada para planificación: TRP Community, gratuito permanente, minimalista, mismo core/seguridad, publicidad discreta; preservar F0–F8 de producto integral y funciones avanzadas. Definir entitlements backend, límites y costo por tenant, privacidad, soporte y modelo de anuncios contextuales/patrocinadores. NEOWISE Ads como capacidad reutilizable futura, sin implementar ni activar cobros/ads antes de viabilidad y QA. No introducir precios o planes definitivos sin aprobación.

### Decisión de Dirección — publicidad centralizada en Maegency (23-nov-2026)
TRP Community será consumidor de espacios/campañas administrados desde Maegency (My Agency), no propietario de un gestor publicitario independiente. NEOWISE Ads queda como concepto transversal bajo Maegency, que ya dispone de la capacidad futura Sponsored Wi-Fi (referencia Wandafy aportada por Dirección, por verificar). TRP solo integrará un contrato de entrega contextual de anuncios, sujeto a diseño posterior, privacidad, aislamiento de datos y costos. No compartir datos de órdenes, clientes, equipos o facturación con anunciantes. No implementar ni activar publicidad todavía; analizar el hub completo antes de definir arquitectura. Fuente cruzada: `neowisecostarica-rgb/maegency-app` — `docs/MAEGENCY-CAPABILITY-SOLUTION-REGISTRY.md`, bitácora 23-nov. No modifica gates P0 ni NO-GO de TRP.

## A2 — NEOWISE QA Enterprise · 2026-11-23
- Baseline c06b314. Se consultaron las seis suites Enterprise y los handlers actuales de activos, onboarding y offboarding; se repararon exclusivamente sus seis scripts de verificación para tolerar espacios, comillas y renombrado del bundler, conservando los predicados de seguridad. Se reforzó la comprobación del filtro de Equipo por organización y vínculo hijo-padre/sucursal en las creaciones.
- 53/53 controles estáticos de las seis suites PASS. Regresión completa de los 56 scripts test:* de package.json: **56/56 PASS**, typecheck configurado y lint PASS. Las 13 suites históricas en FAIL ya pasan en código. No equivale a E2E, ni certifica atomicidad, unicidad o aislamiento runtime.
- Hallazgos pendientes de revisión P0/P1 Enterprise: replay por operation_key de apertura/activos devuelve registros antes de comprobar alcance del registro devuelto; comprobar colisiones de clave entre sucursales/recursos, asignación sin sucursal, integridad audit tras mutaciones y concurrencia. No se explotó ni reprodujo en datos reales; no modificar backend que auto-sincroniza sin autorización. Registrar estos casos en matriz sintética junto con #12/#13.
- Skills: metodología documental neowise-web-qa y neowise-zeus-orchestrator recuperada en A1; base44-remote-dev para ejecución. No se cambió backend, datos, roles, ni publicación. Siguiente A3: preparar validación aislada de Ventas/Taller, diagnóstico de 403 métricas y contrato de seguridad de replays. NO-GO hasta evidencia runtime y E2E. Community/Ads centralizado en Maegency se conserva.

## A3.1 — Taller/Ventas: integridad de lecturas financieras y operativas · 2026-11-23
- Baseline 96ecab7. Skills: `neowise-web-qa` y `neowise-zeus-orchestrator` (procedimientos documentales recuperados en A1), `base44-remote-dev` (ejecución directa). Sin Builder AI, Publish, modificaciones de datos ni funciones backend.
- DashboardOrgAdmin: clave de caché de finanzas incorpora organización, rol, sucursal y período; respuestas OT malformadas dejan de convertirse en listas vacías; consultas financieras/OT sin retry automático, con recuperación manual; errores no se presentan como ceros, se omiten gráficos/listas de OT no verificadas, y se evita sugerir setup incompleto por consultas fallidas o aún cargando.
- Finanzas: consultas de métricas y series separadas por rol/sucursal y período; BRANCH_ADMIN sin sucursal no inicia lecturas; respuesta incompleta se rechaza; error de métricas impide mostrar KPI falsos, error de serie no equivale a ausencia de ventas, con reintentos manuales. Backend conserva roles y guard de sucursal.
- Nuevo contrato `node scripts/verify-a3-financial-read-states.mjs`: 8/8 PASS. `npx tsx scripts/verify-ot-rate-limit-backend.mjs`: 8/8 PASS; `node scripts/verify-ot-query-budget.mjs`: 9/9 PASS; comercial 16/16 y venta atómica 29/29 PASS; typecheck, lint y build PASS. Son pruebas de fuente/mocks y compilación, no QA de navegador ni producción.
- El 403 histórico de getFinancialMetrics y 500 específico de listWorkOrders NO están reproducidos ni cerrados. El código candidato contiene contrato 429 y mitigación de cuota, pero runtime no reconciliado. Pendiente A3.2: QA sintético de roles y operaciones comerciales/taller, sin seed de PII, verificar efecto externo y captura segura del 403/500 en lectura autorizada. A4: seguridad/replay, ledger durable #13. NO-GO general. Mantener Community y publicidad centralizada Maegency.

## A3.2 — QA sintético de Taller/Ventas · 2026-11-23
- Baseline d53394f. Nuevo `scripts/verify-a3-synthetic-qa.mjs` ejecutado mediante tsx: 31/31 PASS. Seis roles, dos empresas, tres sucursales, membresías canónicas, denegación cross-tenant y branch scope, permisos comerciales/técnicos, proyección de inventario SALES vs OWNER y política de correo con transporte falso y cuatro configuraciones no productivas. No red, no cuentas reales, no envío externo.
- Regresiones ejecutadas: recepción atómica 24/24, asignación 22/22, Smart Intake 23 + 12 contratos fuente, técnico multiusuario 7 grupos, inventario PASS, venta atómica 29/29 y entrega atómica PASS. Son simulaciones independientes, no recorrido E2E conectado ni runtime remoto.
- Skills aplicadas: neowise-web-qa y neowise-zeus-orchestrator como procedimientos documentales recuperados en A1; base44-remote-dev para ejecución directa. Sin cambios en backend, datos, permisos, publicación o anuncios.
- A3.2 simulaciones cerradas; QA autenticado real permanece bloqueado por identidad QA aislada, efecto externo efectivo y reconciliación de versión. 403/500 históricos no cerrados. Siguiente A4: reproducir riesgos de replay en fixture sintético y evaluar ledger durable #13, sin sincronizar backend sin autorización. Preservar todos los gates y Community/Maegency Ads.

## A4.1 — Seguridad avanzada: replay Enterprise y ledger · 2026-11-23
- Baseline 4c134eb. `npx tsx scripts/verify-a4-enterprise-replay-boundary.mjs`: 3 defectos reproducidos con handlers fuente y SDK/autoridad simulados (activos, onboarding, offboarding): replay por clave devuelve registro de otra sucursal de la misma empresa. No prueba explotación ni paridad runtime. Prioridad P0 de seguridad antes de release.
- Candidatos aislados en `scripts/candidates/enterprise-replay/` (no se importan en runtime): guard de sucursal sobre registro previo, conflicto de activo/acción/estado o nombre de sujeto. 9/9 controles candidatos PASS (3 negativas cross-branch, 3 replay válido, 3 conflicto). Solución parcial: falta identidad inmutable completa del payload, verificación del actor, auditoría en replay tras fallo, sucursal nula y validación de rama/tenant, concurrencia y revisión antes de integración. No desplegar estos archivos directamente.
- P0-AUD-01: 3/3 pruebas del límite CAS (una reproduce duplicado), 4/4 candidato PostgreSQL con mock, modelo SQLite 8 escritores una fila por clave. No certifica PostgreSQL remoto, ni atomicidad entre negocio y auditoría. Mantener #13 abierto; reutilizar ADR y SQL ya existentes, investigar conexión aprobada y prueba remota aislada antes de cualquier migración.
- Skills: neowise-web-qa y neowise-zeus-orchestrator como procedimientos documentales anteriores; base44-remote-dev para ejecución. Sin cambios en funciones runtime, datos ni infraestructura. Siguiente A4.2: endurecer candidato replay con semántica completa y reconciliación del ledger; aprobación específica antes de sincronizar backend. NO-GO general.

## A4.2 — Replay proof and integration gate · 2026-11-23
- Baseline 45ae83b. New isolated `scripts/candidates/enterpriseReplayProof.mjs` and `scripts/verify-a4-replay-proof.test.mjs`: 19/19 PASS, validates committed receipt, tenant/branch/actor/resource/action/key/payload fingerprint; rejects missing/pending audit, legacy missing hash, malformed payload and changed fields. Existing A4.1 reproduction 3/3 and candidate 9/9 remain. No backend import/integration.
- New integration gate `docs/TRP-A4-REPLAY-LEDGER-INTEGRATION-GATE-2026-11-23.md`: durable reservation, normalization per action, reconciliation after partial writes, receipt authority, privacy and runtime acceptance. PostgreSQL not in sandbox PATH, no external service provisioned. #13 and Enterprise replay P0 remain open. Do not deploy candidate as-is; QA authenticated remains pending.
- Skills: base44-remote-dev execution (procedure from prior blocks), neowise-web-qa / neowise-zeus-orchestrator documented methodology. Next A4.3 decide approved isolated persistent storage and backend integration; can advance independent A5 onboarding review without declaring security closed. No production writes, Publish, roles, ads or costs.

### A5/A6 — Comunidad y crecimiento orgánico en Instagram (23-nov-2026)
Idea de Dirección: invitar a los técnicos de TRP a visitar y seguir la cuenta oficial de Instagram. Propuesta de UX: CTA voluntario «Únete a nuestra comunidad de técnicos» después de activar el taller o en la sección Comunidad; acceso al producto gratuito nunca condicionado a seguir, dar like o compartir. URL oficial configurable, pendiente de confirmar; no inventar cuenta ni hardcodear. Contenido futuro: tips, guías, novedades, experiencias de técnicos y feedback; medir clics agregados sin afirmar que equivalen a follows. Sin implementación, publicación o creación de cuenta en esta intervención. Preservar roadmap A5/A6 y gates de seguridad.

## A5.1 — Onboarding autónomo · 2026-11-23
- Baseline a93b280. Corregido candidato frontend: distinguir falla de identidad de cuenta desactivada, recuperación por verificación antes de repetir creación, no aceptar arbitrariamente múltiples invitaciones, comprobar readiness/owner/sucursal devueltos por backend antes de wizard. Propagar sucursal principal a invitación de roles scoped, guard síncrono de doble clic, validación de correo y copy sin prometer entrega. Equipo opcional para técnico independiente. No prometer acceso a todas las funciones ni no duplicación sin evidencia durable.
- `node scripts/verify-a5-onboarding-contract.mjs`: 12/12 PASS de fuente; provisioning 6/6, identidad 7/7, recepción 24/24; lint/typecheck/build PASS. No QA de navegador ni registro real. Plan inicial backend sigue basic; no activar Community ni cambiar entitlements. Backend inviteUser puede enviar correo, no invocado en QA. Riesgos pendientes: provisioning concurrente y recuperación de membresías no activas, persistencia de wizard, selección multi-org/invitaciones, monedas/idiomas completos, QA con identidades aisladas, envío externo, Community e Instagram configurable.
- Skills: base44-remote-dev consultada y ejecutada; metodología documental neowise-web-qa y neowise-zeus-orchestrator de A1. Sin Publish, datos, funciones backend o cobros. A5.2 pendiente; A4.3 y NO-GO permanecen.

## A5.2 — Continuidad de onboarding y comunidad · 2026-11-23
- Baseline 9dcc9e0. Progreso UX local por app/usuario/organización (solo identificadores y paso), reanudación en la ruta Onboarding tras verificar membresía ORG_ADMIN activa, organización READY/activa y sucursal principal activa perteneciente al tenant mediante gateway. No concede autoridad; no garantiza recuperación en otro dispositivo ni reanudación automática desde cualquier ruta. Se limpia al salir hacia recepción o Mi Día. No se guarda formulario ni datos de clientes.
- CTA Instagram voluntario en paso final, configuración pública de build VITE_TRP_INSTAGRAM_URL; no URL oficial inventada, se oculta si falta o es inválida, se valida HTTPS/perfil/host sin query ni redirecciones. No se rastrea follows ni se condiciona acceso. Pendiente confirmar URL, localización completa y eventual configuración central de plataforma.
- Nuevo test `node --test scripts/verify-a5-onboarding-progress.test.mjs` 13/13, contrato A5 12/12, provisioning 6/6; typecheck/lint/build PASS. Backend conserva plan basic; no activar Community ni pagos. Sin QA autenticado/visual ni cambios en backend, datos o Publish.
- A5.3 pendiente: países/monedas/idiomas, verificación del plan real y recuperación remota, completar onboarding E2E con identidades aisladas. A4.3 NO-GO permanece. Arquitectura web comercial y SaaS separados, una autoridad de identidad/planes en SaaS; preservar apps existentes. Skills: base44-remote-dev ejecución, neowise-web-qa y neowise-zeus-orchestrator metodología documental anterior.

### A6.1 — TRP Community: estrategia creativa y UGC (23-nov-2026)
- Dirección creativa aprobada para backlog: mockumentary original de humor de taller, cámara documental, miradas a cámara, silencios y situaciones reales exageradas; identidad propia, sin copiar personajes, guiones ni marca de The Office. Rodri como posible talento UGC.
- Audiencia: técnicos independientes y pequeños talleres. Tono humano, cercano, humorístico y compartible. Piezas iniciales: «Solo una revisadita», papelito perdido/OT sin registro, taller sin sistema (WhatsApp y papeles), «¿Ya está listo?» y cobros/repuestos olvidados. TRP aparece como solución sin exagerar capacidades no certificadas.
- Entregables pendientes: A6.1a biblia creativa y tono oficial; A6.1b diez guiones originales para Rodri; A6.1c calendario Reels/Instagram, CTA voluntario y prueba de formatos UGC; A6.1d medición agregada de alcance, visitas y activación, sin PII de taller. Confirmar cuenta oficial y autorización de talento antes de publicar. No condicionar acceso gratuito a follows.
- Coordinar con TRP sitio web y Maegency Ads (hub centralizado). Mantener la prioridad A4/A5 de seguridad y activación; no crear campaña, activar anuncios ni gastar presupuesto en esta etapa.

## A5.3a — Robustez de activación y formulario de negocio · 2026-11-23
- Baseline 83aece4, con A5.1/A5.2 preservados. Corregido acceso al getter localStorage: si está bloqueado, el almacenamiento UX es opcional y no interrumpe bootstrap, reanudación o salida. No concede autoridad ni resuelve recuperación remota.
- StepBusinessDetails: formulario nativo con validación de email, guard síncrono de doble guardado y de salto durante escritura; campos deshabilitados mientras guarda. País/moneda: labels vinculados, una columna en pantallas estrechas. No cambiar opciones de moneda sin conciliar formatos y contratos en todo TRP.
- Evidencia: progress 16/16 (incluye getter bloqueado y dos contratos fuente), A5 12/12, provisioning 6/6, identidad 7/7; typecheck configurado, lint y build PASS. Sin navegador autenticado, sin cambios backend ni datos, sin Publish.
- Skills: base44-remote-dev (instrucciones y ejecución directa); neowise-web-qa y neowise-zeus-orchestrator (metodología documental previamente recuperada del Hub, no activación nativa confirmada). A5.3b: conciliar moneda/país/i18n y plan backend, recuperación remota y QA real. A4.3, ledger #13, aislamiento #12 y release NO-GO siguen abiertos. A6.1 creativo registrado, no implementado.

## A5.3b — Confirmación de plan y diagnóstico internacional · 2026-11-23
- Baseline f779975. Alta nueva verifica respuesta de bootstrap y consulta independiente de contexto: mismo usuario, tenant, OWNER activo, país, moneda, organización READY y plan basic / entitlement core / licencia active. Comprueba además sucursal principal coincidente. Si no se confirma, ofrece revalidación sin repetir alta en la misma sesión; no concede privilegios ni activa Community. Recuperación durable tras reinicio y QA real siguen pendientes.
- Corregido getter localStorage de inicialización i18n para evitar caída global si el almacenamiento está bloqueado; conserva selección de idioma del navegador. No se tradujo todo el onboarding.
- Evidencia: 18/18 pruebas nuevas (contextos sintéticos, inicialización i18n, contrato fuente), 12/12 A5, 16/16 progreso, 8/8 i18n foundation; typecheck, lint y build PASS. No se ejecutó bootstrap real.
- Hallazgo P0 de lanzamiento internacional: 35 archivos fuera de diccionarios contienen símbolo CRC, incluyendo POS, cotizaciones, PDF, recibos, portales; DTO publicOrganization no proyecta moneda y Venta/Cotizacion/Garantia no declaran currency. Selectores onboarding y Super Admin tienen catálogos dispares. No ampliar mercados ni cambiar monedas de registros existentes hasta definir moneda histórica de documentos, proyección pública autorizada, redondeos, impuestos, importación y formato por tenant; no inferir USD o CRC de idioma. A5.3c: diseño de contrato monetario y migración segura, prueba de montos en CRC/USD/MXN/EUR; autorización necesaria para backend.
- Skills: base44-remote-dev consultada y ejecutada, neowise-web-qa / neowise-zeus-orchestrator metodología documental previa. Sin Publish, funciones backend, usuarios/datos ni cobros. A4.3/#12/#13/#15, 403/500, QA runtime y A6.1 pendientes; NO-GO.

## A5.3c — Contrato monetario internacional · 2026-11-23
- A5.3b recuperado en HEAD 18f65c6 y 18/18 PASS repetido. No se perdió el código de activación ni la documentación.
- Fuente de diseño: docs/TRP-A53-MONETARY-CONTRACT-2026-11-23.md. Candidato aislado scripts/candidates/monetaryContract.mjs: 23/23 PASS en CRC/USD/MXN/EUR y cinco locales; conserva moneda histórica explícita, rechaza datos ambiguos, mezcla de moneda y referencias cross-tenant. Sin importaciones runtime.
- Comercial 12/12 y venta atómica 29/29 PASS, modelos/contratos. No se modificó ningún documento existente, esquema, función backend, permisos ni plan. No se ha certificado operación internacional.
- Pendiente A5.3d: inventariar flujos monetarios y fixtures históricos, preparar integración por fases; autorización antes de sincronizar funciones/esquemas. NO-GO general e internacional. Preservar A4.3, #12/#13/#15, 403/500 y A6.1.
- Skills: base44-remote-dev consultada y ejecutada; neowise-web-qa y neowise-zeus-orchestrator como metodología documental recuperada en A1, no activación nativa confirmada.

## A5.3d — Inventario de flujos y revisión histórica · 2026-11-23
- Baseline e977365. Matriz de diez frentes en docs/TRP-A53-MONETARY-INTEGRATION-MATRIX-2026-11-23.md. Hallazgos P0 internacional: 13% fijo en POS/commercialIntegrity; importador elimina símbolos y deduce separadores sin autoridad monetaria. No alterar cálculo o importación productiva.
- Candidato aislado scripts/candidates/monetaryHistoryReview.mjs, solo propuesta en memoria, 19/19 pruebas PASS. No reetiqueta históricos por moneda actual o símbolo; exige evidencia revisada por documento/tenant, preserva importes y snapshot existente; discrepancias a revisión. Contrato A5.3c 23/23 PASS repetido. No backend, schemas, datos, cobros ni Publish.
- Skills: base44-remote-dev consultada y ejecutada; neowise-web-qa y neowise-zeus-orchestrator metodología documental previa. A5.3e pendiente autorización explícita de backend/esquemas y entorno sintético. NO-GO general/internacional; A4.3 y A6.1 preservados.

## QA-ENV — Recuperación de Test Data y gate de ejecución · 2026-11-23
- Dirección autoriza reutilizar entorno existente o crearlo si no existe. API Apps comprobada nuevamente: app oficial 695d708948469128f473d080, dev_environment_enabled=true, private_with_login. RC1 6a6221f95d2f41658640181a y CAS CERT 6a831a96fe7af85246647a99 existen, no tienen fecha de publicación y no tienen Test Data habilitado; no modificarlos ni crear copias.
- API de entidades disponible no documenta selector Test Data para lectura/escritura; no ejecutar writes mediante ella. No hay navegador autenticado disponible en esta sesión. El SDK instalado no expuso en búsqueda textual mecanismo explícito data_env; no inferir que query string prueba aislamiento backend.
- Revisados efectos: processOTEvent/handleOTLifecycleEvent aplican política de correo según env, valor efectivo no verificado; manageOrgUser y adminCreateOrganization invocan inviteUser directamente (riesgo no cubierto por política correo OT). No cambiar secret global ni invitar usuarios, no iniciar Testing Agent/seed.
- Nuevo candidato offline scripts/candidates/qaEnvironmentGate.mjs: 2 tenants, 3 sucursales, 13 identidades ficticias de rol nativo user, dominio reservado example.invalid. NO son cuentas creadas ni correos de acceso reales. Gate estricto de 10 evidencias; 14/14 pruebas unitarias PASS + 31/31 simulaciones A3 repetidas. Sin efectos reales.
- Siguiente: verificar selector Test en preview autenticado y contexto efectivo de funciones; identificar método documentado de escritura exclusivamente Test; preparar cuentas de QA controladas y bloqueo de todas las salidas por entorno, incluido inviteUser/workflows/webhooks, sin afectar producción. No sembrar datos reales. A4.3 y A5.3e continúan bloqueados hasta evidencia y autorización de sincronización backend. Skills: base44-remote-dev, neowise-web-qa y neowise-zeus-orchestrator (metodología documental previa).

## QA-ENV.2 — Matriz de identidades y paso operativo · 2026-11-23
- Baseline 1873231. Recuperado QA-ENV previo, gate 14/14 y A3 31/31 repetidos. Nueva matriz scripts/verify-qa-matrix-13-identities.mjs: 140/140 checks PASS, 13 identidades, 2 empresas, 3 sucursales, incluyendo email sin ID, suspensión, cruces tenant/sucursal, proyección INVENTORY SALES/OWNER y permisos. Helpers fuente con mock; no sesiones reales.
- Runbook docs/TRP-QA-TEST-DATA-OPERATOR-GATE-2026-11-23.md, documentación oficial Base44 corroborada: usar Testing link/Preview Test; datos separados, usuarios y efectos externos no aislados. Acción requerida: operador habilita vista Test en preview y comparte testing link sin Publish. No crear nuevo TRP ni ejecutar Testing Agent/seed.
- Skills: base44-remote-dev consultada y ejecutada, neowise-web-qa y neowise-zeus-orchestrator metodología documental previa. No cambios backend, datos, secretos ni publicación. QA transaccional y A4.3/A5.3e NO-GO hasta evidencia real.

## QA-ENV.3 — Acceso y auditoría de automatización · 2026-11-23
- Super Admin confirmado por API sin cambios de cuenta. Testing link recibido: HTTP 401 sin autenticación; publicado distinto. Embed oficial no declara destino Test y no existe navegador conectado al enlace en esta sesión. No se emitió token, no se cambió privacidad ni se solicitó contraseña.
- API workflows: Gateway — OTEvent Consumer activo, create OTEvent -> processOTEvent args {}; 0 runs devueltos (no demuestra ausencia de ejecución). Revisados contrato de identidad/payload, alcance tenant/branch y efecto correo condicionado por secret global; falta certificar principal/payload/contexto real y exclusión de efectos QA. Riesgo de repetición concurrente antes de processed; pendiente prueba específica. No se ejecutó workflow.
- Evidencia y paso operativo: docs/TRP-QA-ENV-ACCESS-WORKFLOW-GATE-2026-11-23.md. Operador abre testing link con sesión existente, verifica indicador Test y Data > Test > Organization sin mutaciones y comparte evidencia sin PII. Sin Publish, seed, pagos, invitaciones, backend ni cambios en clientes. NO-GO transaccional.

## QA-ENV.4 — Evidencia móvil y contraste de organizaciones · 2026-11-23
- Operador autenticado como Super Admin en host share-- de TRP (captura móvil); consola presenta 2 organizaciones activas, 2 suspendidas, 4 usuarios activos, 1 transacción (volumen mostrado 11.3K), alerta de 1 organización sin sucursal. Aparecen Compu Store, Soluciones Caraigres y Tecno Usados dos veces.
- Contraste directo de lectura API Organization, proyección name/status únicamente: devuelve exactamente las cuatro organizaciones con dos activas y dos suspendidas, coincide con la consola del enlace. No prueba por sí solo que Test y Production compartan BD; podría ser copia, contexto incorrecto o datos previos. No hay aislamiento certificado; no usar enlace para escrituras.
- Siguiente: editor Base44 > Data > Test y Production, comparar recuento/lista Organization en cada selector de forma read-only; confirmar Preview Test. Si Test está poblado con datos reales, no limpiar/sembrar automáticamente; diagnosticar origen y contexto, separar dataset sintético antes de E2E. Investigar organización sin sucursal y nombres duplicados sin asumir corrupción ni modificar cuentas. Sin cambios runtime ni publicación.

## QA-ENV.5 — Laboratorio independiente autorizado · 2026-11-23
- Dirección autorizó preparar entorno independiente si Test Data no resulta utilizable. El operador confirmó que la vista previa del enlace de prueba vuelve a mostrar las mismas organizaciones reales. Suspender escrituras por ese enlace; no desactivar Test Data ni cambiar producción.
- RC1 y CAS CERT: list_directory accesible, run_command rechazado por gestión externa del código. Se preservan como referencias históricas, no se modifican ni borran.
- Remix oficial TRP principal sin historial de chat ni secret_values. Requisitos API: shared_secrets=[]; no clonación solicitada de valores. Nueva app TRP — QA Laboratory (DO NOT PUBLISH), ID 6b05082dcec60a91bcc0a9a5, privada y last_deployed_at=null. Editor: https://app.base44.com/apps/6b05082dcec60a91bcc0a9a5/editor/preview. Estado inicial processing, copia aún no certificada.
- Primera consulta read-only devuelve cero registros en Organization, Branch, UserAccount, Cliente, Venta, OrdenTrabajo e Inventario. Secretos listados: ninguno. Workflow Gateway — OTEvent Consumer en copia: inactive. Repetir después de ready y verificar todos los esquemas, versión, IDs y ausencia de referencias operativas a producción. No asumir aislamiento definitivo durante copia.
- Siguiente: certificar código/appId y aislamiento de datos/efectos; configurar protección QA solo en laboratorio, verificar que no haya credenciales reales y que invitaciones/cobros/automatizaciones estén bloqueados, después dataset sintético de 13 identidades y recorrido E2E. No usar cuenta real en transacciones, no Publish, no seed de Testing Agent, no nuevos servicios de pago. NO-GO transaccional hasta verificación. Producción permanece intacta.

## QA-FUNC.1–2 — Continuidad laboratorio · 2026-11-23
- Laboratorio 6b05082dcec60a91bcc0a9a5 listo, 2 organizaciones, 3 sucursales, 3 clientes sintéticos; consulta posterior confirma que las organizaciones reales del principal permanecen separadas. Sin publicación.
- Corrección portátil lectura OT en laboratorio: 340f823, checkpoint 6b050aa138d2846c714c2c5e. Contrato records, errores explícitos y paginación segura; 130/130 pruebas. No promovida aún.
- Cuarentena exclusiva laboratorio: 5fc7068, invitaciones bloqueadas, correos OT suprimidos; 207/207 pruebas adicionales de código/mocks. Total 337/337; lint/typecheck/build PASS. NO promover cuarentena a principal. Falta reconciliación runtime, identidades nativas, E2E y ledger durable; 403 financiero pendiente. Mantener NO-GO.

## PROMOTION.1 — Transferencia selectiva QA-FUNC.1 · 2026-11-23
- Autorización dirección: trasladar mejoras comprobadas a TRP principal, sin Publish en este bloque. Respaldo previo 6b0510e9ad9df38bf1aab2bc (c400eb7).
- Aplicado diff exacto del laboratorio 340f823: 7 archivos frontend/pruebas; Dashboard, OT, Cola, Kanban, helper paginación y dos pruebas. No backend, esquemas, secretos, workflows ni registros modificados. 30/30 regresiones sobre principal, lint/typecheck/build PASS. Pendiente QA visual y publicación autorizada; no afirmar runtime público actualizado.
- No trasladar cuarentena QA-FUNC.2. Finanzas QA-FUNC.3 permanece en laboratorio por falta de sesión real. P0 auditoría durable/E2E y lanzamiento siguen abiertos.

## RF-D04-003 — Revenue First · continuidad 2026-11-24
- RF-D04-REPORT-001 y 002 archivados en docs como reconstrucciones retrospectivas de contenido, no transcripciones literales de la interfaz. Baseline principal 1c9218926f6b17a2ebb590a07bc97cc1261e3b73 y lab 7976b9c7e005a4f2b8abf60c793d136f7d9eb28f; seis checks tipo/lint/build PASS preservados. PROMOTION.1 50e6ad6c y cuarentena exclusiva lab preservadas. Issues #12/#13/#15 abiertos. 403/500 no cerrados, runtime publicado sin SHA certificado.
- CEOs consulta directa de entidades: RF-09 pendiente, RF-08 crítico pendiente, RF-07 diferido; acciones identidad/ledger, QA comercial/taller e importador pendientes. Sin escritura en CEOs.
- RF-QA-001: consulta directa 24/11: lab 2 organizaciones QA Taller Alfa/Beta, 3 sucursales y 3 clientes con relaciones correctas; principal 4 orgs IDs disjuntos. Lab UserAccount 0 y User 1 admin; 13 identidades siguen modelo, no sesiones. No mutaciones hasta gate de efectos/credenciales/runtime. No crear otro laboratorio.
- RF-SEC-001: conservar OperationLedger, AuditEvent, Idempotency Key, Transactional Outbox, Authorization Gateway, External Effects Policy, Reconciliation y Correlation ID; UNIQUE org+operación en persistencia autoritativa. A3 solo diseño; no aprovisionar ni implementar sin autorización posterior.
- RF-DG-FREE-ADS-001: Community condicionado; MyAgency A06 única autoridad de NEOWISE Ads; propuesta patrocinios B2B contextuales en panel gratuito, no documentos/OT/comprobantes/procesos críticos/comunicaciones a clientes; pagados inicialmente sin terceros; identificación patrocinado, tenant/plan server-side, frecuencia, privacidad, medición verificable y kill switch. No activar ni comprometer inventario. Menús QR Free en espera. Precios candidatos sin ratificar. Costos Base44/Render y unit economics sin conciliar; separar cobros efectivos y proyecciones.
- Preservar TRP-BETA/VENTAS/IMPORT y A1–A8; agrupar QA humano lunes-viernes, no solicitar secretos. NO-GO producción, Community, publicidad y A3 mutacional. Siguiente: confirmar checkpoint documental, workflows/configuración y sesiones QA independientes; no debilitar permisos.

## RF-D04-004 · A2.1 — Authenticated QA Readiness · 2026-11-24
- Preservado checkpoint 6b059eeadab00dbd672d2f7b / fa92998faf74f4fb2510d7137cc5184b9c35af8f; 148 PASS focalizadas, seis checks técnicos y 61 históricas QA-FUNC.4. REPORT-003 resguardado retrospectivamente (no exportación literal); 001/002 también reconstrucciones.
- Manifiesto canónico recuperado: 6 roles Alfa, 6 Beta, SALES Alfa secundaria, Super Admin adicional; example.invalid offline. API provisions/embed-url documentadas; sin garantía explícita de no envío en provisionamiento, no invocadas. GET backend-functions truncado en ambos, sin paginación; agent-profile confirma current runtime, Vite SPA, native auth y Core backend-only. No código funcional ni datos modificados.
- Runbook docs/RF-D04-A21-AUTHENTICATED-QA-2026-11-24.md; pack docs/RF-D04-COMMERCIAL-PACK-2026-11-24.md con 12 prospectos públicos, entrevista y demo narrativa. No contactos, no usuarios nuevos. Coordinar intervención única RF-QA-001 con DG. A3/producción/Community/Ads/cobros NO-GO. Mantener Ads A06, costos Base44 compartidos USD50/mes, Render centralizado previa autorización.

## RF-D04-005 · doble frente · 24/11/2026
- CEOs RF-DG-SYNC-002 leído en docs/CEOS-PORTAFOLIO-AGENDA-MAESTRA-2026-11-23.md, SHA 0cf557f6be4c7bb4464d3622f3c707bc262181c3; RF-QA-001 centralizado, RF-SEC/PAY, Ads A06, RF-08 y jornada L-V. No escritura CEOs. Preservar CP 6b05ac3a86b37ba7a1a31550 / 164873eb0681bf5b2015841e884bf30bf464e163 y 148+6+61 pruebas históricas.
- REPORT-004 reconstrucción guardada (no exportación literal), fichas/mensajes cinco prioritarios y storyboard ficticio en docs/RF-D04-PROSPECTS-005-2026-11-24.md y RF-D04-DEMO-SYNTHETIC-005-2026-11-24.md. Sin contactos ni calificación confirmada.
- PPTX original respaldado en Biblioteca /ZEUS/Checkpoints/TRP_presentacion_comercial.pptx, libfile_725681b6e2d88191a1395145bc23f8b0; recuperado 117815 bytes, SHA256 aad20b4117491c6469ce50684e4cdd3340750ecc395a4463abd09ca002b5588b coincide original, ZIP íntegro. Pack/guion/cartera persistentes en repositorio.
- Runtime: catálogos code/coding ofrecen lectura de fuente, no huella de despliegue individual; no repetir GET backend-functions truncado. User Provisioning/Embed live_preview candidatos, no tokens/usuarios/invitaciones; revocación mediante deprovision documentada a evaluar, sin ejecución. A2.1 BLOCKED a cargo RF-QA-001 corporativo; A3/producción/Community/Ads/cobros NO-GO. Base44 USD50/mes corporativo; Render esperar autorización/inventario.
- Cambio concurrente de plataforma detectado antes del commit documental: f3285f823a50f08c598320e8c6a5fe3e34890413, @base44/vite-plugin 1.0.53 -> 1.0.54 en package.json/lock; no solicitado por D04. No revertir automáticamente. Las seis pruebas técnicas históricas no certifican esta dependencia nueva; regresión focalizada antes de RC.

## RF-D04-CLOSE-001 · Cierre jornada 24/11/2026
- Recuperación interentornos: docs/RF-D04-CLOSE-001-RECOVERY-2026-11-24.md. Principal y lab separados; referencias previas preservadas, sin promoción. 209 históricas, QA-002.1 10, QA-002.2 27, QA-002.3 24 y controles técnicos registrados por alcance; no E2E. Cierre documental exclusivo.
- Retomar Reparaciones → Repuestos → Inventario → Control de calidad → Entrega → Garantía → Seguimiento. Después caja/conciliación/facturación, A3 previa autorización, QA autenticado RF-QA-001 central y promoción controlada. Community HOLD; producción/publicación/Ads/cobros NO-GO. Activos comerciales respaldados, sin contactos. No repetir auditorías ni pruebas de cierre.

## TRP-FULL-DELIVERY-001 · Megabloques 26/11/2026
- MB-01: promoción selectiva QA-002 al principal, commit 1d689f88fdb6f4daa02cd19ef878573b5f5986c2, CP 6b084a59c7a6406771f5d089; 57/57 focalizadas, lint/typecheck/build PASS previos.
- MB Taller/Repuestos/Calidad: commits cfa6da1, e0710f3, 92479cb; seis archivos UI modificados. Confirmación de actividad/OT, protección local contra doble acción, solicitudes con estados confirmados, errores de lectura explícitos, clave de entrega estable en sesión, ajuste de stock con payload fijo ante respuesta incierta, calidad con guard de sucursal y actor backend. Typecheck/lint PASS; QA funcional diferido por Dirección. No equivalen a atomicidad durable ni pruebas de runtime.
- Pendientes: conciliación de pagos a proveedores (actualmente dos escrituras independientes), caja/facturación, garantía y seguimiento, ledger autoritativo, aislamiento QA autenticado y reconciliación release/runtime. No publicar ni modificar registros históricos. No nuevos laboratorios ni créditos Builder. NO-GO entrega hasta QA final.

## TRP-FULL-DELIVERY-001 · Consolidación comercial 26/11/2026
- Posventa: comprobantes preparados con registro confirmado, envío manual separado, guard local, validación de destinatario; garantías con error/reintento, scope UI y clipboard confirmado. Seguimiento CRM registra mensaje no enviado antes de habilitar canal externo.
- Cuentas por pagar: lectura explícita de facturas y abonos, límite conservador, discrepancias visibles sin cambiar históricos. Contención UI: deshabilitado el registro por dos escrituras independientes; falta writer financiero autoritativo y bloqueo backend de bypass. No declarar módulo operativo completo.
- Typecheck/lint PASS; QA integral diferido por Dirección. No publish, no cambios de datos ni transacciones reales. Pendientes caja/arqueo/cierre, emisión fiscal, ledger durable, efectos externos e aislamiento runtime. MB-08 preservación no equivale a backup de registros certificado.

## TRP Production First · 2026-11-26
Dirección autoriza implementación directa en principal y recuperación selectiva de laboratorios existentes; no nuevos laboratorios. Preservar datos históricos y evitar efectos externos reales. operationalGateway: contención de mutaciones SupplierPayment y update/delete PurchaseInvoice; alta factura valida proveedor activo tenant, fechas, importe, saldo inicial cero y consulta de duplicados. No garantiza unicidad concurrente; writer financiero durable y QA runtime pendientes. No declarar pagos habilitados ni publicación certificada.

## MB-10A · NEOWISE Ads · 2026-11-26
Integrados catálogo adPlacements.js, componente WorkspaceAdSlot.jsx y montaje superior en Layout.jsx. Política null por defecto: sin anuncios, sin espacio reservado ni llamadas externas. Catálogo lateral definido, montaje lateral pendiente. No inferir elegibilidad de Organization.plan legacy. Requiere política backend por tenant, consentimiento comercial, plan gratuito confirmado y configuración de formatos; preview no equivale a campaña activa. Typecheck/lint PASS. QA visual final pendiente. Deploy público a cargo de Dirección.

## MB-14 · Executive Intelligence · 2026-11-26
Aprobado Business (advanced) y Corporate (enterprise). Integrados página, menú, ruta fallback y getExecutiveReport con autorización backend, licencia activa, ADVANCED_ANALYTICS y tenant/sucursal canónica. Business consulta por sucursal; Corporate organización completa para ORG_ADMIN. Indicadores agregados de ventas, taller, cotizaciones, gastos, clientes, inventario y garantías; 7/30/90 días y comparativa anterior; fuentes incompletas no disponibles. Perspectivas CEO/CFO/Gerencia son filtros visuales, no nuevos roles. Typecheck/lint PASS. Pendiente QA autenticado, paginación completa, fechas/moneda histórica certificadas, reportes automáticos, historial, alertas, PDF, EVA, permisos independientes. Sin datos de prueba, sin envío ni publicación.


## TRP-MEGA-FINAL-001 · Certificación modular — Superadmin 30/11/2026
- Dirección General solicita revisar código y certificar módulo por módulo usando skills NEOWISE. Aplicar NEO-CONTROL-001, NEO-REV-003, Revenue First y patrón NEO-CERT-001, sin crear otro motor ni modificar flags/entitlements hasta acreditar QA. Orden inmediato Superadmin; después conservar prioridad comercial existente CRM/cotizaciones/inventario/ventas/cobros y taller/OT, con gates de identidad, persistencia y aislamiento.
- Baseline 6e2f764; captura autenticada SUPER_ADMIN carga /Saas, resumen con 1 alerta; usuario reporta que pulsar Estado de plataforma no hace nada. No se confirmó Test Data. Código Saas.jsx deriva sección de useLocation().hash; SidebarMenu.jsx Link usa fragmento; App.jsx resetea scroll por tab. Estado de plataforma y Auditoría tienen render condicionado a incidencias/registros; Pilot es informativo. adminOverview llama identityGateway con hasPlatformAuthority y proyecciones de Organization/UserAccount/SuperAdminAudit/entitlements; fuente no acredita versión efectiva.
- Ejecuciones locales: verify-superadmin-hash-navigation 19/19 PASS (regex estático), test:superadmin-lifecycle 5/5 PASS, test:controlled-pilot 10 grupos PASS, verify-commercial-catalog-drafts 17/17 PASS, verify-superadmin-overview-fail-closed y verify-superadmin-secondary-read-state 2/2 PASS. test:multiuser-navigation FAIL después de seis PASS, aserción CFO (ExecutiveIntelligence.jsx usa CFO/CEO como filtros visuales; no evidencia de rol indebido). No sumar como E2E.
- Próximo gate P0: reproducir interacción real con las seis secciones (incluida ruta sin hash), contrastar URL y contenido visible; corregir navegación/estados vacíos de forma acotada y probar acceso negativo, errores y datos reales de lectura. No alterar controles de piloto ni habilitar mutaciones sin Test Data aislado. Certificación Superadmin NO-GO; MB-07/#13, MB-12 y MB-13 conservan estados previos.
- Skills consultadas: manual y Orchestrator/catálogo del Skills Hub como procedimientos documentales; Base44 platform, frontend, backend-functions, entities y remote-dev. Activación nativa NEOWISE no acreditada. Sin modificaciones funcionales, producción, datos, cobros, nuevos laboratorios, recursos o Builder IA.


## TRP SUPERADMIN · Bloque 01 — Navegación y estados explícitos
- Alcance exclusivo Superadmin; reutilizado Saas, SidebarMenu y búsqueda existente. Rutas ?section= con compatibilidad # anterior, encabezados y sección activa, estados vacíos/indeterminados de salud y auditoría, límite de 10 registros, fecha recorded_at, cinco idiomas. Buscador montado en layout de plataforma; consultas tenant deshabilitadas para SUPER_ADMIN. Sin cambios backend, permisos, entidades ni datos.
- Validaciones: navegación 22/22, catálogo 17/17, lecturas 2/2, lifecycle 5/5, piloto 10 grupos PASS; lint/typecheck/build PASS. Contratos locales, NO E2E. QA autenticado pendiente: seis secciones, búsqueda, móvil, recarga y volver; no certificar hasta comprobar. Se conserva incidente CFO del contrato general fuera de alcance. Sin Publish, cobros ni Builder IA.

## TRP-SA-MEGA-FINAL-001 · Command Center — cierre de implementación y QA técnico
- Conservada baseline `1512f57`, checkpoint `6b0e13d03894503aceb6da9a`. Implementación: 10 secciones administrativas, auditoría filtrable/paginada (hasta 200 registros disponibles), seguimiento QA de módulos de solo lectura sin motor de certificación, proyección estructural `pilotByOrg` dentro de `adminOverview` con autorización existente, sin IDs de operador, sin mutación del piloto. Cambios de usuario/sucursal delegados al contexto autorizado de Settings; diálogo de plataforma solo consulta. Catálogo de cuatro planes y políticas efectivas permanecen separados; sin cambios de precios, límites, permisos o datos reales.
- Evidencia local: navegación 30/30, suite focalizada 25/25, lifecycle 5/5, piloto 10 grupos, i18n navegación 7/7; lint/typecheck/build PASS. Multiuser-navigation: 6 grupos PASS, FAIL preexistente CFO por literal de perspectiva en ExecutiveIntelligence, no corregido fuera de alcance. No E2E autenticado. Revisión de despliegue efectivo del nuevo campo piloto pendiente; no se ejecutó Publish ni cobros, ni se autorizó cambio de producción. Certificación persistente y enforcement no implementados; requiere reutilización de NEO-CERT-001 y evidencia, no duplicar motor. QA móvil, formularios, acceso contextual, consultas reales y operaciones aisladas pendientes. NO-GO para certificación integral hasta superar gates.

## TRP-SA-MEGA-FINAL-002 · cierre compatible y entrega a Codex
- Orden Dirección: único escritor por app; no nuevo megabloque, apps, repos, Publish, Builder IA ni cobros. Baseline 7a0ec12, checkpoint 6b0e1aff8f0c96b4bae80fcb. Patrón Creators APP 6af5e8c3206b84eadab8d012 c1450ca recuperado de CapabilityRelease, creator-access-policy/server y MB02. Skills NEOWISE aplicadas como procedimiento documental (RF-HANDOFF-001, AGENTS, precedentes Premium Web Design, Web Audit/QA, seguridad multiempresa y checkpoint); no activación nativa acreditada.
- Implementado en plataforma: licencias efectivas por organización y capacidades/límites canónicos; oferta v2 separada de los tres paquetes vigentes; cinco idiomas para nuevas etiquetas; seguimiento de evidencia técnica histórica por módulo, referencia de revisión y etapas NEO-CERT-001; bloqueo de operaciones comerciales conocidas sobre piloto y guardas de doble envío. No nuevos servicios, entidades activas ni motores de autorización. Candidato de esquema CapabilityRelease y adaptador de licencia/entitlement en scripts/candidates, gate comercial false, ausencias/duplicados/revisión obsoleta/evidencia inválida deniegan. No conectado al runtime ni certificado; preservar permisos de clientes actuales. No se hizo migración ni asignación de cuatro planes, pues Free/enforcement durable y matriz definitiva siguen pendientes; evitar convertir catálogo en licencia. No se tocaron datos ni cobros. Piloto conserva consulta estructural y backend existente, no habilitado.
- Evidencia focalizada de esta intervención: 9/9 pruebas (candidato y Command Center); lint/typecheck/build PASS; código 121ced212879f8736fc5fcc49568accb60c9d2ed antes de este registro. QA integral aplazado a fase final TRP según orden. No E2E autenticado ni confirmación de despliegue efectivo. Registro persistente real y enforcement de nuevas capacidades BLOCKED por falta de autoridad de certificación integrada y persistencia durable acreditada; no desplegar esquema candidato automáticamente. No afirmar bloqueo de funcionalidades legacy no evaluadas. Pendientes trasladados al cierre TRP, no abrir otro megabloque aquí. Estado de certificación comercial NO-GO. Turno de escritura ZEUS liberado expresamente a Codex tras checkpoint; no más cambios desde este chat hasta nueva coordinación. Verificar SHA de checkpoint y GitHub main por lectura; no force push, reset ni merge autónomo.

## TRP-MEGA-FINAL-001 · Fases 1–2 · Conexión CRM → Cotizaciones · 30/11/2026
- Dirección autorizó implementación y Codex liberó turno. Baseline 0cea6b2ee6d503c5849542e97bbd30964ab4fbbe coincide Base44 y GitHub main; checkpoint de origen 6b0e2c54af33e2576cd56778 referido por handoff, sin restauración. 46 páginas, 66 entidades, 63 directorios de funciones.
- Avance funcional: CRM permite abrir cotizaciones del cliente convertido; contexto de navegación ligado a usuario, tenant, rol y sede, consulta puntual vía operationalGateway existente, rechazo de registro ausente/ambiguo/cruzado, filtro de cotizaciones y cliente fijado para nueva cotización. No crea registros automáticamente ni modifica autorización backend. Archivos src/pages/CRM.jsx, src/pages/VentasCotizaciones.jsx, src/components/cotizacion/crmQuoteFocus.js; commit funcional 7522cbb.
- Evidencia local: nuevo contrato verify-crm-quote-focus 14/14, CRM/Customer360 8/8, commercial-flow 16/16, typecheck/lint/build PASS. QA autenticado diferido a fase 6. Advertencia Browserslist no bloqueante. Sin afirmar certificación E2E.
- Fase 1 persistencia certificación y cuatro planes efectivos siguen abiertos: candidatos existentes scripts/candidates/capabilityCertification.mjs y capabilityRelease.schema.json no desplegados. No autosincronizar cambios incompatibles a entidades/funciones ni migrar contratos legacy sin gate específico. MB-07/#13 sigue P0; continuar conexiones independientes. Skills Base44 consultadas, metodología NEOWISE recuperada de RF-HANDOFF-001; 15 originales completas no acreditadas.
- Sin Publish, Builder IA, nuevos recursos, cobros o cambios de datos. Mantener escritor ZEUS Ingeniería y única cola. 

## TRP-MEGA-FINAL-001 · Fase 1 · Contrato candidato de certificación y cuatro planes · 2026-12-01
- Dirección General asume continuidad de ingeniería por autorización del usuario. Baseline 90d181df32fbfec1668af0945f7b44febcb872ce, respaldo 6b0ee4fa66119ef3e0b1c309; GitHub main idéntico antes de escribir. Se conserva el escritor único como regla; no existe lock técnico acreditado en CEOs.
- Código candidato offline: scripts/candidates/capabilityCertification.mjs fortalece transición locked → admin_qa → certified, evidencia por revisión, autoridad plataforma sin impersonación, aislamiento QA, condiciones de identidad/organización/sucursal/licencia explícita para adaptador futuro; commercial release sigue false. scripts/candidates/fourPlanContract.mjs reutiliza snapshot comercial V2, asignación explícita sin fallback legacy, cuotas consultivas, preservación de historial/OT ante downgrade. Almacenamiento expresado en MiB como supuesto técnico candidato pendiente de ratificación. No constituye reserva atómica ni autorización runtime. Matriz completa de capacidades por operación y prueba positiva de concesión comercial contextual quedan pendientes; no afirmar enforcement.
- Evidencia nueva: 12 pruebas focalizadas nuevas y 20 regresiones previas, total 32/32 PASS; lint, typecheck, build y diff check acumulado PASS. Commit de código 73cccfc03c6cf45fcab249bd1dfb24e8d2dcb713. No E2E, no certificación persistente. Advertencia Browserslist histórica no bloqueante.
- Solo archivos scripts/candidates y pruebas; no entidades, funciones activas, frontend, datos, precios ni permisos productivos alterados. Sin Publish, Builder IA, cobros, Ads ni contratación. Skills Base44 oficiales y metodología NEOWISE documental consultadas; originales NEOWISE completos no acreditados.
- Siguiente acción dentro de Fases 1–2: completar matriz de capacidades por operación con separación rol/contrato, tests aislados de autorización positiva/negativa y conexiones operativas independientes inventario → ventas → caja → taller. Persistencia autoritativa, transiciones concurrentes, MB-07/#13, QA aislado #12 y QA E2E siguen bloqueados/no certificados. No migrar legacy ni activar piloto transaccional. Mantener RF-09 y NO-GO comercial.

## TRP-MEGA-FINAL-001 · Fases 1–2 · Matriz comercial y continuidad operativa · 2026-12-01
- Dirección confirma que no hay clientes en uso y autoriza megabloques agresivos; no equivale a permiso para borrar datos, publicar, contratar, activar cobros/Ads o retirar protecciones. Baseline 852b0e71d18ffcec40a0310f3e9d3436521b6014, respaldo 6b0eeba9c0033edde3a11fac.
- Implementado frontend real: matriz V2 de 21 grupos funcionales acumulativos en cuatro planes y cinco idiomas (src/config/trpPlanMatrix.js, PlanMatrixPanel.jsx, Saas.jsx); separa oferta propuesta de contrato efectivo y certificación. Free mantiene seguridad, OT y cobro de servicio; no concede POS retail ni CRM avanzado. Sin ratificar nuevos precios, cambiar contratos ni activar límites. Los grupos no equivalen a matriz de permisos por operación ni registro de certificación real.
- POS: después de respuesta confirmada de venta se invalidan 25 familias de consultas existentes de inventario, cotizaciones, ventas, taller, garantías, expediente y finanzas mediante operationalRefresh.js; fallos de refresco no convierten una venta confirmada en cobro fallido. No nueva escritura financiera, no duplicación de garantía, no cambio de autorización backend. No certifica consistencia transaccional ni cierre de caja.
- Evidencia: 33/33 PASS (5 nuevas, 28 regresiones), typecheck, lint y build PASS, commit de código f2e2f05c63bf26983361e3fd87205561b1dc03a3. Advertencia Browserslist histórica. Sin QA visual/autenticado ni verificación de runtime publicado. No cambios backend, esquemas, datos, cobros, Ads, infraestructura o Publish; cero Builder IA.
- Próximo bloque: autoridad de certificación persistente y matriz por operación; abordar gates de persistencia/concurrencia MB-07/#13 y aislamiento #12, continuar mejoras independientes de taller/stock/caja y WEB. No declarar GO por compilación. Mantener RF-09 y piloto transaccional NO-GO hasta pruebas reales.

## TRP-MEGA-FINAL-001 · Fases 1–2 · Registro persistente de solicitudes QA · 2026-12-01
- Dirección autoriza implementación intensiva sin clientes activos; preservar datos, no Publish, no cobros/Ads/contratación/Builder IA. Baseline 27bd7d0a667220098605fb04870eba3d0ebedde8, respaldo 6b0eeff1f2859f922b3c1bb6.
- Incorporada entidad CapabilityRelease con RLS cerrada en las cuatro operaciones; esquema confirmado por API Base44. Reutilizado manageCommercialCatalog y autorización canónica para leer y solicitar QA de 21 grupos, revisión QA específica, sin nueva función ni motor de permisos. Actor/fecha del servidor, lista cerrada, lectura de confirmación, duplicados en conflicto, sin elegir ganador. No certificación definitiva, revocación ni activación comercial; no cambia contratos ni permite acceso a módulos. Concurrencia durable no acreditada, no afirmar idempotencia atómica.
- Superadmin: CapabilityQaRegistry en Certificación, cinco idiomas, confirmación explícita, bloqueo de reintentos ante incertidumbre y refresco. No se ejecutó ninguna solicitud real. Backend puede sincronizarse automáticamente al guardar; versión efectiva de función y QA autenticado siguen pendientes. No se publicó frontend ni se modificaron registros de clientes.
- 39/39 PASS con mocks (16 nuevos + 23 regresiones), typecheck/lint/build/diff PASS; código b8eadfcad048266fabbd9254af4056b981614b49. Advertencia Browserslist histórica. Skills Base44 backend/entities/RLS consultadas, metodología NEOWISE documental; originales completos no acreditados.
- Pendiente transición certificada/revocación con evidencia y persistencia concurrente, vinculación a licencia/entitlement/rol/sucursal, matriz por operación, cuatro planes efectivos y QA E2E. Siguiente: resolver gates MB-07/#13 y #12, avanzar conexiones operativas compatibles, preservar RF-09 y NO-GO piloto transaccional. No afirmar que el registro está certificado en runtime.

## TRP-MEGA-FINAL-001 · Fases 1–2 · Evidencias QA, matriz de operaciones y confirmación de inventario · 2026-12-01
- Baseline a18220d75dcd67d7d8c9afbc551f55770eb2f455; respaldo 6b0ef369d138dfe5929fb7ba; checkpoint intermedio 6b0ef5988065d3ba83bd90f8 (7db4e46c3045d396ff91ae00cf3639199839d179). Autorización de implementación intensiva vigente, sin clientes activos según Dirección.
- Registro CapabilityRelease: eventos append-only de referencia de evidencia y retiro, vinculados a solicitud previa y revisión, conservando historial; retiro no reabre misma revisión, conflictos bloqueados. Superadmin en cinco idiomas. Referencia no validada no equivale a evidencia certificada; sin certificación definitiva, acceso comercial ni mutaciones reales. Concurrencia atómica no acreditada. Backend puede sincronizar automáticamente al guardar, versión efectiva pendiente de reconciliación.
- Inventario/taller: refresco de 12 familias de consultas después de entrega de repuestos confirmada, 21 tras entrega de OT confirmada; sin nuevo efecto financiero ni garantías duplicadas. Inventario crear/editar y creación rápida POS exigen success e ID válido, actualización exige ID coincidente; respuesta incierta no cierra como éxito. No cambia writer backend de inventario.
- Superadmin Comercial: OperationMatrixPanel y proyección generada desde COMMAND_POLICIES y roles canónicos, 33 políticas, 6 roles, 4 planes; 24 clasificaciones individuales, 5 mixtas dependientes de contexto, 4 sin clasificación (usuarios, provisión, piloto, automatización). Solo lectura, no autorización runtime. Matriz por módulo V2 permanece vigente como propuesta. No migración legacy, ni límites efectivos, ni ampliación de permisos.
- Pruebas: 69/69 PASS (54 regresiones de base + 8 añadidas en bloque evidencia/refresh + 7 nuevas en matriz/inventario), typecheck, lint, build, diff check PASS. Código final 2fdcb734454dafefbd76e8910d6a240fe373ae9c. Sin QA autenticado ni certificación remota. Sin Publish, Builder IA, contratación, cobros, Ads o cambios de datos reales. Skills NEOWISE originales completas aún no acreditadas.
- Siguiente: resolver persistencia durable MB-07/#13 e identidades QA #12; evaluar opciones ya disponibles sin contratación ni reutilizar EVA DB, vinculación efectiva plan/licencia/rol/operación/certificación, cierre operacional y WEB independiente. RF-09 y piloto transaccional/comercial NO-GO. CEOs pendiente de actualización.

## TRP-MEGA-FINAL-001 · Alta y onboarding · 2026-12-01
- Baseline 585dbb36243a0a02aa40eefc6681619a1fe69d9a; respaldo 6b0effc5b2e02dbdac9ba3f8. Implementación frontend: comprobaciones de membresía activa y tenant READY, aceptación de invitación con identidad/rol/sucursal exactos y segunda consulta del contexto, confirmación de campos de negocio, invitación de equipo con comprobación de respuesta, guard de consultas simultáneas. Se conserva paquete inicial core y flujo de recepción; no se concede Free V2 ni se cambia autoridad backend.
- Código 0bdd821c412cb2d58be31e3fef5f636f302775f8; 39/39 pruebas Node (5 nuevas) y 12/12 contratos fuente PASS, TypeScript/lint/build/diff PASS. Sin registro real ni QA autenticado. Sin Publish, Builder IA, datos clientes, cobros o contratación. Pendiente ledger durable #13, aislamiento QA #12, aplicación efectiva de planes, certificación y QA integral. WEB comparativa V2 código 46ded378800a5b7ed6809f0330f918057ef1f360, catálogo/matriz idénticos a APP, 4/4 pruebas y lint/build PASS; HTTP500 alojado no resuelto con evidencia.

## TRP-MEGA-FINAL-001 · Confirmación de cotizaciones y arqueo · 2026-12-01
- Baseline 9f94a3ec89d304ad6259757c224d3f106e28b34f, respaldo 6b0f055bc6770a5aa06422b3. Implementado confirmedSentQuote: respuesta exacta por ID, tenant, sucursal, estado y fecha; no fabricar estado enviado. Refresco de consultas relacionadas. Arqueo preliminar: validar historial, confirmar ID/importes por readback y bloquear reintento incierto durante montaje. No garantía de deduplicación durable ni cierre de caja. Código ba08d823a3db299e103495859e25dd0d56cd2b2f. 13/13 pruebas (3 nuevas), 8/8 contratos fuente, typecheck/lint/build/diff PASS. Sin QA autenticado, Publish, Builder IA, gastos, datos reales ni cobros. Persistencia #13, aislamiento #12, certificación y planes efectivos pendientes. No declarar piloto GO.

## NEO-COM-001 · Commercial Freedom — DIFERIDO A CIERRE FINAL · 2026-12-01
- Dirección solicita evitar más desarrollos ahora. Si los nueve controles no pueden terminarse integralmente en un único megabloque, diferirlos al cierre. No implementar un botón que solo simule una concesión efectiva.
- Prioridad funcional: Superadmin selecciona organización Free y concede Professional o Business sin cobro, en una sola confirmación, con vigencia temporal (incluye pruebas gratuitas) o indefinida y posibilidad de revocar/renovar. Uso: amigos, clientes cercanos, acuerdos de publicidad, trueques y pilotos. Unidad comercial: organización; conservar membresía base, historial y órdenes, no modificar precios oficiales ni registrar pagos ficticios.
- Alcance final unificado: planes gratuitos concedidos, descuentos personalizados, trueques, patrocinios/alianzas, membresías vitalicias, cortesía, política Ads independiente del plan, vencimiento/renovación, condiciones particulares por cliente. No crear app, entidad o motor paralelo sin necesidad; reutilizar EntitlementPolicy, autoridad existente, registro de certificación, Billing y Ads.
- Gates: permisos de Superadmin sin impersonación, auditoría, contrato base separado del beneficio, expiración/revocación efectiva server-side, módulos certificados, preservación de datos y downgrade no destructivo, integración Billing/Ads y QA real. Sin cobro automático por expiración; evitar activar anuncios antes de certificar la integración.
- Estado real: propuesta guardada, no implementada; el cambio comercial anterior b6037a6f83e1c0288195f083fcaa20b3cc454c46 contiene clasificación explícita pendiente de certificación, no un motor de concesión efectiva. Prioridad inmediata: cerrar los frentes 01/02/04 ya autorizados. Billing/Ads diferidos. Sin Publish ni Builder IA ni gastos.

## ZEUS SLEEP · TRP-MEGA-CLOSE-001 · 2026-12-01
- Continuidad consolidada en docs/TRP-ZEUS-SLEEP-2026-12-01.md; último código 42d98fa4aedab4bcd7bab43cc4250ea5e340c54d. Regresiones 27767aa; reserva ledger candidata y readback Caja/Ads 1c5267c5; planes/certificación candidatos 42d98fa. 43/43 + 15/15 pruebas focalizadas de megabloque (no QA real); typecheck/lint PASS en primer grupo, diff PASS. No afirmar límites, certificación, cierre de caja, Billing o Ads activos.
- #13 y #12 siguen bloqueados. Siguiente: verificar primitiva durable existente o decisión de infraestructura; integrar autoridad comercial, finalizar caja y contratos Billing/Ads; QA autenticado final. Commercial Freedom diferido. No Publish, gastos, Builder IA, cobros o anuncios. NO-GO.
