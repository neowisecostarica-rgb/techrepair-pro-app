// Refresh read models only, after a confirmed sale. Never triggers a business write.
const roots=Object.freeze(['garantias-venta','garantias-ventas','garantias-op','garantias-metricas','ventas','ventas-historial','ventas-metricas','ventas-gar','mis-ventas','inventario','cotizaciones','cotizaciones-venta','cotizaciones-ventas','cotizaciones-op','cotizaciones-metricas','ordenes','ordenes-trabajo','mis-ordenes','todas-ordenes','operacion-ots','expediente-ot','expediente-ventas','expediente-cotizaciones','financial-metrics','finanzas-linea']);
export function refreshConfirmedSaleViews(queryClient){
 return Promise.allSettled(roots.map(root=>Promise.resolve().then(()=>queryClient.invalidateQueries({queryKey:[root]}))));
}

const workshopRoots=Object.freeze(['technical-requests-pending-inventory','technical-request-inventory','solicitudes-tecnicas','inventario','ordenes','ordenes-trabajo','listWorkOrders','mis-ordenes','todas-ordenes','operacion-ots','expediente-ot','actividades_tecnicas']);
const deliveryRoots=Object.freeze([...workshopRoots,'garantias','garantias-venta','garantias-ventas','garantias-op','garantias-metricas','expediente-ventas','ventas-historial','financial-metrics','finanzas-linea']);
const refresh=(client,keys)=>Promise.allSettled(keys.map(root=>Promise.resolve().then(()=>client.invalidateQueries({queryKey:[root]}))));
export const refreshConfirmedFulfillmentViews=client=>refresh(client,workshopRoots);
export const refreshConfirmedDeliveryViews=client=>refresh(client,deliveryRoots);
