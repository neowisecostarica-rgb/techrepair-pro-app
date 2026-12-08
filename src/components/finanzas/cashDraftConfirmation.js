const keys=['opening','extra','withdrawals','counted'];
export const validDeclared=d=>!!d&&keys.every(k=>Number.isSafeInteger(d[k])&&d[k]>=0);
export function confirmedCashHistory(result){
 if(result?.ok!==true||!Array.isArray(result.drafts)||result.drafts.length>20||typeof result.limited!=='boolean')throw Error('CASH_HISTORY_UNCONFIRMED');
 const seen=new Set();
 for(const row of result.drafts){if(typeof row?.id!=='string'||!row.id||seen.has(row.id)||!validDeclared(row.declared)||!Number.isFinite(Date.parse(row.saved_at)))throw Error('CASH_HISTORY_UNCONFIRMED');seen.add(row.id);}
 return result;
}
export function confirmedCashDraft(history,id,declared){
 try{return typeof id==='string'&&!!id&&validDeclared(declared)&&confirmedCashHistory(history).drafts.some(r=>r.id===id&&keys.every(k=>r.declared[k]===declared[k]));}catch{return false;}
}

// Exact integer arithmetic: reject invalid or overflowing intermediate balances.
export function preliminaryCashBalance(declared,cash){
 if(!validDeclared(declared)||!Number.isSafeInteger(cash)||cash<0)return null;
 const expected=BigInt(declared.opening)+BigInt(cash)+BigInt(declared.extra)-BigInt(declared.withdrawals);
 const diff=BigInt(declared.counted)-expected;
 const max=BigInt(Number.MAX_SAFE_INTEGER);
 if(expected<BigInt(0)||expected>max||diff>max||diff< -max)return null;
 return {expected:Number(expected),difference:Number(diff)};
}
