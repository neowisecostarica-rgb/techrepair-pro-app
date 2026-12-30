import test from 'node:test';
import assert from 'node:assert/strict';
import * as candidate from './candidates/atomicAuditLedgerCandidate.ts';
const input={organizationId:'qa-a',operationId:'free-ot:00000000-0000-4000-8000-000000000001',fingerprint:'a'.repeat(64)};
const business={...input,id:'projection-a',receiptId:'receipt-a'};
const audit={...input,id:'audit-a',receiptId:'receipt-a'};
const evidence=(rows)=>({complete:true,rows});
const reader=(businessRows=[business],auditRows=[audit])=>({
 readBusiness:async identity=>{assert.deepEqual(identity,input);return evidence(businessRows)},
 readAudit:async identity=>{assert.deepEqual(identity,input);return evidence(auditRows)}
});
test('unique tenant-scoped projections yield the existing verified receipt',async()=>{
 const verify=candidate.createProjectionReceiptVerifier(reader());
 assert.deepEqual(await verify(input),{...input,receiptId:'receipt-a',businessConfirmed:true,auditConfirmed:true});
});
test('zero rows never grants replay or creation authority',async()=>{
 for(const r of [reader([], [audit]),reader([business],[])]) {
  const verify=candidate.createProjectionReceiptVerifier(r);
  await assert.rejects(verify(input),/PROJECTION_MISSING/);
 }
});
test('duplicate projection rows, even identical receipt IDs, fail closed',async()=>{
 for(const r of [reader([business,{...business,id:'projection-copy'}]),reader([business],[audit,{...audit,id:'audit-copy'}])]){
  await assert.rejects(candidate.createProjectionReceiptVerifier(r)(input),/PROJECTION_DUPLICATE/);
 }
});
test('partial, foreign, contradictory or malformed evidence is rejected',async()=>{
 for(const r of [
  {...reader(),readBusiness:async()=>({complete:false,rows:[business]})},
  reader([{...business,organizationId:'qa-b'}]),
  reader([{...business,fingerprint:'b'.repeat(64)}]),
  reader([business],[{...audit,receiptId:'other'}]),
  reader([{...business,id:' '}]),
  reader([{...business,receiptId:''}]),
 ]){
  await assert.rejects(candidate.createProjectionReceiptVerifier(r)(input),/PROJECTION_(INCOMPLETE|CONFLICT)/);
 }
});
test('authoritative reconciliation does not write if projection duplicate',async()=>{
 let writes=0;
 const db={query:async sql=>{
  if(sql===candidate.operationReconciliationSql.read)return {rows:[{...input,owner_token:'owner',state:'UNCERTAIN',receipt_id:null}]};
  writes++;throw Error('unexpected update');
 }};
 const verify=candidate.createProjectionReceiptVerifier(reader([business,{...business,id:'projection-copy'}]));
 await assert.rejects(candidate.reconcileConfirmedOperation(db,input,verify),/PROJECTION_DUPLICATE/);
 assert.equal(writes,0);
});
test('verified existing receipt promotes uncertain operation at most once',async()=>{
 let writes=0;const state={...input,owner_token:'owner',state:'UNCERTAIN',receipt_id:null};
 const db={query:async (sql,p)=>{
  if(sql===candidate.operationReconciliationSql.read)return {rows:[{...state}]};
  assert.equal(sql,candidate.operationReconciliationSql.confirm);
  if(state.state==='COMMITTED')return {rows:[]};
  writes++;state.state='COMMITTED';state.receipt_id=p[3];return {rows:[{...state}]};
 }};
 const verify=candidate.createProjectionReceiptVerifier(reader());
 const result=await Promise.all(Array.from({length:8},()=>candidate.reconcileConfirmedOperation(db,input,verify)));
 assert.equal(writes,1);assert.ok(result.every(r=>r.receiptId==='receipt-a'));
});
