import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveOfferPolicy,offerAssignmentPatch,freeBootstrapPolicy,OFFER_REVISION} from '../base44/functions/identityGateway/_shared/commercialOffer.ts';
import {confirmedCommercialOffer,eligibleOfferAssignments,confirmedOfferAssignment} from '../src/config/commercialOfferPresentation.js';
const now=Date.parse('2026-12-01T12:00:00Z');
const row={...freeBootstrapPolicy('a','2026-11-30T00:00:00Z'),id:'p',updated_date:'2026-12-01T00:00:00Z'};
const offer=resolveOfferPolicy([row],'a',now);
test('Free is explicit, never derived from core; quotas remain advisory',()=>{
 assert.equal(offer.planId,'free');assert.equal(offer.limits.users,1);assert.equal(offer.limits.newOrdersMonthly,30);assert.equal(offer.commercialEnabled,false);assert.equal(offer.limitsEnforced,false);
 assert.equal(resolveOfferPolicy([{id:'legacy',organization_id:'a',package_id:'core'}],'a',now).state,'unassigned');
});
test('rejects duplicate, missing id, cross-tenant and capped reads',()=>{
 for(const rows of [[row,row],[{...row,id:null}],[{...row,organization_id:'b'}],Array.from({length:20},(_,i)=>({...row,id:String(i)}))])assert.equal(resolveOfferPolicy(rows,'a',now).state,'unconfirmed');
 assert.equal(resolveOfferPolicy([row,{...row,id:'p2'}],'a',now).state,'conflict');
});
test('rejects invalid, inverted and expired dates; future offers cannot take effect',()=>{
 for(const patch of [{effective_from:'invalid'},{effective_until:''},{effective_until:'2026-11-29T00:00:00Z'},{effective_until:'2026-12-01T00:00:00Z'},{effective_from:'2027-01-01T00:00:00Z'}])assert.equal(resolveOfferPolicy([{...row,...patch}],'a',now).state,'unconfirmed');
});
test('commercial assignment cannot migrate packages or enable paid capabilities',()=>{
 assert.throws(()=>offerAssignmentPatch('business','core'),/OFFER_PACKAGE_MISMATCH/);
 assert.equal(offerAssignmentPatch('professional','core').offer_state,'pending_certification');
 const e={commercial_offer:offer,policy_id:'p',policy_updated_date:row.updated_date,package_id:'core'};
 assert.equal(confirmedCommercialOffer(e).id,'free');assert.deepEqual(eligibleOfferAssignments(e).map(p=>p.id),['free','professional']);
 for(const bad of [{...e,policy_id:'q'},{...e,commercial_offer:{...offer,commercialEnabled:true}},{...e,commercial_offer:{...offer,limits:{...offer.limits,users:10}}}])assert.equal(confirmedCommercialOffer(bad),null);
});
test('write confirmation binds organization, policy and revision',()=>{
 const expected={organization_id:'a',policy_id:'p',plan_id:'free'};
 const result={success:true,organization_id:'a',commercial_offer:offer};
 assert.equal(confirmedOfferAssignment(result,expected),true);
 assert.equal(confirmedOfferAssignment({...result,organization_id:'b'},expected),false);
 assert.equal(confirmedOfferAssignment({...result,commercial_offer:{...offer,revision:'stale'}},expected),false);
 assert.equal(offer.revision,OFFER_REVISION);
});
