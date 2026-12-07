import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {confirmBranchRead,confirmPrimaryBranch,readAuthorizedBranches,branchReadState} from '../src/api/branchRead.js';
const branch={id:'b',organization_id:'org',active:true,is_primary:true};
const result=(records)=>({complete:true,records});
test('confirmed empty is different from incomplete/error/malformed',()=>{
 assert.deepEqual(confirmBranchRead(result([]),'org'),[]);
 for(const v of [null,{}, {records:[]},{complete:false,records:[]},{complete:true,records:null},{complete:true,records:[],error:'denied'}])assert.throws(()=>confirmBranchRead(v,'org'));
});
test('valid active and inactive branches remain visible',()=>{
 const records=[branch,{...branch,id:'b2',active:false,is_primary:false}];
 assert.deepEqual(confirmBranchRead(result(records),'org'),records);
});
test('foreign, duplicate and malformed records never confirm',()=>{
 for(const records of [[{...branch,organization_id:'other'}],[branch,branch],[{...branch,id:''}],[{...branch,active:undefined}],[null]])assert.throws(()=>confirmBranchRead(result(records),'org'));
});
test('primary must be active, unique, canonical and match expected id',()=>{
 assert.equal(confirmPrimaryBranch(confirmBranchRead(result([branch]),'org',true),'b'),branch);
 for(const records of [[],[branch,{...branch,id:'b2'}]])assert.throws(()=>confirmPrimaryBranch(records));
 assert.throws(()=>confirmPrimaryBranch([branch],'different'));
 for(const b of [{...branch,active:false},{...branch,is_primary:false}])assert.throws(()=>confirmBranchRead(result([b]),'org',true));
});
test('exact primary query reuses operationalGateway and server-derived authority',async()=>{
 let call;
 const rows=await readAuthorizedBranches(async(name,payload)=>{call={name,payload};return {data:result([branch])}},'org',true);
 assert.deepEqual(rows,[branch]);
 assert.deepEqual(call,{name:'operationalGateway',payload:{operation:'read',method:'filter',entity:'Branch',filter:{organization_id:'org',active:true,is_primary:true},sort:'-created_date',limit:2}});
});
test('settings reads existing gateway envelope and rejects partial result',async()=>{
 const invoke=async(name,payload)=>{assert.equal(name,'operationalGateway');assert.deepEqual(payload.filter,{organization_id:'org'});assert.equal(payload.limit,500);return result([])};
 assert.deepEqual(await readAuthorizedBranches(invoke,'org'),[]);
 await assert.rejects(readAuthorizedBranches(async()=>({data:{records:[]}}),'org'));
 await assert.rejects(readAuthorizedBranches(async()=>{throw Object.assign(new Error('denied'),{status:403})},'org'),{status:403});
});
test('query states do not confuse cached data or errors with confirmed empty',()=>{
 assert.equal(branchReadState({isPending:true}),'loading');
 assert.equal(branchReadState({isFetching:true,isSuccess:true,data:[branch]}),'loading');
 for(const status of [401,403])assert.equal(branchReadState({isError:true,error:{response:{status}},data:[branch]}),'denied');
 for(const status of [429,503])assert.equal(branchReadState({isError:true,error:{status},data:[branch]}),'unavailable');
 assert.equal(branchReadState({isSuccess:true,data:[]}),'confirmed');
 assert.equal(branchReadState({isSuccess:true,data:null}),'unavailable');
});
test('official pages preserve gateway and gate dependent controls, not unrelated tabs',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const settings=read('src/pages/Settings.jsx'),onboarding=read('src/pages/Onboarding.jsx'),users=read('src/components/settings/UserManagementPanel.jsx');
 assert.match(settings,/branchesReady && branches.length === 0/);
 assert.match(settings,/branchQuery.refetch/);
 assert.match(settings,/branchesReady=\{branchesReady\}/);
 assert.match(settings,/<ConfiguracionNegocio \/>/);
 assert.match(users,/if \(!branchesReady \|\| inviting/);
 assert.match(users,/if \(!branchesReady \|\| !editingUser/);
 assert.match(onboarding,/readAuthorizedBranches\(.*org.id, true\)/);
 assert.match(onboarding,/confirmPrimaryBranch\(branches, expected\?\.branchId\)/);
 assert.match(read('base44/entities/Branch.jsonc'),/"rls": \{ "create": false, "read": false, "update": false, "delete": false \}/);
});
