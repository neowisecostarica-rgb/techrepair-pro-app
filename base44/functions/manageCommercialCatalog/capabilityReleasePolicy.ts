// Administrative QA queue only. No release, entitlement, payment or business mutation.
export const QA_REVISION='TRP-QA-2026-12-01-r1';
export const QA_CAPABILITIES=Object.freeze(['workshop','customer','quote','servicePayment','warranty','agenda','security','assignment','stock','supplier','sales','operations','branches','retail','crm','purchases','quality','executive','custody','enterprise','governance']);
const reply=(data,status=200)=>Response.json(data,{status});
function summarize(rows,capability){
 if(!Array.isArray(rows))return {capability,state:'unconfirmed'};
 const matching=rows.filter(r=>r?.capability===capability&&r.revision===QA_REVISION);
 if(matching.length===0)return {capability,state:'locked'};
 if(matching.length!==1)return {capability,state:'conflict'};
 const row=matching[0];
 if(!row.id||row.stage!=='admin_qa'||typeof row.requestedBy!=='string'||!row.requestedBy||!Number.isFinite(Date.parse(row.requestedAt)))return {capability,state:'unconfirmed'};
 return {capability,state:'requested',id:row.id,requestedAt:row.requestedAt};
}
export async function handleCapabilityRelease({body,svc,actorId}){
 if(typeof actorId!=='string'||!actorId)return reply({error:'AUTH_REQUIRED'},401);
 if(body.action==='readCapabilityQa'){
  if(Object.keys(body).length!==1)return reply({error:'INVALID_REQUEST'},400);
  const rows=await svc.filter({revision:QA_REVISION},'-created_date',100);
  if(!Array.isArray(rows)||rows.length>=100)return reply({error:'READ_UNCONFIRMED'},503);
  return reply({ok:true,revision:QA_REVISION,administrativeOnly:true,commercialEnabled:false,modules:QA_CAPABILITIES.map(c=>summarize(rows,c))});
 }
 if(body.action!=='requestCapabilityQa'||Object.keys(body).length!==2||!QA_CAPABILITIES.includes(body.capability))return reply({error:'INVALID_REQUEST'},400);
 const capability=body.capability;
 const query={revision:QA_REVISION,capability};
 const before=await svc.filter(query,'-created_date',2);
 const previous=summarize(before,capability);
 if(previous.state==='requested')return reply({ok:true,revision:QA_REVISION,administrativeOnly:true,commercialEnabled:false,module:previous});
 if(previous.state!=='locked')return reply({error:'REQUEST_UNCONFIRMED'},409);
 // Concurrent requests may create duplicate rows: do not choose a winner or grant access.
 const created=await svc.create({...query,stage:'admin_qa',requestedBy:actorId,requestedAt:new Date().toISOString()});
 if(!created?.id)return reply({error:'SAVE_UNCONFIRMED'},503);
 const after=await svc.filter(query,'-created_date',2);
 const result=summarize(after,capability);
 if(result.state!=='requested'||result.id!==created.id)return reply({error:'SAVE_UNCONFIRMED'},409);
 return reply({ok:true,revision:QA_REVISION,administrativeOnly:true,commercialEnabled:false,module:result},201);
}
