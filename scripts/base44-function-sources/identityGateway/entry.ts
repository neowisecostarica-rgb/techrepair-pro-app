import { createClientFromRequest } from 'npm:@base44/sdk@0.8.41';
import {
  getUserDataField,
  isCanonicalSuperAdmin,
  resolveAuthorizedContext,
  resolveIdentitySnapshot,
  sanitizeOrganization,
  sanitizeUserAccount,
} from './_shared/userAuthorization.ts';
import { appendSuperAdminAudit } from './_shared/superAdminAudit.ts';
import { appendAuditEvent } from './_shared/auditEvent.ts';
import { projectSuperAdminAudit } from './_shared/dataProjections.ts';
import {
  canonicalOrganizationData,
  canonicalOwnerMembershipData,
  canonicalPrimaryBranchData,
  seedBaselineCategories,
  validateTenantReadiness,
} from './_shared/tenantProvisioning.ts';
import {
  AUTHORIZATION_PRESET_VERSION,
  getRoleCapabilities,
  getRoleScope,
  normalizeTenantRole,
} from './_shared/roleCapabilities.ts';
import { inspectControlledPilotConfiguration } from './_shared/controlledPilotAuthority.ts';
import { resolveEffectiveEntitlement, normalizePackageId } from './_shared/entitlementAuthority.ts';
import {OFFER_REVISION,resolveOfferPolicy,offerAssignmentPatch,freeBootstrapPolicy} from './_shared/commercialOffer.ts';

const ORG_ROLES = ['ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN', 'SALES', 'INVENTORY', 'CUSTOMER_SERVICE', 'SUPPORT'];
const ORG_UPDATE_FIELDS = new Set([
  'name', 'legal_name', 'country', 'currency', 'telefono_negocio', 'logo_url', 'email',
  'direccion_comercial', 'tipo_entidad', 'identificacion_fiscal', 'direccion_fiscal',
  'public_base_url', 'garantia_config', 'saldo_caja_inicial', 'saldo_caja_actual',
  'ultima_actualizacion_caja', 'inventario_config', 'marketing_spend',
]);
const ADMIN_ORG_UPDATE_FIELDS = new Set(['status', 'plan', ...ORG_UPDATE_FIELDS]);

function jsonError(error, status, code = undefined) {
  return Response.json({ error, ...(code ? { code } : {}) }, { status });
}

function clean(value, maxLength = 500) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLength);
}

function pick(input, fields) {
  const output = {};
  for (const [key, value] of Object.entries(input || {})) {
    if (fields.has(key)) output[key] = value;
  }
  return output;
}

async function loadOrganizations(base44, ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const organizations = [];
  for (const id of uniqueIds) {
    const found = await base44.asServiceRole.entities.Organization.filter({ id }, '-created_date', 1);
    if (found?.[0]) organizations.push(found[0]);
  }
  return organizations;
}

async function persistUserIdentity(base44, userId, data) {
  return base44.asServiceRole.entities.User.update(userId, data);
}

// Private, pre-provisioned singleton admission in the native OperationLock
// entity. Unlike resourceLockLite this scope is not a tenant and has no TTL
// takeover. Missing/duplicate seed or uncertain CAS is fail-closed.
const BOOTSTRAP_ADMISSION_SCOPE = Object.freeze({
  organization_id: 'TRP_PLATFORM_BOOTSTRAP_V1',
  operation: 'free_bootstrap_admission',
  resource: 'platform:free_bootstrap_v1',
});
async function claimFreeBootstrap(base44, user) {
  if (typeof user?.id !== 'string' || !user.id) return null;
  const entity = base44.asServiceRole.entities.OperationLock;
  const rows = await entity.filter(BOOTSTRAP_ADMISSION_SCOPE, '-created_date', 2);
  if (rows?.length !== 1) return null;
  const previous = rows[0];
  if (previous.status !== 'RELEASED' || !previous.id || !previous.lease_id || !previous.locked_by) return null;
  const leaseId = crypto.randomUUID();
  const ownerToken = crypto.randomUUID();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user.id));
  const fingerprint = Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('');
  const result = await entity.updateMany({
    ...BOOTSTRAP_ADMISSION_SCOPE,id:previous.id,status:'RELEASED',
    lease_id:previous.lease_id,locked_by:previous.locked_by,
  },{$set:{
    status:'ACTIVE',lease_id:leaseId,locked_by:ownerToken,
    correlation_id:leaseId,request_fingerprint:fingerprint,
    locked_at:new Date().toISOString(),expires_at:'2099-12-31T23:59:59.000Z',
  }});
  if (result?.updated !== 1) return null;
  const readback = await entity.filter(BOOTSTRAP_ADMISSION_SCOPE, '-created_date', 2);
  if (readback?.length !== 1 || readback[0]?.id !== previous.id ||
      readback[0]?.status !== 'ACTIVE' || readback[0]?.lease_id !== leaseId ||
      readback[0]?.locked_by !== ownerToken) throw Error('BOOTSTRAP_CLAIM_UNCONFIRMED');
  return {id:previous.id,leaseId,ownerToken};
}
async function releaseFreeBootstrap(base44, claim) {
  const entity = base44.asServiceRole.entities.OperationLock;
  const result = await entity.updateMany({
    ...BOOTSTRAP_ADMISSION_SCOPE,id:claim.id,status:'ACTIVE',
    lease_id:claim.leaseId,locked_by:claim.ownerToken,
  },{$set:{status:'RELEASED',released_at:new Date().toISOString()}});
  if (result?.updated !== 1) throw Error('BOOTSTRAP_RELEASE_UNCONFIRMED');
}
// Authority comes from the backend-owned UserAccount, not writable User flags.
async function verifyFreeBootstrapMembership(base44, user, organization, account) {
  const fresh = await resolveIdentitySnapshot(base44, user);
  const matches = fresh?.activeMemberships || [];
  if (!fresh?.ok || fresh.isSuperAdmin || matches.length !== 1 ||
      fresh.activeAccount?.id !== account.id || matches[0]?.user_id !== user.id ||
      matches[0]?.organization_id !== organization.id || matches[0]?.role !== 'ORG_ADMIN' ||
      fresh.user?.organization_id !== organization.id) {
    throw new Error('BOOTSTRAP_CANONICAL_MEMBERSHIP_UNCONFIRMED');
  }
}

