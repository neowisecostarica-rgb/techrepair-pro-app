import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {QA_CAPABILITIES,QA_REVISION} from '../base44/functions/manageCommercialCatalog/capabilityReleasePolicy.ts';
import {PLAN_FEATURES} from '../src/config/trpPlanMatrix.js';
const compiled=await build({entryPoints:['base44/functions/manageCommercialCatalog/entry.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'sdk-mock',setup(b){b.onResolve({filter:/^npm:@base44\/sdk/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const createClientFromRequest = req => req.client;'}))}}]});
let handler;new Function('Deno',compiled.outputFiles[0].text)({serve:fn=>handler=fn});
const admin={id:'admin',email:'qa@example.invalid',role:'admin',is_super_admin:true};
const valid={id:'row1',capability:'workshop',revision:QA_REVISION,stage:'admin_qa',requestedBy:'admin',requestedAt:'2026-12-01T10:00:00Z'};
async function invoke({user=admin,accounts=[],rows=[],body={action:'readCapabilityQa'},fail=false,duplicate=false,unconfirmed=false}={}){
 const writes=[];let reads=0;
 const client={auth:{me:async()=>user},asServiceRole:{entities:{UserAccount:{filter:async q=>accounts.filter(a=>Object.entries(q).every(([k,v])=>a[k]===v))},Organization:{filter:async()=>[{id:'tenant',status:'active'}]},CapabilityRelease:{filter:async q=>{reads++;if(fail)throw Error('DB');return rows.filter(a=>Object.entries(q).every(([k,v])=>a[k]===v));},create:async data=>{writes.push(data);const r={id:'new',...data};if(!unconfirmed)rows.push(r);if(duplicate)rows.push({...r,id:'other'});return r}}}}};
 const res=await handler({method:'POST',client,json:async()=>body});return {status:res.status,data:await res.json(),writes,reads};
}
test('server allowlist exactly matches all commercial feature groups',()=>assert.deepEqual([...QA_CAPABILITIES].sort(),PLAN_FEATURES.map(f=>f.id).sort()));
test('all direct entity access remains closed',()=>{const schema=JSON.parse(readFileSync('base44/entities/CapabilityRelease.jsonc','utf8'));assert.deepEqual(schema.rls,{create:false,read:false,update:false,delete:false})});
for(const [name,user,accounts,status] of [['anonymous',null,[],401],['ordinary admin',{...admin,is_super_admin:false},[],403],['impersonation',{...admin,impersonating_org_id:'tenant'},[],403],['tenant member',admin,[{id:'m',user_id:'admin',user_email:admin.email,organization_id:'tenant',role:'ORG_ADMIN',status:'active'}],403]])test(name+' denied before storage',async()=>{const r=await invoke({user,accounts});assert.equal(r.status,status);assert.equal(r.reads,0);assert.equal(r.writes.length,0)});
test('empty registry returns every module locked and commercial disabled',async()=>{const r=await invoke();assert.equal(r.status,200);assert.equal(r.data.modules.length,21);assert.ok(r.data.modules.every(m=>m.state==='locked'));assert.equal(r.data.commercialEnabled,false)});
test('request persists server-controlled admin QA only',async()=>{const r=await invoke({body:{action:'requestCapabilityQa',capability:'workshop'}});assert.equal(r.status,201);assert.equal(r.writes[0].requestedBy,'admin');assert.equal(r.writes[0].stage,'admin_qa');assert.equal(r.data.module.state,'requested');assert.equal(r.data.commercialEnabled,false)});
test('repeat request returns existing record without write',async()=>{const r=await invoke({rows:[valid],body:{action:'requestCapabilityQa',capability:'workshop'}});assert.equal(r.status,200);assert.equal(r.writes.length,0)});
test('duplicate requests are reported as conflict, not certified',async()=>{let r=await invoke({rows:[valid,{...valid,id:'row2'}]});assert.equal(r.data.modules.find(m=>m.capability==='workshop').state,'conflict');r=await invoke({duplicate:true,body:{action:'requestCapabilityQa',capability:'workshop'}});assert.equal(r.status,409)});
test('missing readback is not confirmed',async()=>{const r=await invoke({unconfirmed:true,body:{action:'requestCapabilityQa',capability:'workshop'}});assert.equal(r.status,409)});
test('invalid or certified rows never grant access',async()=>{for(const row of [{...valid,stage:'certified'},{...valid,requestedAt:'invalid'}]){const r=await invoke({rows:[row]});assert.equal(r.data.modules.find(m=>m.capability==='workshop').state,'unconfirmed');assert.equal(r.data.commercialEnabled,false)}});
test('stale revision ignored',async()=>{const r=await invoke({rows:[{...valid,revision:'old'}]});assert.equal(r.data.modules.find(m=>m.capability==='workshop').state,'locked')});
test('unknown modules and caller-supplied stage rejected',async()=>{for(const body of [{action:'requestCapabilityQa',capability:'unknown'},{action:'requestCapabilityQa',capability:'workshop',stage:'certified'},{action:'certify',capability:'workshop'}]){const r=await invoke({body});assert.equal(r.status,400);assert.equal(r.writes.length,0)}});
test('storage failure remains fail closed',async()=>{assert.equal((await invoke({fail:true})).status,503)});
test('registry UI mounted and explicitly noncommercial',()=>{const s=readFileSync('src/pages/Saas.jsx','utf8'),u=readFileSync('src/components/superadmin/CapabilityQaRegistry.jsx','utf8');assert.ok(s.includes('<CapabilityQaRegistry'));assert.ok(u.includes('d.commercialEnabled!==false'));assert.ok(u.includes('setUncertain(true)'))});
test('evidence is a reference only, bound to existing request',async()=>{
 const r=await invoke({rows:[valid],body:{action:'attachCapabilityEvidence',capability:'workshop',evidenceId:'QA-REPORT-001'}});
 assert.equal(r.status,201);assert.equal(r.writes[0].parentRequestId,valid.id);assert.equal(r.writes[0].stage,'admin_qa');assert.equal(r.data.module.state,'evidence_pending');assert.equal(r.data.commercialEnabled,false);
});
test('evidence cannot skip request or assert certification',async()=>{
 for(const body of [{action:'attachCapabilityEvidence',capability:'workshop',evidenceId:'QA-1'},{action:'attachCapabilityEvidence',capability:'workshop',evidenceId:'QA-1',stage:'certified'}]){
 const r=await invoke({body});assert.ok([400,409].includes(r.status));assert.equal(r.writes.length,0);}
});
test('repeat identical evidence reference does not append',async()=>{
 const e={...valid,id:'e1',recordKind:'evidence',parentRequestId:valid.id,evidenceId:'QA-1'};
 const r=await invoke({rows:[valid,e],body:{action:'attachCapabilityEvidence',capability:'workshop',evidenceId:'QA-1'}});
 assert.equal(r.status,200);assert.equal(r.writes.length,0);
});
test('withdrawal is monotonic for revision and cannot reopen automatically',async()=>{
 const rows=[valid];const r=await invoke({rows,body:{action:'withdrawCapabilityQa',capability:'workshop'}});
 assert.equal(r.status,201);assert.equal(r.data.module.state,'withdrawn');assert.equal(r.writes[0].stage,'locked');
 const again=await invoke({rows,body:{action:'requestCapabilityQa',capability:'workshop'}});assert.equal(again.status,409);assert.equal(again.writes.length,0);
 const repeat=await invoke({rows,body:{action:'withdrawCapabilityQa',capability:'workshop'}});assert.equal(repeat.status,200);assert.equal(repeat.writes.length,0);
});
test('withdrawal dominates valid evidence even if appended concurrently',async()=>{
 const e={...valid,id:'e1',recordKind:'evidence',parentRequestId:valid.id,evidenceId:'QA-1'};
 const w={...valid,id:'w1',recordKind:'withdrawal',parentRequestId:valid.id,stage:'locked'};
 const r=await invoke({rows:[e,w,valid]});assert.equal(r.data.modules.find(m=>m.capability==='workshop').state,'withdrawn');
});
test('wrong parent and duplicate evidence remain conflicts',async()=>{
 const e={...valid,id:'e1',recordKind:'evidence',parentRequestId:valid.id,evidenceId:'QA-1'};
 for(const rows of [[valid,{...e,parentRequestId:'other'}],[valid,e,{...e,id:'e2'}]]){
 const r=await invoke({rows});assert.equal(r.data.modules.find(m=>m.capability==='workshop').state,'conflict');}
});
test('unauthorized evidence or withdrawal cannot touch storage',async()=>{
 for(const action of ['attachCapabilityEvidence','withdrawCapabilityQa']){
 const r=await invoke({user:{...admin,is_super_admin:false},body:{action,capability:'workshop',...(action==='attachCapabilityEvidence'?{evidenceId:'QA-1'}:{})}});
 assert.equal(r.status,403);assert.equal(r.writes.length,0);assert.equal(r.reads,0);}
});
