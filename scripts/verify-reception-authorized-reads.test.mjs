import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readReceptionTerms} from '../src/components/ot/receptionDeliveryInteraction.js';
const terms={id:'terms',organization_id:'org',activo:true,texto:'Condiciones'};
test('terms read preserves gateway authority and complete envelope',async()=>{
 const rows=await readReceptionTerms(async(name,payload)=>{assert.equal(name,'operationalGateway');assert.deepEqual(payload.filter,{organization_id:'org',activo:true});assert.equal(payload.limit,50);return {data:{complete:true,records:[terms]}}},'org');
 assert.deepEqual(rows,[terms]);
});
test('confirmed empty terms differs from failed or partial query',async()=>{
 assert.deepEqual(await readReceptionTerms(async()=>({complete:true,records:[]}),'org'),[]);
 for(const v of [null,{complete:false,records:[]},{records:[]},{complete:true,records:[{...terms,organization_id:'other'}]},{complete:true,records:[terms,terms]},{complete:true,records:[{...terms,texto:''}]}])await assert.rejects(readReceptionTerms(async()=>v,'org'));
});
test('reception shows read recovery, active branches only and guards submission',()=>{
 const s=readFileSync(new URL('../src/pages/OrdenesTrabajo.jsx',import.meta.url),'utf8');
 assert.match(s,/readAuthorizedBranches\(/);assert.match(s,/readReceptionTerms\(/);
 assert.match(s,/termsFetching \|\| !termsConfirmed \|\| termsError/);
 assert.match(s,/branchQuery.refetch/);assert.match(s,/retryTerms\(\)/);
 assert.match(s,/!branchesReady \|\| !branches.length/);
 assert.match(s,/branches.some\(b=>b.id===formData.get\('branch_id'\) && b.active===true\)/);
});
