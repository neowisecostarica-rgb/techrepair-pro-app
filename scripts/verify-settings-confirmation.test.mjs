import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedTeamInvitation,confirmedAccountUpdate,confirmedBranchChange} from '../src/components/onboarding/onboardingConfirmation.js';
const invitation={success:true,action:'created',account:{id:'u',organization_id:'a',branch_id:null,role:'ORG_ADMIN',status:'invited',active:false,user_email:'qa@example.test'}};
const invite={organizationId:'a',branchId:null,role:'ORG_ADMIN',email:'qa@example.test',allowOrgWide:true};
test('organization-wide invite only for explicit admin scope',()=>{
 assert.equal(confirmedTeamInvitation(invitation,invite),true);
 assert.equal(confirmedTeamInvitation(invitation,{...invite,allowOrgWide:false}),false);
 assert.equal(confirmedTeamInvitation({...invitation,account:{...invitation.account,role:'TECHNICIAN'}},{...invite,role:'TECHNICIAN'}),false);
});
test('invite receipt cannot cross organization or role',()=>{
 for(const patch of [{organization_id:'b'},{role:'SALES'},{status:'active'},{user_email:'different@example.test'}])assert.equal(confirmedTeamInvitation({...invitation,account:{...invitation.account,...patch}},invite),false);
});
const expected={organizationId:'a',id:'u',role:'SALES',branchId:'s',status:'active'};
const update={success:true,account:{id:'u',organization_id:'a',role:'SALES',branch_id:'s',status:'active',active:true}};
test('account receipt binds tenant, id, role, branch and status',()=>{
 assert.equal(confirmedAccountUpdate(update,expected),true);
 for(const patch of [{id:'v'},{organization_id:'b'},{role:'TECHNICIAN'},{branch_id:'t'},{status:'invited'},{active:false}])assert.equal(confirmedAccountUpdate({...update,account:{...update.account,...patch}},expected),false);
});
const branch={success:true,action:'CREATE',branch:{id:'s',organization_id:'a',active:true,name:'Central',address:null,phone:null}};
test('branch create requires exact server-normalized details and tenant',()=>{
 const e={organizationId:'a',action:'CREATE',name:'  Central ',address:'',phone:''};
 assert.equal(confirmedBranchChange(branch,e),true);
 for(const patch of [{id:''},{organization_id:'b'},{active:false},{name:'Other'},{phone:'123'}])assert.equal(confirmedBranchChange({...branch,branch:{...branch.branch,...patch}},e),false);
});
test('branch transitions require exact action, id and target state',()=>{
 for(const [action,active] of [['REACTIVATE',true],['DEACTIVATE',false]]){
 const r={...branch,action,branch:{...branch.branch,active}};
 const e={organizationId:'a',action,branch_id:'s'};
 assert.equal(confirmedBranchChange(r,e),true);
 assert.equal(confirmedBranchChange(r,{...e,branch_id:'other'}),false);
 assert.equal(confirmedBranchChange({...r,branch:{...r.branch,active:!active}},e),false);
 }
});
