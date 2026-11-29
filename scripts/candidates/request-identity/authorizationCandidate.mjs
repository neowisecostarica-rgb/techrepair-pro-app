// Offline candidate. Never accept an identity snapshot from request JSON.
export function createRequestIdentityResolver(base44, user, resolveIdentitySnapshot, authorizeFromSnapshot) {
  let snapshotPromise;
  return async (options = {}) => {
    snapshotPromise ??= Promise.resolve().then(() => resolveIdentitySnapshot(base44, user));
    const identity = await snapshotPromise;
    if (!identity.ok) return identity;
    if (identity.user?.id !== user?.id) return {ok:false,status:403,error:'IDENTITY_MISMATCH'};
    // Allowlist inputs; no caller supplied identity, role or tenant authority.
    return authorizeFromSnapshot(base44, user, identity, {
      organizationHint: options.organizationHint ?? null,
      allowedRoles: options.allowedRoles ?? [],
      requireOrganization: options.requireOrganization !== false
    });
  };
}
