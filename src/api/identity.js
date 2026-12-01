import { base44 } from '@/api/base44Client';

export const identityQueryKeys = {
  context: ['identity', 'context'],
  organization: (organizationId) => ['identity', 'organization', organizationId || 'active'],
  accounts: (organizationId) => ['identity', 'accounts', organizationId || 'active'],
  adminOverview: ['identity', 'admin-overview'],
};

export async function invokeIdentity(action, payload = {}) {
  const response = await base44.functions.invoke('identityGateway', { action, ...payload });
  return response?.data ?? response;
}

export const getIdentityContext = () => invokeIdentity('context');
export const getPublicSiteConfig = () => invokeIdentity('getPublicSiteConfig');
export const adminSetPublicSiteConfig = (contactEmail) =>
  invokeIdentity('adminSetPublicSiteConfig', { contact_email: contactEmail });
export const switchIdentityOrganization = (organizationId) =>
  invokeIdentity('switchOrganization', { organization_id: organizationId });
export const acceptIdentityInvitation = (invitationId) =>
  invokeIdentity('acceptInvitation', { invitation_id: invitationId });
export const bootstrapIdentityOrganization = (organization) =>
  invokeIdentity('bootstrapOrganization', { organization });
export const startIdentityImpersonation = (organizationId) =>
  invokeIdentity('startImpersonation', { organization_id: organizationId });
export const endIdentityImpersonation = () => invokeIdentity('endImpersonation');
export const getIdentityOrganization = (organizationId) =>
  invokeIdentity('getOrganization', { organization_id: organizationId });
export const updateIdentityOrganization = (organizationId, changes) =>
  invokeIdentity('updateOrganization', { organization_id: organizationId, changes });
export const listIdentityAccounts = (organizationId) =>
  invokeIdentity('listAccounts', { organization_id: organizationId });
export const adminListIdentityAccounts = (organizationId) =>
  invokeIdentity('adminListAccounts', { organization_id: organizationId });
export const adminListIdentityBranches = (organizationId) =>
  invokeIdentity('adminListBranches', { organization_id: organizationId });
export const getIdentityAdminOverview = () => invokeIdentity('adminOverview');
export const adminUpdateIdentityOrganization = (organizationId, changes, auditContext = undefined) =>
  invokeIdentity('adminUpdateOrganization', { organization_id: organizationId, changes, audit_context: auditContext });
export const adminCreateIdentityOrganization = (organization, adminEmail) =>
  invokeIdentity('adminCreateOrganization', { organization, admin_email: adminEmail });

export const adminSetIdentityEntitlement = (organizationId, entitlement) =>
  invokeIdentity('adminSetEntitlement', { organization_id: organizationId, ...entitlement });

export const adminActivateIdentityLicense = (organizationId, activationMethod = 'admin') =>
  invokeIdentity('adminActivateLicense', { organization_id: organizationId, activation_method: activationMethod });

export const adminSetIdentityCommercialLifecycle = (organizationId, lifecycle) =>
  invokeIdentity('adminSetCommercialLifecycle', { organization_id: organizationId, ...lifecycle });

export const adminAssignCommercialOffer = payload => invokeIdentity('adminAssignCommercialOffer',payload);
