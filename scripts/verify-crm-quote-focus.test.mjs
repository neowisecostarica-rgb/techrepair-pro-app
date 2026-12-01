import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCrmQuoteFocus,verifiedCrmQuoteCustomer} from '../src/components/cotizacion/crmQuoteFocus.js';
const context={organizationId:'org-a',userId:'user-a',branchId:'branch-a',role:'SALES',authorized:true};
const focus={clienteId:'client-a',organizationId:'org-a',userId:'user-a',branchId:'branch-a',role:'SALES'};
const row={id:'client-a',organization_id:'org-a',branch_id:'branch-a'};
test('CRM handoff retains authorized customer',()=>{assert.equal(resolveCrmQuoteFocus(focus,context),focus);assert.equal(verifiedCrmQuoteCustomer(focus,[row]),row)});
for(const [name,change] of Object.entries({tenant:{organizationId:'org-b'},session:{userId:'user-b'},branch:{branchId:'branch-b'},role:{role:'TECHNICIAN'},noAuthority:{authorized:false},noBranch:{branchId:null}})){
 test('reject changed '+name,()=>assert.equal(resolveCrmQuoteFocus(focus,{...context,...change}),null));
}
for(const [name,records] of Object.entries({missing:[],duplicate:[row,row],crossTenant:[{...row,organization_id:'org-b'}],crossBranch:[{...row,branch_id:'branch-b'}],otherCustomer:[{...row,id:'client-b'}],invalid:null})){
 test('reject '+name,()=>assert.equal(verifiedCrmQuoteCustomer(focus,records),null));
}
test('organization admin can use an authorized cross-branch customer',()=>{const f={...focus,role:'ORG_ADMIN',branchId:null};assert.equal(resolveCrmQuoteFocus(f,{...context,role:'ORG_ADMIN',branchId:null}),f);assert.ok(verifiedCrmQuoteCustomer(f,[{...row,branch_id:'branch-b'}]))});
