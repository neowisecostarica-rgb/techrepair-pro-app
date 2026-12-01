import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateTransition,newReleaseGrant,releaseStage} from './candidates/capabilityCertification.mjs';
const now='2026-12-01T14:00:00Z', capability='NEW_MODULE',revision='r1';
const admin={ok:true,isSuperAdmin:true,isImpersonating:false,role:'SUPER_ADMIN',scope:'PLATFORM',principalClass:'PLATFORM_ADMIN',identity:{user:{id:'a'}}};
const request={authority:admin,capability,revision,now};
const qa={capability,revision,stage:'admin_qa'};
const ev={id:'proof',capability,revision,authenticatedQa:true,isolation:true,persistence:true,functional:true,permissions:true,accessibility:true};
test('initial release cannot skip administrative QA',()=>assert.equal(candidateTransition({...request,nextStage:'certified',evidence:ev}),null));
test('platform admin can initiate QA and revoke to locked',()=>{
 assert.deepEqual(candidateTransition({...request,nextStage:'admin_qa'}),qa);
 assert.deepEqual(candidateTransition({...request,record:qa,nextStage:'locked'}),{capability,revision,stage:'locked'});
});
test('all required certification evidence is mandatory and revision-bound',()=>{
 for(const key of ['authenticatedQa','isolation','persistence','functional','permissions','accessibility'])assert.equal(candidateTransition({...request,record:qa,nextStage:'certified',evidence:{...ev,[key]:false}}),null);
 for(const wrong of [{capability:'OTHER'},{revision:'r0'},{id:''}])assert.equal(candidateTransition({...request,record:qa,nextStage:'certified',evidence:{...ev,...wrong}}),null);
});
test('certificate records the canonical admin and timestamp',()=>{
 const result=candidateTransition({...request,record:qa,nextStage:'certified',evidence:ev});
 assert.equal(releaseStage([result],capability,revision),'certified');
 assert.equal(result.certifiedBy,'a');assert.equal(result.certifiedAt,now);
});
test('impersonation, tenant admin, missing identity and stale record cannot change stage',()=>{
 for(const a of [{...admin,isImpersonating:true},{...admin,role:'ORG_ADMIN'},{...admin,identity:null},{...admin,scope:'ORGANIZATION'}])assert.equal(candidateTransition({...request,authority:a,nextStage:'admin_qa'}),null);
 assert.equal(candidateTransition({...request,record:{...qa,revision:'r0'},nextStage:'locked'}),null);
});
test('QA grant requires isolated context and non-impersonating platform admin',()=>{
 const x={...request,records:[qa]};
 assert.equal(newReleaseGrant(x),false);
 assert.equal(newReleaseGrant({...x,qaIsolated:true}),true);
 assert.equal(newReleaseGrant({...x,qaIsolated:true,authority:{...admin,isImpersonating:true}}),false);
 assert.equal(newReleaseGrant({...x,qaIsolated:true,records:[qa,qa]}),false);
});
test('commercial release remains disabled even with matching license and certification',()=>{
 const certified=candidateTransition({...request,record:qa,nextStage:'certified',evidence:ev});
 const authority={ok:true,isSuperAdmin:false,isImpersonating:false,principalClass:'HUMAN_MEMBER',scope:'SINGLE_BRANCH',organizationId:'o',organization:{id:'o',status:'active'},account:{status:'active',organization_id:'o'},branchId:'b',capabilities:['QUOTE_OPERATIONS']};
 const args={authority,entitlement:{source:'explicit_policy',license_status:'active',billing_status:'active',policy_id:'p',capabilities:[capability],current_period_end:'2027-01-01'},entitlementOrganizationId:'o',records:[certified],capability,revision,roleCapability:'QUOTE_OPERATIONS',targetOrganizationId:'o',targetBranch:{id:'b',organization_id:'o',active:true},now};
 assert.equal(newReleaseGrant(args),false);
 for(const patch of [{targetOrganizationId:'other'},{entitlementOrganizationId:'other'},{targetBranch:{id:'b2',organization_id:'o',active:true}},{roleCapability:'OTHER'},{now:'invalid'},{entitlement:{...args.entitlement,license_status:'expired'}}])assert.equal(newReleaseGrant({...args,...patch}),false);
});

