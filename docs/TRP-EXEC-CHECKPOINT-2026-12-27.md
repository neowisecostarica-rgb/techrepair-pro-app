# TRP — Checkpoint de ejecución · 2026-12-27

**Sesión:** ejecución autónoma (BLOQUE A–E). Sin publicar, sin Billing/Ads/checkout/registro público.
**Datos:** no se modificó ningún tenant real. Compu Store intacta.

---

## 1. Decisión ejecutiva 3 — reconciliación de artefactos · **GO**

Cadena verificada: `_shared/commercialOffer.ts` (autoridad escrita) → `entry.ts` (inlineado) → `bundle.ts` (desplegado) → snapshot del frontend.

Resultado: **los cuatro artefactos contienen exactamente los mismos cuatro planes** (`1/1/30`, `3/1/null`, `10/2/null`, `25/3/null`).

Aclaración de la aparente contradicción: `scripts/base44-function-sources/identityGateway/entry.ts` **no está divergente**; es la fuente escrita (importa `./_shared/*`). `base44/functions/identityGateway/entry.ts` es el artefacto ya inlineado. Son etapas distintas de la misma cadena, no copias en conflicto.

Evidencia reproducible: `node scripts/verify-commercial-source-reconciliation.mjs` → **GO**, y falla si:
- algún artefacto diverge en límites,
- alguien pega un archivo inlineado en la carpeta de fuentes preservadas,
- se elimina el cross-check fail-closed del frontend.

`commercialOfferPresentation.js` se conserva sin cambios (decisión 1).

---

## 2. Bug real corregido — firmas inválidas del SDK en `processPostSaleActions`

`entity.filter(query, sort, limit)`: se pasaba un número como **segundo** argumento, que el SDK interpreta como `sort` numérico inválido (HTTP 400/500 en ejecución). Afectaba la resolución de gates comerciales y tres lecturas del flujo post-venta.

- 4 llamadas corregidas a `{ limit: N }`, en `entry.ts` **y** `bundle.ts` (el `entry` desplegado es `bundle.ts`).
- Verificación: `node scripts/verify-sdk-entity-filter-arity.mjs` → **PASS · 1084 llamadas en 623 archivos, 0 firmas inválidas**.
- Sin cambio de semántica: solo se corrigió la posición del argumento.

---

## 3. Verificador obsoleto corregido — registro de funciones

`verify-function-registration.mjs` exigía `manifest.entry === 'entry.ts'` y marcaba **39 funciones** como defectuosas, cuando `bundle.ts` es la arquitectura deliberada para evitar los fallos de empaquetado de módulos compartidos. Se acepta ahora `entry.ts` o `bundle.ts`.

- Antes: **FAIL — 39 issues**. Ahora: **PASS — 62 funciones registradas, 43 destinos de invocación resueltos**.

---

## 4. BLOQUE A — Onboarding · verificado funcional

Recorrido comprobado en código: Welcome → BusinessDetails → InviteTeam → FirstRecepción, montado en `Onboarding.jsx`, con progreso persistido y entitlement del servidor.

El CTA final **no es inoperante**: navega a `OrdenesTrabajo?activation=first_work_order`, y `OrdenesTrabajo.jsx:196-201` sí lee ese parámetro, lo abre una sola vez (ref anti-duplicado) y lo condiciona a `canOpenReception(effectiveRole)`.

---

## 5. BLOQUE E — Pruebas ejecutadas

Batería completa: **150 scripts**, ejecutados desde el entorno del agente.

| | Antes | Después |
| --- | --- | --- |
| OK | 136 | **138** |
| FAIL | 14 | **12** |

### Fallos restantes — clasificados

| Script | Clasificación | Causa |
| --- | --- | --- |
| `verify-a53-activation-entitlement` | Aserción frágil | Compara cadenas literales de `Onboarding.jsx`; el código evolucionó. Comportamiento requiere verificación interactiva. |
| `verify-mb03-expediente-read-error` | Aserción frágil | Idem sobre el detalle de OT. |
| `verify-trp-route-scroll-top` | Aserción frágil | Idem sobre el reset de scroll. |
| `verify-sec016-native-session-switch` | **A revisar (seguridad)** | "organization lookup must remain server-authorized". |
| `verify-a4-enterprise-replay-boundary` | Contrato | Frontera de replay empresarial. |
| `verify-enterprise-onboarding` / `-offboarding` / `-asset-control` | Contrato | Idempotencia de `open` y replay de claves. |
| `verify-i18n-admin-inventory` / `-commercial-surfaces` / `-ops-finance` / `-tail-ops` | i18n | Superficies sin localizar (4 de 150). |

**No se declara certificada ninguna de estas áreas.** Las tres primeras parecen pruebas desactualizadas, no defectos; las de idempotencia empresarial y `sec016` exigen revisión real antes de reclasificarse.

### No ejecutable desde este entorno

- Interacción autenticada en Test, persistencia tras logout, aislamiento entre tenants y recorrido completo del taller → **Agente de Pruebas de Base44**.
- Security scan → Dashboard → Security.
- Operaciones dependientes del ledger → **bloqueadas por P0-AUD-01**.

---

## 6. Estado de bloques

| Bloque | Estado |
| --- | --- |
| A · Onboarding | **Verificado en código**, pendiente de E2E interactivo |
| B · Operación del taller | Sin cambios esta sesión; el cobro y la entrega dependen de P0-AUD-01 |
| C · Dashboards | Sin placeholders detectados; pendiente auditoría de métricas simuladas |
| D · UX/UI | Pendiente |
| E · Certificación | 138/150 ejecutadas, 12 clasificadas |
| P0-AUD-01 | **Bloqueo de certificación operativa**, no de desarrollo |

## 7. Pendiente de autorización

1. Decisión A/B/C del almacén transaccional (recomendación B) — sin ejecutar.
2. Ratificación comercial para Compu Store — sin ejecutar.
