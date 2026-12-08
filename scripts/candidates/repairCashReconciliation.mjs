// Offline financial reconciliation contract. No database, SDK, payment or
// authorization side effects. Inputs must be independently verified receipts
// from the existing authoritative operation ledger before runtime integration.
import {requireCurrency} from './monetaryContract.mjs';
const id=v=>typeof v==='string'&&!!v.trim();
const minor=v=>Number.isSafeInteger(v)&&v>=0;
const methods=new Set(['efectivo','tarjeta','transferencia']);
const kinds=new Set(['repair_payment','retail_payment','expense','withdrawal','cash_in']);
const fail=code=>{throw Error(code)};
const safe=v=>{if(v<BigInt(0)||v>BigInt(Number.MAX_SAFE_INTEGER))fail('AMOUNT_OUT_OF_RANGE');return Number(v)};
export function reconcileRepairCash({scope,opening,obligations,movements,counted,complete}={}){
 if(!scope||![scope.organizationId,scope.branchId,scope.sessionId].every(id)||complete!==true||
 !minor(opening)||!minor(counted)||!Array.isArray(obligations)||!Array.isArray(movements))fail('CASH_EVIDENCE_UNCONFIRMED');
 const currency=requireCurrency(scope.currency);
 const scoped=r=>r?.organizationId===scope.organizationId&&r.branchId===scope.branchId&&r.currency===currency;
 const debts=new Map(),payments=new Map(),ids=new Set(),operations=new Set();
 for(const o of obligations){
  if(!scoped(o)||!id(o.orderId)||!id(o.approvedQuoteId)||!minor(o.totalMinor)||o.totalMinor===0||!minor(o.priorPaidMinor)||o.priorPaidMinor>o.totalMinor||debts.has(o.orderId))fail('OBLIGATION_UNCONFIRMED');
  debts.set(o.orderId,o);payments.set(o.orderId,BigInt(o.priorPaidMinor));
 }
 let inflow=BigInt(0),outflow=BigInt(0);
 for(const m of movements){
  if(!scoped(m)||m.sessionId!==scope.sessionId||m.state!=='COMMITTED'||!id(m.id)||!id(m.operationId)||!id(m.receiptId)||!kinds.has(m.kind)||!methods.has(m.method)||!minor(m.amountMinor)||m.amountMinor===0||ids.has(m.id)||operations.has(m.operationId))fail('MOVEMENT_UNCONFIRMED_OR_DUPLICATE');
  ids.add(m.id);operations.add(m.operationId);
  const amount=BigInt(m.amountMinor);
  if(m.kind==='repair_payment'){
   const debt=debts.get(m.orderId);
   if(!debt||m.approvedQuoteId!==debt.approvedQuoteId)fail('PAYMENT_ORIGIN_UNCONFIRMED');
   const paid=payments.get(m.orderId)+amount;
   if(paid>BigInt(debt.totalMinor))fail('PAYMENT_EXCEEDS_BALANCE');
   payments.set(m.orderId,paid);
  }
  if(['cash_in','withdrawal'].includes(m.kind)&&m.method!=='efectivo')fail('CASH_METHOD_INVALID');
  if(m.method==='efectivo'){
   if(['expense','withdrawal'].includes(m.kind))outflow+=amount;
   else inflow+=amount;
  }
 }
 const expected=safe(BigInt(opening)+inflow-outflow);
 return {mode:'OFFLINE_RECONCILIATION_ONLY',currency,expectedMinor:expected,differenceMinor:counted-expected,
  balances:[...debts.values()].map(o=>({orderId:o.orderId,paidMinor:safe(payments.get(o.orderId)),remainingMinor:safe(BigInt(o.totalMinor)-payments.get(o.orderId))})),
  canCloseRuntime:false};
}
