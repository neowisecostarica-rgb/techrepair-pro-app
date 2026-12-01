import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseStage,candidateCapabilityGrant} from './candidates/capabilityCertification.mjs';
const certified={capability:'NEW_MODULE',revision:'r1',stage:'certified',evidenceId:'ev1',certifiedBy:'admin1',certifiedAt:'2026-11-30'};
const base={records:[certified],capability:'NEW_MODULE',revision:'r1',authenticated:true,activeLicense:true,contractCapabilities:['NEW_MODULE'],commercialEnabled:true};
test('no record, duplicate record, stale revision or missing evidence fails closed',()=>{for(const records of [[],[certified,certified],[{...certified,revision:'r0'}],[{...certified,evidenceId:null}]])assert.equal(releaseStage(records,'NEW_MODULE','r1'),'locked')});
test('all conditions must be true for candidate commercial grant',()=>{assert.equal(candidateCapabilityGrant(base),true);for(const override of [{authenticated:false},{activeLicense:false},{contractCapabilities:[]},{commercialEnabled:false}])assert.equal(candidateCapabilityGrant({...base,...override}),false)});
test('administrative QA does not grant member access',()=>{const qa={...base,records:[{...certified,stage:'admin_qa'}]};assert.equal(candidateCapabilityGrant(qa),false);assert.equal(candidateCapabilityGrant({...qa,platformAdmin:true}),true);assert.equal(candidateCapabilityGrant({...qa,platformAdmin:true,authenticated:false}),false)});
