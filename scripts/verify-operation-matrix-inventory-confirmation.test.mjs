import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {OPERATION_MATRIX} from '../src/config/trpOperationMatrix.generated.js';
import {COMMAND_POLICIES} from '../base44/functions/_shared/commandPolicy.ts';
import {confirmedInventory} from '../src/components/inventario/confirmedInventory.js';
test('projection generated from canonical policy without drift',()=>{
 execFileSync(process.execPath,['--import','tsx','scripts/generate-commercial-operation-matrix.mjs','--check']);
 assert.equal(OPERATION_MATRIX.rows.length,Object.keys(COMMAND_POLICIES).length);
});
test('shared sale command has no single commercial tier or grant',()=>{
 const r=OPERATION_MATRIX.rows.find(x=>x.id==='CP-SALE-001');
 assert.equal(r.commercialScope,'mixed');assert.equal(r.roles.TECHNICIAN,'role_denied');assert.equal(r.roles.SALES,'role_matches');
});
test('public token and dynamic commands are never inferred from tenant role',()=>{
 assert.equal(OPERATION_MATRIX.rows.find(x=>x.id==='CP-QUOTE-002').roles.ORG_ADMIN,'not_applicable');
 assert.equal(OPERATION_MATRIX.rows.find(x=>x.id==='CP-OT-002').roles.ORG_ADMIN,'context_required');
});
test('operation matrix is mounted and read only',()=>{
 assert.match(readFileSync('src/pages/Saas.jsx','utf8'),/<OperationMatrixPanel\/>/);
 const ui=readFileSync('src/components/superadmin/OperationMatrixPanel.jsx','utf8');assert.ok(!ui.includes('base44'));assert.ok(!ui.includes('useMutation'));
});
test('inventory requires explicit success and id',()=>{
 for(const value of [null,{data:{id:'x'}},{data:{success:false,data:{id:'x'}}},{data:{success:true,data:{}}}])assert.throws(()=>confirmedInventory(value));
 assert.equal(confirmedInventory({data:{success:true,data:{id:'x'}}}).id,'x');
});
test('inventory update rejects mismatched response',()=>assert.throws(()=>confirmedInventory({data:{success:true,data:{id:'other'}}},'expected')));
test('create/update and quick-create paths use confirmed responses',()=>{
 const s=readFileSync('src/pages/Inventario.jsx','utf8'),q=readFileSync('src/components/inventario/CrearProductoRapido.jsx','utf8');
 assert.match(s,/confirmedInventory\(res,id,effectiveOrgId\)/);assert.match(s,/confirmedInventory\(res,null,effectiveOrgId\)/);assert.match(q,/confirmedInventory\(res,null,effectiveOrgId\)/);
});
