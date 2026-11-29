import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result = await build({entryPoints:['base44/functions/getFinancialMetrics/entry.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'sdk-mock',setup(b){b.onResolve({filter:/^npm:@base44\/sdk/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const createClientFromRequest = req => req.client;'}))}}]});
let handler;
new Function('Deno',result.outputFiles[0].text)({serve:fn=>{handler=fn}});
const orgs=[{id:'a',status:'active'},{id:'b',status:'active'}];
const branches=[{id:'a1',organization_id:'a',active:true},{id:'b1',organization_id:'b',active:true}];
const owner={id:'u',email:'qa@example.invalid',role:'user',organization_id:'a'};
const membership=(org,role='ORG_ADMIN',branch_id=null)=>({id:org+role,user_id:'u',user_email:owner.email,organization_id:org,role,branch_id,status:'active'});
async function call(user,accounts,body){
 const queries=[];
 const data={Organization:orgs,Branch:branches,UserAccount:accounts,Venta:[],Cliente:[]};
 const client={auth:{me:async()=>user},asServiceRole:{entities:Object.fromEntries(Object.entries(data).map(([k,rows])=>[k,{filter:async q=>{queries.push([k,q]);return rows.filter(r=>Object.entries(q).every(([key,v])=>r[key]===v))}}]))}};
 const response=await handler({client,json:async()=>body});
 return {status:response.status,data:await response.json(),queries};
}
test('owner with two memberships can select authorized tenant instead of stale default',async()=>{const r=await call(owner,[membership('a','SALES'),membership('b')],{organization_id:'b'});assert.equal(r.status,200);assert.deepEqual(r.queries.find(([k])=>k==='Venta')[1].organization_id,'b')});
test('foreign tenant denied before financial read',async()=>{const r=await call(owner,[membership('a')],{organization_id:'b'});assert.equal(r.status,403);assert.equal(r.queries.some(([k])=>k==='Venta'),false)});
test('SALES cannot read financial metrics',async()=>assert.equal((await call(owner,[membership('a','SALES','a1')],{organization_id:'a'})).status,403));
test('native admin without platform marker remains tenant owner',async()=>assert.equal((await call({...owner,role:'admin'},[membership('a')],{organization_id:'a'})).status,200));
test('native admin without marker or membership is denied',async()=>assert.equal((await call({...owner,role:'admin'},[],{organization_id:'a'})).status,403));
test('superadmin impersonation cannot select unrelated tenant',async()=>assert.equal((await call({...owner,role:'admin',is_super_admin:true,impersonating_org_id:'a'},[],{organization_id:'b'})).status,403));
test('owner cannot query branch of another tenant',async()=>assert.equal((await call(owner,[membership('a')],{organization_id:'a',branch_id:'b1'})).status,403));
test('branch admin can read own branch only',async()=>{const acc=[membership('a','BRANCH_ADMIN','a1')];assert.equal((await call(owner,acc,{organization_id:'a',branch_id:'a1'})).status,200);assert.equal((await call(owner,acc,{organization_id:'a',branch_id:'b1'})).status,403)});
test('unauthenticated request denied',async()=>assert.equal((await call(null,[],{})).status,401));
test('malformed request is rejected',async()=>assert.equal((await call(owner,[membership('a')],null)).status,400));
test('active tenant membership wins over stale platform admin marker',async()=>{const user={...owner,role:'admin',is_super_admin:true,impersonating_org_id:'b'};assert.equal((await call(user,[membership('a')],{organization_id:'a'})).status,200);assert.equal((await call(user,[membership('a')],{organization_id:'b'})).status,403)});
