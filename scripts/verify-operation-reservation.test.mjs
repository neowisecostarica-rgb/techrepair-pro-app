import test from 'node:test';
import assert from 'node:assert/strict';
import {reserveOperation,finishOperation,operationLedgerSql} from './candidates/atomicAuditLedgerCandidate.ts';
const input={organizationId:'qa-a',operationId:'op-1',fingerprint:'a'.repeat(64)};
function model(){
 const rows=new Map();
 return {rows,async query(sql,p){
  const k=JSON.stringify(p.slice(0,2));let r=rows.get(k);
  if(sql===operationLedgerSql.reserve){if(r)return {rows:[]};r={fingerprint:p[2],owner_token:p[3],state:'RESERVED',receipt_id:null};rows.set(k,r);return {rows:[{...r}]};}
  if(sql===operationLedgerSql.read)return {rows:r?[{...r}]:[]};
  if(sql===operationLedgerSql.finish&&r?.fingerprint===p[2]&&r.owner_token===p[3]&&r.state==='RESERVED'){Object.assign(r,{state:p[4],receipt_id:p[5]});return {rows:[{...r}]};}
  return {rows:[]};
 }};
}
test('eight simultaneous reservations: one owner; seven must reconcile',async()=>{
 const db=model();const r=await Promise.all(Array.from({length:8},()=>reserveOperation(db,input)));
 assert.equal(r.filter(x=>x.decision==='EXECUTE').length,1);assert.equal(r.filter(x=>x.decision==='RECONCILE').length,7);
 const owner=r.find(x=>x.decision==='EXECUTE');await finishOperation(db,input,owner.ownerToken,'trusted-receipt');
 assert.deepEqual(await reserveOperation(db,input),{decision:'REPLAY',receiptId:'trusted-receipt'});
});
test('uncertain is never silently retried, even after time passes',async()=>{
 const db=model(),r=await reserveOperation(db,input);await finishOperation(db,input,r.ownerToken,null);
 assert.deepEqual(await reserveOperation(db,input),{decision:'RECONCILE'});
 await assert.rejects(finishOperation(db,input,r.ownerToken,'r'),/UNCONFIRMED/);
});
test('cross-tenant keys independent; different fingerprint conflicts',async()=>{
 const db=model();await reserveOperation(db,input);assert.equal((await reserveOperation(db,{...input,organizationId:'qa-b'})).decision,'EXECUTE');
 await assert.rejects(reserveOperation(db,{...input,fingerprint:'b'.repeat(64)}),/COLLISION/);
});
test('foreign owner cannot commit; invalid fingerprints and missing persistence fail closed',async()=>{
 const db=model();await reserveOperation(db,input);
 await assert.rejects(finishOperation(db,input,crypto.randomUUID(),'r'),/UNCONFIRMED/);
 await assert.rejects(reserveOperation(db,{...input,fingerprint:'x'}),/INVALID/);
 await assert.rejects(reserveOperation(undefined,input),/NOT_CONFIGURED/);
});
test('lost insert response never gives new writer authority',async()=>{
 const db=model();const original=db.query.bind(db);
 db.query=async(sql,p)=>{const r=await original(sql,p);if(sql===operationLedgerSql.reserve)throw Error('TIMEOUT');return r;};
 await assert.rejects(reserveOperation(db,input),/TIMEOUT/);db.query=original;
 assert.equal((await reserveOperation(db,input)).decision,'RECONCILE');
});
