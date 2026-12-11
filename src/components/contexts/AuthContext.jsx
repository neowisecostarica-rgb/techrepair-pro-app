import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { endIdentityImpersonation, getIdentityContext, startIdentityImpersonation, switchIdentityOrganization } from '@/api/identity';
import { base44 } from '@/api/base44Client';
import { queryClientInstance } from '@/lib/query-client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userAccount, setUserAccount] = useState(null);
  const [status, setStatus] = useState('idle');
  const [errorCode, setErrorCode] = useState(null);
  const [multiOrgAccounts, setMultiOrgAccounts] = useState(null);
  const [identityStatus, setIdentityStatus] = useState(null);
  const [authorization, setAuthorization] = useState(null);
  const [entitlement,setEntitlement]=useState(null);
  const [authorizedOrganizations, setAuthorizedOrganizations] = useState([]);
  const hasInitializedRef = useRef(false);
  const isLoadingRef = useRef(false);
  // Invalidates late identity responses after a native user switch or explicit refresh.
  const authRequestVersionRef = useRef(0);
  const last429Timestamp = useRef(null);
  // Base44 rate-limit responses can require nearly one minute before retrying.
  const rateLimitCooldownMs = 60 * 1000;
  const lastSessionUserIdRef = useRef(null);

  const loadAuthData = async () => {
    if (isLoadingRef.current) return;
    if (last429Timestamp.current && Date.now() - last429Timestamp.current < rateLimitCooldownMs) return;

    const requestVersion = ++authRequestVersionRef.current;
    isLoadingRef.current = true;
    // Never expose a previous identity's authority while resolving the current session.
    setStatus('loading');
    setUser(null);
    setUserAccount(null);
    setAuthorization(null);
    setEntitlement(null);
    setAuthorizedOrganizations([]);
    setIdentityStatus(null);
    setMultiOrgAccounts(null);
    setErrorCode(null);
    try {
      const context = await getIdentityContext();
      if (requestVersion !== authRequestVersionRef.current) return;
      const contextUser = context.user;
      lastSessionUserIdRef.current = contextUser?.id || null;
      const account = contextUser?.is_super_admin && contextUser?.impersonating_org_id
        ? {
            user_id: contextUser.id,
            user_email: contextUser.email,
            organization_id: contextUser.impersonating_org_id,
            role: 'ORG_ADMIN',
            status: 'active',
            active: true,
          }
        : context.userAccount;

      setUser(contextUser || null);
      setUserAccount(account || null);
      setIdentityStatus(context.identityStatus || null);
      setAuthorization(context.authorization || null);
      setEntitlement(context.entitlement || null);
      setAuthorizedOrganizations(Array.isArray(context.organizations) ? context.organizations : []);
      setMultiOrgAccounts(context.identityStatus === 'MULTI_ORG_REQUIRED'
        ? context.memberships || []
        : null);
      last429Timestamp.current = null;
      setStatus('ready');
    } catch (error) {
      if (requestVersion !== authRequestVersionRef.current) return;
      console.error('AuthContext: identity gateway failed', error);
      const gatewayStatus = error?.response?.status || error?.status || null;
      if (gatewayStatus === 429) {
        setErrorCode(429);
        last429Timestamp.current = Date.now();
        setStatus('error');
      } else {
        // A gateway/runtime failure is not proof that the Base44 session is invalid.
        // Probe authentication only. Never derive tenant authorization client-side
        // or unlock protected pages without identityGateway authorization.
        try {
          const sessionUser = await base44.auth.me();
          if (requestVersion !== authRequestVersionRef.current) return;
          if (sessionUser?.id) {
            console.warn('AuthContext: Base44 session valid; identityGateway unavailable');
            setUser(sessionUser);
            setUserAccount(null);
            setAuthorization(null);
            setAuthorizedOrganizations([]);
            setIdentityStatus('IDENTITY_GATEWAY_UNAVAILABLE');
            setMultiOrgAccounts(null);
            setErrorCode('IDENTITY_GATEWAY_UNAVAILABLE');
            setStatus('error');
          } else {
            setErrorCode(gatewayStatus || 'AUTH_REQUIRED');
            setStatus('error');
          }
        } catch (sessionError) {
          if (requestVersion !== authRequestVersionRef.current) return;
          console.error('AuthContext: Base44 session probe failed', sessionError);
          setErrorCode(sessionError?.response?.status || sessionError?.status || gatewayStatus || 'AUTH_REQUIRED');
          setStatus('error');
        }
      }
    } finally {
      if (requestVersion === authRequestVersionRef.current) isLoadingRef.current = false;
    }
  };

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    loadAuthData();
  }, []);

  // Base44 puede cambiar el usuario efectivo mediante su impersonación nativa sin
  // desmontar esta SPA. Al recuperar foco/visibilidad comparamos la sesión real
  // con la identidad que TRP tiene cargada y reconstruimos autoridad si cambió.
  useEffect(() => {
    let disposed = false;
    let reconciling = false;

    const reconcileNativeSession = async () => {
      if (disposed || isLoadingRef.current || reconciling) return;
      reconciling = true;
      try {
        const sessionUser = await base44.auth.me();
        if (disposed) return;
        const sessionUserId = sessionUser?.id || null;
        if (sessionUserId !== lastSessionUserIdRef.current) {
          // A native Base44 identity switch must never inherit cached tenant data
          // from the previous effective user. Clear before rebuilding authority.
          queryClientInstance.clear();
          sessionStorage.removeItem('role_redirect_done');
          lastSessionUserIdRef.current = sessionUserId;
          isLoadingRef.current = false;
          last429Timestamp.current = null;
          await loadAuthData();
        }
      } catch (error) {
        // loadAuthData conserva la distinción entre sesión Base44 e identidad TRP.
        if (!disposed && lastSessionUserIdRef.current !== null) {
          queryClientInstance.clear();
          sessionStorage.removeItem('role_redirect_done');
          lastSessionUserIdRef.current = null;
          isLoadingRef.current = false;
          await loadAuthData();
        }
      } finally {
        reconciling = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') reconcileNativeSession();
    };
    // El SDK no expone un evento de cambio de auth. Base44 puede cambiar la
    // identidad efectiva desde su UI mientras esta pestaña sigue visible, así que
    // hacemos una reconciliación conservadora y de baja frecuencia solo en foreground.
    const reconciliationInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') reconcileNativeSession();
    }, 15000);

    window.addEventListener('focus', reconcileNativeSession);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      disposed = true;
      window.clearInterval(reconciliationInterval);
      window.removeEventListener('focus', reconcileNativeSession);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const refreshAuth = async () => {
    isLoadingRef.current = false;
    last429Timestamp.current = null;
    await loadAuthData();
  };

  const selectOrganization = async (account) => {
    await switchIdentityOrganization(account.organization_id);
    await refreshAuth();
  };

  const beginImpersonation = async (organizationId) => {
    queryClientInstance.clear();
    sessionStorage.removeItem('role_redirect_done');
    await startIdentityImpersonation(organizationId);
    isLoadingRef.current = false;
    last429Timestamp.current = null;
    await loadAuthData();
  };

  const finishImpersonation = async () => {
    queryClientInstance.clear();
    sessionStorage.removeItem('role_redirect_done');
    await endIdentityImpersonation();
    isLoadingRef.current = false;
    last429Timestamp.current = null;
    await loadAuthData();
  };

  const isImpersonating = Boolean(user?.is_super_admin && user?.impersonating_org_id);
  const effectiveOrgId = userAccount?.organization_id || user?.organization_id || null;
  const effectiveRole = user?.is_super_admin && !isImpersonating
    ? 'SUPER_ADMIN'
    : isImpersonating
      ? 'ORG_ADMIN'
      : userAccount?.role || null;
  const loading = status === 'idle' || status === 'loading';
  const capabilities = useMemo(() => (
    Array.isArray(authorization?.capabilities)
      ? authorization.capabilities
      : Array.isArray(userAccount?.capabilities)
        ? userAccount.capabilities
        : []
  ), [authorization, userAccount]);
  const authorizationReady = effectiveRole === 'SUPER_ADMIN'
    || Boolean(effectiveRole && (authorization?.preset_version || userAccount?.authorization_preset_version));
  const controlledPilotMode = authorization?.controlled_pilot_mode === true;
  const hasCapability = useMemo(
    () => (capability) => capabilities.includes(capability),
    [capabilities],
  );

  const value = useMemo(() => ({
    user,
    userAccount,
    effectiveRole,
    effectiveOrgId,
    isImpersonating,
    loading,
    status,
    errorCode,
    identityStatus,
    multiOrgAccounts,
    authorizedOrganizations,
    capabilities,
    authorizationScope: authorization?.scope || userAccount?.authorization_scope || null,
    authorizationPresetVersion: authorization?.preset_version || userAccount?.authorization_preset_version || null,
    authorizationReady,
    controlledPilotMode,
    entitlement,
    hasCapability,
    selectOrganization,
    beginImpersonation,
    finishImpersonation,
    refreshAuth,
    // UI retry must respect in-flight and rate-limit guards; explicit identity transitions use refreshAuth.
    reloadAuth: loadAuthData,
  }), [
    user,
    userAccount,
    effectiveRole,
    effectiveOrgId,
    isImpersonating,
    loading,
    status,
    errorCode,
    identityStatus,
    multiOrgAccounts,
    authorizedOrganizations,
    capabilities,
    authorization,
    authorizationReady,
    controlledPilotMode,
    entitlement,
    hasCapability,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuthContext debe usarse dentro de AuthProvider');
  return context;
}
