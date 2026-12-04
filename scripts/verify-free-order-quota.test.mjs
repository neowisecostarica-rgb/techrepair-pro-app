import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reserveFreeOrder,reserveOperation,finishOperation,freeOrderQuotaSql,operationLedgerSql} from './candidates/atomicAuditLedgerCandidate.ts';
const identity=(n,organizationId='a')=>({organizationId,operationId:'free-ot:00000000-0000-4000-8000-'+String(n).padStart(12,'0'),fingerprint:'a'.repeat(64)});
function model(){
 const rows=new Map();
 return {rows,month:'2026-12-01',async query(sql,p){
  const k=JSON.stringify(p.slice(0,2));const r=rows.get(k);
  if(sql===freeOrderQuotaSql.reserve){
   if(r){if(r.fingerprint!==p[2])throw Error('OPERATION_ID_COLLISION');
    return {rows:[{decision:r.state==='COMMITTED'?'REPLAY':'RECONCILE',owner_token:null,receipt_id:r.receipt_id,quota_month:r.quota_month}]};}
   const used=[...rows.values()].filter(x=>x.org===p[0]&&x.quota_month===this.month).length;
   if(used>=30)return {rows:[{decision:'QUOTA_EXCEEDED',owner_token:null,receipt_id:null,quota_month:this.month}]};
   const inserted={org:p[0],fingerprint:p[2],state:'RESERVED',owner_token:p[3],receipt_id:null,quota_month:this.month};rows.set(k,inserted);
   return {rows:[{...inserted,decision:'EXECUTE'}]};
  }
  if(sql===operationLedgerSql.finish&&r?.fingerprint===p[2]&&r.owner_token===p[3]&&r.state==='RESERVED'){
   Object.assign(r,{state:p[4],receipt_id:p[5]});return {rows:[{...r}]};
  }
  throw Error('UNEXPECTED_SQL');
 }};
}
test('30th succeeds, 31st denied; independent tenant unaffected',async()=>{
 const db=model(); const results=await Promise.all(Array.from({length:35},(_,i)=>reserveFreeOrder(db,identity(i))));
 assert.equal(results.filter(r=>r.decision==='EXECUTE').length,30);
 assert.equal(results.filter(r=>r.decision==='QUOTA_EXCEEDED').length,5);
 assert.equal(db.rows.size,30);
 assert.equal((await reserveFreeOrder(db,identity(0,'b'))).decision,'EXECUTE');
});
test('same-key retry consumes one slot; committed receipt survives rollover',async()=>{
 const db=model(),input=identity(0);const r=await reserveFreeOrder(db,input);
 assert.equal((await reserveFreeOrder(db,input)).decision,'RECONCILE');
 await finishOperation(db,input,r.ownerToken,'ot-receipt');
 db.month='2027-01-01';
 assert.deepEqual(await reserveFreeOrder(db,input),{decision:'REPLAY',receiptId:'ot-receipt',quotaMonth:'2026-12-01'});
 assert.equal(db.rows.size,1);
 assert.equal((await reserveFreeOrder(db,identity(1))).quotaMonth,'2027-01-01');
});
test('uncertain operation stays counted and is not executed again',async()=>{
 const db=model(),input=identity(0);const r=await reserveFreeOrder(db,input);
 await finishOperation(db,input,r.ownerToken,null);
 assert.equal((await reserveFreeOrder(db,input)).decision,'RECONCILE');
 assert.equal(db.rows.size,1);
});
test('collision and generic reservation bypass fail closed',async()=>{
 const db=model(),input=identity(0);await reserveFreeOrder(db,input);
 await assert.rejects(reserveFreeOrder(db,{...input,fingerprint:'b'.repeat(64)}),/COLLISION/);
 await assert.rejects(reserveOperation(db,input),/QUOTA_RESERVATION_REQUIRED/);
 await assert.rejects(reserveFreeOrder(db,{...input,operationId:'ordinary'}),/QUOTA_OPERATION_INVALID/);
});
test('bad or missing persistence response never grants execute',async()=>{
 await assert.rejects(reserveFreeOrder(undefined,identity(0)),/NOT_CONFIGURED/);
 for(const rows of [[],[{decision:'EXECUTE',owner_token:'wrong',receipt_id:null,quota_month:'2026-12-01'}],[{decision:'REPLAY',owner_token:null,receipt_id:null,quota_month:'2026-12-01'}]])await assert.rejects(reserveFreeOrder({query:async()=>({rows})},identity(0)),/UNCONFIRMED/);
});
test('SQL reserves only new operations after tenant lock and replay check',()=>{
 const sql=readFileSync(new URL('../docs/architecture/TRP-P0-AUD-01-POSTGRES-LEDGER-CANDIDATE.sql',import.meta.url),'utf8');
 const fn=sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION trp_reserve_free_order'));
 assert.ok(fn.indexOf('pg_advisory_xact_lock')<fn.indexOf('SELECT * INTO existing'));
 assert.ok(fn.indexOf('IF FOUND')<fn.indexOf('IF used >= 30'));
 assert.match(fn,/clock_timestamp\(\) AT TIME ZONE 'America\/Costa_Rica'/);
 assert.match(fn,/l.organization_id=p_org AND l.quota_month=period/);
 assert.match(fn,/REVOKE ALL ON FUNCTION/);
});
