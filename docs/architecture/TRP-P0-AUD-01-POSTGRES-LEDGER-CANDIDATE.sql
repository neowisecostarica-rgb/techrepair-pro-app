-- TRP P0-AUD-01: candidate PostgreSQL authoritative audit ledger.
-- DESIGN ONLY. Not executed against any database. Requires security review and approved connection.
-- Event payload MUST be redacted before storage; no secrets, credentials, or raw PII.
CREATE TABLE IF NOT EXISTS trp_audit_ledger (
  ledger_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id text NOT NULL CHECK (length(organization_id) BETWEEN 1 AND 240),
  audit_operation_id text NOT NULL CHECK (length(audit_operation_id) BETWEEN 1 AND 240),
  immutable_sha256 char(64) NOT NULL CHECK (immutable_sha256 ~ '^[0-9a-f]{64}$'),
  event_payload jsonb NOT NULL,
  inserted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trp_audit_ledger_operation_uniq UNIQUE (organization_id, audit_operation_id)
);
CREATE INDEX IF NOT EXISTS trp_audit_ledger_org_time
  ON trp_audit_ledger (organization_id, inserted_at DESC);

-- Atomic writer (inside privileged server-side function, never from a browser):
-- INSERT INTO trp_audit_ledger
--   (organization_id, audit_operation_id, immutable_sha256, event_payload)
-- VALUES ($1, $2, $3, $4::jsonb)
-- ON CONFLICT (organization_id, audit_operation_id) DO NOTHING
-- RETURNING ledger_id, immutable_sha256, event_payload;
--
-- If RETURNING is empty, SELECT immutable_sha256 and event under the same key;
-- equal hash is an idempotent duplicate; a different hash MUST return
-- AUDIT_OPERATION_ID_COLLISION and fail closed. Never overwrite historical audit content.
-- A unique constraint, not the SELECT, provides the concurrency guarantee.
-- Production must also define database permissions, retention, backup, health monitoring,
-- fail-closed failure policy, and reconciliation of any Base44 read-only mirror.

-- Same ledger architecture: reserve BEFORE a business mutation. The immutable
-- audit table remains separate from the mutable reservation lifecycle.
-- DESIGN ONLY. No automatic takeover, expiry, or uncertain-operation replay.
CREATE TABLE IF NOT EXISTS trp_operation_ledger (
  organization_id text NOT NULL CHECK (length(organization_id) BETWEEN 1 AND 240),
  operation_id text NOT NULL CHECK (length(operation_id) BETWEEN 1 AND 240),
  fingerprint char(64) NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  owner_token uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('RESERVED','COMMITTED','UNCERTAIN')),
  receipt_id text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, operation_id),
  CHECK ((state = 'COMMITTED' AND receipt_id IS NOT NULL) OR
         (state <> 'COMMITTED' AND receipt_id IS NULL))
);
-- A RESERVED or UNCERTAIN row blocks replay until independent reconciliation.
-- receipt_id is a reference to verified durable evidence, never a client payload.
-- This reservation does not make an external Base44 write atomic with SQL.


-- Free OT quota: extend the SAME operation ledger, not a second authority.
-- Candidate only; no migration executed. For new/verified-empty organizations
-- only until historical quota usage has been reconciled and imported.
ALTER TABLE trp_operation_ledger
  ADD COLUMN IF NOT EXISTS quota_month date;
CREATE INDEX IF NOT EXISTS trp_operation_ledger_quota_month
  ON trp_operation_ledger (organization_id, quota_month)
  WHERE quota_month IS NOT NULL;

-- Call only from trusted backend after canonical Free entitlement/role/branch
-- checks. Direct table INSERT is not an authorized quota writer. Reserve
-- before any business write. Keep reservations on uncertainty, never reset
-- them automatically. Existing OT transitions never call this function.
CREATE OR REPLACE FUNCTION trp_reserve_free_order(
  p_org text, p_key text, p_fingerprint char(64), p_owner uuid
) RETURNS TABLE(decision text, owner_token uuid, receipt_id text, quota_month date)
LANGUAGE plpgsql VOLATILE SECURITY INVOKER AS $$
DECLARE
  existing trp_operation_ledger%ROWTYPE;
  period date;
  used bigint;
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'QUOTA_ISOLATION_UNSUPPORTED';
  END IF;
  IF p_org IS NULL OR length(p_org) NOT BETWEEN 1 AND 240
    OR p_key IS NULL OR p_key !~ '^free-ot:[a-f0-9-]{36}$'
    OR p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$'
    OR p_owner IS NULL THEN
    RAISE EXCEPTION 'QUOTA_INPUT_INVALID';
  END IF;
  -- Serialize all quota requests for this tenant, including month rollover.
  PERFORM pg_advisory_xact_lock(hashtextextended('trp-free-ot:' || p_org, 0));
  SELECT * INTO existing FROM trp_operation_ledger l
    WHERE l.organization_id=p_org AND l.operation_id=p_key;
  IF FOUND THEN
    IF existing.fingerprint<>p_fingerprint OR existing.quota_month IS NULL THEN
      RAISE EXCEPTION 'OPERATION_ID_COLLISION';
    END IF;
    RETURN QUERY SELECT
      CASE WHEN existing.state='COMMITTED' THEN 'REPLAY' ELSE 'RECONCILE' END,
      NULL::uuid, existing.receipt_id, existing.quota_month;
    RETURN;
  END IF;
  -- Costa Rica calendar for the first-market candidate. Server clock only.
  period := date_trunc('month', clock_timestamp() AT TIME ZONE 'America/Costa_Rica')::date;
  SELECT count(*) INTO used FROM trp_operation_ledger l
    WHERE l.organization_id=p_org AND l.quota_month=period;
  IF used >= 30 THEN
    RETURN QUERY SELECT 'QUOTA_EXCEEDED'::text, NULL::uuid, NULL::text, period;
    RETURN;
  END IF;
  INSERT INTO trp_operation_ledger
    (organization_id,operation_id,fingerprint,owner_token,state,quota_month)
    VALUES (p_org,p_key,p_fingerprint,p_owner,'RESERVED',period);
  RETURN QUERY SELECT 'EXECUTE'::text,p_owner,NULL::text,period;
END;
$$;
-- No default public invocation privilege. Deployment must establish a
-- narrowly scoped server role and prevent bypassing this quota function.
REVOKE ALL ON FUNCTION trp_reserve_free_order(text,text,character,uuid) FROM PUBLIC;
