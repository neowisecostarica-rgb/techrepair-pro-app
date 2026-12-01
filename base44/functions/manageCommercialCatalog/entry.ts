import {createClientFromRequest} from 'npm:@base44/sdk@0.8.25';
import {resolveAuthorizedContext} from './_shared/userAuthorization.ts';
import {CATALOG_VERSION,normalizePrices} from './catalogPolicy.ts';
import {handleCapabilityRelease} from './capabilityReleasePolicy.ts';
const reply=(data,status=200)=>Response.json(data,{status});
const project=r=>({id:r.id, catalog_version:r.catalog_version, parent_revision_id:r.parent_revision_id??null, prices:normalizePrices(r.prices), saved_at:r.saved_at});
Deno.serve(async req=>{
 try{
  if(req.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
  const base=createClientFromRequest(req),user=await base.auth.me();
  if(!user?.id)return reply({error:'AUTH_REQUIRED'},401);
  const auth=await resolveAuthorizedContext(base,user,{requireOrganization:false});
  if(!auth.ok||auth.role!=='SUPER_ADMIN'||!auth.isSuperAdmin||auth.isImpersonating)return reply({error:'SUPERADMIN_REQUIRED'},403);
  const b=await req.json().catch(()=>null);
  if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'INVALID_REQUEST'},400);
  if(['readCapabilityQa','requestCapabilityQa','attachCapabilityEvidence','withdrawCapabilityQa'].includes(b.action)){
   if(auth.scope!=='PLATFORM'||auth.principalClass!=='PLATFORM_ADMIN'||auth.isImpersonating!==false)return reply({error:'SUPERADMIN_REQUIRED'},403);
   return await handleCapabilityRelease({body:b,svc:base.asServiceRole.entities.CapabilityRelease,actorId:user.id});
  }
  const svc=base.asServiceRole.entities.CommercialCatalogRevision;
  if(b.action==='read'){
   const rows=await svc.filter({catalog_version:CATALOG_VERSION},'-created_date',20);
   if(!Array.isArray(rows))return reply({error:'READ_UNCONFIRMED'},503);
   return reply({ok:true,revisions:rows.map(project),draftOnly:true});
  }
  if(b.action!=='saveDraft')return reply({error:'INVALID_ACTION'},400);
  let prices;try{prices=normalizePrices(b.prices)}catch{return reply({error:'INVALID_PRICES'},422)}
  const parent=b.parent_revision_id;
  if(parent!==null){
   if(typeof parent!=='string'||!parent.trim()||parent.length>160)return reply({error:'INVALID_PARENT'},422);
   const rows=await svc.filter({id:parent,catalog_version:CATALOG_VERSION},'-created_date',2);
   if(!Array.isArray(rows)||rows.length!==1)return reply({error:'PARENT_UNCONFIRMED'},409);
  }
  // Concurrent edits intentionally create separate immutable drafts. No active price pointer.
  const row=await svc.create({catalog_version:CATALOG_VERSION,actor_id:user.id,...(parent?{parent_revision_id:parent}:{}),prices,saved_at:new Date().toISOString()});
  if(!row?.id||row.catalog_version!==CATALOG_VERSION||JSON.stringify(normalizePrices(row.prices))!==JSON.stringify(prices))return reply({error:'SAVE_UNCONFIRMED'},503);
  return reply({ok:true,revision:project(row),draftOnly:true},201);
 }catch{return reply({error:'OPERATION_UNCONFIRMED'},503)}
});
