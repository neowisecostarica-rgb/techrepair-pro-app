// Read-only activation evidence. Authorization and billing remain server-owned.
import { confirmedCommercialOffer } from '../../config/commercialOfferPresentation.js';

const nonempty = value => typeof value === 'string' && value.trim().length > 0;

export function confirmedFreeBootstrapOffer(offer) {
  return nonempty(offer?.policyId) && confirmedCommercialOffer({
    commercial_offer: offer,
    policy_id: offer.policyId,
    package_id: 'core',
  })?.id === 'free';
}
export function matchesInitialTenant(context, expected) {
  const orgs = Array.isArray(context?.organizations) ? context.organizations.filter(o => o?.id === expected?.orgId) : [];
  const org = orgs.length === 1 ? orgs[0] : null;
  const account = context?.userAccount;
  const entitlement = context?.entitlement;
  return !!expected?.orgId && context?.ok === true &&
    context.user?.id === expected.userId &&
    context.user?.organization_id === expected.orgId &&
    account?.user_id === expected.userId &&
    account?.organization_id === expected.orgId &&
    account?.role === 'ORG_ADMIN' && account?.status === 'active' &&
    org?.status === 'active' && org?.provisioning_status === 'READY' &&
    org?.country === expected.country && org?.currency === expected.currency &&
    org?.plan === 'basic' &&
    entitlement?.legacy_plan === 'basic' && entitlement?.package_id === 'core' &&
    entitlement?.license_status === 'active' && (!expected.requireFree || (
      nonempty(expected.policyId) &&
      entitlement.source === 'explicit_policy' &&
      entitlement.policy_id === expected.policyId &&
      confirmedCommercialOffer(entitlement)?.id === 'free'
    ));
}
