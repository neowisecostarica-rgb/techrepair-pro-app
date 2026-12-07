import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorkshopRows,readWorkshopRecord,diagnosisMatchesOrder} from '../src/api/workshopRead.js';
const row={id:'a',organization_id:'org',orden_trabajo_id:'ot'};
const invoke=result=>async()=>({data:result});
test('confirmed scoped results including empty',async()=>{
 assert.deepEqual(await readWorkshopRows(invoke({complete:true,records:[row]}),'DiagnosticoTecnico','org',{orden_trabajo_id:'ot'}),[row]);
 assert.deepEqual(await readWorkshopRows(invoke({complete:true,records:[]}),'DiagnosticoTecnico','org'),[]);
});
test('incomplete, duplicate, wrong organization and unrelated records rejected',async()=>{
 for(const result of [{complete:false,records:[]},{records:[]},{complete:true,records:[row,row]},{complete:true,records:[{...row,organization_id:'other'}]},{complete:true,records:[{...row,orden_trabajo_id:'other'}]}]) await assert.rejects(readWorkshopRows(invoke(result),'DiagnosticoTecnico','org',{orden_trabajo_id:'ot'}));
});
test('exact record uses bounded gateway query, not arbitrary URL',async()=>{
 const record=await readWorkshopRecord(async(name,payload)=>{assert.equal(name,'operationalGateway');assert.equal(payload.limit,2);assert.deepEqual(payload.filter,{orden_trabajo_id:'ot',id:'a',organization_id:'org'});return {data:{complete:true,records:[row]}}},'DiagnosticoTecnico','org','a',{orden_trabajo_id:'ot'});
 assert.equal(record,row);
});
test('diagnosis belongs to exact order and organization',()=>{
 const order={id:'ot',organization_id:'org'};
 assert.equal(diagnosisMatchesOrder(order,row,'org'),true);
 assert.equal(diagnosisMatchesOrder(order,{...row,orden_trabajo_id:'other'},'org'),false);
 assert.equal(diagnosisMatchesOrder(order,{...row,organization_id:'other'},'org'),false);
});
