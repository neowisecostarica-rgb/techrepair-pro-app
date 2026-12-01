/**
 * TRP P0-AUD-01 -- NOT CONNECTED TO PRODUCTION.
 * Dependency-injected PostgreSQL ledger candidate. No credentials or network
 * connection are provisioned here. Do not call from live commerce until the
 * database and independent runtime concurrency gate are approved.
 */
export type LedgerQuery = {
  query: (sql: string, params: readonly unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};
export type AuditIdentity = {
  organization_id: string;
  audit_operation_id: string;
  event_type: string;
  principal_class: string;
  actor_user_id: string | null;
  effective_technician_user_id?: string | null;
  resource_type: string;
  resource_id: string;
  command_policy_id: string;
  operation_semantics?: Record<string, unknown>;
};
const stable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stable);
  if (value === null || typeof value !== 'object') return value ?? null;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, stable(v)]));
};
const required = (v: string | null | undefined, name: string) => {
  if (typeof v !== 'string' || v.trim().length < 1 || v.length > 240) {
    throw new Error('AUDIT_EVENT_FIELD_REQUIRED:' + name);
  }
  return v;
};
const INSERT = `INSERT INTO trp_audit_ledger
(organization_id, audit_operation_id, immutable_sha256, event_payload)
VALUES ($1, $2, $3, $4::jsonb)
ON CONFLICT (organization_id, audit_operation_id) DO NOTHING
RETURNING ledger_id, immutable_sha256`;
const SELECT = `SELECT ledger_id, immutable_sha256
FROM trp_audit_ledger WHERE organization_id = $1 AND audit_operation_id = $2`;

export async function prepareAtomicAuditRecord(input: AuditIdentity) {
  const organizationId = required(input.organization_id, 'organization_id');
  const operationId = required(input.audit_operation_id, 'audit_operation_id');
  const identity = stable({
    event_type: required(input.event_type, 'event_type'),
    principal_class: required(input.principal_class, 'principal_class'),
    actor_user_id: input.actor_user_id || null,
    effective_technician_user_id: input.effective_technician_user_id || null,
    resource_type: required(input.resource_type, 'resource_type'),
    resource_id: required(input.resource_id, 'resource_id'),
    command_policy_id: required(input.command_policy_id, 'command_policy_id'),
    operation_semantics: input.operation_semantics || {},
  });
  const encoded = new TextEncoder().encode(JSON.stringify(identity));
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  // No dynamic metadata, customer names, credentials, snapshots or PII payload.
  // Authorization must be performed by the invoking backend before this call.
  const payload = JSON.stringify({ event_type: input.event_type, resource_type: input.resource_type,
    resource_id: input.resource_id, command_policy_id: input.command_policy_id });
  return { organizationId, operationId, hash, payload };
}

export async function appendAtomicAuditLedger(db: LedgerQuery | undefined, input: AuditIdentity) {
  if (!db || typeof db.query !== 'function') throw new Error('AUDIT_LEDGER_NOT_CONFIGURED');
  const row = await prepareAtomicAuditRecord(input);
  // Unique constraint, not this application process, resolves concurrent writes.
  // Query #2 is intentionally a fresh READ COMMITTED statement after conflict
  // resolution, not a SELECT in the same INSERT CTE statement snapshot.
  const inserted = await db.query(INSERT, [row.organizationId, row.operationId, row.hash, row.payload]);
  if (inserted.rows.length > 1) throw new Error('AUDIT_LEDGER_INCONSISTENT');
  if (inserted.rows.length === 1) {
    if (inserted.rows[0].immutable_sha256 !== row.hash) throw new Error('AUDIT_LEDGER_INCONSISTENT');
    return { ledgerId: inserted.rows[0].ledger_id, duplicate: false, immutableHash: row.hash };
  }
  const selected = await db.query(SELECT, [row.organizationId, row.operationId]);
  if (selected.rows.length !== 1) throw new Error('AUDIT_LEDGER_UNAVAILABLE');
  if (selected.rows[0].immutable_sha256 !== row.hash) throw new Error('AUDIT_OPERATION_ID_COLLISION');
  return { ledgerId: selected.rows[0].ledger_id, duplicate: true, immutableHash: row.hash };
}

export const ledgerSqlContract = { insert: INSERT, select: SELECT };

