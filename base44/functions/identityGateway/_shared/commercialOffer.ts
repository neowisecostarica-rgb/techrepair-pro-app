// Explicit commercial classification on the existing EntitlementPolicy.
// This does not grant capabilities, activate a license, or authorize payment.
export const OFFER_REVISION='2026-11-29-v2';
export const OFFER_PLANS=Object.freeze({
 free:Object.freeze({package_id:'core',users:1,branches:1,newOrdersMonthly:30}),
 professional:Object.freeze({package_id:'core',users:3,branches:1,newOrdersMonthly:null}),
 business:Object.freeze({package_id:'advanced',users:10,branches:2,newOrdersMonthly:null}),
 corporate:Object.freeze({package_id:'enterprise',users:25,branches:3,newOrdersMonthly:null}),
});
export function explicitOffer(policy,organizationId){
 if(!policy||policy.organization_id!==organizationId||!Object.hasOwn(OFFER_PLANS,policy.offer_plan_id)||policy.offer_revision!==OFFER_REVISION||policy.offer_state!=='pending_certification'||policy.package_id!==OFFER_PLANS[policy.offer_plan_id].package_id)return null;
 return {planId:policy.offer_plan_id,revision:OFFER_REVISION,state:'pending_certification',limits:{users:OFFER_PLANS[policy.offer_plan_id].users,branches:OFFER_PLANS[policy.offer_plan_id].branches,newOrdersMonthly:OFFER_PLANS[policy.offer_plan_id].newOrdersMonthly},commercialEnabled:false,limitsEnforced:false};
}
export function resolveOfferPolicy(rows,organizationId,now=Date.now()){
 if(typeof organizationId!=='string'||!organizationId.trim()||!Number.isFinite(now)||!Array.isArray(rows)||rows.length>=20||rows.some(r=>r?.organization_id!==organizationId||typeof r.id!=='string'||!r.id.trim())||new Set(rows.map(r=>r.id)).size!==rows.length)return {state:'unconfirmed'};
 const active=rows.filter(r=>{
  const from=r.effective_from?Date.parse(r.effective_from):null,until=r.effective_until?Date.parse(r.effective_until):null;
  return (from===null||Number.isFinite(from)&&from<=now)&&(until===null||Number.isFinite(until)&&until>now);
 });
 if(rows.some(r=>[r.effective_from,r.effective_until].some(v=>v!=null&&(typeof v!=='string'||!v.trim()||!Number.isFinite(Date.parse(v))))||(r.effective_from&&r.effective_until&&Date.parse(r.effective_from)>=Date.parse(r.effective_until))))return {state:'unconfirmed'};
 if(active.length>1)return {state:'conflict'};
 if(active.length===0)return {state:rows.length?'unconfirmed':'unassigned'};
 const p=active[0],offer=explicitOffer(p,organizationId);
 if(offer)return {...offer,policyId:p.id};
 return {state:(p.offer_plan_id||p.offer_revision||p.offer_state)?'unconfirmed':'unassigned',policyId:p.id};
}
export function offerAssignmentPatch(planId,packageId){
 if(!Object.hasOwn(OFFER_PLANS,planId)||OFFER_PLANS[planId].package_id!==packageId)throw Error('OFFER_PACKAGE_MISMATCH');
 return {offer_plan_id:planId,offer_revision:OFFER_REVISION,offer_state:'pending_certification'};
}
export function freeBootstrapPolicy(orgId,now){
 return {organization_id:orgId,package_id:'core',billing_status:'active',billing_interval:'monthly',policy_version:'2026-09-c4',license_status:'active',effective_from:now,activated_at:now,activation_method:'admin',source:'admin',capabilities:[],limits:{},overrides:{},...offerAssignmentPatch('free','core')};
}
