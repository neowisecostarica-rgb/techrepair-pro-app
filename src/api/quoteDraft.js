import {base44} from '@/api/base44Client';
// One attempt per exact payload. Reuse the ID after an uncertain response.
export function makeQuoteDraftPayload(data){
 const items=data.items.map(i=>{
  if(i.referencia_id&&i.item_id&&i.referencia_id!==i.item_id)throw Error('Referencias de catálogo incompatibles');
  return {tipo:i.tipo,descripcion:i.descripcion,referencia_id:i.referencia_id||i.item_id||null,cantidad:Number(i.cantidad),precio_unitario:Number(i.precio_unitario),descuento_porcentaje:Number(i.descuento_porcentaje||0)};
 });
 return {cliente_id:data.cliente_id,orden_trabajo_id:data.orden_trabajo_id||null,branch_id:data.branch_id||null,items,valida_hasta:data.valida_hasta||null,notas:data.notas||''};
}
export async function saveQuoteDraft({data,quote,organizationId,branchId,attempt}){
 const payload=makeQuoteDraftPayload({...data,branch_id:quote?.branch_id||branchId||null});
 const body={operation:quote?'update':'create',entity:'Cotizacion',organization_id:organizationId,data:payload,...(quote?{id:quote.id,expected_updated_date:quote.updated_date}:{})};
 const signature=JSON.stringify(body);
 if(attempt.current&&attempt.current.signature!==signature)throw Error('Guardado anterior sin confirmar. Consultá el listado antes de cambiar el intento.');
 if(!attempt.current)attempt.current={signature,id:crypto.randomUUID()};
 const response=await base44.functions.invoke('operationalGateway',{...body,draft_operation_id:attempt.current.id});
 const record=response?.data??response;
 if(record?.error||!record?.id||record.organization_id!==organizationId||record.estado!=='borrador'||record.cliente_id!==payload.cliente_id||!record.branch_id||(payload.branch_id&&record.branch_id!==payload.branch_id)||(quote&&record.id!==quote.id))throw Error(record?.error||'Borrador no confirmado. Revisá el listado antes de repetir.');
 attempt.current=null;
 return record;
}
