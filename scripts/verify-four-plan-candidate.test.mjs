import test from 'node:test';
import assert from 'node:assert/strict';
import {candidatePlan,resolveCandidatePlan,evaluateCandidateQuota,assessCandidateChange} from './candidates/fourPlanContract.mjs';
import {TRP_CATALOG_VERSION as v} from '../src/config/trpCommercialCatalog.js';
test('four candidate plans match snapshot and keep commercial off',()=>{
 for(const [id,users,branches,orders,storage] of [['free',1,1,30,250],['professional',3,1,null,2048],['business',10,2,null,10240],['corporate',25,3,null,30720]]){
 const p=candidatePlan(id,v);assert.deepEqual([p.users,p.branches,p.newOrdersMonthly,p.storageMiB,p.commercialEnabled],[users,branches,orders,storage,false]);
 assert.equal(p.adsEligible,id==='free');
 }
});
test('legacy packages and stale versions never infer new plans',()=>{
 for(const id of ['core','advanced','enterprise','basic','unknown'])assert.equal(candidatePlan(id,v),null);
 assert.equal(candidatePlan('free','old'),null);
});
test('plan assignment is explicit, unique and tenant scoped',()=>{
 const row={organizationId:'a',revision:v,source:'explicit_offer',planId:'free'};
 assert.equal(resolveCandidatePlan([row],'a',v).id,'free');
 for(const rows of [[],[row,row],[{...row,revision:'old'}],[{...row,source:'legacy'}]])assert.equal(resolveCandidatePlan(rows,'a',v),null);
 assert.equal(resolveCandidatePlan([row],'b',v),null);
});
test('quota boundaries, unlimited paid orders and invalid counters',()=>{
 const free=candidatePlan('free',v),biz=candidatePlan('business',v);
 assert.equal(evaluateCandidateQuota(free,'newOrdersMonthly',29),'WITHIN_CANDIDATE_LIMIT');
 assert.equal(evaluateCandidateQuota(free,'newOrdersMonthly',30),'OVER_CANDIDATE_LIMIT');
 assert.equal(evaluateCandidateQuota(biz,'branches',1),'WITHIN_CANDIDATE_LIMIT');
 assert.equal(evaluateCandidateQuota(biz,'branches',2),'OVER_CANDIDATE_LIMIT');
 assert.equal(evaluateCandidateQuota(biz,'newOrdersMonthly',999999),'WITHIN_CANDIDATE_LIMIT');
 for(const n of [-1,1.5,NaN,Infinity])assert.equal(evaluateCandidateQuota(free,'users',n),'INVALID');
 assert.equal(evaluateCandidateQuota({...free,users:99},'users',1),'INVALID');
});
test('downgrade preserves history and does not migrate or activate',()=>{
 const result=assessCandidateChange(candidatePlan('business',v),candidatePlan('free',v),{users:5,branches:2,storageMiB:300});
 assert.deepEqual(result.overLimit,['users','branches','storageMiB']);assert.equal(result.preserveHistory,true);assert.equal(result.preserveExistingOrders,true);assert.equal(result.automaticMigration,false);assert.equal(result.mayActivate,false);
});

