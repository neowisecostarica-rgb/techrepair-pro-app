import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedMembership,confirmedAcceptedInvitation,confirmedAcceptedContext,confirmedBusinessDetails,confirmedTeamInvitation} from '../src/components/onboarding/onboardingConfirmation.js';
const invitation={id:'a',organization_id:'o',branch_id:'b',role:'TECHNICIAN'};
const account={...invitation,user_id:'u',status:'active'};
const context=()=>({ok:true,user:{id:'u',organization_id:'o'},userAccount:{...account},memberships:[{...account}],organizations:[{id:'o',status:'active',provisioning_status:'READY'}]});
test('acceptance requires exact invitation, actor, org, branch and role',()=>{
 assert.equal(confirmedAcceptedInvitation({success:true,account},invitation,'u'),true);
 for(const a of [{id:'other'},{user_id:'other'},{organization_id:'other'},{branch_id:'other'},{role:'SALES'},{status:'invited'}])assert.equal(confirmedAcceptedInvitation({success:true,account:{...account,...a}},invitation,'u'),false);
 assert.equal(confirmedAcceptedInvitation({success:false,account},invitation,'u'),false);
});
test('active membership requires canonical identity and ready active tenant',()=>{
 assert.equal(confirmedMembership(context(),'u'),true);
 for(const change of [c=>c.ok=false,c=>c.user.organization_id='x',c=>c.userAccount.user_id='x',c=>c.memberships=[],c=>c.memberships.push({...account}),c=>c.organizations[0].status='suspended',c=>c.organizations[0].provisioning_status='PENDING']){const c=context();change(c);assert.equal(confirmedMembership(c,'u'),false);}
});
test('accepted context must match exact accepted membership',()=>{
 assert.equal(confirmedAcceptedContext(context(),invitation,'u'),true);
 assert.equal(confirmedAcceptedContext(context(),{...invitation,id:'other'},'u'),false);
 assert.equal(confirmedAcceptedContext(context(),{...invitation,branch_id:'other'},'u'),false);
});
test('business fields require exact confirmed tenant and value',()=>{
 const changes={email:'business@example.invalid'};
 assert.equal(confirmedBusinessDetails({organization:{id:'o',...changes}},'o',changes),true);
 for(const result of [{},{organization:{id:'x',...changes}},{organization:{id:'o',email:'old'}}])assert.equal(confirmedBusinessDetails(result,'o',changes),false);
 assert.equal(confirmedBusinessDetails({organization:{id:'o',plan:'free'}},'o',{plan:'free'}),false);
});
test('team invite confirms server membership and does not claim delivery',()=>{
 const expected={organizationId:'o',branchId:'b',role:'TECHNICIAN',email:'Team@example.invalid'};
 const a={...invitation,user_email:'team@example.invalid',status:'invited',active:false};
 assert.equal(confirmedTeamInvitation({success:true,action:'created',account:a},expected),true);
 for(const change of [{branch_id:'x'},{organization_id:'x'},{role:'SALES'},{status:'active'},{active:true},{user_email:'wrong@example.invalid'}])assert.equal(confirmedTeamInvitation({success:true,action:'created',account:{...a,...change}},expected),false);
});
