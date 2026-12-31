import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const actorPath='base44/actors/FreeBootstrapClaim/entry.ts';
const gatewayPath='scripts/base44-function-sources/identityGateway/entry.ts';
const service={identity:{type:'service'}};
function fakeStorage(){
 const records=new Map();
 return {records,async get(k){await new Promise(r=>setImmediate(r));return records.get(k);},async put(k,v){await new Promise(r=>setImmediate(r));records.set(k,v);}};
}
function makeActor(storage){
 assert.ok(existsSync(actorPath),'Missing durable FreeBootstrapClaim actor');
 const src=readFileSync(actorPath,'utf8').replace(/^import[^\n]+\n/,'').replace('export default class','class');
 const actor=new Function('Actor','ActorError',src+'\nreturn FreeBootstrapClaim;')(class {},class extends Error{constructor(status,message){super(message);this.status=status;}});
 const instance=new actor();instance.storage=storage;return instance;
}
test('service-only actor gives one claim to concurrent requests and never reopens after restart',async()=>{
 const s=fakeStorage(), a=makeActor(s);
 const results=await Promise.all(Array.from({length:5},()=>a.claim({},service)));
 assert.equal(results.filter(x=>x.granted===true).length,1);
 assert.equal((await makeActor(s).claim({},service)).granted,false);
});
test('authenticated and anonymous caller cannot claim a room or inspect state',async()=>{
 const s=fakeStorage(),a=makeActor(s);
 for(const type of ['authenticated','anonymous']) await assert.rejects(()=>a.claim({}, {identity:{type,userId:'untrusted'}}),e=>e.status===403);
 assert.equal(s.records.size,0);
});
test('a storage failure never grants a claim and acknowledged persisted claim stays locked',async()=>{
 const s=fakeStorage(),a=makeActor(s);const put=s.put;
 s.put=async(k,v)=>{await put(k,v);throw Error('storage ack lost');};
 await assert.rejects(()=>a.claim({},service),/storage ack lost/);s.put=put;
 assert.equal((await makeActor(s).claim({},service)).granted,false);
});
test('gateway claims before creating any tenant and reads canonical identity instead of binding User on Test Data',()=>{
 const src=readFileSync(gatewayPath,'utf8');
 const block=src.slice(src.indexOf("if (action === 'bootstrapOrganization')"),src.indexOf("if (action === 'configureControlledPilot')"));
 assert.match(block,/X-Data-Env/);
 assert.match(block,/Base44-Functions-Version/);
 assert.match(block,/claimFreeBootstrap/);
 assert.ok(block.indexOf('claimFreeBootstrap')<block.indexOf('entities.Organization.create'));
 assert.match(block,/if \(isolatedPreview\)[\s\S]*verifyFreeBootstrapMembership[\s\S]*else[\s\S]*BOOTSTRAP_BIND_USER/);
 assert.match(block,/MEMBERSHIP_ALREADY_EXISTS/);
 assert.match(block,/await compensate\(base44, created\)/);
 assert.match(src,/npm:@base44\/sdk@0\.8\.77/);
});


test('canonical readback accepts exactly the new trusted owner and denies another identity or duplicate',async()=>{
 const src=readFileSync(gatewayPath,'utf8'); const start=src.indexOf('async function verifyFreeBootstrapMembership('),end=src.indexOf('async function loadBackendUser(',start);
 const user={id:'user-a'},org={id:'org-a'},account={id:'acc-a'},member={id:account.id,user_id:user.id,organization_id:org.id,role:'ORG_ADMIN'};
 const snapshot={ok:true,isSuperAdmin:false,activeMemberships:[member],activeAccount:member,user:{id:user.id,organization_id:org.id}};
 const resolve=s=>new Function('resolveIdentitySnapshot',src.slice(start,end)+'\nreturn verifyFreeBootstrapMembership;')(async()=>s);
 await resolve(snapshot)({},user,org,account);
 for(const invalid of [{...snapshot,activeMemberships:[member,member]},{...snapshot,activeMemberships:[{...member,user_id:'user-b'}]},{...snapshot,activeAccount:{id:'acc-b'}},{...snapshot,isSuperAdmin:true},{...snapshot,user:{id:user.id,organization_id:'org-b'}}]) {
   await assert.rejects(()=>resolve(invalid)({},user,org,account),/BOOTSTRAP_CANONICAL_MEMBERSHIP_UNCONFIRMED/);
 }
});

