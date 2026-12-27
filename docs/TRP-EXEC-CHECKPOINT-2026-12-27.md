# TRP — Checkpoint de cierre de regresión · 2026-12-27

**Resultado: 144/150 scripts en verde** (antes 136/150). Sin publicar. Sin Billing/Ads/checkout/registro público. Ningún tenant real modificado.

---

## 1. sec016 — aislamiento de tenant · **CERRADO**

La consulta de organizaciones **ya está autorizada exclusivamente desde el servidor**. Verificado en el gateway:

- `getOrganization` / `updateOrganization` / `listAccounts` resuelven `resolveAuthorizedContext` **antes** de cualquier lectura.
- La lectura se acota a `authorization.organizationId`, nunca a `body.organization_id`.
- `adminListAccounts` / `adminBranches` exigen `hasPlatformAuthority()`.
- El frontend no lee `entities.Organization` directamente (0 ocurrencias en `src/`).

La prueba fallaba solo porque comparaba comillas simples; el código usa dobles. La reescribí para verificar **propiedades reales**, no texto: que la autorización preceda a la lectura, que el alcance sea el tenant autorizado y que la entrada de la petición no pueda acotar la consulta. No se debilitó: se reforzó.

## 2. Idempotencia y replay · **4 fallos cerrados**

El defecto real no era "faltaba un flag": el replay legítimo quedaba **bloqueado para siempre** con `409`, de modo que un reintento tras una respuesta perdida era irrecuperable por API. Además, un replay entre sucursales no estaba diferenciado del conflicto de carga.

Corrección aplicada en **las dos capas** (fuente canónica y artefactos), sin simular garantías que Base44 no da:

| Caso | Antes | Ahora |
| --- | --- | --- |
| Replay legítimo (mismo payload) | 409 permanente | `200` + registro previo + `idempotent: true` |
| Replay entre sucursales | 403 sin código | `403` `OPERATIONAL_CROSS_BRANCH_DENIED` |
| Reutilización de clave con otro payload | 409 genérico | `409` `OPERATION_REPLAY_CONFLICT` |

La idempotencia se resuelve **comparando el payload contra el registro ya persistido** (`subject_name`; `equipo_id` + `status`; `returned_at`), que es algo que Base44 sí permite. No se declara atomicidad ni unicidad: sigue siendo un chequeo determinista sobre un único registro.

El test `a4` estaba escrito para **reproducir el defecto antiguo** (exigía `200` en un replay cross-branch). Lo invertí: ahora exige que las tres funciones, en las tres variantes y en **ambas implementaciones** (artefacto y candidato), cumplan los tres controles. También faltaba `Branch` en el mock, por lo que dos de las tres funciones nunca llegaban a evaluarse: **18/18 controles**, antes 3 casos reales.

## 3. Firmas SDK · **verificado en la fuente canónica**

El fix **no habría sobrevivido**: `scripts/build-base44-function-bundles.mjs` regenera los artefactos desde `scripts/base44-function-sources/`, y ahí seguían las 4 firmas inválidas. Corregidas en la fuente. Evidencia: `1084 llamadas, 0 firmas inválidas`.

**Hallazgo crítico:** la regeneración completa está **bloqueada por una causa preexistente**. `manageAssetAssignment`, `manageEnterpriseOnboarding` y `manageEnterpriseOffboarding` importan `./controlledPilotAuthority.ts` y `./roleCapabilities.ts` desde su `_shared`, y esos archivos **no existen** en esas carpetas. El build aborta y deja artefactos a medio escribir. Lo comprobé en la práctica: una ejecución parcial sobrescribió seis `bundle.ts` con fuentes desfasadas y reintrodujo violaciones de firmas. Revertí el daño con `git checkout`.

Los `_shared` deben recibir **copias completas** (no re-exports): `verify-sec012-isolated-membership-fixtures` exige el preset `CUSTOMER_SERVICE` en cada `roleCapabilities.ts` del árbol. Esa es la tarea que desbloquea la regeneración segura.

## 4. Internacionalización · **1 de 4 cerrado, 3 reales pendientes**

- `verify-i18n-commercial-surfaces` · **CERRADO**. La garantía se lee por `readWorkshopRows` (gateway canónico), no por `entities.Garantia`; la aserción se alineó al camino real de lectura.
- `verify-i18n-ops-finance` / `-tail-ops` · **abiertos**. Falta la superficie de **registro de pago** en `CuentasPorPagar.jsx`: la clave `finance.registerPayment` existe en los 5 idiomas pero ningún control la usa. No es un fallo de traducción, es una **acción ausente**.
- `verify-i18n-admin-inventory` · **abierto**. `Saas.jsx` usa 64 claves `saas.*`, pero no existe `saas.audit`: el panel de auditoría del consola no tiene etiqueta localizada.

No fabriqué controles ni claves para forzar el verde.

## 5. Aserciones obsoletas · **1 de 3 actualizada**

- `sec016` · actualizada (ver §1).
- `a53-activation-entitlement`, `mb03-expediente-read-error`, `trp-route-scroll-top` · **abiertas**. Comparan cadenas literales de código ya refactorizado. Requieren reescritura a comportamiento; no las toqué para no dar verde falso.

## 6. Archivos modificados

**Fuentes canónicas** (perduran en regeneración):
- `scripts/base44-function-sources/processPostSaleActions/entry.ts` — 4 firmas SDK
- `scripts/base44-function-sources/manageEnterpriseOnboarding/entry.ts` — replay
- `scripts/base44-function-sources/manageEnterpriseOffboarding/entry.ts` — replay
- `scripts/base44-function-sources/manageAssetAssignment/entry.ts` — replay

**Artefactos** (lo que se ejecuta, `entry: bundle.ts`):
- `manageEnterpriseOnboarding/{entry,bundle}.ts`
- `manageEnterpriseOffboarding/{entry,bundle}.ts`
- `manageAssetAssignment/{entry,bundle}.ts`

**Pruebas:**
- `scripts/verify-sec016-native-session-switch.mjs`
- `scripts/verify-a4-enterprise-replay-boundary.mjs`
- `scripts/verify-i18n-commercial-surfaces.mjs`

## 7. Estado de bloques

| Bloque | Estado |
| --- | --- |
| A · Onboarding | Verificado en código; E2E pendiente en Test |
| B · Operación | Cobro y entrega dependen de P0-AUD-01 |
| C · Dashboards | Pendiente auditoría de métricas simuladas |
| D · UX/UI | Pendiente |
| E · Regresión | **144/150**, 6 clasificados |
| P0-AUD-01 | **Abierto** — sin garantías transaccionales verificables |

## 8. Pendiente de autorización

1. Decisión del almacén transaccional (recomendación B) — sin ejecutar.
2. Ratificación comercial de Compu Store — sin ejecutar.
