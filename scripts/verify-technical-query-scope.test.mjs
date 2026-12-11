import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('src/components/midia/MiDiaTech.jsx','utf8');
const block=key=>src.split("queryKey: ['"+key+"'")[1].split('\n  });')[0];
const filter=key=>block(key).match(/\.filter\((\{[\s\S]*?\}),\s*'-created_date'/)?.[1];
test('diagnosis query is limited to the active order',()=>{
 const expr=filter('diagnosticos');assert.ok(expr);
 const actual=new Function('effectiveOrgId','ordenActiva','return ('+expr+')')('org',{id:'ot'});
 assert.deepEqual(actual,{organization_id:'org',orden_trabajo_id:'ot'});
});
test('equipment query is limited to assigned equipment',()=>{
 const expr=filter('equipos');assert.ok(expr);
 const actual=new Function('effectiveOrgId','assignedEquipmentIds','return ('+expr+')')('org',['eq1','eq2']);
 assert.deepEqual(actual,{organization_id:'org',id:{$in:['eq1','eq2']}});
});
test('no auxiliary reads without required orders',()=>{
 for(const [key,params] of [['diagnosticos',{ordenActiva:undefined}],['equipos',{assignedEquipmentIds:[]}]]) {
  const expr=block(key).match(/enabled: (.+),/)?.[1];assert.ok(expr);
  assert.equal(new Function('effectiveOrgId','user',...Object.keys(params),'return Boolean('+expr+')')('org',{id:'u'},...Object.values(params)),false);
 }
});
test('active activity changes refresh both work-order and activity state',()=>{
 assert.match(src,/onUpdated=\{refreshTechnicalViews\}/);
});
