import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {normalizePrices} from '../base44/functions/manageCommercialCatalog/catalogPolicy.ts';
import {TRP_PLANS} from '../src/config/trpCommercialCatalog.js';
const prices=()=>Object.fromEntries(TRP_PLANS.map(p=>[p.id,{crc:p.crc,usd:p.usd}]));
const compiled=await build({entryPoints:['base44/functions/manageCommercialCatalog/entry.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'sdk-mock',setup(b){b.onResolve({filter:/^npm:@base44\/sdk/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const createClientFromRequest = req => req.client;'}))}}]});
let handler;new Function('Deno',compiled.outputFiles[0].text)({serve:fn=>handler=fn});
const admin={id:'admin',email:'qa@example.invalid',role:'admin',is_super_admin:true};
async function invoke({user=admin,accounts=[],rows=[],body={action:'read'},method='POST',fail=false}={}){
 const writes=[];let reads=0;
 const client={auth:{me:async()=>user},asServiceRole:{entities:{UserAccount:{filter:async q=>accounts.filter(a=>Object.entries(q).every(([k,v])=>a[k]===v))},Organization:{filter:async()=>[{id:'tenant',status:'active'}]},CommercialCatalogRevision:{filter:async q=>{reads++;if(fail)throw Error('DB');return rows.filter(a=>Object.entries(q).every(([k,v])=>a[k]===v));},create:async data=>{writes.push(data);return {id:'new',...data}}}}}};
 const response=await handler({method,client,json:async()=>body});return {status:response.status,data:await response.json(),writes,reads};
}
test('baseline accepted and normalized',()=>assert.deepEqual(normalizePrices(prices()),prices()));
for(const [name,change] of [['free charged',p=>p.free.crc=1],['negative',p=>p.business.usd=-1],['decimal',p=>p.business.usd=39.5],['numeric string',p=>p.business.usd='39'],['unknown plan',p=>p.fake={}],['unexpected field',p=>p.business.active=true],['wrong order',p=>p.business.usd=1]])test(name+' rejected',()=>{const p=prices();change(p);assert.throws(()=>normalizePrices(p))});
test('anonymous rejected before catalog read',async()=>{const r=await invoke({user:null});assert.equal(r.status,401);assert.equal(r.reads,0)});
test('ordinary native admin denied',async()=>{const r=await invoke({user:{...admin,is_super_admin:false}});assert.equal(r.status,403);assert.equal(r.reads,0)});
test('tenant membership overrides stale marker',async()=>{const r=await invoke({accounts:[{id:'m',user_id:'admin',user_email:admin.email,organization_id:'tenant',role:'ORG_ADMIN',status:'active'}]});assert.equal(r.status,403);assert.equal(r.reads,0)});
test('impersonation denied',async()=>{const r=await invoke({user:{...admin,impersonating_org_id:'tenant'}});assert.equal(r.status,403);assert.equal(r.reads,0)});
test('authorized read returns draft only',async()=>{const r=await invoke();assert.equal(r.status,200);assert.deepEqual(r.data,{ok:true,revisions:[],draftOnly:true})});
test('malformed and unsupported actions rejected',async()=>{assert.equal((await invoke({body:null})).status,400);assert.equal((await invoke({body:{action:'publish'}})).status,400)});
test('immutable draft save uses backend actor and no extra fields',async()=>{const r=await invoke({body:{action:'saveDraft',parent_revision_id:null,prices:prices(),actor_id:'fake',active:true}});assert.equal(r.status,201);assert.equal(r.writes.length,1);assert.equal(r.writes[0].actor_id,'admin');assert.equal('active' in r.writes[0],false);assert.equal(r.data.draftOnly,true)});
test('unknown parent and invalid price produce no write',async()=>{let r=await invoke({body:{action:'saveDraft',parent_revision_id:'missing',prices:prices()}});assert.equal(r.status,409);assert.equal(r.writes.length,0);const p=prices();p.free.usd=1;r=await invoke({body:{action:'saveDraft',parent_revision_id:null,prices:p}});assert.equal(r.status,422);assert.equal(r.writes.length,0)});
test('read failure is closed',async()=>{const r=await invoke({fail:true});assert.equal(r.status,503)});
