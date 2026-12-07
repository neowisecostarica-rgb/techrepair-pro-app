import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {offerAttemptKey,loadOfferAttempt,storeOfferAttempt,clearConfirmedOfferAttempt,offerReconciliationState} from '../src/components/superadmin/offerReconciliation.js';
import {confirmPlatformCollection,readPlatformCollection} from '../src/api/platformCollectionRead.js';
import {functionalSecurityCopy} from '../src/config/functionalSecurityCopy.js';
import {offerControlsAvailable} from '../src/config/commercialOfferPresentation.js';
const expected={organization_id:'org',policy_id:'policy',expected_updated_date:'2026-12-01T00:00:00Z',plan_id:'free',revision:'2026-11-29-v2',correlation_id:'12345678-1234-4234-8234-123456789012'};
const audit={id:'a',super_admin_id:'admin',target_organization_id:'org',action:'change_plan',recorded_at:'2026-12-01T00:00:02Z',correlation_id:expected.correlation_id};
const query=()=>({isError:false,data:{organizations:[{id:'org'}],entitlements:{org:{policy_id:'policy',policy_updated_date:'2026-12-01T00:00:01Z',package_id:'core',commercial_offer:{policyId:'policy',planId:'free',revision:expected.revision,state:'pending_certification',commercialEnabled:false,limitsEnforced:false,limits:{users:1,branches:1,newOrdersMonthly:30}}}},auditLogs:[audit]}});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('recovery survives remount and is scoped by app, actor and organization',()=>{
 const s=storage(),k=offerAttemptKey('app','admin','org');assert.equal(storeOfferAttempt(s,k,expected),true);
 assert.deepEqual(loadOfferAttempt(s,k,'org'),{state:'pending',value:expected});
 for(const a of [['app2','admin','org'],['app','other','org'],['app','admin','other']])assert.equal(loadOfferAttempt(s,offerAttemptKey(...a),a[2]).state,'empty');
 assert.equal(storeOfferAttempt(s,k,expected),false);
 assert.equal(clearConfirmedOfferAttempt(s,k,{...expected,correlation_id:'22345678-1234-4234-8234-123456789012'}),false);
 assert.equal(clearConfirmedOfferAttempt(s,k,expected),true);assert.equal(loadOfferAttempt(s,k,'org').state,'empty');
});
test('storage failure and malformed references never permit a blind second attempt',()=>{
 const k=offerAttemptKey('app','admin','org');assert.equal(loadOfferAttempt(null,k,'org').state,'unavailable');
 assert.equal(storeOfferAttempt(null,k,expected),false);
 const s=storage();s.setItem(k,'{broken');assert.equal(loadOfferAttempt(s,k,'org').state,'unavailable');assert.equal(storeOfferAttempt(s,k,expected),false);
});
test('exact actor organization correlation and contract required',()=>{
 assert.equal(offerReconciliationState(query(),expected,'admin'),'confirmed');
 for(const patch of [{super_admin_id:'other'},{target_organization_id:'other'},{action:'update_org'},{recorded_at:'2025-01-01'}]){
  const q=query();q.data.auditLogs=[{...audit,...patch}];assert.equal(offerReconciliationState(q,expected,'admin'),'conflict');
 }
 const q=query();q.data.auditLogs=[audit,audit];assert.equal(offerReconciliationState(q,expected,'admin'),'conflict');
});
test('same plan without audit is not saved; missing audit does not prove no write',()=>{
 const q=query();q.data.auditLogs=[];assert.equal(offerReconciliationState(q,expected,'admin'),'recorded_unverified');
 q.data.entitlements.org.policy_updated_date=expected.expected_updated_date;assert.equal(offerReconciliationState(q,expected,'admin'),'unconfirmed');
 q.isError=true;assert.equal(offerReconciliationState(q,expected,'admin'),'unavailable');
});
test('controls remain blocked for pilot, missing pilot state, refresh and impersonation',()=>{
 const pilotState={enabled:false,configurationValid:true};assert.equal(offerControlsAvailable({pilotState,refreshing:false,impersonating:false}),true);
 for(const v of [{pilotState:{...pilotState,enabled:true}},{pilotState:undefined},{pilotState,refreshing:true},{pilotState,impersonating:true}])assert.equal(offerControlsAvailable(v),false);
});
test('complete read is required for platform totals, not a silent empty array',()=>{
 assert.deepEqual(confirmPlatformCollection({complete:true,records:[]}),[]);
 for(const v of [null,{records:[]},{complete:false,records:[]},{complete:true,records:[{id:'x'},{id:'x'}]},{complete:true,records:Array.from({length:500},(_,i)=>({id:String(i)}))}])assert.throws(()=>confirmPlatformCollection(v));
});
test('platform collection reader uses existing governed gateway',async()=>{
 assert.deepEqual(await readPlatformCollection(async(name,payload)=>{assert.equal(name,'operationalGateway');assert.equal(payload.entity,'OrdenTrabajo');assert.equal(payload.limit,500);return {data:{complete:true,records:[{id:'ot'}]}}},'OrdenTrabajo'),[{id:'ot'}]);
 await assert.rejects(readPlatformCollection(async()=>({}),'User'));
});
test('all five locales cover security statuses',()=>{
 for(const lang of ['es','en','pt','fr','no'])for(const k of ['loading','denied','unavailable','empty','unconfirmed','offerUnavailable'])assert.ok(functionalSecurityCopy(lang)[k]);
});
test('official assignment persists reference before mutation and only reconciles through the evidence reader',()=>{
 const source=readFileSync(new URL('../src/components/superadmin/OfferAssignment.jsx',import.meta.url),'utf8');
 assert.ok(source.indexOf('if(!storeOfferAttempt(')<source.indexOf('await adminAssignCommercialOffer(expected)'));
 assert.match(source,/offerReconciliationState\(result,expected,userId\)/);
 assert.match(source,/state==='confirmed'&&clearConfirmedOfferAttempt/);
});
