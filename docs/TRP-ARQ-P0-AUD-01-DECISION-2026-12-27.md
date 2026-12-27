# TRP — Evaluación arquitectónica P0-AUD-01

**Fecha:** 2026-12-27 · **Estado:** decisión pendiente de Dirección General
**Alcance:** verificación de capacidades nativas, comparación de alternativas, modelo híbrido y mapa de fuente de verdad.
**No se ejecutó migración, contratación ni cambio de garantías.**

---

## 1. Capacidades nativas verificadas (documentación oficial vigente)

| Requisito | ¿Existe nativo en Base44? | Evidencia |
| --- | --- | --- |
| Transacciones multi-registro | **No** | `bulkCreate`, `bulkUpdate`, `updateMany`, `deleteMany`, `upsert` no son transaccionales: los registros se escriben individualmente y lo ya escrito permanece si falla el resto. |
| Restricciones de unicidad | **No** | Las entidades no soportan restricciones únicas; `unique_fields` se ignora. La recomendación oficial es verificar existencia previa, lo que **no elimina duplicados**. |
| Bloqueo de registros | **No** | "Base44 no bloquea registros ni ejecuta transacciones entre varios registros". |
| Actualización condicional | **Parcial (1 registro)** | `updateMany()` con el `id` como valor simple y la condición incluida: se reevalúa **en el momento de la escritura** y se comprueba `result.updated`. Esta garantía **no** cubre otras consultas, incluidos `$in` y `$or`. |
| Upsert concurrente | **No seguro** | Llamadas concurrentes con la misma clave pueden crear registros duplicados. |
| Idempotencia con clave | **No especificada** | La documentación de entidades no define mecanismo ni garantía de idempotencia para escrituras. |
| Recuperación ante fallo parcial | **Parcial** | Vía reconciliación posterior, no vía rollback. |

### Consecuencia

P0-AUD-01 exige, de forma simultánea: contador mensual exacto, idempotencia por clave de operación, exclusión mutua por tenant y recuperación de operaciones en estado incierto. **La única primitiva nativa útil es la reclamación condicional de un registro por `id`**, que no puede contabilizar ni serializar N operaciones concurrentes del mismo tenant.

Por tanto: **P0-AUD-01 no es certificable sobre el almacén de entidades.** No es un defecto del código existente ni algo que se resuelva escribiendo más código; es un límite de la plataforma. Cualquier implementación "nativa" daría apariencia de atomicidad sin garantizarla, y eso está descartado por decisión previa.

**Ningún módulo fuera de las operaciones críticas requiere esta capacidad.** El resto de TRP (OT, diagnóstico, cotización, agenda, CRM, inventario, dashboards, onboarding) funciona correctamente sobre entidades.

---

## 2. Comparación técnica

Criterio previo: las funciones backend de TRP corren en un runtime Deno con acceso **HTTPS**, sin sockets TCP arbitrarios. Esto condiciona las opciones.

### A. Base44 nativo (sin almacén externo)

- **Seguridad:** no puede garantizar integridad transaccional; riesgo de doble consumo de cuota y de operaciones duplicadas bajo concurrencia.
- **Consistencia:** solo eventual, mediante reconciliación.
- **Recuperación:** parcial; sin rollback.
- **Complejidad:** baja.
- **Veredicto:** **no cumple** los requisitos. Descartada.

### B. Base44 + Supabase PostgreSQL

