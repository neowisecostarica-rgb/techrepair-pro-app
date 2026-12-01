import test from 'node:test';
import assert from 'node:assert/strict';
import {handleQuoteDraft} from '../base44/functions/operationalGateway/quoteDraftCommand.ts';
import {projectOperationalReadResult} from '../base44/functions/operationalGateway/_shared/dataProjections.ts';
const user={id:'u',email:'u@example.invalid'};
const auth={ok:true,principalClass:'HUMAN_MEMBER',role:'SALES',organizationId:'a',account:{branch_id:'a1'},capabilities:['QUOTE_OPERATIONS']};
const id=()=>crypto.randomUUID();
function fixture(){
 const rows={Organization:[{id:'a',status:'active'}],Branch:[{id:'a1',organization_id:'a',active:true},{id:'a2',organization_id:'a',active:true}],Cliente:[{id:'c',organization_id:'a',branch_id:'a1'},{id:'foreign',organization_id:'b',branch_id:'b1'}],OrdenTrabajo:[],Equipo:[],Inventario:[{id:'i',organization_id:'a',branch_id:'a1',estado:'activo',nombre:'Canon',precio_venta:100}],Servicio:[],Cotizacion:[],AuditEvent:[]};
 let seq=0;
 const match=(r,q)=>Object.entries(q).every(([k,v])=>k==='$or'?v.some(x=>match(r,x)):v&&typeof v==='object'&&'$exists'in v?(r[k]!==undefined)===v.$exists:r[k]===v);
 const entities=Object.fromEntries(Object.entries(rows).map(([name,records])=>[name,{
  filter:async(q,sort,limit)=>structuredClone(records.filter(r=>match(r,q)).slice(0,limit)),
  create:async(data)=>{const row={id:name+ ++seq,updated_date:new Date(1760000000000+seq*1000).toISOString(),...structuredClone(data)};records.push(row);return structuredClone(row)},
  updateMany:async(q,patch)=>{const found=records.filter(r=>match(r,q));for(const r of found){Object.assign(r,structuredClone(patch.$set??{}));for(const k of Object.keys(patch.$unset??{}))delete r[k];r.updated_date=new Date(1760000000000+ ++seq*1000).toISOString()}return {updated:found.length}}
 }]));
 const body={entity:'Cotizacion',operation:'create',draft_operation_id:id(),data:{cliente_id:'c',branch_id:'a1',items:[{tipo:'producto',descripcion:'Client label',referencia_id:'i',cantidad:2,precio_unitario:100,descuento_porcentaje:25}]}};
 return {rows,body,entities,call:(b=body,a=auth)=>handleQuoteDraft({asServiceRole:{entities}},user,a,b)};
}
test('create canonical totals, description, identity and audit; sequential retry no duplicate',async()=>{
 const f=fixture(),r=await f.call();assert.equal(r.ok,true);assert.equal(r.record.total,169.5);assert.equal(r.record.items[0].descripcion,'Canon');assert.equal(r.record.requiere_aprobacion,true);assert.equal(f.rows.AuditEvent.length,1);assert.equal((await f.call()).record.id,r.record.id);assert.equal(f.rows.Cotizacion.length,1);assert.equal(f.rows.AuditEvent.length,1);assert.equal('draft_request_fingerprint' in r.record,false);
});
test('operation collision, forged states, price tamper and foreign tenant/branch rejected',async()=>{
 const f=fixture();assert.equal((await f.call()).ok,true);assert.equal((await f.call({...f.body,data:{...f.body.data,notas:'changed'}})).code,'QUOTE_OPERATION_COLLISION');
 for(const patch of [{estado:'aprobada'},{cliente_id:'foreign'},{branch_id:'a2'},{items:[{...f.body.data.items[0],precio_unitario:1}]}])assert.equal((await f.call({...f.body,draft_operation_id:id(),data:{...f.body.data,...patch}})).ok,false);
 assert.equal(f.rows.Cotizacion.length,1);
});
test('new draft update requires previous audit and revision, resets internal approval',async()=>{
 const f=fixture();await f.call();const row=f.rows.Cotizacion[0];row.aprobada_por='owner';row.aprobacion_interna_status='APROBADA';
 const b={...f.body,operation:'update',id:row.id,expected_updated_date:row.updated_date,draft_operation_id:id(),data:{...f.body.data,notas:'Edited'}};
 const prior=f.rows.AuditEvent.pop();assert.equal((await f.call(b)).code,'QUOTE_PREVIOUS_AUDIT_REQUIRED');f.rows.AuditEvent.push(prior);
 assert.equal((await f.call(b)).ok,true);assert.equal(row.aprobada_por,null);assert.equal(row.aprobacion_interna_status,'PENDIENTE');
 assert.equal((await f.call(b)).ok,true);assert.equal(f.rows.AuditEvent.length,2);
 assert.equal((await f.call({...b,draft_operation_id:id()})).code,'QUOTE_REVISION_CONFLICT');
});
test('delete, technician and missing operation id denied before write',async()=>{
 const f=fixture();assert.equal((await f.call({...f.body,operation:'delete'})).ok,false);assert.equal((await f.call(f.body,{...auth,role:'TECHNICIAN'})).ok,false);assert.equal((await f.call({...f.body,draft_operation_id:'-'.repeat(36)})).ok,false);assert.equal(f.rows.Cotizacion.length,0);
});
test('POS readiness is projected without exposing approved snapshot or token',()=>{
 const r={id:'q',estado:'aprobada',decision_status:'COMMITTED',contenido_aprobado_snapshot:{items:[{id:'i'}]},public_access_token:'secret'};
 const dto=projectOperationalReadResult('Cotizacion',r,auth);assert.equal(dto.conversion_ready,true);assert.equal('contenido_aprobado_snapshot' in dto,false);assert.equal('public_access_token' in dto,false);assert.equal(projectOperationalReadResult('Cotizacion',{...r,decision_status:'PENDING'},auth).conversion_ready,false);
});
