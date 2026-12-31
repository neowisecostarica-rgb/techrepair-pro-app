import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=['scripts/base44-function-sources/processPostSaleActions/entry.ts','base44/functions/processPostSaleActions/entry.ts','base44/functions/processPostSaleActions/bundle.ts'];
const source=readFileSync(paths[0],'utf8');
function scenario({saleOrg='org-a',role='SALES',saleBranch='b1'}={}) {
 const rows={Venta:[{id:'sale-1',organization_id:saleOrg,branch_id:saleBranch,estado:'pagada',referencia_ot_id:'ot-1',tipo_concepto:'revision_diagnostico',total:1130,created_by_user_id:'qa'}],OrdenTrabajo:[{id:'ot-1',organization_id:'org-a',branch_id:'b1',estado:'EN_COLA_REVISION',diagnostico_habilitado:false}],OTEvent:[],WorkflowGate:[{id:'gate-1',organization_id:'org-a',correlation_key:'OrdenTrabajo:ot-1:COMMERCIAL_AUTHORIZATION',status:'PENDING'}]};
 const entities=Object.fromEntries(Object.entries(rows).map(([name,records])=>[name,{
  filter:async(q,sort,limit)=>{assert.equal(typeof sort,'string',name+' filter sort must be string');assert.equal(typeof limit,'number',name+' filter limit must be numeric');return records.filter(row=>Object.entries(q).every(([k,v])=>row[k]===v)).slice(0,limit);},
  create:async data=>{const value={id:'event-1',...data};records.push(value);return value;},
  update:async(id,data)=>{const item=records.find(r=>r.id===id);assert.ok(item);Object.assign(item,data);return item;}}]));
 const client={auth:{me:async()=>({id:'qa'})},asServiceRole:{entities},functions:{invoke:async()=>{throw Error('diagnostic must not perform lifecycle transition');}}};
 let handler;
 vm.runInNewContext(source.replace(/^import .*;$/gm,''),{Deno:{serve:fn=>handler=fn},createClientFromRequest:()=>client,resolveAuthorizedContext:async(_c,_u,{allowedRoles})=>allowedRoles.includes(role)?{ok:true,organizationId:'org-a',role}:{ok:false,status:403,error:'denied'},authorizeRecordBranch:(_auth,b)=>b==='b1'?{ok:true}:{ok:false,status:403,code:'branch_denied'},Response,console:{log(){},warn(){},error(){}},Date});
 const invoke=()=>handler(new Request('https://example.invalid',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sale_id:'sale-1'})}));
 return {rows,invoke};
}
test('paid diagnostic sale unlocks existing OT and resolves gate once, replay does not duplicate',async()=>{const s=scenario();let first=await s.invoke();assert.equal(first.status,200);let a=await first.json();assert.equal(a.data.diagnostic_unlock.success,true);assert.equal(s.rows.OrdenTrabajo[0].revision_venta_id,'sale-1');assert.equal(s.rows.OTEvent.length,1);assert.equal(s.rows.WorkflowGate[0].status,'RESOLVED');assert.equal(s.rows.OrdenTrabajo[0].estado,'EN_COLA_REVISION');let second=await s.invoke();let b=await second.json();assert.equal(b.data.ot_event_idempotent,true);assert.equal(b.data.diagnostic_unlock.idempotent,true);assert.equal(s.rows.Venta.length,1);assert.equal(s.rows.OTEvent.length,1);});
test('foreign organization and branch do not unlock',async()=>{for(const [opts,status] of [[{saleOrg:'org-b'},404],[{saleBranch:'b2'},403],[{role:'TECHNICIAN'},403]]){let s=scenario(opts);assert.equal((await s.invoke()).status,status);assert.equal(s.rows.OrdenTrabajo[0].diagnostico_habilitado,false);assert.equal(s.rows.OTEvent.length,0);}});
for(const p of paths)test(p+' keeps valid filter arguments',()=>{let text=readFileSync(p,'utf8');assert.doesNotMatch(text,/,\s*\{ limit: (?:1|10) \}\s*\)/);assert.equal((text.match(/,\s*['"]-created_date['"]\s*,\s*(?:1|10)\s*\)/g)||[]).length,4);});