- **Acceso desde Deno:** HTTPS nativo mediante RPC (PostgREST / funciones SQL), sin necesidad de sockets.
- **Seguridad:** el ledger se expone solo por función `SECURITY DEFINER` con `REVOKE ALL`; el cliente nunca recibe credenciales de base; se puede restringir por rol y por tenant. RLS disponible como segunda barrera.
- **Consistencia:** fuerte dentro del ledger; el resto de la app sigue en entidades.
- **Concurrencia:** `pg_advisory_xact_lock` por tenant, ya contemplado en el candidato existente.
- **Idempotencia:** por clave de operación en tabla con restricción única real.
- **Recuperación:** estados `RESERVED` / `COMMITTED` / `RECONCILE` permiten reintento seguro.
- **Latencia:** un salto HTTPS adicional por operación crítica (solo recepción, cobro, entrega, ajuste de stock y alta de usuario/sucursal).
- **Mantenimiento:** servicio gestionado; hay que custodiar credenciales en Secrets y versionar el SQL.
- **Escalabilidad:** adecuada para el volumen de TRP.
- **Complejidad operativa:** media, concentrada en un solo punto.
- **Coste:** verificar planes vigentes del proveedor antes de decidir; no se asume cifra.

### C. Base44 + Render PostgreSQL

- **Acceso desde Deno:** **bloqueante**. Render PostgreSQL expone una conexión TCP de Postgres, no una API HTTPS. Usarlo desde las funciones exigiría un servicio intermedio propio (API) desplegado en Render.
- **Consecuencias:** una pieza móvil más que mantener, desplegar, autenticar y monitorizar; superficie de ataque mayor; latencia de dos saltos.
- **Ventaja:** control total del motor y del esquema.
- **Veredicto:** técnicamente viable solo con ese servicio intermedio adicional; **mayor complejidad operativa** para el mismo resultado que B.

### Recomendación técnica

**B**, y exclusivamente como **autoridad transaccional de operaciones críticas**. C queda descartada por requerir un componente propio adicional; A no cumple.

La decisión de contratar es de Dirección General. Sin esa autorización no se instala nada.

---

## 3. Modelo híbrido: Postgres solo como autoridad transaccional

### Mapa de fuente de verdad (una operación, un dueño)

| Operación | Autoridad | Almacén Base44 (proyección) |
| --- | --- | --- |
| Cuota mensual de órdenes nuevas | Postgres (`trp_reserve_free_order`) | Contador de solo lectura para UI |
| Creación de OT | Postgres decide la reserva; el contenido vive en entidades | `OrdenTrabajo` con clave de operación |
| Venta / cobro | Postgres decide y emite recibo | `Venta`, `VentaItem` como proyección |
| Entrega + garantía | Postgres registra el commit de entrega | `EntregaLog`, `Garantia` |
| Ajuste de stock (CAS) | Postgres decide la transición de cantidad | `Inventario`, `InventarioHistorial` |
| Alta de usuario / sucursal | Postgres valida el límite del plan | `UserAccount`, `Branch` |
| Todo lo demás (diagnóstico, cotización, agenda, CRM, reportes) | **Base44 entidades** | — |

Regla: **una operación crítica nunca se decide en dos lugares.** Postgres decide; Base44 proyecta.

### Cómo se evita la divergencia

1. **Reserva antes de escribir.** Sin decisión favorable de Postgres no se crea el registro Base44.
2. **Clave de operación única** en ambos lados (`operation_key` / `idempotency_key`). Reintentar con la misma clave devuelve el resultado previo, no un duplicado.
3. **Estado explícito de resultado incierto.** Si Base44 falla después del commit en Postgres, la operación queda marcada y un reconciliador la reintenta con la misma clave; nunca se crea una segunda.
4. **Reconciliación periódica** que compara el ledger contra las proyecciones y reporta diferencias sin corregirlas automáticamente.
5. **Fail-closed.** Si Postgres no responde, la operación crítica se deniega; no se degrada a "sin límite".

### Qué no cambia

- Ninguna garantía se reduce.
- Ningún módulo se reescribe.
- El candidato SQL existente se conserva tal cual.

---

## 4. Configuración comercial: hallazgo relevante

La duplicación de números de plan **no es una autoridad paralela**. `src/config/commercialOfferPresentation.js` reconcilia la instantánea del frontend contra `entitlement.commercial_offer.limits` del backend y **devuelve `null` si difieren**, es decir, oculta la oferta en lugar de mostrar un dato no confirmado. Es un control de integridad, no una segunda fuente.

