// Local recovery reference only. The existing authenticated gateway remains authoritative.
import {TRP_CATALOG_VERSION,TRP_PLANS} from '../../config/trpCommercialCatalog.js';
import {confirmedOfferReadback} from '../../config/commercialOfferPresentation.js';

const validId=v=>typeof v==='string'&&v.length>0&&v.length<=160;
export function offerAttemptKey(appId,userId,orgId){
 return [appId,userId,orgId].every(validId)?'trp:offer-attempt:v1:'+JSON.stringify([appId,userId,orgId]):null;
}
export function validOfferAttempt(value,orgId){
 return !!value&&value.organization_id===orgId&&validId(value.policy_id)&&
  Number.isFinite(Date.parse(value.expected_updated_date))&&
  value.revision===TRP_CATALOG_VERSION&&TRP_PLANS.some(p=>p.id===value.plan_id)&&
  typeof value.correlation_id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.correlation_id);
}
export function loadOfferAttempt(storage,key,orgId){
 if(!storage||!key)return {state:'unavailable'};
 try{
  const raw=storage.getItem(key);
  if(raw===null)return {state:'empty'};
  const value=JSON.parse(raw);
  return validOfferAttempt(value,orgId)?{state:'pending',value}:{state:'unavailable'};
 }catch{return {state:'unavailable'};}
}
export function storeOfferAttempt(storage,key,expected){
 if(!validOfferAttempt(expected,expected?.organization_id)||loadOfferAttempt(storage,key,expected.organization_id).state!=='empty')return false;
 try{
  storage.setItem(key,JSON.stringify(expected));
  const current=loadOfferAttempt(storage,key,expected.organization_id);
  return current.state==='pending'&&current.value.correlation_id===expected.correlation_id;
 }catch{return false;}
}
export function clearConfirmedOfferAttempt(storage,key,expected){
 const current=loadOfferAttempt(storage,key,expected.organization_id);
 if(current.state!=='pending'||current.value.correlation_id!==expected.correlation_id)return false;
 try{storage.removeItem(key);return storage.getItem(key)===null;}catch{return false;}
}
export function offerReconciliationState(query,expected,userId){
 if(!validOfferAttempt(expected,expected?.organization_id)||!validId(userId)||query?.isError!==false||!query.data)return 'unavailable';
 const audits=query.data.auditLogs;
 if(!Array.isArray(audits))return 'unavailable';
 const matches=audits.filter(a=>a?.correlation_id===expected.correlation_id);
 const contractMatches=confirmedOfferReadback(query,expected);
 if(matches.length===1){
  const a=matches[0];
  if(!validId(a.id)||a.super_admin_id!==userId||a.target_organization_id!==expected.organization_id||a.action!=='change_plan'||
     !Number.isFinite(Date.parse(a.recorded_at))||Date.parse(a.recorded_at)<Date.parse(expected.expected_updated_date))return 'conflict';
  return contractMatches?'confirmed':'conflict';
 }
 if(matches.length>1)return 'conflict';
 // The audit list is bounded. Absence never proves that the write did not occur.
 if(contractMatches)return 'recorded_unverified';
 const current=query.data.entitlements?.[expected.organization_id];
 if(current?.policy_id!==expected.policy_id||current?.policy_updated_date!==expected.expected_updated_date)return 'conflict';
 return 'unconfirmed';
}
