// Nominal amounts only; no assertion about historical currency or settled cash.
import {intlLocale} from "../../i18n/format.js";
export function nominalCents(value){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0)return null;
 const cents=Math.round(value*100);
 return Number.isSafeInteger(cents)&&Math.abs(value-cents/100)<1e-8?cents:null;
}
export function formatNominalAmount(value,locale="es"){
 const cents=nominalCents(value);
 return cents===null?"—":new Intl.NumberFormat(intlLocale(locale),{minimumFractionDigits:2,maximumFractionDigits:2}).format(cents/100);
}
export function invoiceBalance(invoice){
 const total=nominalCents(invoice?.total_amount),paid=nominalCents(invoice?.paid_amount??0);
 if(total===null||paid===null||total===0||paid>total)throw Error('INVOICE_BALANCE_UNCONFIRMED');
 return (total-paid)/100;
}
export function confirmSalesAmounts(rows){
 if(!Array.isArray(rows))throw Error('SALES_UNCONFIRMED');
 let total=0;
 for(const row of rows){
  const cents=nominalCents(row.total);
  if(cents===null||!Number.isFinite(Date.parse(row.created_date)))throw Error('SALES_UNCONFIRMED');
  total+=cents;
  if(!Number.isSafeInteger(total))throw Error('SALES_UNCONFIRMED');
 }
 return rows;
}
export function confirmPersonalSales(result,orgId,limit){
 if(result?.error||result?.complete!==true||!Array.isArray(result.records)||result.records.length>=limit)throw Error('PERSONAL_SALES_UNCONFIRMED');
 const seen=new Set();
 for(const row of result.records){
  if(!row?.id||seen.has(row.id)||row.organization_id!==orgId)throw Error('PERSONAL_SALES_UNCONFIRMED');
  seen.add(row.id);
 }
 return confirmSalesAmounts(result.records);
}

// Validate the whole response before applying date filters: malformed, duplicate
// or foreign records must not disappear silently from a financial report.
export function confirmScopedPaidSales(result,orgId,branchId,limit=500){
 if(typeof orgId!=='string'||!orgId.trim()||!Number.isSafeInteger(limit)||limit<1||
    (branchId!=null&&(typeof branchId!=='string'||!branchId.trim())))throw Error('SALES_SCOPE_UNCONFIRMED');
 const rows=confirmPersonalSales(result,orgId,limit);
 if(rows.some(row=>row.estado!=='pagada'||typeof row.branch_id!=='string'||!row.branch_id.trim()||
   (branchId!=null&&row.branch_id!==branchId)))throw Error('SALES_SCOPE_UNCONFIRMED');
 return rows;
}
