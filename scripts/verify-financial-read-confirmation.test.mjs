import test from 'node:test';
import assert from 'node:assert/strict';
import {nominalCents,invoiceBalance,confirmSalesAmounts,confirmPersonalSales} from '../src/components/finanzas/financialReadConfirmation.js';
test('decimal balance avoids floating point residues',()=>{assert.equal(invoiceBalance({total_amount:0.3,paid_amount:0.1}),0.2);assert.equal(invoiceBalance({total_amount:0.3,paid_amount:0.3}),0);});
test('invalid historical values are not silently zeroed',()=>{for(const x of [NaN,-1,0.001,'3',Infinity])assert.equal(nominalCents(x),null);assert.throws(()=>invoiceBalance({total_amount:10,paid_amount:11}));});
test('personal sales rejects missing completeness, duplicates and other tenant',()=>{const row={id:'s',organization_id:'a',total:1,created_date:'2026-12-07'};assert.deepEqual(confirmPersonalSales({complete:true,records:[row]},'a',500),[row]);for(const result of [{records:[]},{complete:true,records:[row,row]},{complete:true,records:[{...row,organization_id:'b'}]}])assert.throws(()=>confirmPersonalSales(result,'a',500));});
test('sales amounts reject bad date or fractional minor units',()=>{assert.throws(()=>confirmSalesAmounts([{total:1,created_date:'bad'}]));assert.throws(()=>confirmSalesAmounts([{total:0.001,created_date:'2026-12-07'}]));});
