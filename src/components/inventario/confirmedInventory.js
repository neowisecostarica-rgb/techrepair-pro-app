// A resolved SDK promise is not proof of a successful mutation.
export function confirmedInventory(response,expectedId=null){
 const result=response?.data;
 const item=result?.data;
 if(result?.success!==true||typeof item?.id!=='string'||!item.id||(expectedId&&item.id!==expectedId)){
  throw new Error(result?.error||'INVENTORY_WRITE_UNCONFIRMED');
 }
 return item;
}
