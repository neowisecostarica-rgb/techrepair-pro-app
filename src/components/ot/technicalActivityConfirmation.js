// UI confirmation only, not an authorization or transaction authority.
export function confirmTechnicalActivity(result,{orderId,organizationId,technicianId,action}){
 const segment=action==='START'?result?.actividad:result?.segment;
 const wanted=action==='PAUSE'?'finalizada':(['START','RESUME'].includes(action)?'en_progreso':null);
 if(!wanted||result?.success!==true||!orderId||!organizationId||!technicianId||!segment?.id||segment.orden_trabajo_id!==orderId||segment.organization_id!==organizationId||segment.tecnico_id!==technicianId||segment.estado!==wanted||segment.soft_deleted===true||(action==='START'&&result.estado_atencion!=='ACTIVO')){
  throw Error(result?.error||'Actividad no confirmada. Consultá el expediente antes de repetir.');
 }
 return segment;
}
export function selectActiveTechnicalActivity(rows,organizationId,technicianId){
 if(!Array.isArray(rows)||rows.length>1)throw Error('Actividad activa ambigua o no confirmada.');
 if(!rows.length)return null;
 const row=rows[0];
 if(!row?.id||!row.orden_trabajo_id||row.organization_id!==organizationId||row.tecnico_id!==technicianId||row.estado!=='en_progreso'||row.soft_deleted===true)throw Error('Actividad activa no confirmada.');
 return row;
}
