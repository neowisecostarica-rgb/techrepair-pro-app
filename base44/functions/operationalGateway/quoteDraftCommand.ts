import {resolveAuthorizedBranch} from './_shared/operationalAuthorization.ts';
import {resolvePublicResourceRelations} from './_shared/publicResourceRelations.ts';
import {calculateCommercialTotals,roundMoney} from './_shared/commercialIntegrity.ts';
import {appendAuditEvent} from './_shared/auditEvent.ts';
import {projectOperationalReadResult} from './_shared/dataProjections.ts';

const fields=['cliente_id','orden_trabajo_id','branch_id','items','valida_hasta','notas'];
const itemFields=['tipo','descripcion','referencia_id','cantidad','precio_unitario','descuento_porcentaje'];
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():null;
const id=v=>text(v,160);
const deny=(code,status=409)=>({ok:false,code,status,error:code});
const exact=async(entity,filter)=>{const rows=await entity.filter(filter,'-created_date',2);if(!Array.isArray(rows))throw Error('QUOTE_READ_UNCONFIRMED');return rows.length===1?rows[0]:null;};
export function normalizeDraftInput(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!fields.includes(k))||!id(raw.cliente_id)||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>100)throw Error('QUOTE_DRAFT_FIELDS_INVALID');
 for(const key of ['orden_trabajo_id','branch_id'])if(raw[key]!=null&&raw[key]!==''&&!id(raw[key]))throw Error('QUOTE_REFERENCE_INVALID');
 const date=raw.valida_hasta||null;
 if(date!==null&&(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))throw Error('QUOTE_DATE_INVALID');
 if(raw.notas!=null&&(typeof raw.notas!=='string'||raw.notas.length>10000))throw Error('QUOTE_NOTES_INVALID');
 const items=raw.items.map(i=>{
  if(!i||typeof i!=='object'||Array.isArray(i)||Object.keys(i).some(k=>!itemFields.includes(k))||!['producto','repuesto','servicio','mano_obra','otro'].includes(i.tipo)||!text(i.descripcion,2000)||!Number.isFinite(i.cantidad)||i.cantidad<=0||i.cantidad>100000||!Number.isFinite(i.precio_unitario)||i.precio_unitario<0||i.precio_unitario>1000000000||!Number.isFinite(i.descuento_porcentaje)||i.descuento_porcentaje<0||i.descuento_porcentaje>100)throw Error('QUOTE_LINE_INVALID');
  const ref=i.referencia_id==null||i.referencia_id===''?null:id(i.referencia_id);
  if(i.referencia_id&&!ref||(['producto','repuesto'].includes(i.tipo)&&(!ref||!Number.isSafeInteger(i.cantidad))))throw Error('QUOTE_LINE_REFERENCE_REQUIRED');
  return {tipo:i.tipo,descripcion:text(i.descripcion,2000),...(ref?{referencia_id:ref}:{}),cantidad:i.cantidad,precio_unitario:roundMoney(i.precio_unitario),descuento_porcentaje:roundMoney(i.descuento_porcentaje)};
 });
 return {cliente_id:id(raw.cliente_id),orden_trabajo_id:id(raw.orden_trabajo_id),branch_id:id(raw.branch_id),items,valida_hasta:date,notas:raw.notas||''};
}
async function fingerprint(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function canonicalLines(svc,org,branch,items){
 const result=[];
 for(const item of items){
  if(!item.referencia_id){result.push(item);continue;}
  const physical=['producto','repuesto'].includes(item.tipo);
  if(!physical&&item.tipo!=='servicio')throw Error('QUOTE_REFERENCE_TYPE_INVALID');
  const filter={id:item.referencia_id,organization_id:org,...(physical?{branch_id:branch,estado:'activo'}:{activo:true})};
  const record=await exact(physical?svc.Inventario:svc.Servicio,filter);
  const price=physical?record?.precio_venta:record?.precio;
  if(!record||typeof price!=='number'||!Number.isFinite(price)||price<0||roundMoney(price)!==item.precio_unitario)throw Error('QUOTE_CATALOG_PRICE_OR_SCOPE_CHANGED');
  if(!text(record.nombre,2000))throw Error('QUOTE_CATALOG_DESCRIPTION_INVALID');
  result.push({...item,descripcion:text(record.nombre,2000),precio_unitario:roundMoney(price)});
 }
 return result;
}
export async function handleQuoteDraft(base44,user,auth,body){
 if(!auth?.ok||auth.principalClass!=='HUMAN_MEMBER'||!['ORG_ADMIN','BRANCH_ADMIN','SALES'].includes(auth.role)||!auth.capabilities?.includes('QUOTE_OPERATIONS')||!auth.organizationId)return deny('QUOTE_ROLE_DENIED',403);
 if(!['create','update'].includes(body.operation))return deny('QUOTE_DELETE_FORBIDDEN',403);
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.draft_operation_id||'')||typeof body.draft_operation_id!=='string')return deny('QUOTE_OPERATION_ID_REQUIRED',422);
 let input;try{input=normalizeDraftInput(body.data);}catch(error){return deny(error.message,422);}
 const org=auth.organizationId,svc=base44.asServiceRole.entities,operation=body.operation,op=body.draft_operation_id;
 const targetId=operation==='update'?id(body.id):null;
 if(operation==='update'&&(!targetId||typeof body.expected_updated_date!=='string'||!Number.isFinite(Date.parse(body.expected_updated_date))))return deny('QUOTE_REVISION_REQUIRED',422);
 const relations=await resolvePublicResourceRelations(base44,{type:'quote',record:{...input,organization_id:org}});
 if(!relations.ok)return deny(relations.code,409);
 const current=targetId?await exact(svc.Cotizacion,{id:targetId,organization_id:org}):null;
 if(targetId&&!current)return deny('QUOTE_NOT_FOUND',404);
 const branchHint=input.branch_id||current?.branch_id||relations.workOrder?.branch_id||null;
 const branchResult=await resolveAuthorizedBranch(base44,auth,branchHint,{allowSingleBranchFallback:true});
 if(!branchResult.ok)return branchResult;
 const branch=branchResult.branchId;
 if(!await exact(svc.Branch,{id:branch,organization_id:org,active:true}))return deny('QUOTE_BRANCH_INVALID',403);
 if(relations.workOrder?.branch_id&&relations.workOrder.branch_id!==branch)return deny('QUOTE_ORDER_BRANCH_DENIED',403);
 if(!relations.workOrder&&relations.client.branch_id&&relations.client.branch_id!==branch)return deny('QUOTE_CLIENT_BRANCH_DENIED',403);
 if(current&&(current.branch_id!==branch||current.cliente_id!==input.cliente_id||(current.orden_trabajo_id||null)!==input.orden_trabajo_id))return deny('QUOTE_RELATION_IMMUTABLE',403);
 const key='quote-draft:'+op;
 const hash=await fingerprint({org,branch,actor:user.id,operation,targetId,expected:body.expected_updated_date??null,input});
 const audit=async(record)=>{
  const result=await appendAuditEvent(base44,{eventType:operation==='create'?'QUOTE_DRAFT_CREATED':'QUOTE_DRAFT_UPDATED',principalClass:auth.principalClass,actorUserId:user.id,actorPrimaryRole:auth.persistedRole||auth.role,organizationId:org,branchId:branch,resourceType:'Cotizacion',resourceId:record.id,commandPolicyId:'CP-QUOTE-001',correlationId:op,auditOperationId:key,operationKey:op,operationSemantics:{operation,fingerprint:hash},newState:{estado:'borrador',total:record.total}});
  if(!result?.event?.id)throw Error('QUOTE_AUDIT_UNCONFIRMED');
  return {ok:true,record:projectOperationalReadResult('Cotizacion',record,auth)};
 };
 const matches=r=>r?.draft_operation_id===op&&r.draft_request_fingerprint===hash&&r.organization_id===org&&r.branch_id===branch&&r.estado==='borrador';
 if(operation==='create'){
  const previous=await svc.Cotizacion.filter({organization_id:org,idempotency_key:key},'-created_date',2);
  if(!Array.isArray(previous)||previous.length>1)return deny('QUOTE_CREATE_AMBIGUOUS');
  if(previous.length===1)return matches(previous[0])?await audit(previous[0]):deny('QUOTE_OPERATION_COLLISION');
 }else{
  if(current.estado!=='borrador'||current.venta_id||current.convertida_at||(current.estado_conversion&&current.estado_conversion!=='SIN_CONVERTIR')||current.decision_status)return deny('QUOTE_NOT_EDITABLE');
  if(current.draft_operation_id===op)return matches(current)?await audit(current):deny('QUOTE_OPERATION_COLLISION');
  if(current.updated_date!==body.expected_updated_date)return deny('QUOTE_REVISION_CONFLICT');
  if(current.draft_operation_id||current.draft_request_fingerprint){
   const evidence=await svc.AuditEvent.filter({organization_id:org,audit_operation_id:'quote-draft:'+current.draft_operation_id},'-created_date',2);
   if(!current.draft_operation_id||!current.draft_request_fingerprint||evidence?.length!==1||evidence[0].resource_id!==current.id||evidence[0].resource_type!=='Cotizacion'||evidence[0].operation_semantics?.fingerprint!==current.draft_request_fingerprint)return deny('QUOTE_PREVIOUS_AUDIT_REQUIRED');
  }

 }
 let totals;try{totals=calculateCommercialTotals(await canonicalLines(svc,org,branch,input.items));}catch(error){return deny(error.message,422);}
 const requires=totals.items.some(i=>i.descuento_porcentaje>20);
 const data={...totals,valida_hasta:input.valida_hasta,notas:input.notas,requiere_aprobacion:requires,aprobada_por:null,aprobada_at:null,aprobacion_interna_status:requires?'PENDIENTE':null,aprobacion_interna_motivo:null,draft_operation_id:op,draft_request_fingerprint:hash};
 let confirmed;
 if(operation==='create'){
  const row=await svc.Cotizacion.create({...data,organization_id:org,branch_id:branch,cliente_id:input.cliente_id,orden_trabajo_id:input.orden_trabajo_id,vendedor_id:user.id,vendedor_nombre:user.full_name||user.email||user.id,estado:'borrador',estado_conversion:'SIN_CONVERTIR',idempotency_key:key});
  const rows=await svc.Cotizacion.filter({organization_id:org,idempotency_key:key},'-created_date',2);
  if(!row?.id||!Array.isArray(rows)||rows.length!==1||rows[0].id!==row.id||!matches(rows[0]))return deny('QUOTE_CREATE_UNCONFIRMED');
  confirmed=rows[0];
 }else{
  const updated=await svc.Cotizacion.updateMany({id:targetId,organization_id:org,branch_id:branch,estado:'borrador',updated_date:body.expected_updated_date},{$set:data});
  confirmed=await exact(svc.Cotizacion,{id:targetId,organization_id:org,branch_id:branch});
  if(updated?.updated!==1||!matches(confirmed))return deny('QUOTE_UPDATE_UNCONFIRMED');
 }
 // Audit recovery uses the same operation identity. No claim of ACID or DB uniqueness.
 return await audit(confirmed);
}
