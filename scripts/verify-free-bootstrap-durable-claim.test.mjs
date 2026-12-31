import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
const source=readFileSync('scripts/base44-function-sources/identityGateway/entry.ts','utf8');
function loadHelpers(){
 const start=source.indexOf('const BOOTSTRAP_ADMISSION_SCOPE');
 const end=source.indexOf('async function loadBackendUser(',start);
 assert.ok(start>=0,'Missing dedicated single-row bootstrap CAS');
 return new Function('crypto','resolveIdentitySnapshot',source.slice(start,end)+'\nreturn {claimFreeBootstrap,releaseFreeBootstrap,verifyFreeBootstrapMembership};')(webcrypto,async(_,user)=>user.fixtureSnapshot);
}
function fakeLock({duplicate=false,missing=false,loseAck=false}={}){
 const scope={organization_id:'TRP_PLATFORM_BOOTSTRAP_V1',operation:'free_bootstrap_admission',resource:'platform:free_bootstrap_v1'};
 const seed={...scope,id:'seed-one',status:'RELEASED',lease_id:'initial-lease',locked_by:'SYSTEM_SEED'};
 const rows=missing?[]:duplicate?[seed,{...seed,id:'seed-two'}]:[seed];let writes=0;
 const match=(r,q)=>Object.entries(q).every(([k,v])=>r[k]===v);
 const entity={async filter(q,_sort,limit){return rows.filter(r=>match(r,q)).slice(0,limit).map(r=>({...r}));},async updateMany(q,ops){writes++;const selected=rows.filter(r=>match(r,q));for(const r of selected)Object.assign(r,ops.$set);if(loseAck)throw Error('ack lost');return {updated:selected.length};}};
 return {client:{asServiceRole:{entities:{OperationLock:entity}}},rows,writes:()=>writes};
}
test('single existing seed: concurrent claims only admit one, release then another succeeds',async()=>{
 const {claimFreeBootstrap,releaseFreeBootstrap}=loadHelpers(),db=fakeLock();
 const claims=await Promise.all(Array.from({length:6},(_,i)=>claimFreeBootstrap(db.client,{id:'user-'+i})));
 assert.equal(claims.filter(Boolean).length,1);const claim=claims.find(Boolean);
 assert.equal(db.rows[0].status,'ACTIVE');await releaseFreeBootstrap(db.client,claim);
 assert.equal(db.rows[0].status,'RELEASED');assert.ok(await claimFreeBootstrap(db.client,{id:'user-next'}));
});
test('missing or ambiguous seed is denied with zero writes',async()=>{
 const {claimFreeBootstrap}=loadHelpers();
 for(const opt of [{missing:true},{duplicate:true}]){const db=fakeLock(opt);assert.equal(await claimFreeBootstrap(db.client,{id:'u'}),null);assert.equal(db.writes(),0);}
});
test('lost acknowledgement freezes admission; no expiry or retry takeover',async()=>{
 const {claimFreeBootstrap}=loadHelpers();const db=fakeLock({loseAck:true});
 await assert.rejects(()=>claimFreeBootstrap(db.client,{id:'u'}),/ack lost/);
 assert.equal(db.rows[0].status,'ACTIVE');assert.equal(await claimFreeBootstrap(db.client,{id:'u'}),null);assert.equal(db.writes(),1);
});
test('stale or foreign lease cannot release another claim',async()=>{
 const {claimFreeBootstrap,releaseFreeBootstrap}=loadHelpers();const db=fakeLock();
 const a=await claimFreeBootstrap(db.client,{id:'u'});await releaseFreeBootstrap(db.client,a);
 const b=await claimFreeBootstrap(db.client,{id:'v'});assert.ok(b);await assert.rejects(()=>releaseFreeBootstrap(db.client,a),/BOOTSTRAP_RELEASE_UNCONFIRMED/);
 assert.equal(db.rows[0].status,'ACTIVE');assert.equal(db.rows[0].lease_id,b.leaseId);
});
test('canonical readback accepts exact new owner and rejects wrong identity or duplicate',async()=>{
 const {verifyFreeBootstrapMembership}=loadHelpers();const user={id:'u'},org={id:'o'},account={id:'a'},member={id:'a',user_id:'u',organization_id:'o',role:'ORG_ADMIN'};
 const snapshot={ok:true,isSuperAdmin:false,activeMemberships:[member],activeAccount:member,user:{id:'u',organization_id:'o'}};
 await verifyFreeBootstrapMembership({}, {...user,fixtureSnapshot:snapshot},org,account);
 for(const invalid of [{...snapshot,activeMemberships:[member,member]},{...snapshot,activeMemberships:[{...member,user_id:'other'}]},{...snapshot,activeAccount:{id:'other'}},{...snapshot,isSuperAdmin:true}])await assert.rejects(()=>verifyFreeBootstrapMembership({}, {...user,fixtureSnapshot:invalid},org,account),/BOOTSTRAP_CANONICAL_MEMBERSHIP_UNCONFIRMED/);
});
test('only isolated preview uses global CAS before first entity create, production remains unchanged',()=>{
 const block=source.slice(source.indexOf("if (action === 'bootstrapOrganization')"),source.indexOf("if (action === 'configureControlledPilot')"));
 assert.match(block,/dataEnv === 'dev' && functionsVersion === 'preview'/);
 assert.match(block,/BOOTSTRAP_TEST_ENV_UNCONFIRMED/);
 assert.ok(block.indexOf('claimFreeBootstrap')>0&&block.indexOf('claimFreeBootstrap')<block.indexOf('entities.Organization.create'));
 assert.match(block,/if \(isolatedPreview\)[\s\S]*verifyFreeBootstrapMembership[\s\S]*else[\s\S]*BOOTSTRAP_BIND_USER/);
 assert.match(block,/MEMBERSHIP_ALREADY_EXISTS/);
 assert.match(block,/await compensate\(base44, created\)/);
 assert.doesNotMatch(source,/\.actors\./);
});
