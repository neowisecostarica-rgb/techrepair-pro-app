import test from 'node:test';
import assert from 'node:assert/strict';
import {candidatePlan,assessCommercialOperation,evaluateCandidateQuota} from './candidates/fourPlanContract.mjs';
import {TRP_CATALOG_VERSION} from '../src/config/trpCommercialCatalog.js';
const auth={ok:true,principalClass:'HUMAN_MEMBER',isImpersonating:false,isSuperAdmin:false,role:'ORG_ADMIN'};
const request={authorization:auth,plan:candidatePlan('free',TRP_CATALOG_VERSION),operationId:'CP-OT-001',feature:'workshop',certification:{capability:'workshop',stage:'certified',evidenceId:'synthetic-evidence',certifiedBy:'synthetic-admin',certifiedAt:'2026-12-01T00:00:00Z'},quota:{resource:'newOrdersMonthly',current:29,delta:1}};
test('eligible workshop candidate does not grant runtime access',()=>assert.deepEqual(assessCommercialOperation(request),{eligible:true,code:'CANDIDATE_ONLY',commercialEnabled:false,requiresDurableReservation:true}));
test('no certification, mismatched evidence, impersonation or unmapped operations',()=>{
 for(const patch of [{certification:null},{certification:{...request.certification,capability:'retail'}},{authorization:{...auth,isImpersonating:true}},{operationId:'unknown'}])assert.equal(assessCommercialOperation({...request,...patch}).eligible,false);
});
test('Free quota boundary; all commercial seat and branch limits',()=>{
 assert.equal(assessCommercialOperation({...request,quota:{...request.quota,current:30}}).eligible,false);
 for(const [id,users,branches] of [['free',1,1],['professional',3,1],['business',10,2],['corporate',25,3]]){
 const p=candidatePlan(id,TRP_CATALOG_VERSION);
 for(const [r,n] of [['users',users],['branches',branches]]){
 assert.equal(evaluateCandidateQuota(p,r,n-1,1),'WITHIN_CANDIDATE_LIMIT');
 assert.equal(evaluateCandidateQuota(p,r,n,1),'OVER_CANDIDATE_LIMIT');
 }
 }
});