Conclusión: **se conserva**. Eliminarla reduciría integridad sin eliminar la duplicación real, que está en la cadena de artefactos del backend: `_shared/commercialOffer.ts` se inlinea en `entry.ts` y en `bundle.ts`. Cualquier cambio de límites exige una recompilación controlada desde la fuente preservada, y hoy `scripts/base44-function-sources/identityGateway/entry.ts` **difiere** de `base44/functions/identityGateway/entry.ts`; reconstruir sin validar esa diferencia introduciría cambios no auditados. No se tocó.

---

## 5. Compu Store (piloto NEOWISE)

Mecanismo existente, sin excepciones ni bypass:

- `EntitlementPolicy` por organización, con `package_id`, `capabilities`, `overrides` y vigencia.
- `resolveEffectiveEntitlement()` combina capacidades del paquete + capacidades explícitas + `overrides`, menos `denied_capabilities`.
- Asignación de plan desde el panel de superadministración existente (`OfferAssignment`).

Vía compatible: asignar a Compu Store el paquete cuyas capacidades cubren su operación real (`advanced` o `enterprise` según alcance), usando la configuración central. **No se aplican restricciones nuevas** sobre su tenant: `limitsEnforced` permanece en `false`. La autorización definitiva es de Dirección General.

---

## 6. Estado de bloques

| Bloque | Estado |
| --- | --- |
| P0-AUD-01 (ledger) | **BLOQUEADO** por plataforma. Requiere decisión B. |
| Cuota Free atómica | **BLOQUEADA** por la misma causa. |
| Consolidación de planes | Sin cambios: la reconciliación existente ya impide divergencia silenciosa. |
| Onboarding, recorrido del taller, dashboards, formularios, móvil | **No bloqueados**; pendientes de ejecución. |
| Certificación operativa | **NO-GO** mientras P0-AUD-01 siga abierto. |

## 7. Pendiente de autorización

1. Decisión A/B/C sobre el almacén transaccional (recomendación: B).
2. Ratificación comercial para Compu Store y para activar `limitsEnforced` en algún momento.

Sin ambas, el desarrollo continúa en todos los módulos independientes y P0-AUD-01 se mantiene como bloqueo explícito de certificación.

---

## 8. Cuestión pendiente registrada: la "clave única en ambos almacenes" no es una restricción única

**Contradicción abierta.** El modelo híbrido propuesto en §3 habla de una clave de operación única "en ambos lados". En Postgres esa clave es una **restricción real de unicidad**. En Base44 **no existe tal restricción**: la documentación confirma que `unique_fields` se ignora y que verificar antes de crear **no elimina duplicados**. Por tanto la expresión "clave única en ambos almacenes" es incorrecta y no debe usarse en la especificación definitiva.

**Lo que realmente se garantiza, y lo que no:**

| | Postgres | Base44 |
| --- | --- | --- |
| Unicidad de la clave | Garantizada por el motor | **No garantizada** |
| Efecto de un reintento | Devuelve el resultado previo | Puede crear un segundo registro |
| Detección de duplicado | Inmediata y determinista | Solo a posteriori, por consulta |

**Consecuencia arquitectónica:** la idempotencia no puede residir en Base44. Debe residir **solo** en Postgres, y Base44 debe tratarse como almacén **no idempotente**. Un reintento seguro consiste en: consultar el ledger por la clave → si existe, reconciliar la proyección en lugar de crearla.

**La solución futura deberá demostrar, con prueba ejecutable y no por argumento:**

1. **Consistencia** — toda proyección Base44 es derivable del ledger.
2. **Reconciliación** — un duplicado introducido por reintento es detectado y colapsado, no ignorado.
3. **Recuperación** — una caída entre commit y proyección deja un estado reparable con la misma clave.
4. **Idempotencia** — N reintentos producen un solo efecto comercial.

**No se asume** que la atomicidad de Postgres se extienda a Base44. Se asume lo contrario: el límite entre ambos almacenes es un punto de fallo, y el diseño debe sobrevivir a él.
