import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['base44/functions/approveCotizacion/entry.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'sdk-mock',setup(b){b.onResolve({filter:/^npm:@base44\/sdk/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const createClientFromRequest = req => req.client;'}))}}]});
let handler;new Function('Deno',result.outputFiles[0].text)({serve:fn=>{handler=fn}});
async function call({role='SALES',quoteBranch='a1',orderBranch='a1',quoteOrg='a',orderOrg='a',nativeRole='user',marker=false,member=true,action='SEND',transition={success:true},linked=true,needsApproval=false}={}){
 const writes=[],transitions=[];
 const user={id:'u',email:'qa@example.invalid',role:nativeRole,is_super_admin:marker,organization_id:'a',impersonating_org_id:'b'};
 const quote={id:'q',organization_id:quoteOrg,branch_id:quoteBranch,orden_trabajo_id:linked?'o':null,estado:'borrador',requiere_aprobacion:needsApproval};
 const data={Organization:[{id:'a',status:'active'},{id:'b',status:'active'}],Branch:[{id:'a1',organization_id:'a',active:true},{id:'a2',organization_id:'a',active:true},{id:'b1',organization_id:'b',active:true}],UserAccount:member?[{id:'m',user_id:'u',user_email:user.email,organization_id:'a',branch_id:'a1',role,status:'active'}]:[],Cotizacion:[quote],OrdenTrabajo:[{id:'o',organization_id:orderOrg,branch_id:orderBranch,estado:'DIAGNOSTICADA'}]};
 const client={auth:{me:async()=>user},functions:{invoke:async(n,p)=>{transitions.push([n,p]);return {data:transition}}},asServiceRole:{entities:Object.fromEntries(Object.entries(data).map(([k,rows])=>[k,{filter:async q=>rows.filter(r=>Object.entries(q).every(([key,v])=>r[key]===v)),update:async(id,patch)=>{writes.push([k,id,patch]);return {...quote,...patch}}}]))}};
 const response=await handler({client,json:async()=>({cotizacion_id:'q',action})});return {status:response.status,writes,transitions};
}
test('SALES sends own branch quote with confirmed transition',async()=>{const r=await call();assert.equal(r.status,200);assert.equal(r.writes.length,1);assert.equal(r.transitions.length,1)});
for(const [name,input,status] of [['foreign branch',{quoteBranch:'a2'},403],['foreign tenant',{quoteOrg:'b'},404],['missing branch',{quoteBranch:null},403],['foreign OT branch',{orderBranch:'a2'},409],['foreign OT tenant',{orderOrg:'b'},409],['technician commercial mutation',{role:'TECHNICIAN'},403],['sales internal approval',{action:'APPROVE_INTERNAL',needsApproval:true},403],['owner foreign branch',{role:'ORG_ADMIN',quoteBranch:'b1'},403],['unconfirmed transition',{transition:{}},500],['stale admin marker cannot bypass branch',{nativeRole:'admin',marker:true,quoteBranch:'a2'},403]])test(name+' prevents quote write',async()=>{const r=await call(input);assert.equal(r.status,status);assert.equal(r.writes.length,0)});
test('owner approves internal discount in authorized branch',async()=>{const r=await call({role:'ORG_ADMIN',action:'APPROVE_INTERNAL',needsApproval:true});assert.equal(r.status,200);assert.equal(r.writes.length,1);assert.equal(r.transitions.length,0)});
test('native admin with no marker or membership denied',async()=>assert.equal((await call({nativeRole:'admin',member:false})).status,403));