async function loadBackendUser(base44, userId) {
  const users = await base44.asServiceRole.entities.User.filter({ id: userId }, '-created_date', 1);
  return users?.[0] || null;
}

function controlledPilotSnapshot(organization) {
  return {
    controlled_pilot_mode: organization?.controlled_pilot_mode === true,
    controlled_pilot_operator_user_id: organization?.controlled_pilot_operator_user_id || null,
    controlled_pilot_branch_id: organization?.controlled_pilot_branch_id || null,
    controlled_pilot_configured_at: organization?.controlled_pilot_configured_at || null,
    controlled_pilot_configured_by_user_id: organization?.controlled_pilot_configured_by_user_id || null,
  };
}

// Diagnostics only: emits a fixed step identifier and numeric HTTP status; never user data or payloads.
async function contextStep(step, operation) {
  try { return await operation(); }
  catch (error) {
    console.error('[identityGateway:context-step]', {
      step,
      status: error?.response?.status || error?.status || null,
    });
    throw error;
  }
}

async function buildContext(base44, user) {
  // Base44 editor impersonation can switch the effective session user before
  // the request projection has fully settled. Re-read the authoritative User
  // record once at context-build time so membership resolution and profile
  // repair operate on one coherent identity snapshot.
  const backendUser = await contextStep('LOAD_BACKEND_USER', () => loadBackendUser(base44, user.id));
  const authoritativeUser = backendUser || user;
  let identity = await contextStep('RESOLVE_IDENTITY', () => resolveIdentitySnapshot(base44, authoritativeUser));
  if (!identity.ok) return identity;

  if (identity.isSuperAdmin) {
    if (getUserDataField(authoritativeUser, 'is_super_admin') !== true) {
      await contextStep('PERSIST_ADMIN_FLAG', () => persistUserIdentity(base44, authoritativeUser.id, { is_super_admin: true }));
    }
  } else if (
    identity.activeMemberships.length === 1 && (
      identity.user.organization_id !== identity.activeMemberships[0].organization_id ||
      getUserDataField(authoritativeUser, 'is_super_admin') === true ||
      getUserDataField(authoritativeUser, 'impersonating_org_id') ||
      getUserDataField(authoritativeUser, 'impersonating_started_at')
    )
  ) {
    // Canonical tenant membership wins over stale platform/impersonation flags.
    // Repair those flags even when organization_id was already correct.
    await contextStep('REPAIR_IDENTITY_FLAGS', () => persistUserIdentity(base44, authoritativeUser.id, {
      organization_id: identity.activeMemberships[0].organization_id,
      impersonating_org_id: null,
      impersonating_started_at: null,
      impersonation_previous_organization_id: null,
      is_super_admin: false,
    }));
    const refreshedUser = {
      ...authoritativeUser,
      organization_id: identity.activeMemberships[0].organization_id,
      is_super_admin: false,
      impersonating_org_id: null,
      impersonating_started_at: null,
      impersonation_previous_organization_id: null,
      data: {
        ...(authoritativeUser.data || {}),
        organization_id: identity.activeMemberships[0].organization_id,
        is_super_admin: false,
        impersonating_org_id: null,
        impersonating_started_at: null,
        impersonation_previous_organization_id: null,
      },
    };
    identity = await contextStep('RESOLVE_REPAIRED_IDENTITY', () => resolveIdentitySnapshot(base44, refreshedUser));
  }

  const organizationIds = identity.isSuperAdmin
    ? [identity.user.impersonating_org_id]
    : [
        ...identity.activeMemberships.map(account => account.organization_id),
        ...identity.pendingInvitations.map(account => account.organization_id),
      ];
  const organizations = await contextStep('LOAD_ORGANIZATIONS', () => loadOrganizations(base44, organizationIds));
  const organizationById = new Map(organizations.map(org => [org.id, sanitizeOrganization(org)]));
  const authorizationRole = identity.isSuperAdmin
    ? (identity.user.impersonating_org_id ? 'ORG_ADMIN' : 'SUPER_ADMIN')
    : normalizeTenantRole(identity.activeAccount?.role);
  const effectiveOrganizationId = identity.isSuperAdmin && identity.user.impersonating_org_id
    ? identity.user.impersonating_org_id
    : identity.user.organization_id;
  const activeOrganization = organizations.find(org => org.id === effectiveOrganizationId) || null;
  const entitlement = activeOrganization
    ? await contextStep('RESOLVE_ENTITLEMENT', () => resolveEffectiveEntitlement(base44, activeOrganization))
    : null;

  return {
    ok: true,
    user: identity.user,
    userAccount: sanitizeUserAccount(identity.activeAccount),
    memberships: identity.activeMemberships.map(sanitizeUserAccount),
    pendingInvitations: identity.pendingInvitations.map(account => ({
      ...sanitizeUserAccount(account),
      organization: organizationById.get(account.organization_id) || null,
    })),
    organizations: organizations.map(sanitizeOrganization),
    entitlement,
    authorization: {
      role: authorizationRole,
      capabilities: authorizationRole === 'SUPER_ADMIN' ? [] : [...new Set([...getRoleCapabilities(authorizationRole), ...(entitlement?.capabilities || [])])],
      scope: authorizationRole === 'SUPER_ADMIN' ? 'PLATFORM' : getRoleScope(authorizationRole),
      preset_version: AUTHORIZATION_PRESET_VERSION,
      controlled_pilot_mode: inspectControlledPilotConfiguration(activeOrganization).enabled,
    },
    identityStatus: identity.isSuperAdmin
      ? null
      : identity.activeMemberships.length > 1 && !identity.activeAccount
        ? 'MULTI_ORG_REQUIRED'
        : identity.activeMemberships.length === 0
          ? 'NO_MEMBERSHIP'
          : null,
  };
}

async function compensate(base44, records) {
  for (const record of [...records].reverse()) {
    try { await base44.asServiceRole.entities[record.entity].delete(record.id); }
    catch (error) { console.error('[identityGateway] compensation failed', record, error?.message); }
  }
}

