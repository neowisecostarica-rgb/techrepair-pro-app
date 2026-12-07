// UI confirmation only. The operational gateway remains the authority.
const allowed=['OrdenTrabajo','DiagnosticoTecnico','Cliente','Equipo','Cotizacion','Venta','Garantia','OTEvent','ActividadTecnica','DiagnosticMasterRecord','DiagnosticoDocumento','DiagnosticoEvidencia','NoConformidad','Reciclaje','VentaItem','Supplier','Expense','PurchaseInvoice','SupplierPayment','Cita'];
export async function readWorkshopRows(invoke,entity,organizationId,filter={},limit=500){
 if(!allowed.includes(entity)||!organizationId)throw Error('WORKSHOP_READ_UNCONFIRMED');
 const scoped={...filter,organization_id:organizationId};
 const response=await invoke('operationalGateway',{operation:'read',method:'filter',entity,filter:scoped,sort:'-created_date',limit});
 const result=response?.data??response;
 if(result?.error||result?.complete!==true||!Array.isArray(result.records))throw Error('WORKSHOP_READ_UNCONFIRMED');
 const ids=new Set();
 for(const row of result.records){
  if(typeof row?.id!=='string'||!row.id||ids.has(row.id)||Object.entries(scoped).some(([k,v])=>row[k]!==v))throw Error('WORKSHOP_READ_UNCONFIRMED');
  ids.add(row.id);
 }
 return result.records;
}
export async function readWorkshopRecord(invoke,entity,organizationId,id,filter={}){
 if(!id)throw Error('WORKSHOP_RECORD_UNCONFIRMED');
 const rows=await readWorkshopRows(invoke,entity,organizationId,{...filter,id},2);
 if(rows.length>1)throw Error('WORKSHOP_RECORD_UNCONFIRMED');
 return rows[0]??null;
}
export function diagnosisMatchesOrder(order,diagnosis,orgId){
 return !!order?.id&&!!diagnosis?.id&&order.organization_id===orgId&&diagnosis.organization_id===orgId&&diagnosis.orden_trabajo_id===order.id;
}
