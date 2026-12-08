import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileConfirmedOperation,operationReconciliationSql} from './candidates/atomicAuditLedgerCandidate.ts';
const input={organizationId:'qa-a',operationId:'free-ot:00000000-0000-4000-8000-000000000001',fingerprint:'a'.repeat(64)};
const proof={...input,receiptId:'qa-receipt',businessConfirmed:true,auditConfirmed:true};
function model(state='UNCERTAIN'){
 const row={fingerprint:input.fingerprint,owner_token:'owner',state,receipt_id:state==='COMMITTED'?'qa-receipt':null,quota_month:'2026-12-01'};
 return {row,writes:0,async query(sql,p){
  assert.deepEqual(p.slice(0,2),[input.organizationId,input.operationId]);
  if(sql===operationReconciliationSql.read)return {rows:[{...row}]};
  assert.equal(sql,operationReconciliationSql.confirm);
  assert.equal(p[2],input.fingerprint);
  if(row.state==='COMMITTED')return {rows:[]};
  row.state='COMMITTED';row.receipt_id=p[3];this.writes++;return {rows:[{...row}]};
 }};
}
test('uncertain and reserved operations recover only verified prior effect',async()=>{
 for(const state of ['UNCERTAIN','RESERVED']){
  const db=model(state);
  assert.deepEqual(await reconcileConfirmedOperation(db,input,async()=>proof),{decision:'REPLAY',receiptId:'qa-receipt'});
  assert.equal(db.writes,1);assert.equal(db.row.quota_month,'2026-12-01');
 }
});
test('eight simultaneous recoveries converge on one receipt',async()=>{
 const db=model();const results=await Promise.all(Array.from({length:8},()=>reconcileConfirmedOperation(db,input,async()=>proof)));
 assert.equal(db.writes,1);assert.ok(results.every(r=>r.receiptId==='qa-receipt'));
});
test('missing or contradictory evidence cannot mutate reservation',async()=>{
 for(const p of [null,{...proof,auditConfirmed:false},{...proof,businessConfirmed:false},{...proof,organizationId:'qa-b'},{...proof,operationId:'other'},{...proof,fingerprint:'b'.repeat(64)},{...proof,receiptId:' '} ]){
  const db=model();await assert.rejects(reconcileConfirmedOperation(db,input,async()=>p),/EVIDENCE_REQUIRED/);assert.equal(db.writes,0);
 }
});
test('committed receipt cannot be changed',async()=>{
 const db=model('COMMITTED');await assert.rejects(reconcileConfirmedOperation(db,input,async()=>({...proof,receiptId:'other'})),/CONFLICT/);assert.equal(db.writes,0);
 assert.equal((await reconcileConfirmedOperation(db,input,async()=>proof)).receiptId,'qa-receipt');
});
test('read failures and unavailable verifier fail closed',async()=>{
 await assert.rejects(reconcileConfirmedOperation(undefined,input,async()=>proof),/NOT_CONFIGURED/);
 await assert.rejects(reconcileConfirmedOperation({query:async()=>({rows:[]})},input,async()=>proof),/UNAVAILABLE/);
 const db=model();await assert.rejects(reconcileConfirmedOperation(db,input,async()=>{throw Error('TIMEOUT')}),/TIMEOUT/);assert.equal(db.writes,0);
});
test('recovery SQL is scoped and does not modify quota or identity',()=>{
 assert.match(operationReconciliationSql.confirm,/organization_id=\$1 AND operation_id=\$2 AND fingerprint=\$3/);
 assert.match(operationReconciliationSql.confirm,/state IN \('RESERVED','UNCERTAIN'\) AND receipt_id IS NULL/);
 assert.doesNotMatch(operationReconciliationSql.confirm,/quota_month|INSERT|DELETE/);
});