async function finalizeProvisioning(base44, { organization, branch, account, actor, principalClass, correlationId }) {
  const structural = await validateTenantReadiness(base44, organization.id, { requireReadyMarker: false });
  if (!structural.ready) {
    const error = new Error('PROVISIONING_READINESS_VALIDATION_FAILED');
    error.code = 'PROVISIONING_READINESS_VALIDATION_FAILED';
    error.details = structural;
    throw error;
  }
  await appendAuditEvent(base44, {
    eventType: 'TENANT_PROVISIONED',
    principalClass,
    actorUserId: actor.id,
    actorPrimaryRole: principalClass === 'PLATFORM_ADMIN' ? 'SUPER_ADMIN' : 'ORG_ADMIN',
    organizationId: organization.id,
    branchId: branch.id,
    resourceType: 'Organization',
    resourceId: organization.id,
    commandPolicyId: 'CP-PROV-001',
    correlationId,
    auditOperationId: `tenant-provisioning:${organization.id}`,
    operationKey: correlationId,
    newState: { provisioning_status: 'READY', owner_account_id: account.id, primary_branch_id: branch.id },
    metadata: { preset_version: structural.preset_version, custom_grants_enabled: false, checks: structural.checks },
  });
  const provisionedAt = new Date().toISOString();
  const readyOrganization = await contextStep('PROVISIONING_MARK_READY', () => base44.asServiceRole.entities.Organization.update(organization.id, {
    provisioning_status: 'READY',
    provisioned_at: provisionedAt,
  }));
  const readiness = await contextStep('PROVISIONING_READBACK', () => validateTenantReadiness(base44, organization.id));
  if (!readiness.ready) throw Object.assign(new Error('PROVISIONING_READY_MARKER_INVALID'), { code: 'PROVISIONING_READY_MARKER_INVALID', details: readiness });
  return { organization: readyOrganization, readiness };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return jsonError('Metodo no permitido', 405, 'METHOD_NOT_ALLOWED');

  let diagnosticStage = 'REQUEST_INIT';
  try {
    diagnosticStage = 'CLIENT_CREATE';
    const base44 = createClientFromRequest(req);

    diagnosticStage = 'AUTH_ME';
    const user = await base44.auth.me();
    if (!user) return jsonError('No autenticado', 401, 'AUTH_REQUIRED');

    diagnosticStage = 'REQUEST_BODY';
    const body = await req.json().catch(() => ({}));
    const action = body.action || 'context';
    let authoritySnapshot;
    const hasPlatformAuthority = async () => {
      authoritySnapshot ??= await resolveIdentitySnapshot(base44, user);
      return authoritySnapshot?.ok === true && authoritySnapshot.isSuperAdmin === true;
    };
    diagnosticStage = 'ACTION_DISPATCH';

    if (action === 'getPublicSiteConfig') {
      const rows = await base44.asServiceRole.entities.PublicSiteConfig.filter({ config_key: 'main' }, '-created_date', 1);
      return Response.json({ contact_email: clean(rows?.[0]?.contact_email, 320) || '' });
    }

    if (action === 'adminSetPublicSiteConfig') {
      if (!(await hasPlatformAuthority())) return jsonError('Acceso denegado', 403, 'SUPERADMIN_REQUIRED');
      const contactEmail = clean(body.contact_email, 320);
      const rows = await base44.asServiceRole.entities.PublicSiteConfig.filter({ config_key: 'main' }, '-created_date', 1);
      const data = { config_key: 'main', contact_email: contactEmail, updated_by: user.id, updated_at: new Date().toISOString() };
      if (rows?.[0]?.id) await base44.asServiceRole.entities.PublicSiteConfig.update(rows[0].id, data);
      else await base44.asServiceRole.entities.PublicSiteConfig.create(data);
      await appendSuperAdminAudit(base44, { actorUser: user, action: 'PUBLIC_SITE_CONFIG_UPDATED', targetType: 'PublicSiteConfig', targetId: rows?.[0]?.id || 'main', metadata: { contact_email_configured: Boolean(contactEmail) } });
      return Response.json({ success: true, contact_email: contactEmail });
    }

    if (action === 'context') {
      diagnosticStage = 'CONTEXT_BUILD';
      const context = await buildContext(base44, user);
      if (!context.ok) return jsonError(context.error, context.status);
      return Response.json(context);
    }

    if (action === 'switchOrganization') {
      if ((await hasPlatformAuthority())) {
        return jsonError('Superadmin debe usar impersonacion autorizada', 403, 'IMPERSONATION_REQUIRED');
      }
      const authorization = await resolveAuthorizedContext(base44, user, {
        organizationHint: clean(body.organization_id, 160),
        allowedRoles: ORG_ROLES,
      });
      if (!authorization.ok) return jsonError(authorization.error, authorization.status);
      await persistUserIdentity(base44, user.id, {
        organization_id: authorization.organizationId,
        impersonating_org_id: null,
        impersonating_started_at: null,
        impersonation_previous_organization_id: null,
        is_super_admin: false,
      });
      return Response.json({ success: true, organization_id: authorization.organizationId });
    }

    if (action === 'acceptInvitation') {
      if ((await hasPlatformAuthority())) return jsonError('Superadmin no acepta membresias de tenant', 403);
      const identity = await resolveIdentitySnapshot(base44, user);
      const invitationId = clean(body.invitation_id, 160);
      const invitation = identity.pendingInvitations.find(candidate =>
        !invitationId || candidate.id === invitationId
      );
      if (!invitation) return jsonError('Invitacion no encontrada', 404, 'INVITATION_NOT_FOUND');
      const [invitationOrganization] = await base44.asServiceRole.entities.Organization.filter({ id: invitation.organization_id }, '-created_date', 1);
      if (inspectControlledPilotConfiguration(invitationOrganization).enabled) {
        return jsonError('Las membresias estan congeladas durante el piloto controlado', 409, 'CONTROLLED_PILOT_MEMBERSHIP_FROZEN');
      }

      const updated = await base44.asServiceRole.entities.UserAccount.update(invitation.id, {
        user_id: user.id,
        status: 'active',
        active: true,
        accepted_at: invitation.accepted_at || new Date().toISOString(),
      });
      await persistUserIdentity(base44, user.id, {
        organization_id: invitation.organization_id,
        impersonating_org_id: null,
        impersonating_started_at: null,
        impersonation_previous_organization_id: null,
        is_super_admin: false,
      });
      return Response.json({ success: true, account: sanitizeUserAccount(updated) });
    }

    if (action === 'bootstrapOrganization') {
      if ((await hasPlatformAuthority())) return jsonError('Superadmin debe usar adminCreateOrganization', 403);
      const identity = await resolveIdentitySnapshot(base44, user);
      if (!identity.ok) return jsonError('No se pudo verificar la identidad', 403, 'IDENTITY_UNCONFIRMED');
      if (identity.activeMemberships.length > 0 || identity.pendingInvitations.length > 0) {
        return jsonError('La cuenta ya tiene una membresia o invitacion', 409, 'MEMBERSHIP_ALREADY_EXISTS');
      }
      // First certify the fix in the existing native Test Data preview. Never
      // route a preview with mismatched environment metadata onto a live path.
      const dataEnv = req.headers.get('X-Data-Env');
      const functionsVersion = req.headers.get('Base44-Functions-Version');
      const isolatedPreview = dataEnv === 'dev' && functionsVersion === 'preview';
      if (dataEnv === 'dev' && !isolatedPreview) {
        return jsonError('No se pudo verificar el entorno de prueba',409,'BOOTSTRAP_TEST_ENV_UNCONFIRMED');
      }

      const input = body.organization || {};
      const name = clean(input.name, 240);
      const country = clean(input.country, 120);
      const currency = clean(input.currency, 16).toUpperCase();
      if (!name || !country || !currency) return jsonError('Nombre, pais y moneda son requeridos', 400);

      let bootstrapClaim = null;
      if (isolatedPreview) {
        bootstrapClaim = await contextStep('BOOTSTRAP_DURABLE_CLAIM', () => claimFreeBootstrap(base44,user));
        if (!bootstrapClaim) {
          return jsonError('El alta ya se inició o requiere revisión. Verifica tu cuenta antes de reintentar.',409,'BOOTSTRAP_REVIEW_REQUIRED');
        }
        // Membership may have arrived between the first snapshot and claim.
        const afterClaim = await resolveIdentitySnapshot(base44, user);
        if (!afterClaim.ok || afterClaim.isSuperAdmin || afterClaim.activeMemberships.length > 0 || afterClaim.pendingInvitations.length > 0) {
          // No tenant write has occurred. Release only the exact acquired lease.
          await contextStep('BOOTSTRAP_RELEASE_NO_EFFECT',()=>releaseFreeBootstrap(base44,bootstrapClaim));
          return jsonError('La identidad cambió durante el alta',409,'MEMBERSHIP_ALREADY_EXISTS');
        }
      }

      const created = [];
      try {
        const correlationId = clean(body.correlation_id, 240) || crypto.randomUUID();
        const organization = await base44.asServiceRole.entities.Organization.create(canonicalOrganizationData({
          name,
          country,
          currency,
          plan: 'basic',
        }, correlationId));
        created.push({ entity: 'Organization', id: organization.id });
        const account = await base44.asServiceRole.entities.UserAccount.create(canonicalOwnerMembershipData({
          organizationId: organization.id, userId: user.id, email: user.email, status: 'active',
        }));
        created.push({ entity: 'UserAccount', id: account.id });
        const branch = await base44.asServiceRole.entities.Branch.create(canonicalPrimaryBranchData(organization.id));
        created.push({ entity: 'Branch', id: branch.id });
        await seedBaselineCategories(base44, organization.id, created);
        const policy=await base44.asServiceRole.entities.EntitlementPolicy.create(freeBootstrapPolicy(organization.id,new Date().toISOString()));
        if(!policy?.id)throw Error('FREE_POLICY_UNCONFIRMED');
        created.push({entity:'EntitlementPolicy',id:policy.id});
        const policies=await base44.asServiceRole.entities.EntitlementPolicy.filter({organization_id:organization.id},'-created_date',20);
        const offer=resolveOfferPolicy(policies,organization.id);
        if(offer.planId!=='free'||offer.policyId!==policy.id)throw Error('FREE_POLICY_UNCONFIRMED');
        const finalized = await finalizeProvisioning(base44, {
          organization, branch, account, actor: user, principalClass: 'HUMAN_MEMBER', correlationId,
        });
        if (isolatedPreview) {
          await contextStep('BOOTSTRAP_CANONICAL_READBACK', () => verifyFreeBootstrapMembership(base44, user, organization, account));
          // Tenant creation is committed. A lost release response must never
          // compensate/delete an otherwise verified tenant, nor auto-reopen admission.
          try { await contextStep('BOOTSTRAP_RELEASE_CAS',()=>releaseFreeBootstrap(base44,bootstrapClaim)); }
          catch { console.error('[identityGateway:bootstrap] ADMISSION_REVIEW_REQUIRED'); }
        } else {
          // Preserve the existing published flow until the isolated candidate is certified.
          await contextStep('BOOTSTRAP_BIND_USER', () => persistUserIdentity(base44, user.id, {
            organization_id: organization.id,
            impersonating_org_id: null,
            impersonating_started_at: null,
            impersonation_previous_organization_id: null,
            is_super_admin: false,
          }));
        }
        return Response.json({
          success: true,
          organization: sanitizeOrganization(finalized.organization),
          account: sanitizeUserAccount(account),
          branch,
          readiness: finalized.readiness,
          commercial_offer:offer,
        }, { status: 201 });
      } catch (error) {
        await compensate(base44, created);
        throw error;
      }
    }

    if (action === 'configureControlledPilot') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const internalUser = await loadBackendUser(base44, user.id);
      if (getUserDataField(internalUser || user, 'impersonating_org_id')) {
        return jsonError('Finaliza la impersonacion antes de configurar el piloto', 409, 'CONTROLLED_PILOT_IMPERSONATION_ACTIVE');
      }

      const organizationId = clean(body.organization_id, 160);
      const enabled = body.enabled === true;
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404, 'ORGANIZATION_NOT_FOUND');
      const before = controlledPilotSnapshot(organization);
      let changes;

      if (enabled) {
        if (organization.status !== 'active') return jsonError('La organizacion debe estar activa', 409, 'CONTROLLED_PILOT_ORGANIZATION_INACTIVE');
        const operatorUserId = clean(body.operator_user_id, 160);
        const branchId = clean(body.branch_id, 160);
        if (!operatorUserId || !branchId) return jsonError('operator_user_id y branch_id son requeridos', 400, 'CONTROLLED_PILOT_CONFIGURATION_INVALID');
        const [accounts, branches] = await Promise.all([
          base44.asServiceRole.entities.UserAccount.filter({ organization_id: organizationId }, '-created_date', 500),
          base44.asServiceRole.entities.Branch.filter({ id: branchId, organization_id: organizationId, active: true }, '-created_date', 2),
        ]);
        const activeAccounts = (accounts || []).filter(account => account.status === 'active');
        const operatorAccount = activeAccounts.find(account => account.user_id === operatorUserId);
        if (activeAccounts.length !== 1 || !operatorAccount || operatorAccount.role !== 'ORG_ADMIN') {
          return jsonError('El piloto requiere exactamente una membresia activa ORG_ADMIN para el operador designado', 409, 'CONTROLLED_PILOT_SINGLE_OPERATOR_REQUIRED');
        }
        if (branches?.length !== 1) return jsonError('La sucursal canonica no existe o no esta activa', 409, 'CONTROLLED_PILOT_BRANCH_INVALID');
        const now = new Date().toISOString();
        changes = {
          controlled_pilot_mode: true,
          controlled_pilot_operator_user_id: operatorUserId,
          controlled_pilot_branch_id: branchId,
          controlled_pilot_configured_at: now,
          controlled_pilot_configured_by_user_id: user.id,
        };
      } else {
        changes = {
          controlled_pilot_mode: false,
          controlled_pilot_operator_user_id: null,
          controlled_pilot_branch_id: null,
          controlled_pilot_configured_at: new Date().toISOString(),
          controlled_pilot_configured_by_user_id: user.id,
        };
      }

      const updated = await base44.asServiceRole.entities.Organization.update(organization.id, changes);
      try {
        await appendSuperAdminAudit(base44, user, {
          action: 'update_org',
          organizationId: organization.id,
          organizationName: organization.name,
          correlationId: body.correlation_id,
          metadata: {
            operation: enabled ? 'CONTROLLED_PILOT_ENABLED' : 'CONTROLLED_PILOT_DISABLED',
            operator_user_id: changes.controlled_pilot_operator_user_id,
            branch_id: changes.controlled_pilot_branch_id,
          },
        });
      } catch (error) {
        await base44.asServiceRole.entities.Organization.update(organization.id, before).catch(() => null);
        throw error;
      }
      return Response.json({
        success: true,
        controlled_pilot: inspectControlledPilotConfiguration(updated),
      });
    }

    if (action === 'startImpersonation') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const organizationId = clean(body.organization_id, 160);
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404);
      if (organization.status !== 'active') return jsonError('No se puede impersonar una organizacion suspendida', 409);
      if (inspectControlledPilotConfiguration(organization).enabled) {
        return jsonError('La impersonacion esta deshabilitada durante el piloto controlado', 409, 'CONTROLLED_PILOT_IMPERSONATION_DISABLED');
      }

      const internalUser = await loadBackendUser(base44, user.id);
      const previousOrganizationId = getUserDataField(internalUser || user, 'organization_id');
      const previousImpersonationId = getUserDataField(internalUser || user, 'impersonating_org_id');
      if (previousImpersonationId) {
        return jsonError('Finaliza la impersonacion activa antes de iniciar otra', 409, 'IMPERSONATION_ALREADY_ACTIVE');
      }
      const startedAt = new Date().toISOString();
      await persistUserIdentity(base44, user.id, {
        is_super_admin: true,
        organization_id: organization.id,
        impersonating_org_id: organization.id,
        impersonating_started_at: startedAt,
        impersonation_previous_organization_id: previousOrganizationId || null,
      });
      try {
        await appendSuperAdminAudit(base44, user, {
          action: 'impersonate_start',
          organizationId: organization.id,
          organizationName: organization.name,
          correlationId: body.correlation_id,
          metadata: { previous_impersonation_id: previousImpersonationId || null },
        });
      } catch (error) {
        await persistUserIdentity(base44, user.id, {
          organization_id: previousOrganizationId || null,
          impersonating_org_id: previousImpersonationId || null,
          impersonating_started_at: null,
          impersonation_previous_organization_id: null,
        });
        throw error;
      }
      return Response.json({ success: true, organization: sanitizeOrganization(organization), started_at: startedAt });
    }

    if (action === 'endImpersonation') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const internalUser = await loadBackendUser(base44, user.id);
      const authoritativeUser = internalUser || user;
      const organizationId = getUserDataField(authoritativeUser, 'impersonating_org_id');
      if (!organizationId) return Response.json({ success: true, idempotent: true });
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      const previousOrganizationId = getUserDataField(authoritativeUser, 'impersonation_previous_organization_id');
      const previousStartedAt = getUserDataField(authoritativeUser, 'impersonating_started_at');
      await persistUserIdentity(base44, user.id, {
        organization_id: previousOrganizationId || null,
        impersonating_org_id: null,
        impersonating_started_at: null,
        impersonation_previous_organization_id: null,
        is_super_admin: true,
      });
      try {
        await appendSuperAdminAudit(base44, user, {
          action: 'impersonate_end',
          organizationId,
          organizationName: organization?.name,
          correlationId: body.correlation_id,
          metadata: { started_at: previousStartedAt || null },
        });
      } catch (error) {
        await persistUserIdentity(base44, user.id, {
          organization_id: organizationId,
          impersonating_org_id: organizationId,
          impersonating_started_at: previousStartedAt || new Date().toISOString(),
          impersonation_previous_organization_id: previousOrganizationId || null,
        });
        throw error;
      }
      return Response.json({ success: true });
    }

    if (action === 'getOrganization' || action === 'updateOrganization' || action === 'listAccounts') {
      const authorization = await resolveAuthorizedContext(base44, user, {
        organizationHint: clean(body.organization_id, 160) || null,
        allowedRoles: action === 'updateOrganization' ? ['ORG_ADMIN'] : ORG_ROLES,
      });
      if (!authorization.ok) return jsonError(authorization.error, authorization.status);

      if (action === 'listAccounts') {
        const accountFilter = authorization.role === 'BRANCH_ADMIN'
          ? {
              organization_id: authorization.organizationId,
              branch_id: authorization.account?.branch_id,
            }
          : { organization_id: authorization.organizationId };
        if (authorization.role === 'BRANCH_ADMIN' && !accountFilter.branch_id) {
          return jsonError('La membresia BRANCH_ADMIN no tiene una sucursal canonica asignada', 403);
        }
        const accounts = await base44.asServiceRole.entities.UserAccount.filter(
          accountFilter,
          '-created_date',
          500,
        );
        return Response.json({ accounts: (accounts || []).map(sanitizeUserAccount) });
      }

      const [organization] = await base44.asServiceRole.entities.Organization.filter({
        id: authorization.organizationId,
      }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404);
      if (action === 'getOrganization') {
        return Response.json({ organization: sanitizeOrganization(organization) });
      }

      const updates = pick(body.changes, ORG_UPDATE_FIELDS);
      const updated = await base44.asServiceRole.entities.Organization.update(organization.id, updates);
      return Response.json({ organization: sanitizeOrganization(updated) });
    }

    if (action === 'adminListAccounts' || action === 'adminListBranches') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const organizationId = clean(body.organization_id, 160);
      if (!organizationId) return jsonError('Organizacion requerida', 400, 'ORGANIZATION_REQUIRED');
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404, 'ORGANIZATION_NOT_FOUND');
      if (action === 'adminListAccounts') {
        const accounts = await base44.asServiceRole.entities.UserAccount.filter({ organization_id: organizationId }, '-created_date', 500);
        return Response.json({ accounts: (accounts || []).map(sanitizeUserAccount) });
      }
      const branches = await base44.asServiceRole.entities.Branch.filter({ organization_id: organizationId }, '-created_date', 500);
      return Response.json({ branches: branches || [] });
    }

    if (action === 'adminOverview') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const [organizations, accounts, auditLogs] = await Promise.all([
        base44.asServiceRole.entities.Organization.list('-created_date', 500),
        base44.asServiceRole.entities.UserAccount.list('-created_date', 2000),
        base44.asServiceRole.entities.SuperAdminAudit.list('-recorded_at', 200),
      ]);
      const organizationEntitlements = await Promise.all((organizations || []).map(async organization => ({
        organization_id: organization.id,
        entitlement: await resolveEffectiveEntitlement(base44, organization),
      })));
      return Response.json({
        organizations: (organizations || []).map(sanitizeOrganization),
        entitlements: Object.fromEntries(organizationEntitlements.map(item => [item.organization_id, item.entitlement])),
        accounts: (accounts || []).map(sanitizeUserAccount),
        auditLogs: (auditLogs || []).map(projectSuperAdminAudit),
        pilotByOrg: Object.fromEntries((organizations || []).map(organization => {
          const pilot = inspectControlledPilotConfiguration(organization);
          return [organization.id, { enabled: pilot.enabled, configurationValid: pilot.valid }];
        })),
      });
    }

    if(action==='adminAssignCommercialOffer'){
      const platform = await resolveAuthorizedContext(base44,user,{requireOrganization:false});
      if(platform?.ok!==true||platform.isSuperAdmin!==true||platform.isImpersonating!==false||platform.scope!=='PLATFORM'||platform.principalClass!=='PLATFORM_ADMIN'||platform.role!=='SUPER_ADMIN')return jsonError('Superadmin sin impersonación requerido',403,'SUPERADMIN_REQUIRED');
      if(body.revision!==OFFER_REVISION||typeof body.organization_id!=='string'||typeof body.policy_id!=='string'||typeof body.expected_updated_date!=='string'||!Number.isFinite(Date.parse(body.expected_updated_date)))return jsonError('Revisión de contrato requerida',422,'OFFER_REVISION_REQUIRED');
      const svc=base44.asServiceRole.entities;
      const orgs=await svc.Organization.filter({id:body.organization_id},'-created_date',2);
      if(orgs?.length!==1)return jsonError('Organización no confirmada',404);
      const org=orgs[0];
      if(inspectControlledPilotConfiguration(org).enabled)return jsonError('Piloto protegido',409);
      const rows=await svc.EntitlementPolicy.filter({organization_id:org.id},'-created_date',20);
      const state=resolveOfferPolicy(rows,org.id);
      const policy=rows?.find(p=>p.id===state.policyId);
      if(!policy||!['unassigned','pending_certification'].includes(state.state)||policy.id!==body.policy_id||policy.updated_date!==body.expected_updated_date)return jsonError('Contrato cambió o no es único',409,'OFFER_POLICY_CONFLICT');
      let patch;try{patch=offerAssignmentPatch(body.plan_id,policy.package_id)}catch{return jsonError('Plan incompatible con paquete. No se migran derechos.',409,'OFFER_PACKAGE_MISMATCH')}
      const written=await svc.EntitlementPolicy.updateMany({id:policy.id,organization_id:org.id,updated_date:body.expected_updated_date},{$set:patch});
      const after=await svc.EntitlementPolicy.filter({organization_id:org.id},'-created_date',20);
      const offer=resolveOfferPolicy(after,org.id);
      if(written?.updated!==1||offer.policyId!==policy.id||offer.planId!==body.plan_id)return jsonError('Asignación no confirmada',409,'OFFER_WRITE_UNCONFIRMED');
      const audit=await appendSuperAdminAudit(base44,user,{action:'change_plan',organizationId:org.id,organizationName:org.name,correlationId:body.correlation_id,metadata:{operation:'OFFER_ASSIGNMENT_PENDING_CERTIFICATION',plan_id:body.plan_id,revision:OFFER_REVISION,policy_id:policy.id,commercialEnabled:false}});
      if(!audit?.id)return jsonError('Auditoría no confirmada',503);
      return Response.json({success:true,commercial_offer:offer,organization_id:org.id});
    }

    if (action === 'adminSetEntitlement') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const organizationId = clean(body.organization_id, 160);
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404, 'ORGANIZATION_NOT_FOUND');
      if (inspectControlledPilotConfiguration(organization).enabled) {
        return jsonError('El superadmin no puede mutar una organizacion en piloto controlado', 409, 'CONTROLLED_PILOT_ADMIN_MUTATION_DISABLED');
      }
      const packageId = normalizePackageId(body.package_id);
      if (!packageId) return jsonError('Paquete comercial invalido', 400, 'COMMERCIAL_PACKAGE_INVALID');
      const billingStatus = ['trial', 'active', 'past_due', 'suspended', 'cancelled'].includes(body.billing_status)
        ? body.billing_status : 'active';
      const billingInterval = ['monthly', 'annual', 'contract'].includes(body.billing_interval)
        ? body.billing_interval : (packageId === 'enterprise' ? 'contract' : 'monthly');
      const existing = await base44.asServiceRole.entities.EntitlementPolicy.filter({ organization_id: organizationId }, '-created_date', 20);
      const active = (existing || []).find(policy => !policy.effective_until) || existing?.[0] || null;
      if(active?.offer_plan_id&&active.package_id!==packageId)return jsonError('El contrato tiene un plan explícito; requiere migración certificada',409,'OFFER_MIGRATION_REQUIRED');
      const now = new Date().toISOString();
      const data = {
        organization_id: organizationId,
        package_id: packageId,
        billing_status: billingStatus,
        billing_interval: billingInterval,
        policy_version: '2026-09-c4',
        capabilities: Array.isArray(body.capabilities) ? body.capabilities : (active?.capabilities || []),
        limits: body.limits && typeof body.limits === 'object' ? body.limits : (active?.limits || {}),
        overrides: body.overrides && typeof body.overrides === 'object' ? body.overrides : (active?.overrides || {}),
        effective_from: active?.effective_from || now,
        source: ['contract', 'migration', 'admin', 'pilot'].includes(body.source) ? body.source : 'admin',
        notes: clean(body.notes, 1000) || active?.notes || '',
        license_status: ['pending', 'active', 'grace', 'suspended', 'revoked', 'expired'].includes(body.license_status) ? body.license_status : (active?.license_status || 'pending'),
        activated_at: active?.activated_at || null,
        activation_method: active?.activation_method || null,
        current_period_start: body.current_period_start || active?.current_period_start || null,
        current_period_end: body.current_period_end || active?.current_period_end || null,
        renewal_at: body.renewal_at || active?.renewal_at || null,
        grace_until: body.grace_until || active?.grace_until || null,
        cancel_at_period_end: body.cancel_at_period_end === true,
        billing_provider: clean(body.billing_provider, 120) || active?.billing_provider || '',
      };
      const policy = active
        ? await base44.asServiceRole.entities.EntitlementPolicy.update(active.id, data)
        : await base44.asServiceRole.entities.EntitlementPolicy.create(data);
      await appendSuperAdminAudit(base44, user, {
        action: 'update_org',
        organizationId: organization.id,
        organizationName: organization.name,
        correlationId: body.correlation_id,
        metadata: { operation: 'ENTITLEMENT_POLICY_SET', package_id: packageId, billing_status: billingStatus, billing_interval: billingInterval },
      });
      return Response.json({ success: true, policy, entitlement: await resolveEffectiveEntitlement(base44, organization) });
    }

    if (action === 'adminSetCommercialLifecycle') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const organizationId = clean(body.organization_id, 160);
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404, 'ORGANIZATION_NOT_FOUND');
      if (inspectControlledPilotConfiguration(organization).enabled) return jsonError('El superadmin no puede mutar una organizacion en piloto controlado', 409, 'CONTROLLED_PILOT_ADMIN_MUTATION_DISABLED');
      const policies = await base44.asServiceRole.entities.EntitlementPolicy.filter({ organization_id: organizationId }, '-created_date', 20);
      const active = (policies || []).find(policy => !policy.effective_until) || policies?.[0] || null;
      if (!active) return jsonError('Primero configure el paquete comercial', 409, 'ENTITLEMENT_REQUIRED');
      const billingStatus = ['trial','active','past_due','suspended','cancelled'].includes(body.billing_status) ? body.billing_status : active.billing_status;
      const licenseStatus = ['pending','active','grace','suspended','revoked','expired'].includes(body.license_status) ? body.license_status : active.license_status;
      const updates = {
        billing_status: billingStatus,
        license_status: licenseStatus,
        current_period_start: body.current_period_start || active.current_period_start || null,
        current_period_end: body.current_period_end || active.current_period_end || null,
        renewal_at: body.renewal_at || active.renewal_at || null,
        grace_until: body.grace_until || active.grace_until || null,
        cancel_at_period_end: body.cancel_at_period_end === true,
        policy_version: '2026-09-c4',
        last_billing_event_at: new Date().toISOString(),
      };
      const policy = await base44.asServiceRole.entities.EntitlementPolicy.update(active.id, updates);
      await appendSuperAdminAudit(base44, user, { action: 'update_org', organizationId: organization.id, organizationName: organization.name, correlationId: body.correlation_id, metadata: { operation: 'COMMERCIAL_LIFECYCLE_SET', billing_status: billingStatus, license_status: licenseStatus, cancel_at_period_end: updates.cancel_at_period_end } });
      return Response.json({ success: true, policy, entitlement: await resolveEffectiveEntitlement(base44, organization) });
    }

    if (action === 'adminActivateLicense') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const organizationId = clean(body.organization_id, 160);
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404, 'ORGANIZATION_NOT_FOUND');
      if (inspectControlledPilotConfiguration(organization).enabled) return jsonError('El superadmin no puede mutar una organizacion en piloto controlado', 409, 'CONTROLLED_PILOT_ADMIN_MUTATION_DISABLED');
      const policies = await base44.asServiceRole.entities.EntitlementPolicy.filter({ organization_id: organizationId }, '-created_date', 20);
      const active = (policies || []).find(policy => !policy.effective_until) || policies?.[0] || null;
      if (!active) return jsonError('Primero configure el paquete comercial', 409, 'ENTITLEMENT_REQUIRED');
      const now = new Date().toISOString();
      const policy = await base44.asServiceRole.entities.EntitlementPolicy.update(active.id, {
        license_status: 'active', activated_at: active.activated_at || now,
        activation_method: ['admin','invite','contract','migration','pilot'].includes(body.activation_method) ? body.activation_method : 'admin',
        policy_version: '2026-09-c4',
      });
      await appendSuperAdminAudit(base44, user, { action: 'update_org', organizationId: organization.id, organizationName: organization.name, correlationId: body.correlation_id, metadata: { operation: 'LICENSE_ACTIVATED', package_id: active.package_id } });
      return Response.json({ success: true, policy, entitlement: await resolveEffectiveEntitlement(base44, organization) });
    }

    if (action === 'adminUpdateOrganization') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      const organizationId = clean(body.organization_id, 160);
      const [organization] = await base44.asServiceRole.entities.Organization.filter({ id: organizationId }, '-created_date', 1);
      if (!organization) return jsonError('Organizacion no encontrada', 404);
      if (inspectControlledPilotConfiguration(organization).enabled) {
        return jsonError('El superadmin no puede mutar una organizacion en piloto controlado', 409, 'CONTROLLED_PILOT_ADMIN_MUTATION_DISABLED');
      }
      const updates = pick(body.changes, ADMIN_ORG_UPDATE_FIELDS);
      if (Object.keys(updates).length === 0) return jsonError('No hay cambios permitidos', 400);
      const updated = await base44.asServiceRole.entities.Organization.update(organization.id, updates);
      const auditAction = updates.status === 'active'
        ? 'activate_org'
        : updates.status === 'suspended'
          ? 'deactivate_org'
          : Object.hasOwn(updates, 'plan')
            ? 'change_plan'
            : 'update_org';
      try {
        await appendSuperAdminAudit(base44, user, {
          action: auditAction,
          organizationId: organization.id,
          organizationName: organization.name,
          correlationId: body.correlation_id,
          context: clean(body.audit_context, 2000),
          metadata: { changed_fields: Object.keys(updates) },
        });
      } catch (error) {
        const rollback = Object.fromEntries(Object.keys(updates).map(field => [field, organization[field] ?? null]));
        await base44.asServiceRole.entities.Organization.update(organization.id, rollback);
        throw error;
      }
      return Response.json({ organization: sanitizeOrganization(updated) });
    }

    if (action === 'adminCreateOrganization') {
      if (!(await hasPlatformAuthority())) return jsonError('Superadmin requerido', 403, 'SUPERADMIN_REQUIRED');
      if (Deno.env.get("TRP_EXTERNAL_EFFECTS_MODE") !== "PRODUCTION") return jsonError("Creacion con invitacion externa deshabilitada",409,"EXTERNAL_EFFECTS_DISABLED");
      const input = body.organization || {};
      const adminEmail = clean(body.admin_email, 254).toLowerCase();
      const name = clean(input.name, 240);
      const country = clean(input.country, 120);
      const currency = clean(input.currency, 16).toUpperCase();
      const plan = ['basic', 'pro', 'premium'].includes(input.plan) ? input.plan : 'basic';
      if (!name || !country || !currency || !adminEmail) {
        return jsonError('Organizacion y email administrador son requeridos', 400);
      }
      const created = [];
      try {
        const correlationId = clean(body.correlation_id, 240) || crypto.randomUUID();
        const organization = await base44.asServiceRole.entities.Organization.create(canonicalOrganizationData({
          ...pick(input, ADMIN_ORG_UPDATE_FIELDS),
          name,
          country,
          currency,
          plan,
        }, correlationId));
        created.push({ entity: 'Organization', id: organization.id });
        const branch = await base44.asServiceRole.entities.Branch.create(canonicalPrimaryBranchData(organization.id));
        created.push({ entity: 'Branch', id: branch.id });
        const account = await base44.asServiceRole.entities.UserAccount.create(canonicalOwnerMembershipData({
          organizationId: organization.id, email: adminEmail, status: 'invited',
        }));
        created.push({ entity: 'UserAccount', id: account.id });
        await seedBaselineCategories(base44, organization.id, created);
        try { await base44.users.inviteUser(adminEmail, 'user'); }
        catch (error) { console.warn('[identityGateway] invite warning', error?.message); }
        await appendSuperAdminAudit(base44, user, {
          action: 'create_org',
          organizationId: organization.id,
          organizationName: organization.name,
          correlationId,
          metadata: { admin_email: adminEmail },
        });
        const finalized = await finalizeProvisioning(base44, {
          organization, branch, account, actor: user, principalClass: 'PLATFORM_ADMIN', correlationId,
        });
        return Response.json({
          organization: sanitizeOrganization(finalized.organization),
          account: sanitizeUserAccount(account),
          branch,
          readiness: finalized.readiness,
        }, { status: 201 });
      } catch (error) {
        await compensate(base44, created);
        throw error;
      }
    }

    return jsonError(`Accion de identidad desconocida: ${action}`, 400);
  } catch (error) {
    const diagnosticCode = error?.code || `IDENTITY_GATEWAY_${diagnosticStage}_FAILED`;
    console.error('[identityGateway]', {
      stage: diagnosticStage,
      code: diagnosticCode,
      message: error?.message || String(error),
    });
    const message = String(error?.message || '');
    if (/Rate limit exceeded:\s*entity_list\b/i.test(message)) {
      const retryAfter = Math.min(Math.max(Number(message.match(/Retry after\s+(\d+)s/i)?.[1]) || 60, 1), 120);
      return Response.json(
        { error: 'Demasiadas consultas. Espera un momento antes de reintentar.', code: 'ENTITY_LIST_RATE_LIMITED', retry_after_seconds: retryAfter },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } },
      );
    }
    return jsonError('No se pudo completar la operacion de identidad', 500, diagnosticCode);
  }
});