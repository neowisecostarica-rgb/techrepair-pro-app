// Administrative QA queue only. No release, entitlement, payment or business mutation.
export const QA_REVISION='TRP-QA-2026-12-01-r1';
export const QA_CAPABILITIES=Object.freeze(['workshop','customer','quote','servicePayment','warranty','agenda','security','assignment','stock','supplier','sales','operations','branches','retail','crm','purchases','quality','executive','custody','enterprise','governance']);
const reply=(data,status=200)=>Response.json(data,{status});
const validActor=r=>Boolean(r?.id&&typeof r.requestedBy==='string'&&r.requestedBy&&Number.isFinite(Date.parse(r.requestedAt)));
const validEvidence=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,159}$/.test(v);
export function summarize(rows,capability){
 if(!Array.isArray(rows))return {capability,state:'unconfirmed'};
 const matching=rows.filter(r=>r?.capability===capability&&r.revision===QA_REVISION);
 if(matching.length===0)return {capability,state:'locked'};
 if(matching.some(r=>!validActor(r)||!['request','evidence','withdrawal'].includes(r.recordKind??'request')))return {capability,state:'unconfirmed'};
 const requests=matching.filter(r=>(r.recordKind??'request')==='request');
 if(requests.length>1)return {capability,state:'conflict'};
 if(requests.length!==1||requests[0].stage!=='admin_qa')return {capability,state:'unconfirmed'};
 const row=requests[0],related=matching.filter(r=>r!==row);
 if(related.some(r=>r.parentRequestId!==row.id))return {capability,state:'conflict'};
 const withdrawals=related.filter(r=>r.recordKind==='withdrawal');
 const evidence=related.filter(r=>r.recordKind==='evidence');
 if(withdrawals.some(r=>r.stage!=='locked')||evidence.some(r=>r.stage!=='admin_qa'||!validEvidence(r.evidenceId)))return {capability,state:'unconfirmed'};
 // A withdrawal is monotonic within this revision. Nothing reopens it automatically.
 if(withdrawals.length)return {capability,state:'withdrawn',id:row.id,requestedAt:row.requestedAt};
 if(evidence.length>1)return {capability,state:'conflict'};
 if(evidence.length===1)return {capability,state:'evidence_pending',id:row.id,requestedAt:row.requestedAt,evidenceId:evidence[0].evidenceId};
 return {capability,state:'requested',id:row.id,requestedAt:row.requestedAt};
}
const envelope=(module)=>({ok:true,revision:QA_REVISION,administrativeOnly:true,commercialEnabled:false,module});
export async function handleCapabilityRelease({body,svc,actorId}){
 if(typeof actorId!=='string'||!actorId)return reply({error:'AUTH_REQUIRED'},401);
 if(body.action==='readCapabilityQa'){
  if(Object.keys(body).length!==1)return reply({error:'INVALID_REQUEST'},400);
  const rows=await svc.filter({revision:QA_REVISION},'-created_date',100);
  if(!Array.isArray(rows)||rows.length>=100)return reply({error:'READ_UNCONFIRMED'},503);
  return reply({ok:true,revision:QA_REVISION,administrativeOnly:true,commercialEnabled:false,modules:QA_CAPABILITIES.map(c=>summarize(rows,c))});
 }
 const action=body.action;
 const keys=action==='requestCapabilityQa'?2:action==='attachCapabilityEvidence'?3:action==='withdrawCapabilityQa'?2:0;
 if(!keys||Object.keys(body).length!==keys||!QA_CAPABILITIES.includes(body.capability)||(action==='attachCapabilityEvidence'&&!validEvidence(body.evidenceId)))return reply({error:'INVALID_REQUEST'},400);
 const capability=body.capability,query={revision:QA_REVISION,capability};
 const before=await svc.filter(query,'-created_date',100);
 if(!Array.isArray(before)||before.length>=100)return reply({error:'READ_UNCONFIRMED'},503);
 const previous=summarize(before,capability);
 let event,expected;
 if(action==='requestCapabilityQa'){
  if(previous.state==='requested'||previous.state==='evidence_pending')return reply(envelope(previous));
  if(previous.state!=='locked')return reply({error:'REQUEST_UNCONFIRMED'},409);
  event={stage:'admin_qa',recordKind:'request'};expected='requested';
 }else if(action==='attachCapabilityEvidence'){
  if(previous.state==='evidence_pending'&&previous.evidenceId===body.evidenceId)return reply(envelope(previous));
  if(previous.state!=='requested')return reply({error:'REQUEST_UNCONFIRMED'},409);
  event={stage:'admin_qa',recordKind:'evidence',parentRequestId:previous.id,evidenceId:body.evidenceId};expected='evidence_pending';
 }else{
  if(previous.state==='withdrawn')return reply(envelope(previous));
  if(!['requested','evidence_pending'].includes(previous.state))return reply({error:'REQUEST_UNCONFIRMED'},409);
  event={stage:'locked',recordKind:'withdrawal',parentRequestId:previous.id};expected='withdrawn';
 }
 // No atomic uniqueness claim; duplicate requests/evidence remain fail-closed.
 const created=await svc.create({...query,...event,requestedBy:actorId,requestedAt:new Date().toISOString()});
 if(!created?.id)return reply({error:'SAVE_UNCONFIRMED'},503);
 const after=await svc.filter(query,'-created_date',100);
 if(!Array.isArray(after)||after.length>=100||!after.some(r=>r.id===created.id))return reply({error:'SAVE_UNCONFIRMED'},409);
 const result=summarize(after,capability);
 if(result.state!==expected||(action==='requestCapabilityQa'&&result.id!==created.id)||(action==='attachCapabilityEvidence'&&result.evidenceId!==body.evidenceId))return reply({error:'SAVE_UNCONFIRMED'},409);
 return reply(envelope(result),201);
}
