import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileRepairCash} from './candidates/repairCashReconciliation.mjs';
const scope={organizationId:'qa-a',branchId:'qa-a1',sessionId:'qa-day',currency:'CRC'};
const debt={organizationId:'qa-a',branchId:'qa-a1',currency:'CRC',orderId:'qa-ot',approvedQuoteId:'qa-q',totalMinor:3000000,priorPaidMinor:0};
const movement=(id,kind,amountMinor,method='efectivo',extra={})=>({...scope,id,operationId:'op-'+id,receiptId:'receipt-'+id,state:'COMMITTED',kind,amountMinor,method,...extra});
const pay=(id,amount,method='efectivo')=>movement(id,'repair_payment',amount,method,{orderId:debt.orderId,approvedQuoteId:debt.approvedQuoteId});
const sample={scope,opening:1000000,counted:1800000,complete:true,obligations:[debt],movements:[pay('a',1000000),pay('b',2000000,'tarjeta'),movement('c','expense',200000)]};
test('synthetic repair deposit, final card payment and cash expense reconcile',()=>{
 const r=reconcileRepairCash(sample);
 assert.deepEqual(r.balances,[{orderId:'qa-ot',paidMinor:3000000,remainingMinor:0}]);
 assert.equal(r.expectedMinor,1800000);assert.equal(r.differenceMinor,0);assert.equal(r.canCloseRuntime,false);
});
test('partial payment and prior payments preserve balance without counting prior cash',()=>{
 const r=reconcileRepairCash({...sample,obligations:[{...debt,priorPaidMinor:500000}],movements:[pay('a',1000000)],counted:2000000});
 assert.equal(r.balances[0].remainingMinor,1500000);assert.equal(r.expectedMinor,2000000);
});
test('duplicate movement or operation never increases cash',()=>{
 for(const m of [sample.movements[0],{...sample.movements[0],id:'different'}])assert.throws(()=>reconcileRepairCash({...sample,movements:[...sample.movements,m]}),/DUPLICATE/);
});
test('cross-tenant, branch, session, currency and uncertain receipts rejected',()=>{
 for(const patch of [{organizationId:'qa-b'},{branchId:'qa-a2'},{sessionId:'other'},{currency:'USD'},{state:'UNCERTAIN'},{receiptId:null},{method:'mixto'}])assert.throws(()=>reconcileRepairCash({...sample,movements:[{...sample.movements[0],...patch}]}),/UNCONFIRMED/);
});
test('overpayment, wrong quote and incomplete evidence are rejected',()=>{
 assert.throws(()=>reconcileRepairCash({...sample,movements:[pay('a',3000001)]}),/EXCEEDS/);
 assert.throws(()=>reconcileRepairCash({...sample,movements:[{...pay('a',1),approvedQuoteId:'other'}]}),/ORIGIN/);
 assert.throws(()=>reconcileRepairCash({...sample,complete:false}),/EVIDENCE/);
});
test('cash discrepancy remains visible and excessive withdrawals fail',()=>{
 assert.equal(reconcileRepairCash({...sample,counted:1700000}).differenceMinor,-100000);
 assert.throws(()=>reconcileRepairCash({...sample,movements:[movement('x','withdrawal',1000001)]}),/OUT_OF_RANGE/);
});
