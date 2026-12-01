import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PLAN_FEATURES,planIncludesFeature,featureLabel} from '../src/config/trpPlanMatrix.js';
import {TRP_PLANS} from '../src/config/trpCommercialCatalog.js';
import {refreshConfirmedSaleViews} from '../src/components/pos/operationalRefresh.js';
test('matrix includes 21 unique features, five languages, cumulative tiers',()=>{
 assert.equal(PLAN_FEATURES.length,21);assert.equal(new Set(PLAN_FEATURES.map(f=>f.id)).size,21);
 for(const f of PLAN_FEATURES){assert.equal(f.labels.length,5);assert.ok(f.labels.every(Boolean));const flags=TRP_PLANS.map(p=>planIncludesFeature(p.id,f.id));assert.equal(flags.at(-1),true);assert.equal(flags.join(''),[...flags].sort().join(''))}
});
test('Free preserves essential security and service collection but not retail',()=>{
 for(const id of ['security','workshop','servicePayment','warranty'])assert.equal(planIncludesFeature('free',id),true);
 for(const id of ['retail','crm','stock','sales','enterprise'])assert.equal(planIncludesFeature('free',id),false);
 assert.equal(planIncludesFeature('core','workshop'),false);assert.equal(planIncludesFeature('business','unknown'),false);
});
test('matrix is read-only and mounted in commercial console',()=>{
 const panel=readFileSync(new URL('../src/components/superadmin/PlanMatrixPanel.jsx',import.meta.url),'utf8');
 const saas=readFileSync(new URL('../src/pages/Saas.jsx',import.meta.url),'utf8');
 assert.match(saas,/<PlanMatrixPanel\/>/);assert.ok(!panel.includes('useMutation'));assert.ok(!panel.includes('base44'));assert.ok(panel.includes('scope="col"'));
 assert.equal(featureLabel(PLAN_FEATURES[0],'unknown'),PLAN_FEATURES[0].labels[0]);
});
test('confirmed sale refreshes all relevant read models once even on a rejected refresh',async()=>{
 const calls=[];const results=await refreshConfirmedSaleViews({invalidateQueries:({queryKey})=>{calls.push(queryKey[0]);if(queryKey[0]==='inventario')throw Error('offline');}});
 assert.equal(new Set(calls).size,calls.length);assert.equal(results.filter(r=>r.status==='rejected').length,1);
 for(const k of ['inventario','ventas-historial','financial-metrics','ordenes-trabajo','garantias-ventas','cotizaciones-venta','expediente-ventas'])assert.ok(calls.includes(k));
});
test('POS refresh is invoked only in confirmed success path',()=>{
 const pos=readFileSync(new URL('../src/pages/PuntoVenta.jsx',import.meta.url),'utf8');
 const success=pos.slice(pos.indexOf('onSuccess: async ({ venta, postSalePending, recovered })'),pos.indexOf('const emitirGarantiaAutomatica'));
 assert.ok(success.includes('void refreshConfirmedSaleViews(queryClient)'));
 assert.ok(pos.includes('return confirmedSale(response, ventaData.organization_id, ventaData.branch_id)'));
});
test('confirmed fulfillment and delivery refresh existing workshop and warranty queries',async()=>{
 const {refreshConfirmedFulfillmentViews,refreshConfirmedDeliveryViews}=await import('../src/components/pos/operationalRefresh.js');
 for(const [fn,expected] of [[refreshConfirmedFulfillmentViews,['inventario','solicitudes-tecnicas','expediente-ot']],[refreshConfirmedDeliveryViews,['garantias-ventas','financial-metrics','ordenes']]]){
 const calls=[];await fn({invalidateQueries:({queryKey})=>{calls.push(queryKey[0]);if(queryKey[0]==='inventario')throw Error('offline')}});
 for(const key of expected)assert.ok(calls.includes(key));assert.equal(calls.length,new Set(calls).size);
 }
});
