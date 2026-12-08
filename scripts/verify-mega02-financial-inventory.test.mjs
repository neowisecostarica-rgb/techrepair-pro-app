import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {confirmScopedPaidSales} from '../src/components/finanzas/financialReadConfirmation.js';
import {preliminaryCashBalance} from '../src/components/finanzas/cashDraftConfirmation.js';
import {confirmedInventory} from '../src/components/inventario/confirmedInventory.js';
const row={id:'qa-sale',organization_id:'qa-a',branch_id:'qa-a1',estado:'pagada',total:100,created_date:'2026-12-08T12:00:00Z'};
const result=records=>({complete:true,records});
test('confirmed paid sales respect tenant and selected branch',()=>{
 assert.deepEqual(confirmScopedPaidSales(result([row]),'qa-a','qa-a1'),[row]);
 assert.deepEqual(confirmScopedPaidSales(result([row,{...row,id:'s2',branch_id:'qa-a2'}]),'qa-a',null).length,2);
 for(const patch of [{organization_id:'qa-b'},{branch_id:'qa-a2'},{branch_id:null},{estado:'borrador'},{created_date:'bad'},{total:NaN}])
  assert.throws(()=>confirmScopedPaidSales(result([{...row,...patch}]),'qa-a','qa-a1'));
});
test('incomplete and duplicate history is rejected before date filtering',()=>{
 for(const r of [{complete:false,records:[]},result([row,row]),result([row,null]),result([row])])
  assert.throws(()=>confirmScopedPaidSales(r,'qa-a','qa-a1',r.records.length===1?1:500));
 const source=readFileSync('src/pages/Finanzas.jsx','utf8');
 assert.ok(source.indexOf('const all = confirmScopedPaidSales')<source.indexOf('return all.filter'));
});
test('cash uses exact cents and never invents a closing balance',()=>{
 assert.deepEqual(preliminaryCashBalance({opening:100,extra:10,withdrawals:20,counted:200},100),{expected:190,difference:10});
 assert.deepEqual(preliminaryCashBalance({opening:100,extra:0,withdrawals:0,counted:90},0),{expected:100,difference:-10});
 assert.equal(preliminaryCashBalance({opening:0,extra:0,withdrawals:1,counted:0},0),null);
 assert.equal(preliminaryCashBalance({opening:Number.MAX_SAFE_INTEGER,extra:1,withdrawals:0,counted:0},0),null);
 assert.deepEqual(preliminaryCashBalance({opening:Number.MAX_SAFE_INTEGER,extra:2,withdrawals:2,counted:Number.MAX_SAFE_INTEGER},0),{expected:Number.MAX_SAFE_INTEGER,difference:0});
});
test('cash view remounts on membership or user change',()=>{
 const source=readFileSync('src/pages/Finanzas.jsx','utf8');
 assert.match(source,/ArqueoPreliminar key=\{JSON\.stringify\(\[effectiveOrgId,user\?\.id,userAccount\?\.id,effectiveRole/);
});
test('inventory response rejects explicit foreign organization and honors redacted projection',()=>{
 const response=data=>({data:{success:true,data}});
 assert.equal(confirmedInventory(response({id:'i',organization_id:'qa-a'}),'i','qa-a').id,'i');
 assert.equal(confirmedInventory(response({id:'i',branch_id:'qa-a1'}),'i','qa-a').id,'i');
 for(const value of [{id:'i',organization_id:'qa-b'},{id:'other',organization_id:'qa-a'}])
  assert.throws(()=>confirmedInventory(response(value),'i','qa-a'));
});
