// Refresh read models only, after a confirmed sale. Never triggers a business write.
const roots=Object.freeze(['garantias-venta','garantias-ventas','garantias-op','garantias-metricas','ventas','ventas-historial','ventas-metricas','ventas-gar','mis-ventas','inventario','cotizaciones','cotizaciones-venta','cotizaciones-ventas','cotizaciones-op','cotizaciones-metricas','ordenes','ordenes-trabajo','mis-ordenes','todas-ordenes','operacion-ots','expediente-ot','expediente-ventas','expediente-cotizaciones','financial-metrics','finanzas-linea']);
export function refreshConfirmedSaleViews(queryClient){
 return Promise.allSettled(roots.map(root=>Promise.resolve().then(()=>queryClient.invalidateQueries({queryKey:[root]}))));
}
