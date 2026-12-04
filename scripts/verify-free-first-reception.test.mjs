import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentReceptionTerms,sameReceptionRequest,canOpenReception} from '../src/components/ot/receptionDeliveryInteraction.js';
const terms={id:'t1',organization_id:'a',activo:true,texto:'Condiciones del taller'};
test('requires confirmed current tenant terms',()=>{
 assert.equal(currentReceptionTerms([terms],'a',true),terms);
 for(const args of [[[],'a',true],[[terms],'b',true],[[terms],'a',false],[[{...terms,activo:false}],'a',true],[[terms,terms],'a',true],[[{...terms,texto:''}],'a',true],[Array(50).fill(terms),'a',true]])assert.equal(currentReceptionTerms(...args),null);
});
test('exact retry allows same request, rejects changed effective fields',()=>{
 const a={correlation_id:'same',branch_id:'b',motivo_ingreso:'x',contrasena_ingreso:'fake'};
 assert.equal(sameReceptionRequest(a,{...a}),true);
 for(const field of Object.keys(a))assert.equal(sameReceptionRequest(a,{...a,[field]:'changed'}),false);
 assert.equal(sameReceptionRequest(null,a),false);
});
test('read-only technician cannot enter receipt creation',()=>{
 for(const r of ['ORG_ADMIN','BRANCH_ADMIN','SALES','CUSTOMER_SERVICE'])assert.equal(canOpenReception(r),true);
 for(const r of ['TECHNICIAN','SUPER_ADMIN','INVENTORY',null])assert.equal(canOpenReception(r),false);
});
const source=readFileSync(new URL('../src/pages/OrdenesTrabajo.jsx',import.meta.url),'utf8');
test('no executable markup or server-provided navigation in first receipt',()=>{
 assert.doesNotMatch(source,/document\.write|result\?\.navigate_to/);
 assert.match(source,/\{terminosActivos\.texto\}/);
 assert.match(source,/encodeURIComponent\(result\.work_order\.id\)/);
});
test('uncertain retry keeps reference and checks exact request before write',()=>{
 assert.ok(source.indexOf('sameReceptionRequest(receptionRequestRef.current, data)')<source.indexOf('createMutation.mutate(data)'));
 assert.match(source,/receptionRequestRef\.current = data/);
 assert.match(source,/receptionRequestRef\.current && !window\.confirm/);
});
