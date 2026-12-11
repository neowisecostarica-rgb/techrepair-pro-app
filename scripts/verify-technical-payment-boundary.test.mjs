import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readWorkshopRows } from '../src/api/workshopRead.js';

// Isolate the actual exported reader from the browser-only SDK initialization.
// Keep readWorkshopRows real; inject only the remote transport.
const source=readFileSync('src/components/ot/obtenerEstadoPagoOT.jsx','utf8');
const body=source.slice(source.indexOf('export async function obtenerEstadoPagoOT'),source.indexOf('/**\n * Hook React')).replace('export async function','async function');
const make=invoke=>new Function('base44','readWorkshopRows',body+'\nreturn obtenerEstadoPagoOT;')({functions:{invoke}},readWorkshopRows);
const row={id:'sale-1',organization_id:'org',referencia_ot_id:'ot',estado:'pagada'};
test('403 and 429 remain unknown, not unpaid',async()=>{
 for(const code of [403,429]){
  let called=0;
  const fn=make(async(name,payload)=>{called++;assert.equal(name,'operationalGateway');assert.equal(payload.entity,'Venta');throw Object.assign(new Error('HTTP '+code),{status:code});});
  assert.equal((await fn('ot','org')).status,'NO_CONFIRMADO');
  assert.equal(called,1);
 }
});
test('complete authorized data distinguishes paid and pending',async()=>{
 for(const [records,status] of [[[row],'PAGADO'],[[{...row,estado:'borrador'}],'PENDIENTE'],[[],'PENDIENTE']]){
  const fn=make(async(name,payload)=>{assert.equal(name,'operationalGateway');assert.deepEqual(payload.filter,{referencia_ot_id:'ot',organization_id:'org'});return {data:{complete:true,records}};});
  assert.equal((await fn('ot','org')).status,status);
 }
});
test('incomplete or cross-tenant reads remain unknown',async()=>{
 for(const data of [{complete:false,records:[]},{complete:true,records:[{...row,organization_id:'other'}]},{complete:true,records:[{...row,referencia_ot_id:'other'}]}]){
  assert.equal((await make(async()=>({data}))('ot','org')).status,'NO_CONFIRMADO');
 }
});
test('missing identifiers never trigger a financial read',async()=>{
 let called=0;
 const result=await make(async()=>{called++;})('','org');
 assert.equal(result.status,'NO_CONFIRMADO');assert.equal(called,0);
});
test('technical dashboard has no commercial payment reader and consumes the order gate',()=>{
 const tech=readFileSync('src/components/midia/MiDiaTech.jsx','utf8');
 assert.doesNotMatch(tech,/obtenerEstadoPagoOT\s*\(|entities\.Venta\b/);
 assert.match(tech,/ordenActiva\.diagnostico_habilitado !== true/);
 assert.match(tech,/orden\.diagnostico_habilitado !== true/);
});
