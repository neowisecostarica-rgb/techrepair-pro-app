// Offline candidate for NEO-CERT-001. Never imported by runtime authorization.
// Existing customer contracts stay untouched until migration and durable evidence are approved.
export const COMMERCIAL_RELEASE_ENABLED = false;
export const RELEASE_STAGES = Object.freeze(['locked','admin_qa','certified']);
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
const validDate = v => nonempty(v) && Number.isFinite(Date.parse(v));
export function releaseStage(records, capability, revision) {
  if (!Array.isArray(records) || !nonempty(capability) || !nonempty(revision)) return 'locked';
  const rows = records.filter(row => row?.capability === capability && row.revision === revision);
  if (rows.length !== 1 || !RELEASE_STAGES.includes(rows[0].stage)) return 'locked';
  const row = rows[0];
  if (row.stage === 'certified' && (![row.evidenceId,row.certifiedBy].every(nonempty) || !validDate(row.certifiedAt))) return 'locked';
  return row.stage;
}
export function candidateCapabilityGrant({records,capability,revision,platformAdmin=false,authenticated=false,activeLicense=false,contractCapabilities=[],commercialEnabled=false}={}) {
  if (authenticated !== true) return false;
  const stage = releaseStage(records,capability,revision);
  if (platformAdmin === true) return stage === 'admin_qa' || stage === 'certified';
  return stage === 'certified' && activeLicense === true && commercialEnabled === true &&
    Array.isArray(contractCapabilities) && contractCapabilities.includes(capability);
}

// Proposed lifecycle: no direct locked -> certified, evidence belongs to the
// current revision. Revoking always locks; durable compare-and-set is still required.
export function candidateTransition({record, nextStage, capability, revision, authority, evidence, now}={}) {
  if (authority?.ok !== true || authority.isSuperAdmin !== true ||
      authority.role !== 'SUPER_ADMIN' || authority.isImpersonating !== false ||
      authority.scope !== 'PLATFORM' || authority.principalClass !== 'PLATFORM_ADMIN' ||
      !nonempty(authority.identity?.user?.id) || !nonempty(capability) || !nonempty(revision) ||
      !RELEASE_STAGES.includes(nextStage) || !validDate(now)) return null;
  if (record && (record.capability !== capability || record.revision !== revision)) return null;
  const prior = record ? releaseStage([record],capability,revision) : 'locked';
  const base = {capability,revision,stage:nextStage};
  if (nextStage === 'locked') return base;
  if (nextStage === 'admin_qa' && prior === 'locked') return base;
  if (nextStage !== 'certified' || prior !== 'admin_qa' ||
      !nonempty(evidence?.id) || evidence.capability !== capability ||
      evidence.revision !== revision || evidence.authenticatedQa !== true ||
      evidence.isolation !== true || evidence.persistence !== true ||
      evidence.functional !== true || evidence.permissions !== true ||
      evidence.accessibility !== true) return null;
  return {...base,evidenceId:evidence.id,certifiedBy:authority.identity.user.id,certifiedAt:now};
}

function licenseIsEffective(entitlement, now) {
  if (!validDate(now) || entitlement?.source !== 'explicit_policy' ||
      entitlement.license_status !== 'active' || entitlement.billing_status !== 'active' ||
      !nonempty(entitlement.policy_id)) return false;
  const t = Date.parse(now);
  if (entitlement.effective_from != null && (!validDate(entitlement.effective_from) || Date.parse(entitlement.effective_from) > t)) return false;
  for (const end of [entitlement.effective_until, entitlement.current_period_end]) {
    if (end != null && (!validDate(end) || Date.parse(end) <= t)) return false;
  }
  return true;
}

// Integration adapter: inputs must be backend-owned and resolved per request.
// targetBranch is an independently loaded active branch, not a client-provided record.
// Candidate stays disabled commercially; QA is restricted to a verified isolated context.
export function newReleaseGrant({authority,entitlement,entitlementOrganizationId,records,capability,revision,roleCapability,targetOrganizationId,targetBranch,now,qaIsolated=false}={}) {
  if (authority?.ok !== true) return false;
  const platformAdmin = authority.isSuperAdmin === true && authority.role === 'SUPER_ADMIN' &&
    authority.isImpersonating === false && authority.scope === 'PLATFORM' &&
    authority.principalClass === 'PLATFORM_ADMIN';
  if (platformAdmin) return qaIsolated === true && candidateCapabilityGrant({records,capability,revision,authenticated:true,platformAdmin:true});
  if (authority.isSuperAdmin !== false || authority.isImpersonating !== false ||
      authority.principalClass !== 'HUMAN_MEMBER' || authority.account?.status !== 'active' ||
      !nonempty(targetOrganizationId) || authority.organizationId !== targetOrganizationId ||
      authority.organization?.id !== targetOrganizationId || authority.organization?.status !== 'active' ||
      authority.account?.organization_id !== targetOrganizationId ||
      entitlementOrganizationId !== targetOrganizationId ||
      !nonempty(roleCapability) || !Array.isArray(authority.capabilities) ||
      !authority.capabilities.includes(roleCapability)) return false;
  if (authority.scope !== 'ORGANIZATION' && authority.scope !== 'SINGLE_BRANCH') return false;
  if (targetBranch && (!nonempty(targetBranch.id) || targetBranch.organization_id !== targetOrganizationId || targetBranch.active !== true)) return false;
  if ((authority.scope === 'SINGLE_BRANCH' || authority.pilotMode === true) &&
      (!targetBranch || targetBranch.id !== authority.branchId)) return false;
  return candidateCapabilityGrant({records,capability,revision,authenticated:true,
    activeLicense:licenseIsEffective(entitlement,now),contractCapabilities:entitlement?.capabilities,
    commercialEnabled:COMMERCIAL_RELEASE_ENABLED});
}

