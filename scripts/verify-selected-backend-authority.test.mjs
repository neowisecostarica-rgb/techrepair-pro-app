import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const functions=['createWorkOrder','resourceLockLite','updateCustodiaData','updateDiagnosticoResumen','getSmartIntakeByWorkOrder','initTechnicalActivity','reassignWorkOrderTechnician','transitionWorkOrderStatus','updateWorkOrderAttentionStatus'];
const selection=process.env.BACKEND_AUTH_TEST_GROUP==='technical' ? functions.slice(4) : functions;
const root=process.env.BACKEND_AUTH_TEST_ROOT || process.cwd();
const accounts=[{id:'acc-a',user_id:'user-a',user_email:'qa@fixture.invalid',organization_id:'org-a',role:'SALES',status:'active'}];
const client=(rows)=>({asServiceRole:{entities:{UserAccount:{filter:async query=>rows.filter(row=>Object.entries(query).every(([k,v])=>row[k]===v))}}}});
for(const name of selection) for(const file of ['entry.ts','bundle.ts']){
 const src=readFileSync(join(root,'base44/functions',name,file),'utf8');
 const start=src.indexOf('function isCanonicalActiveUserAccount('),end=src.indexOf('async function resolveAuthorizedContext(');
 assert.ok(start>=0&&end>start,name+' authorization slice');
 const {isCanonicalSuperAdmin,resolveIdentitySnapshot}=Function(src.slice(start,end)+'\nreturn {isCanonicalSuperAdmin,resolveIdentitySnapshot};')();
 test(name+'/'+file+' tenant member with stale native admin marker is not sovereign',async()=>{
  const identity=await resolveIdentitySnapshot(client(accounts),{id:'user-a',email:'qa@fixture.invalid',role:'admin',is_super_admin:true,organization_id:'org-a',impersonating_org_id:'org-b'});
  assert.equal(identity.isSuperAdmin,false);assert.equal(identity.activeAccount?.organization_id,'org-a');assert.equal(identity.user.impersonating_org_id,null);
 });
 test(name+'/'+file+' unmarked native admin denied sovereign; marked authority still recognized without memberships',async()=>{
  assert.equal(isCanonicalSuperAdmin({role:'admin',is_super_admin:false}),false);
  assert.equal(isCanonicalSuperAdmin({role:'user',is_super_admin:true}),false);
  const identity=await resolveIdentitySnapshot(client([]),{id:'admin-a',role:'admin',is_super_admin:true,impersonating_org_id:'org-b'});
  assert.equal(identity.isSuperAdmin,true);assert.equal(identity.user.impersonating_org_id,'org-b');
 });
}