// Same ADR, business-operation reservation lifecycle. Offline adapter only.
// The caller must compute a canonical fingerprint from authorized context,
// branch, actor and every effective payload field. No client-supplied receipt.
const RESERVE = `INSERT INTO trp_operation_ledger
(organization_id,operation_id,fingerprint,owner_token,state)
VALUES ($1,$2,$3,$4,'RESERVED')
ON CONFLICT (organization_id,operation_id) DO NOTHING
RETURNING fingerprint,owner_token,state,receipt_id`;
const READ_OPERATION = `SELECT fingerprint,owner_token,state,receipt_id
FROM trp_operation_ledger WHERE organization_id=$1 AND operation_id=$2`;
const FINISH = `UPDATE trp_operation_ledger SET state=$5,receipt_id=$6,updated_at=now()
WHERE organization_id=$1 AND operation_id=$2 AND fingerprint=$3
AND owner_token=$4 AND state='RESERVED' RETURNING fingerprint,owner_token,state,receipt_id`;
export const operationLedgerSql = {reserve:RESERVE,read:READ_OPERATION,finish:FINISH};
type OperationIdentity = {organizationId:string,operationId:string,fingerprint:string};
const operationParams=(input:OperationIdentity)=>{
 const org=required(input.organizationId,'organization_id'),key=required(input.operationId,'operation_id');
 if(!/^[a-f0-9]{64}$/.test(input.fingerprint))throw Error('OPERATION_FINGERPRINT_INVALID');
 return [org,key,input.fingerprint];
};
const validateOperationRow=(row:Record<string,unknown>,fingerprint:string)=>{
 if(row.fingerprint!==fingerprint)throw Error('OPERATION_ID_COLLISION');
 if(!['RESERVED','UNCERTAIN','COMMITTED'].includes(String(row.state)))throw Error('OPERATION_LEDGER_INCONSISTENT');
 if(row.state==='COMMITTED'&&(typeof row.receipt_id!=='string'||!row.receipt_id))throw Error('OPERATION_LEDGER_INCONSISTENT');
 if(row.state!=='COMMITTED'&&row.receipt_id!=null)throw Error('OPERATION_LEDGER_INCONSISTENT');
};
export async function reserveOperation(db:LedgerQuery,input:OperationIdentity){
 if(!db?.query)throw Error('OPERATION_LEDGER_NOT_CONFIGURED');
 const params=operationParams(input),token=crypto.randomUUID();
 // Any ambiguous insert error is propagated; do not acquire authority by retry.
 const inserted=await db.query(RESERVE,[...params,token]);
 if(inserted.rows.length>1)throw Error('OPERATION_LEDGER_INCONSISTENT');
 if(inserted.rows.length===1){
  const row=inserted.rows[0];validateOperationRow(row,input.fingerprint);
  if(row.owner_token!==token||row.state!=='RESERVED')throw Error('OPERATION_LEDGER_INCONSISTENT');
  return {decision:'EXECUTE' as const,ownerToken:token};
 }
 const read=await db.query(READ_OPERATION,params.slice(0,2));
 if(read.rows.length!==1)throw Error('OPERATION_LEDGER_UNAVAILABLE');
 const row=read.rows[0];validateOperationRow(row,input.fingerprint);
 return row.state==='COMMITTED'?{decision:'REPLAY' as const,receiptId:row.receipt_id}:{decision:'RECONCILE' as const};
}
export async function finishOperation(db:LedgerQuery,input:OperationIdentity,ownerToken:string,verifiedReceiptId:string|null){
 const params=operationParams(input);
 if(!/^[a-f0-9-]{36}$/i.test(ownerToken))throw Error('OPERATION_OWNER_INVALID');
 const receipt=verifiedReceiptId===null?null:required(verifiedReceiptId,'verified_receipt_id');
 const state=receipt===null?'UNCERTAIN':'COMMITTED';
 const result=await db.query(FINISH,[...params,ownerToken,state,receipt]);
 if(result.rows.length!==1)throw Error('OPERATION_FINISH_UNCONFIRMED');
 const row=result.rows[0];validateOperationRow(row,input.fingerprint);
 if(row.owner_token!==ownerToken||row.state!==state||row.receipt_id!==receipt)throw Error('OPERATION_FINISH_UNCONFIRMED');
 return {state,receiptId:receipt};
}
