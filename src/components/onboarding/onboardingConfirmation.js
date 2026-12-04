// These are UI confirmation checks, not authorization or billing authority.
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const ROLES=['ORG_ADMIN','BRANCH_ADMIN','TECHNICIAN','SALES','INVENTORY','CUSTOMER_SERVICE'];
export function confirmedMembership(context,expectedUserId){
 if(context?.ok!==true||!nonempty(expectedUserId)||context.user?.id!==expectedUserId||!Array.isArray(context.memberships)||!Array.isArray(context.organizations))return false;
 const a=context.userAccount;
 if(!nonempty(a?.id)||a.user_id!==expectedUserId||a.status!=='active'||!ROLES.includes(a.role)||!nonempty(a.organization_id)||context.user.organization_id!==a.organization_id)return false;
 const memberships=context.memberships.filter(m=>m?.id===a.id&&m.user_id===expectedUserId&&m.organization_id===a.organization_id&&m.status==='active'&&m.role===a.role);
 const orgs=context.organizations.filter(o=>o?.id===a.organization_id);
 return memberships.length===1&&orgs.length===1&&orgs[0].status==='active'&&orgs[0].provisioning_status==='READY';
}
export function confirmedAcceptedInvitation(result,invitation,userId){
 const a=result?.account;
 return result?.success===true&&nonempty(invitation?.id)&&nonempty(userId)&&a?.id===invitation.id&&a.user_id===userId&&nonempty(invitation.organization_id)&&a.organization_id===invitation.organization_id&&a.status==='active'&&ROLES.includes(a.role)&&a.role===invitation.role&&((a.branch_id??null)===(invitation.branch_id??null));
}
export function confirmedAcceptedContext(context,invitation,userId){
 return confirmedMembership(context,userId)&&context.userAccount.id===invitation.id&&context.userAccount.organization_id===invitation.organization_id&&context.userAccount.role===invitation.role&&(context.userAccount.branch_id??null)===(invitation.branch_id??null);
}
export function confirmedBusinessDetails(result,orgId,changes){
 const org=result?.organization;
 const allowed=['telefono_negocio','direccion_comercial','email'];
 return nonempty(orgId)&&org?.id===orgId&&!!changes&&Object.keys(changes).length>0&&Object.entries(changes).every(([key,value])=>allowed.includes(key)&&typeof value==='string'&&org[key]===value);
}
export function confirmedTeamInvitation(result,expected){
 const a=result?.account;
 return result?.success===true&&['created','reinvited'].includes(result.action)&&nonempty(a?.id)&&a.organization_id===expected?.organizationId&&nonempty(expected?.organizationId)&&(a.branch_id??null)===(expected.branchId??null)&&(nonempty(expected.branchId)||(expected.allowOrgWide===true&&expected.role==='ORG_ADMIN'&&expected.branchId==null))&&a.role===expected.role&&ROLES.includes(a.role)&&a.status==='invited'&&a.active===false&&nonempty(expected.email)&&typeof a.user_email==='string'&&a.user_email.trim().toLowerCase()===expected.email.trim().toLowerCase();
}


// Settings uses the same server-confirmation contract as onboarding.
// These predicates do not grant authorization or certify quota enforcement.
export function confirmedAccountUpdate(result,expected){
 const a=result?.account;
 return result?.success===true&&nonempty(expected?.organizationId)&&nonempty(expected?.id)&&
 a?.id===expected.id&&a.organization_id===expected.organizationId&&
 ROLES.includes(expected.role)&&a.role===expected.role&&
 (a.branch_id??null)===(expected.branchId??null)&&
 ['active','invited','suspended'].includes(expected.status)&&a.status===expected.status&&
 a.active===(expected.status==='active');
}
export function confirmedBranchChange(result,expected){
 const b=result?.branch;
 if(result?.success!==true||!nonempty(expected?.organizationId)||!nonempty(b?.id)||
 b.organization_id!==expected.organizationId||result.action!==expected.action)return false;
 if(expected.action==='CREATE'){
  const clean=(v,n)=>String(v??'').normalize('NFKC').replace(/\s+/g,' ').trim().slice(0,n);
  return nonempty(clean(expected.name,160))&&b.active===true&&
    b.name===clean(expected.name,160)&&(b.address??null)===(clean(expected.address,500)||null)&&
    (b.phone??null)===(clean(expected.phone,80)||null);
 }
 return nonempty(expected.branch_id)&&b.id===expected.branch_id&&
 (expected.action==='REACTIVATE'?b.active===true:expected.action==='DEACTIVATE'&&b.active===false);
}
