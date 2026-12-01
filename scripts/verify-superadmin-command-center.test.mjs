import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterAuditLogs} from '../src/components/superadmin/auditFilters.js';
const logs=[{id:'1',action:'update_org',target_organization_id:'a',recorded_at:'2026-11-30T23:00:00Z',context:'Plan actualizado'},{id:'2',action:'create_org',target_organization_id:'b',recorded_at:'2026-12-01T00:00:00Z'},{id:'3',action:'update_org',target_organization_id:'b'}];
test('audit filter combines action, organization and normalized search',()=>assert.deepEqual(filterAuditLogs(logs,{search:' PLAN ',action:'update_org',org:'a'}).map(l=>l.id),['1']));
test('audit date filter is inclusive UTC and excludes missing dates',()=>assert.deepEqual(filterAuditLogs(logs,{from:'2026-11-30',to:'2026-11-30'}).map(l=>l.id),['1']));
test('audit returns empty result without manufacturing rows',()=>assert.deepEqual(filterAuditLogs(logs,{org:'absent'}),[]));
test('pilot status projection stays inside authorized read and contains no operator identifiers',()=>{
 for(const file of ['entry.ts','bundle.ts']){
 const s=readFileSync(new URL('../base44/functions/identityGateway/'+file,import.meta.url),'utf8');
 const block=s.slice(s.indexOf('if (action === "adminOverview")'),s.indexOf('if (action === "adminAssignCommercialOffer")'));
 assert.ok(block.includes('hasPlatformAuthority()'));assert.ok(block.includes('pilotByOrg: Object.fromEntries'));
 assert.ok(block.includes('configurationValid: pilot.valid'));assert.ok(!block.includes('operatorUserId'));assert.ok(!block.includes('.update('));
 }
});
test('certification panel is read-only administrative QA inventory',()=>{
 const s=readFileSync(new URL('../src/components/superadmin/CertificationPanel.jsx',import.meta.url),'utf8');
 assert.ok(s.includes('certPending'));assert.ok(s.includes('MENU_ITEMS.filter'));assert.ok(!s.includes('base44'));assert.ok(!s.includes('useMutation'));
});
test('platform membership and branch dialog delegates writes to the authorized context',()=>{
 const s=readFileSync(new URL('../src/components/superadmin/TenantManageDialog.jsx',import.meta.url),'utf8');
 assert.ok(s.includes('adminListIdentityAccounts'));assert.ok(s.includes('adminListIdentityBranches'));assert.ok(s.includes('onClick={onEnterContext}'));
 assert.ok(!s.includes('manageOrgUser'));assert.ok(!s.includes('manageBranchLifecycle'));
});
