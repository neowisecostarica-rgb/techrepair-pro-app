export const CATALOG_VERSION = '2026-11-29-v2';
export const PLAN_IDS = ['free','professional','business','corporate'];
export function normalizePrices(input) {
 if(!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length!==4) throw new Error('INVALID_PRICES');
 const result={};
 for(const id of PLAN_IDS){
  const p=input[id];
  if(!p || typeof p!=='object' || Array.isArray(p) || Object.keys(p).length!==2) throw new Error('INVALID_PRICES');
  for(const [currency,max] of [['crc',100000000],['usd',100000]]){
   const n=p[currency];
   if(typeof n!=='number'||!Number.isSafeInteger(n)||n<0||n>max||(id==='free'?n!==0:n===0))throw new Error('INVALID_PRICES');
  }
  result[id]={crc:p.crc,usd:p.usd};
 }
 for(const c of ['crc','usd']) if(result.professional[c]>=result.business[c]||result.business[c]>=result.corporate[c])throw new Error('INVALID_PRICE_ORDER');
 return result;
}
