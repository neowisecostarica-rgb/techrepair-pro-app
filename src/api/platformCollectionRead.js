// Scope and role are derived by operationalGateway, never by the caller.
const entities=['Branch','OrdenTrabajo','Garantia'];
export function confirmPlatformCollection(result){
 if(result?.error||result?.complete!==true||!Array.isArray(result.records)||result.records.length>=500)throw Error('PLATFORM_COLLECTION_UNCONFIRMED');
 const seen=new Set();
 for(const row of result.records){
  if(typeof row?.id!=='string'||!row.id||seen.has(row.id))throw Error('PLATFORM_COLLECTION_UNCONFIRMED');
  seen.add(row.id);
 }
 return result.records;
}
export async function readPlatformCollection(invoke,entity){
 if(!entities.includes(entity))throw Error('PLATFORM_COLLECTION_UNSUPPORTED');
 const response=await invoke('operationalGateway',{operation:'read',method:'list',entity,sort:'-created_date',limit:500});
 return confirmPlatformCollection(response?.data??response);
}
