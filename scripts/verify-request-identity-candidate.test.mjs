import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequestIdentityResolver} from './candidates/request-identity/authorizationCandidate.mjs';
const user={id:'u'};
test('one snapshot per request, independent authorization checks',async()=>{
 let reads=0, checks=0;
 const resolve=createRequestIdentityResolver({},user,async()=>{reads++;return {ok:true,user}},async(_db,_u,_identity,opts)=>{checks++;return {ok:opts.organizationHint==='a'}});
 assert.deepEqual(await Promise.all([resolve({organizationHint:'a'}),resolve({organizationHint:'b'})]),[{ok:true},{ok:false}]);
 assert.equal(reads,1);assert.equal(checks,2);
});
test('new request re-reads identity after revocation',async()=>{
 let active=true,reads=0;
 const snapshot=async()=>{reads++;return active?{ok:true,user}:{ok:false,status:403}};
 const authorize=async()=>({ok:true});
 assert.equal((await createRequestIdentityResolver({},user,snapshot,authorize)()).ok,true);
 active=false;
 assert.equal((await createRequestIdentityResolver({},user,snapshot,authorize)()).ok,false);
 assert.equal(reads,2);
});
test('foreign identity rejected without authorization',async()=>{
 const resolve=createRequestIdentityResolver({},user,async()=>({ok:true,user:{id:'other'}}),async()=>{throw Error('must not call')});
 assert.equal((await resolve()).status,403);
});
test('caller-supplied snapshot and role are discarded',async()=>{
 const resolve=createRequestIdentityResolver({},user,async()=>({ok:true,user}),async(_db,_u,identity,opts)=>{assert.equal(identity.user.id,'u');assert.equal(opts.role,undefined);assert.equal(opts.identitySnapshot,undefined);return {ok:true}});
 assert.equal((await resolve({role:'admin',identitySnapshot:{user:{id:'other'}}})).ok,true);
});
