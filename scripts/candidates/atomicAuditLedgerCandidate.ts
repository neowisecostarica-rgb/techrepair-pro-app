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
 if(input?.operationId?.startsWith('free-ot:'))throw Error('QUOTA_RESERVATION_REQUIRED');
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


// Free quota reservation uses the existing operation ledger transaction.
// Only trusted, authorized callers may invoke it. Not connected to runtime.
const RESERVE_FREE_ORDER = 'SELECT decision, owner_token, receipt_id, quota_month::text FROM trp_reserve_free_order($1,$2,$3,$4)';
export const freeOrderQuotaSql = {reserve:RESERVE_FREE_ORDER};
export async function reserveFreeOrder(db:LedgerQuery,input:OperationIdentity){
 if(!db?.query)throw Error('QUOTA_LEDGER_NOT_CONFIGURED');
 const params=operationParams(input);
 if(!/^free-ot:[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(input.operationId))throw Error('QUOTA_OPERATION_INVALID');
 const token=crypto.randomUUID();
 const result=await db.query(RESERVE_FREE_ORDER,[...params,token]);
 if(result.rows.length!==1)throw Error('QUOTA_RESERVATION_UNCONFIRMED');
 const row=result.rows[0];
 if(typeof row.quota_month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(row.quota_month))throw Error('QUOTA_RESERVATION_UNCONFIRMED');
 const quotaMonth=row.quota_month;
 if(row.decision==='EXECUTE'&&row.owner_token===token&&row.receipt_id===null)return {decision:'EXECUTE' as const,ownerToken:token,quotaMonth};
 if(row.owner_token!==null)throw Error('QUOTA_RESERVATION_UNCONFIRMED');
 if(row.decision==='REPLAY'&&typeof row.receipt_id==='string'&&row.receipt_id.trim())return {decision:'REPLAY' as const,receiptId:row.receipt_id,quotaMonth};
 if(row.receipt_id===null&&row.decision==='RECONCILE')return {decision:'RECONCILE' as const,quotaMonth};
 if(row.receipt_id===null&&row.decision==='QUOTA_EXCEEDED')return {decision:'QUOTA_EXCEEDED' as const,quotaMonth};
 throw Error('QUOTA_RESERVATION_UNCONFIRMED');
}

// Recovery of a business effect already independently confirmed. Offline only.
// A trusted backend verifier must establish actor/branch/payload identity and
// durable business + audit evidence. No mutation is executed by this method.
const RECONCILE = `UPDATE trp_operation_ledger SET state='COMMITTED',receipt_id=$4,updated_at=now()
WHERE organization_id=$1 AND operation_id=$2 AND fingerprint=$3
AND state IN ('RESERVED','UNCERTAIN') AND receipt_id IS NULL
RETURNING fingerprint,owner_token,state,receipt_id`;
export const operationReconciliationSql = {read:READ_OPERATION,confirm:RECONCILE};
type VerifiedOperationReceipt = OperationIdentity & {receiptId:string, businessConfirmed:true, auditConfirmed:true};
type ReceiptVerifier = (identity:Readonly<OperationIdentity>)=>Promise<VerifiedOperationReceipt|null>;
export async function reconcileConfirmedOperation(db:LedgerQuery,input:OperationIdentity,verifyReceipt:ReceiptVerifier){
 if(!db?.query||typeof verifyReceipt!=='function')throw Error('RECONCILIATION_NOT_CONFIGURED');
 const params=operationParams(input);
 const read=async()=>{
  const result=await db.query(READ_OPERATION,params.slice(0,2));
  if(result.rows.length!==1)throw Error('OPERATION_LEDGER_UNAVAILABLE');
  const row=result.rows[0];validateOperationRow(row,input.fingerprint);return row;
 };
 const row=await read();
 const proof=await verifyReceipt(Object.freeze({organizationId:params[0],operationId:params[1],fingerprint:params[2]}));
 if(!proof||proof.businessConfirmed!==true||proof.auditConfirmed!==true||
    proof.organizationId!==params[0]||proof.operationId!==params[1]||proof.fingerprint!==params[2]||
    typeof proof.receiptId!=='string'||!proof.receiptId.trim()||proof.receiptId.length>240)
  throw Error('RECONCILIATION_EVIDENCE_REQUIRED');
 const receipt=proof.receiptId;
 const confirm=(current:Record<string,unknown>)=>{
  if(current.state!=='COMMITTED'||current.receipt_id!==receipt)throw Error('RECONCILIATION_CONFLICT');
  return {decision:'REPLAY' as const,receiptId:receipt};
 };
 if(row.state==='COMMITTED')return confirm(row);
 const result=await db.query(RECONCILE,[...params,receipt]);
 if(result.rows.length>1)throw Error('OPERATION_LEDGER_INCONSISTENT');
 if(result.rows.length===1){
  validateOperationRow(result.rows[0],input.fingerprint);
  return confirm(result.rows[0]);
 }
 // Concurrent recovery can only succeed with the identical durable receipt.
 return confirm(await read());
}

// Candidate-only projection verifier. Readers must be trusted backend adapters:
// fully enumerate the exact tenant/operation scope and recompute the fingerprint
// from durable business/audit evidence, not from caller assertions or stored
// key alone. A partial page cannot certify uniqueness. Never create/retry/delete
// a Base44 projection here; ambiguous duplicates require a separate reviewed
// reconciliation before the SQL reservation can be promoted.
type ProjectionProofRow = OperationIdentity & { id:string, receiptId:string };
type ProjectionRead = { complete:boolean, rows:ProjectionProofRow[] };
type ProjectionReceiptReader = {
  readBusiness:(identity:Readonly<OperationIdentity>)=>Promise<ProjectionRead>;
  readAudit:(identity:Readonly<OperationIdentity>)=>Promise<ProjectionRead>;
};
export function createProjectionReceiptVerifier(reader:ProjectionReceiptReader):ReceiptVerifier {
  if(!reader||typeof reader.readBusiness!=='function'||typeof reader.readAudit!=='function')
    throw Error('PROJECTION_NOT_CONFIGURED');
  const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=240;
  return async input=>{
    const [organizationId,operationId,fingerprint]=operationParams(input);
    const expected=Object.freeze({organizationId,operationId,fingerprint});
    const [business,audit]=await Promise.all([reader.readBusiness(expected),reader.readAudit(expected)]);
    const one=(read:ProjectionRead)=>{
      if(!read||read.complete!==true||!Array.isArray(read.rows))throw Error('PROJECTION_INCOMPLETE');
      if(read.rows.length===0)throw Error('PROJECTION_MISSING');
      if(read.rows.length!==1)throw Error('PROJECTION_DUPLICATE');
      const row=read.rows[0];
      if(!row||row.organizationId!==organizationId||row.operationId!==operationId||
         row.fingerprint!==fingerprint||!validId(row.id)||!validId(row.receiptId))
        throw Error('PROJECTION_CONFLICT');
      return row;
    };
    const b=one(business),a=one(audit);
    if(b.receiptId!==a.receiptId)throw Error('PROJECTION_CONFLICT');
    return {...expected,receiptId:b.receiptId,businessConfirmed:true,auditConfirmed:true};
  };
}
