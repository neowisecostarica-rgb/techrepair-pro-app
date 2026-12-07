import {readPlatformCollection} from '@/api/platformCollectionRead';
import { TRP_PLANS, annualPrice } from '@/config/trpCommercialCatalog';
import { commercialCopy } from '@/config/trpCommercialCopy';
import AdConfiguration from '@/components/advertising/AdConfiguration';
import CommercialCatalogEditor from '@/components/superadmin/CommercialCatalogEditor';
import CommercialEntitlementsPanel from '@/components/superadmin/CommercialEntitlementsPanel';
import AdPlacementPreview from '@/components/advertising/AdPlacementPreview';
import { useI18n } from '@/i18n';
import { MENU_ITEMS } from '@/config/menuConfig';
import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Building2, Plus, Search, ShieldAlert, AlertCircle } from 'lucide-react';
import PlatformActivityMetrics from '@/components/superadmin/PlatformActivityMetrics';
import { useLocation, useNavigate } from 'react-router-dom';
import { getConsoleSection, consoleSectionUrl } from '@/components/superadmin/consoleNavigation';
import PageGuard from '../components/guards/PageGuard';
import { useAuthContext } from '../components/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import {
  adminCreateIdentityOrganization,
  adminUpdateIdentityOrganization,
  adminSetIdentityEntitlement,
  adminActivateIdentityLicense,
  adminSetIdentityCommercialLifecycle,
  getIdentityAdminOverview,
  startIdentityImpersonation,
} from '@/api/identity';
import TenantManageDialog from '@/components/superadmin/TenantManageDialog';
import AuditPanel from '@/components/superadmin/AuditPanel';
import CertificationPanel from '@/components/superadmin/CertificationPanel';
import CapabilityQaRegistry from '@/components/superadmin/CapabilityQaRegistry';
import PlanMatrixPanel from '@/components/superadmin/PlanMatrixPanel';
import OperationMatrixPanel from '@/components/superadmin/OperationMatrixPanel';
import PilotPanel from '@/components/superadmin/PilotPanel';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { UserCog, MoreHorizontal } from 'lucide-react';

// P1: COUNTRY-CURRENCY MAP (ISO codes normalizados)
const COUNTRY_CURRENCY_MAP = [
  { code: 'CR', name: 'Costa Rica', currency: 'CRC', flag: '🇨🇷' },
  { code: 'US', name: 'Estados Unidos', currency: 'USD', flag: '🇺🇸' },
  { code: 'PA', name: 'Panamá', currency: 'USD', flag: '🇵🇦' },
  { code: 'MX', name: 'México', currency: 'MXN', flag: '🇲🇽' },
  { code: 'GT', name: 'Guatemala', currency: 'GTQ', flag: '🇬🇹' },
  { code: 'SV', name: 'El Salvador', currency: 'USD', flag: '🇸🇻' },
  { code: 'HN', name: 'Honduras', currency: 'HNL', flag: '🇭🇳' },
  { code: 'NI', name: 'Nicaragua', currency: 'NIO', flag: '🇳🇮' },
];

// P1: CURRENCY LABELS (para display)
const CURRENCY_LABELS = {
  CRC: 'Colones (₡)',
  USD: 'Dólares ($)',
  MXN: 'Pesos (MX$)',
  GTQ: 'Quetzales (Q)',
  HNL: 'Lempiras (L)',
  NIO: 'Córdobas (C$)',
};

// P1: NORMALIZADORES DEFENSIVOS (soportar legacy sin romper)
const normalizeCountry = (input) => {
  if (!input) return input;
  // Si ya es ISO code
  if (COUNTRY_CURRENCY_MAP.some(c => c.code === input)) return input;
  // Mapeo legacy texto libre
  const legacyMap = {
    'Costa Rica': 'CR',
    'Estados Unidos': 'US',
    'Panamá': 'PA',
    'Panama': 'PA',
    'México': 'MX',
    'Mexico': 'MX',
    'Guatemala': 'GT',
    'El Salvador': 'SV',
    'Honduras': 'HN',
    'Nicaragua': 'NI',
  };
  return legacyMap[input] || input;
};

const normalizeCurrency = (input) => {
  if (!input) return input;
  // Si ya es ISO code
  if (['CRC', 'USD', 'MXN', 'GTQ', 'HNL', 'NIO'].includes(input)) return input;
  // Mapeo legacy texto libre
  const legacyMap = {
    'Colones': 'CRC',
    'colones': 'CRC',
    'Dólares': 'USD',
    'Dolares': 'USD',
    'dólares': 'USD',
    'dolares': 'USD',
    'Pesos': 'MXN',
    'pesos': 'MXN',
    'Quetzales': 'GTQ',
    'quetzales': 'GTQ',
    'Lempiras': 'HNL',
    'lempiras': 'HNL',
    'Córdobas': 'NIO',
    'córdobas': 'NIO',
  };
  return legacyMap[input] || input;
};

export default function Saas() {
  return (
    <PageGuard allowedRoles={['SUPER_ADMIN']}>
      <SaasContent />
    </PageGuard>
  );
}

function SaasContent() {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const location = useLocation();
  const consoleSection = getConsoleSection(location);
  const sectionItem = MENU_ITEMS.find(item => item.path === 'Saas' && item.hash === consoleSection);
  const sectionLabel = t(sectionItem?.i18nKey, sectionItem?.label || consoleSection);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll('[data-trp-scroll-root]').forEach(el => { el.scrollTop = 0; });
  }, [consoleSection]);
  const [user, setUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showSuspenderModal, setShowSuspenderModal] = useState(false);
  const [showChangePlanModal, setShowChangePlanModal] = useState(false);
  const [showActionConfirm, setShowActionConfirm] = useState(false);
  const [showLifecycleModal, setShowLifecycleModal] = useState(false);
  const [pendingAdminAction, setPendingAdminAction] = useState(null);
  const [selectedOrg, setSelectedOrg] = useState(null);
  const [suspendReason, setSuspenderReason] = useState('');
  const [newPlan, setNewPlan] = useState('');
  const [newPaquete, setNewPaquete] = useState('core');
  const [newBillingInterval, setNewBillingInterval] = useState('monthly');
  const [newBillingStatus, setNewBillingStatus] = useState('active');
  const [newLicenseStatus, setNewLicenseStatus] = useState('active');
  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [justCreadaOrgId, setJustCreadaOrgId] = useState(null);
  const [manageOrg, setManageOrg] = useState(null);
  const [manageInitialTab, setManageInitialTab] = useState('detalles');
  const [impersonating, setImpersonating] = useState(false);
  const [commercialBusy,setCommercialBusy]=useState(false);
  const commercialLock=useRef(false);

  // P1: Estado para selects del modal
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState('');

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // P0: Guard de idempotencia inmutable
  const isCreatingRef = useRef(false);

  const { user: authUser, isImpersonating: authIsImpersonating } = useAuthContext();

  useEffect(() => {
    if (authUser) {
      setUser(authUser);
    }
  }, [authUser]);

  // React Router's Link updates browser history without a guaranteed
  // native hashchange event. Derive the active panel from router location
  // so the sidebar and in-console navigation stay in sync.

  const showSection = (section) => consoleSection === section;

  const { data: adminOverview, isLoading: adminOverviewLoading, isFetching: adminOverviewFetching, isError: adminOverviewFailed, error: adminOverviewError, refetch: reloadAdminOverview } = useQuery({
    queryKey: ['identity', 'admin-overview', authUser?.id],
    queryFn: async () => {
      const result = await getIdentityAdminOverview();
      if (!Array.isArray(result?.organizations) || !Array.isArray(result?.accounts) || !Array.isArray(result?.auditLogs) || !result?.entitlements || typeof result.entitlements !== 'object') throw new Error('Respuesta administrativa incompleta');
      return result;
    },
    enabled: !!authUser?.id && !authIsImpersonating,
  });
  const organizations = adminOverview?.organizations || [];
  const allUserAccounts = adminOverview?.accounts || [];
  const auditLogs = adminOverview?.auditLogs || [];
  const entitlementsByOrg = adminOverview?.entitlements || {};
  const pilotLocked = org => adminOverview?.pilotByOrg?.[org?.id]?.enabled === true;

  const { data: allSucursales, isError: branchesQueryError, isPending: branchesQueryPending, refetch: retryBranchesQuery } = useQuery({
    queryKey: ['all-branches', authUser?.id],
    queryFn: () => readPlatformCollection((name,payload)=>base44.functions.invoke(name,payload), 'Branch'),
    enabled: !!authUser?.id && !authIsImpersonating,
    retry: false,
  });

  const { data: allOrders, isError: ordersQueryError, isPending: ordersQueryPending, refetch: retryOrdersQuery } = useQuery({
    queryKey: ['all-orders', authUser?.id],
    queryFn: () => readPlatformCollection((name,payload)=>base44.functions.invoke(name,payload), 'OrdenTrabajo'),
    enabled: !!authUser?.id && !authIsImpersonating,
    retry: false,
  });

  const { data: allGarantias, isError: warrantiesQueryError, isPending: warrantiesQueryPending, refetch: retryWarrantiesQuery } = useQuery({
    queryKey: ['all-garantias', authUser?.id],
    queryFn: () => readPlatformCollection((name,payload)=>base44.functions.invoke(name,payload), 'Garantia'),
    enabled: !!authUser?.id && !authIsImpersonating,
    retry: false,
  });

  const { data: partners, isError: partnersQueryError, isPending: partnersQueryPending, refetch: retryPartnersQuery } = useQuery({
    queryKey: ['partners', authUser?.id],
    queryFn: () => base44.entities.Partner.list(),
    enabled: !!authUser?.id && !authIsImpersonating,
  });

  // Secondary collection failures must never be interpreted as empty business data.
  const branchesVerified = Array.isArray(allSucursales) && !branchesQueryError && !branchesQueryPending;
  const ordersVerified = Array.isArray(allOrders) && !ordersQueryError && !ordersQueryPending;
  const warrantiesVerified = Array.isArray(allGarantias) && !warrantiesQueryError && !warrantiesQueryPending;
  const partnersVerified = Array.isArray(partners) && !partnersQueryError && !partnersQueryPending;
  const secondaryHealthVerified = branchesVerified && ordersVerified && warrantiesVerified;
  const missingSecondaryQueries = [
    !branchesVerified && 'Sucursales',
    !ordersVerified && 'Órdenes',
    !warrantiesVerified && 'Garantías',
    !partnersVerified && 'Partners',
  ].filter(Boolean);
  const retrySecondaryQueries = () => {
    if (!branchesVerified) retryBranchesQuery();
    if (!ordersVerified) retryOrdersQuery();
    if (!warrantiesVerified) retryWarrantiesQuery();
    if (!partnersVerified) retryPartnersQuery();
  };

  const toggleOrgStatusMutation = useMutation({
    mutationFn: async (/** @type {{orgId: string, newStatus: string, auditContext: string}} */ { orgId, newStatus, auditContext }) => {
      return await adminUpdateIdentityOrganization(orgId, { status: newStatus }, auditContext);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
    },
  });

  const handleSuspenderOrg = async () => {
    if (commercialLock.current || pilotLocked(selectedOrg)) return;
    if (!selectedOrg || !suspendReason.trim()) {
      toast({ variant: 'destructive', title: t('saas.reasonRequired','Motivo requerido'), description: t('saas.reasonRequiredDesc','Explica por qué se suspende la organización antes de continuar.') });
      return;
    }

    commercialLock.current=true; setCommercialBusy(true);
    try {
      await toggleOrgStatusMutation.mutateAsync({
        orgId: selectedOrg.id,
        newStatus: 'suspended',
        auditContext: `Suspensión administrativa: ${suspendReason.trim()}`
      });

      setShowSuspenderModal(false);
      setSuspenderReason('');
      setSelectedOrg(null);
    } catch (error) {
      console.error('Error suspendiendo org:', error);
      toast({ variant: 'destructive', title: t('saas.suspendError','No se pudo suspender la organización'), description: error?.message || t('saas.actionErrorDesc','Inténtalo nuevamente.') });
    } finally { commercialLock.current=false; setCommercialBusy(false); }
  };

  const requestReactivarOrg = async (organization) => {
    setPendingAdminAction({ type: 'reactivate', organization });
    setShowActionConfirm(true);
  };

  const handleChangePlan = async () => {
    if (commercialLock.current || pilotLocked(selectedOrg)) return;
    if (!selectedOrg || !newPaquete) {
      toast({ variant: 'destructive', title: t('saas.selectPackage','Selecciona un paquete'), description: t('saas.selectPackageDesc','Elige el paquete comercial antes de aplicar cambios.') });
      return;
    }
    
    commercialLock.current=true; setCommercialBusy(true);
    try {
      await adminSetIdentityEntitlement(selectedOrg.id, {
        package_id: newPaquete,
        billing_status: newBillingStatus,
        billing_interval: newBillingInterval,
        source: 'admin',
      });
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      setShowChangePlanModal(false);
      setNewPaquete('core');
      setNewBillingInterval('monthly');
      setNewBillingStatus('active');
      setSelectedOrg(null);
    } catch (error) {
      console.error('Error cambiando entitlement:', error);
      toast({ variant: 'destructive', title: t('saas.packageChangeError','No se pudo cambiar el paquete'), description: error?.message || t('saas.actionErrorDesc','Inténtalo nuevamente.') });
    } finally { commercialLock.current=false; setCommercialBusy(false); }
  };


  const handleCommercialLifecycle = async () => {
    if (!selectedOrg || commercialLock.current || pilotLocked(selectedOrg)) return;
    commercialLock.current=true; setCommercialBusy(true);
    try {
      await adminSetIdentityCommercialLifecycle(selectedOrg.id, { billing_status: newBillingStatus, license_status: newLicenseStatus, cancel_at_period_end: cancelAtPeriodEnd });
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      toast({ title: t('saas.lifecycleUpdated','Ciclo comercial actualizado'), description: t('saas.lifecycleUpdatedDesc','Facturación y licencia quedaron actualizadas sin alterar por sí solas el acceso operativo.') });
      setShowLifecycleModal(false); setSelectedOrg(null); setCancelAtPeriodEnd(false);
    } catch (error) { toast({ variant: 'destructive', title: t('saas.lifecycleError','No se pudo actualizar el ciclo comercial'), description: error?.message || t('saas.actionErrorDesc','Inténtalo nuevamente.') }); } finally { commercialLock.current=false; setCommercialBusy(false); }
  };

  const requestActivateLicense = async (organization) => {
    setPendingAdminAction({ type: 'activateLicense', organization });
    setShowActionConfirm(true);
  };


  const executePendingAdminAction = async () => {
    const action = pendingAdminAction;
    if (!action?.organization || commercialLock.current || pilotLocked(action.organization)) return;
    setShowActionConfirm(false);
    commercialLock.current=true; setCommercialBusy(true);
    try {
      if (action.type === 'reactivate') {
        await toggleOrgStatusMutation.mutateAsync({ orgId: action.organization.id, newStatus: 'active', auditContext: 'Reactivación administrativa confirmada' });
      } else if (action.type === 'activateLicense') {
        await adminActivateIdentityLicense(action.organization.id, 'admin');
        queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      }
    } catch (error) {
      console.error('Error en acción administrativa:', error);
      toast({ variant: 'destructive', title: action.type === 'reactivate' ? t('saas.reactivateError','No se pudo reactivar la organización') : t('saas.licenseActivateError','No se pudo activar la licencia'), description: error?.message || t('saas.actionErrorDesc','La operación no se completó. Inténtalo nuevamente.') });
    } finally {
      setPendingAdminAction(null);
      commercialLock.current=false; setCommercialBusy(false);
    }
  };

  const handleImpersonate = async (organization, destination = '/') => {
    if (impersonating || pilotLocked(organization)) return;
    setImpersonating(true);
    try {
      await startIdentityImpersonation(organization.id);
      toast({ title: t('saas.enteringContext','Entrando al contexto'), description: `${t('saas.enteringContextDesc','Operando como')} ${organization.name}. ${t('saas.enteringContextDesc2','Usa "Terminar soporte" para salir.')}` });
      // Reload so AuthContext re-fetches with impersonated identity
      setTimeout(() => { window.location.href = destination; }, 600);
    } catch (error) {
      setImpersonating(false);
      toast({ variant: 'destructive', title: t('saas.impersonateError','No se pudo entrar al contexto'), description: error?.message || t('saas.actionErrorDesc','Inténtalo nuevamente.') });
    }
  };

  const getOrgStats = (orgId) => {
    const users = allUserAccounts.filter(u => u.organization_id === orgId && u.status === 'active').length;
    const branches = branchesVerified ? allSucursales.filter(b => b.organization_id === orgId).length : null;

    return { users, branches };
  };

  // Health Checks (integridad de datos)
  const healthChecks = {
    orgsWithoutSucursales: branchesVerified ? organizations.filter(org =>
      org.status === 'active' && !allSucursales.some(b => b.organization_id === org.id)
    ).length : null,
    usersWithoutOrg: allUserAccounts.filter(u => !u.organization_id).length,
    otsWithoutCliente: ordersVerified ? allOrders.filter(ot => !ot.cliente_id).length : null,
    expiredActiveWarranties: warrantiesVerified ? allGarantias.filter(g =>
      g.estado === 'ACTIVA' && new Date(g.fecha_fin) < new Date()
    ).length : null,
  };

  const totalHealthIssues = secondaryHealthVerified ? Object.values(healthChecks).reduce((a, b) => a + b, 0) : null;

  const createOrgMutation = useMutation({
    mutationFn: (/** @type {Record<string, any>} */ data) => adminCreateIdentityOrganization(data.organization, data.admin_email),
    onSuccess: (result) => {
      const newOrg = result.organization;
      // P0: Resetear guard de idempotencia
      isCreatingRef.current = false;

      // P0: Auto-refresh de la lista de tenants
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });

      // P0: Highlight del tenant recién creado
      setJustCreadaOrgId(newOrg.id);
      setTimeout(() => setJustCreadaOrgId(null), 5000);

      // P0: Feedback visual
      toast({ title: t('saas.orgCreated','Organización creada'), description: `${newOrg.name} ${t('saas.orgCreatedDesc','quedó disponible en la plataforma.')}` });

      setShowModal(false);
      setCreating(false);
    },
    onError: (error) => {
      // P0: Resetear guard de idempotencia
      isCreatingRef.current = false;

      console.error('Error creando tenant:', error);
      toast({ variant: 'destructive', title: t('saas.orgCreateError','No se pudo crear la organización'), description: error.message || t('common.error','Ocurrió un error inesperado.') });
      setCreating(false);
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    // P0: Guard de idempotencia INMUTABLE - protección REAL contra duplicados
    if (isCreatingRef.current) {
      console.warn('⛔ Guard activo: creación ya en progreso, bloqueando ejecución duplicada');
      return;
    }

    // Activar guard ANTES de cualquier otra lógica
    isCreatingRef.current = true;
    setCreating(true);

    const formData = new FormData(e.target);

    createOrgMutation.mutate({
      organization: {
        name: formData.get('name'),
        legal_name: formData.get('legal_name'),
        country: selectedCountry, // P1: ISO code
        currency: selectedCurrency, // P1: ISO code
        plan: 'basic', // compatibilidad técnica; el paquete comercial se asigna después
        status: 'active',
        partner_id: formData.get('partner_id') || undefined,
      },
      admin_email: formData.get('admin_email'),
    });
  };

  // P1: Handler de cambio de país (autoselección de moneda)
  const handleCountryChange = (countryCode) => {
    setSelectedCountry(countryCode);
    const country = COUNTRY_CURRENCY_MAP.find(c => c.code === countryCode);
    if (country) {
      setSelectedCurrency(country.currency);
    }
  };

  const filteredOrgs = organizations.filter(org => {
    const matchesSearch = org.name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || org.status === statusFilter;
    const effectivePaquete = entitlementsByOrg[org.id]?.package_id || 'unknown';
    const matchesPlan = planFilter === 'all' || effectivePaquete === planFilter;
    return matchesSearch && matchesStatus && matchesPlan;
  });

  // Facturación package distribution. Legacy Organization.plan is compatibility only.
  const planDistribution = {
    core: organizations.filter(o => entitlementsByOrg[o.id]?.package_id === 'core').length,
    advanced: organizations.filter(o => entitlementsByOrg[o.id]?.package_id === 'advanced').length,
    enterprise: organizations.filter(o => entitlementsByOrg[o.id]?.package_id === 'enterprise').length,
    unknown: organizations.filter(o => !['core','advanced','enterprise'].includes(entitlementsByOrg[o.id]?.package_id)).length,
  };

  const totalActiveUsuarios = allUserAccounts.filter(u => {
    const org = organizations.find(o => o.id === u.organization_id);
    return u.status === 'active' && org?.status === 'active';
  }).length;

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-3"></div>
          <p className="text-slate-600">{t('residual.platformLoading','Cargando administración de plataforma...')}</p>
        </div>
      </div>
    );
  }

  if (!user.is_super_admin) {
    return (
      <div className="min-h-screen bg-[#f6f8fb] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('saas.restricted','Acceso restringido')}</h1>
          <p className="text-slate-600 mb-6">{t('saas.restrictedDesc','Este panel está reservado para la administración de plataforma.')}</p>
        </div>
      </div>
    );
  }

  // Fail closed on the authoritative platform overview: a failed identity
  // response must never masquerade as zero organizations/accounts.
  if (adminOverviewLoading || (!adminOverview && !adminOverviewFailed)) {
    return <div role="status" className="min-h-[50vh] flex items-center justify-center p-8 text-slate-600">Cargando información de la plataforma…</div>;
  }

  if (adminOverviewFailed || !adminOverview) {
    return (
      <div role="alert" className="max-w-xl mx-auto p-8 mt-12 bg-white border border-amber-200 rounded-xl space-y-4">
        <div className="flex items-center gap-2 text-amber-800 font-semibold"><AlertCircle className="w-5 h-5" /> No se pudo consultar la plataforma</div>
        <p className="text-sm text-slate-600">No es posible confirmar organizaciones, usuarios ni licencias en este momento. Los datos no se muestran como cero y las acciones administrativas quedan suspendidas hasta recuperar la consulta.</p>
        <p className="text-xs text-slate-500">{adminOverviewError?.message || 'Revisá la conexión y volvé a intentar.'}</p>
        <Button type="button" variant="outline" onClick={() => reloadAdminOverview()}>Reintentar consulta</Button>
      </div>
    );
  }

  return (
    <>
      <div id="overview" className="min-w-0 scroll-mt-6">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">TRP Command Center</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950">{consoleSection === 'overview' ? t('saas.executiveOverview','Resumen ejecutivo') : sectionLabel}</h1>
            {consoleSection === 'overview' && <p className="mt-1 text-sm text-slate-600">{t('saas.consoleSubtitle','Administración de organizaciones, operación comercial y estado de plataforma')}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => { reloadAdminOverview(); retryBranchesQuery(); retryOrdersQuery(); retryWarrantiesQuery(); retryPartnersQuery(); queryClient.invalidateQueries({queryKey:['super-admin-platform-activity']}); }}>{t('saas.refresh','Actualizar')}</Button>
            {['overview','organizations'].includes(consoleSection) && <Button onClick={() => setShowModal(true)} className="bg-teal-700 hover:bg-teal-800" disabled={authIsImpersonating}><Plus className="w-4 h-4 mr-2" />{t('saas.createOrg','Crear organización')}</Button>}
          </div>
        </div>

      {consoleSection === 'overview' && <div className="space-y-4">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            {label:t('saas.organizationsTotal','Organizaciones'),value:organizations.length,target:'organizations',Icon:Building2},
            {label:t('saas.activeOrgs','Organizaciones activas'),value:organizations.filter(o=>o.status==='active').length,target:'organizations',Icon:Building2},
            {label:t('residual.activeUsers','Usuarios activos'),value:totalActiveUsuarios,target:'users',Icon:UserCog},
            {label:t('saas.integrityAlerts','Alertas de integridad'),value:totalHealthIssues === null ? '—' : totalHealthIssues,target:'health',Icon:AlertCircle},
          ].map(({label,value,target,Icon})=><button key={label} type="button" onClick={()=>navigate(consoleSectionUrl(target))} className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"><Icon className="w-5 h-5 text-teal-700 mb-3"/><p className="text-xs font-medium text-slate-600">{label}</p><p className="mt-1 text-3xl font-semibold tabular-nums text-slate-950">{value}</p><p className="mt-2 text-xs text-teal-700">{t('saas.viewDetails','Ver detalle')} →</p></button>)}
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Card><CardHeader className="pb-3"><CardTitle className="text-base">{t('saas.organizationsTotal','Organizaciones')}</CardTitle></CardHeader><CardContent className="space-y-3">
            {[['active',t('saas.activePlural','Activas')],['suspended',t('saas.suspendedPlural','Suspendidas')],['other',t('saas.otherStatuses','Otros estados')]].map(([state,label])=>{const count=organizations.filter(o=>state==='other'?!['active','suspended'].includes(o.status):o.status===state).length;return <div key={state}><div className="flex justify-between text-sm mb-1"><span>{label}</span><span className="font-semibold tabular-nums">{count}</span></div><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-teal-600" style={{width:`${organizations.length?100*count/organizations.length:0}%`}} /></div></div>})}
          </CardContent></Card>
          <Card><CardHeader className="pb-3"><CardTitle className="text-base">{t('saas.currentPackages','Paquetes vigentes')}</CardTitle></CardHeader><CardContent className="space-y-3">
            {Object.entries(planDistribution).map(([key,count])=><div key={key} className="flex items-center justify-between border-b border-slate-100 pb-2"><span className="text-sm">{key==='core'?'Core':key==='advanced'?'Business':key==='enterprise'?'Enterprise':'—'}</span><span className="font-semibold tabular-nums">{count}</span></div>)}
            <Button variant="outline" size="sm" onClick={()=>navigate(consoleSectionUrl('commercial'))}>{t('saas.navCommercial','Comercial y planes')}</Button>
          </CardContent></Card>
        </div>
      </div>}
      {!authIsImpersonating && ['overview','activity'].includes(consoleSection) && <PlatformActivityMetrics organizations={organizations} compact={consoleSection==='overview'} />}

      {/* System Health */}
      {missingSecondaryQueries.length > 0 && (
        <Card role="alert" className="border border-amber-300 bg-amber-50">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-amber-900">Indicadores secundarios sin verificar</p>
              <p className="text-sm text-amber-800">Pendiente de cargar: {missingSecondaryQueries.join(', ')}. Las cifras de integridad o preparación que dependen de estas consultas no se consideran completas.</p>
            </div>
            <Button variant="outline" onClick={retrySecondaryQueries}>Reintentar consultas</Button>
          </CardContent>
        </Card>
      )}
      {(showSection('health') || (consoleSection === 'overview' && totalHealthIssues > 0)) && (
        <Card className="border border-slate-200 shadow-sm border-l-4 border-l-amber-500">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              {t('saas.healthTitle','Estado de plataforma — alertas de integridad')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {totalHealthIssues === null && <p role="status" className="text-sm text-slate-600">{t('saas.healthUnverified','Integridad pendiente de verificar.')}</p>}
              {totalHealthIssues === 0 && <p role="status" className="text-sm text-slate-600">{t('saas.healthEmpty','Sin alertas en las consultas disponibles.')}</p>}
              {healthChecks.orgsWithoutSucursales > 0 && (
                <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
                  <span className="text-sm text-slate-700">{t('saas.orgsWithoutBranches','Organizaciones sin sucursales')}</span>
                  <Badge className="bg-amber-200 text-amber-800 border-0">{healthChecks.orgsWithoutSucursales}</Badge>
                </div>
              )}
              {healthChecks.orgsWithoutSucursales > 0 && organizations.filter(org=>org.status==='active' && !allSucursales.some(b=>b.organization_id===org.id)).map(org=><div key={org.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"><span className="text-sm break-all">{org.name}</span><Button variant="outline" size="sm" onClick={()=>{setManageInitialTab('sucursales');setManageOrg(org)}}>{t('residual.branches','Sucursales')}</Button></div>)}
              {healthChecks.usersWithoutOrg > 0 && (
                <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
                  <span className="text-sm text-slate-700">{t('saas.usersWithoutOrg','Cuentas de usuario sin organización')}</span>
                  <Badge className="bg-amber-200 text-amber-800 border-0">{healthChecks.usersWithoutOrg}</Badge>
                </div>
              )}
              {healthChecks.otsWithoutCliente > 0 && (
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-700">{t('saas.otsWithoutClient','Órdenes de trabajo sin cliente')}</span>
                  <Badge className="bg-slate-200 text-slate-800 border-0">{healthChecks.otsWithoutCliente}</Badge>
                </div>
              )}
              {healthChecks.expiredActiveWarranties > 0 && (
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-700">{t('closure.expiredWarrantiesActive','Garantías vencidas todavía activas')}</span>
                  <Badge className="bg-slate-200 text-slate-800 border-0">{healthChecks.expiredActiveWarranties}</Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {showSection('audit') && <AuditPanel logs={auditLogs}/> }

      {showSection('organizations') && <>
      {/* Filters & Search */}
      <Card className="border border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <Input
                placeholder={t('saas.searchOrg','Buscar organización...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-slate-200 rounded-md"
            >
              <option value="all">{t('saas.allStatuses','Todos los estados')}</option>
              <option value="active">{t('saas.activeF','Activas')}</option>
              <option value="suspended">{t('saas.suspendedF','Suspendidas')}</option>
            </select>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-4 py-2 border border-slate-200 rounded-md"
            >
              <option value="all">{t('saas.allPackages','Todos los paquetes')}</option>
              <option value="core">{t('saas.core','Core')}</option>
              <option value="advanced">{t('saas.business','Business')}</option>
              <option value="enterprise">{t('saas.enterprise','Enterprise')}</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Tenant Management Table */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">{t('saas.orgManagement','Gestión de organizaciones')} ({filteredOrgs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredOrgs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">{t('saas.colOrg','Organización')}</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">{t('saas.colPackage','Paquete')}</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">{t('saas.colBilling','Facturación')}</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">{t('saas.colLicense','Licencia')}</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">{t('saas.colAccess','Acceso operativo')}</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">{t('saas.colReadiness','Preparación')}</th>
                    <th className="hidden xl:table-cell text-left p-3 text-xs font-semibold text-slate-600">Creada</th>
                    <th className="hidden 2xl:table-cell text-left p-3 text-xs font-semibold text-slate-600">{t('residual.users','Usuarios')}</th>
                    <th className="hidden 2xl:table-cell text-left p-3 text-xs font-semibold text-slate-600">{t('residual.branches','Sucursales')}</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrgs.map((org) => {
                    const stats = getOrgStats(org.id);
                    const isNewlyCreada = justCreadaOrgId === org.id;

                    // P1: Datos derivados para mejorar display
                    const normalizedCurrency = normalizeCurrency(org.currency);
                    const entitlement = entitlementsByOrg[org.id];
                    const packageName = entitlement?.package_id || '—';
                    const entitlementSource = entitlement?.source || 'legacy_fallback';
                    const billingStatus = entitlement?.billing_status || '—';
                    const billingInterval = entitlement?.billing_interval || '—';
                    const licenseStatus = entitlement?.license_status || '—';
                    const renewalAt = entitlement?.renewal_at || entitlement?.current_period_end || null;
                    const partner = partnersVerified ? partners.find(p => p.id === org.partner_id) : null;
                    const provisioningReady = org.provisioning_status === 'READY';
                    const hasPrimaryBranch = branchesVerified && stats.branches > 0;
                    const hasAdmin = allUserAccounts.some(a => a.organization_id === org.id && a.role === 'ORG_ADMIN' && a.status === 'active');
                    const commercialReady = entitlementSource === 'legacy_compatibility' || Boolean(entitlement?.package_id);
                    const licenseReady = licenseStatus === 'active';
                    const operationalReady = org.status === 'active';
                    const readinessSteps = [provisioningReady, hasPrimaryBranch, hasAdmin, commercialReady, licenseReady, operationalReady];
                    const readinessCount = readinessSteps.filter(Boolean).length;
                    const tenantReady = branchesVerified && readinessCount === readinessSteps.length;

                    return (
                      <tr
                        key={org.id}
                        className={`border-t hover:bg-slate-50 transition-all duration-500 ${
                          isNewlyCreada ? 'bg-green-100 animate-pulse' : ''
                        }`}
                      >
                        <td className="p-3">
                          <p className="font-semibold text-slate-900">{org.name}</p>
                          {org.legal_name && <p className="text-xs text-slate-500">{org.legal_name}</p>}
                          {partner && (
                            <p className="text-xs text-purple-600 mt-1">🤝 Partner: {partner.name}</p>
                          )}
                        </td>
                        <td className="p-3">
                          <Badge className="bg-teal-50 text-teal-800 border border-teal-200 uppercase text-xs">
                            {packageName === 'advanced' ? 'business' : packageName}
                          </Badge>
                          <p className="text-xs text-slate-500 mt-1">{entitlementSource === 'legacy_compatibility' ? t('saas.legacyCompat','Compatibilidad legacy') : t('saas.trpCommercialPolicy','Política comercial TRP')}</p>
                        </td>
                        <td className="p-3">
                          <Badge className={billingStatus === 'active' ? 'bg-teal-50 text-teal-800 border border-teal-200' : billingStatus === 'trial' ? 'bg-slate-100 text-slate-700 border border-slate-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}>
                            {billingStatus}
                          </Badge>
                          <p className="text-xs text-slate-500 mt-1">{billingInterval}</p>
                        </td>
                        <td className="p-3">
                          <Badge className={licenseStatus === 'active' ? 'bg-teal-50 text-teal-800 border border-teal-200' : licenseStatus === 'pending' ? 'bg-slate-100 text-slate-700 border border-slate-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}>
                            {licenseStatus}
                          </Badge>
                          <p className="text-xs text-slate-500 mt-1">{renewalAt ? `${t('saas.renewsPrefix','Renueva')} ${new Date(renewalAt).toLocaleDateString('es-ES')}` : t('saas.managedRenewal','Renovación administrada')}</p>
                        </td>
                        <td className="p-3">
                          <Badge className={org.status === 'active'
                            ? 'bg-teal-50 text-teal-800 border border-teal-200'
                            : 'bg-red-50 text-red-700 border border-red-200'}>
                            {org.status === 'active' ? t('saas.statusActive','Activa') : org.status === 'suspended' ? t('saas.statusSuspended','Suspendida') : org.status}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <Badge className={tenantReady ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}>
                            {!branchesVerified ? 'Sin verificar' : tenantReady ? t('saas.ready','Lista') : `${readinessCount}/6`}
                          </Badge>
                          {!tenantReady && branchesVerified && <p className="mt-1 max-w-[180px] text-[11px] leading-4 text-slate-500">{!provisioningReady ? t('saas.initialConfigPending','Configuración inicial pendiente') : !hasPrimaryBranch ? t('saas.missingBranch','Falta sucursal') : !hasAdmin ? t('saas.missingAdmin','Falta administrador principal') : !commercialReady ? t('saas.missingPackage','Falta paquete') : !licenseReady ? t('saas.licensePending','Licencia pendiente') : t('saas.accessSuspended','Acceso suspendido')}</p>}
                        </td>
                        <td className="hidden xl:table-cell p-3 text-xs text-slate-600">
                          {org.created_date ? new Date(org.created_date).toLocaleDateString(locale) : '—'}
                        </td>
                        <td className="hidden 2xl:table-cell p-3 text-sm text-slate-700">{stats.users}</td>
                        <td className="hidden 2xl:table-cell p-3 text-sm text-slate-700">{stats.branches === null ? '—' : stats.branches}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleImpersonate(org)}
                              disabled={authIsImpersonating || impersonating || org.status !== 'active' || adminOverview?.pilotByOrg?.[org.id]?.enabled === true}
                              className="text-xs bg-slate-800 hover:bg-slate-900"
                              title={org.status !== 'active' ? t('saas.orgMustBeActive','La organización debe estar activa') : t('saas.enterOrgContext','Entrar al contexto de la organización')}
                            >
                              <UserCog className="w-3.5 h-3.5 mr-1" />
                              {t('saas.enter','Entrar')}
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button size="sm" variant="outline" className="text-xs px-2" disabled={authIsImpersonating}>
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => { setManageInitialTab('detalles'); setManageOrg(org); }}>
                                  <Building2 className="w-4 h-4 mr-2" />Gestionar tenant
                                </DropdownMenuItem>
                                <DropdownMenuItem disabled={pilotLocked(org)||commercialBusy} onClick={() => {
                                  setSelectedOrg(org);
                                  setNewPaquete(entitlementsByOrg[org.id]?.package_id || 'core');
                                  setNewBillingInterval(entitlementsByOrg[org.id]?.billing_interval || 'monthly');
                                  setNewBillingStatus(entitlementsByOrg[org.id]?.billing_status || 'active');
                                  setShowChangePlanModal(true);
                                }}>
                                  Plan y facturación
                                </DropdownMenuItem>
                                {entitlementSource === 'explicit_policy' && (
                                  <DropdownMenuItem disabled={pilotLocked(org)||commercialBusy} onClick={() => { setSelectedOrg(org); setNewBillingStatus(billingStatus); setNewLicenseStatus(licenseStatus); setCancelAtPeriodEnd(Boolean(entitlement?.cancel_at_period_end)); setShowLifecycleModal(true); }}>
                                    Ciclo comercial
                                  </DropdownMenuItem>
                                )}
                                {licenseStatus !== 'active' && entitlementSource === 'explicit_policy' && (
                                  <DropdownMenuItem disabled={pilotLocked(org)||commercialBusy} onClick={() => requestActivateLicense(org)}>
                                    Activar licencia
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator />
                                {org.status === 'active' ? (
                                  <DropdownMenuItem disabled={pilotLocked(org)||commercialBusy} className="text-red-600" onClick={() => { setSelectedOrg(org); setShowSuspenderModal(true); }}>
                                    Suspender
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem disabled={pilotLocked(org)||commercialBusy} className="text-green-600" onClick={() => requestReactivarOrg(org)}>
                                    Reactivar
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No se encontraron organizaciones</p>
            </div>
          )}
        </CardContent>
      </Card>



      </>}

      {consoleSection === 'users' && <Card><CardHeader><CardTitle className="text-base">{t('saas.usersByOrg','Usuarios por organización')}</CardTitle></CardHeader><CardContent className="space-y-2">
        {organizations.length===0 && <p role="status" className="text-sm text-slate-600">{t('saas.noRecords','Sin registros en la consulta')}</p>}
        {organizations.map(org=><div key={org.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"><div className="min-w-0"><p className="font-medium break-all">{org.name}</p><p className="text-sm text-slate-600">{allUserAccounts.filter(account=>account.organization_id===org.id).length} · {t('residual.users','Usuarios')}</p></div><Button variant="outline" size="sm" onClick={()=>{setManageInitialTab('usuarios');setManageOrg(org)}}>{t('saas.manageUsers','Administrar usuarios')}</Button></div>)}
      </CardContent></Card>}

      {consoleSection === 'certification' && <div className="space-y-4"><CapabilityQaRegistry key={authUser?.id} userId={authUser?.id}/><CertificationPanel/></div>}
      {consoleSection === 'pilot' && <PilotPanel organizations={organizations} pilotByOrg={adminOverview?.pilotByOrg}/>}

      {consoleSection === 'advertising' && <div className="space-y-4"><AdConfiguration organizations={organizations} userId={user?.id}/><AdPlacementPreview/></div>}
      {consoleSection === 'commercial' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950">{t('saas.commercial','Comercial y planes')}</h2>
            <p className="text-sm text-slate-600 mt-1">{t('saas.commercialOfferDesc','Oferta comercial de TRP. La configuración contractual de cada organización se administra desde esta consola.')}</p>
          </div>
          <p className="text-sm text-slate-600">{(commercialCopy[locale] || commercialCopy.es).note} Catálogo de referencia, separado de las licencias vigentes.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {TRP_PLANS.map((plan,i) => (
              <Card key={plan.id} className="border border-slate-200 shadow-sm bg-white">
                <CardHeader><CardTitle className="text-lg">TRP {plan.name}</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-semibold text-slate-950">{plan.startingAt ? 'Desde ' : ''}₡{plan.crc.toLocaleString('es-CR')} /mes</div>
                  <p className="text-sm text-slate-600">US${plan.usd} /mes · ₡{annualPrice(plan,'crc').toLocaleString('es-CR')} /año</p>
                  <p className="mt-3 text-sm font-medium">{plan.users} usuarios · {plan.branches} sucursales</p>
                  <p className="text-xs text-slate-600">{plan.newOrdersMonthly === null ? (commercialCopy[locale] || commercialCopy.es).unlimited : plan.newOrdersMonthly+' '+(commercialCopy[locale] || commercialCopy.es).orders}</p>
                  <p className="mt-2 text-xs text-slate-600">{plan.adsEligible ? (commercialCopy[locale] || commercialCopy.es).ads : (commercialCopy[locale] || commercialCopy.es).noads}</p>
                  <p className="mt-3 text-sm">{(commercialCopy[locale] || commercialCopy.es).descs[i]}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="border border-slate-200 shadow-sm bg-white">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">Unidad comercial: organización</p>
                <p className="text-sm text-slate-600 mt-1">Los usuarios no son el medidor primario. El alcance se controla por paquete y capacidades habilitadas para cada organización.</p>
              </div>
              <Button variant="outline" onClick={() => navigate(consoleSectionUrl('organizations'))}>Administrar paquetes</Button>
            </CardContent>
          </Card>
          <PlanMatrixPanel/>
          <OperationMatrixPanel/>
          <CommercialEntitlementsPanel key={authUser?.id} userId={authUser?.id} refreshing={adminOverviewFetching} impersonating={authIsImpersonating} pilotByOrg={adminOverview?.pilotByOrg} organizations={organizations} entitlements={entitlementsByOrg} accounts={allUserAccounts} onRefresh={reloadAdminOverview} onManage={org=>{setManageInitialTab('detalles');setManageOrg(org)}}/>
          <CommercialCatalogEditor key={user?.id} userId={user?.id}/>
        </div>
      )}


      <Dialog open={showLifecycleModal} onOpenChange={setShowLifecycleModal}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('saas.lifecycle','Ciclo comercial y licencia')}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-sm text-slate-600">Organización</p><p className="font-semibold">{selectedOrg?.name}</p></div>
            <div><Label>{t('saas.billingStatus','Estado de facturación')}</Label><select value={newBillingStatus} onChange={e=>setNewBillingStatus(e.target.value)} className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"><option value="trial">{t('closure.trial','Prueba')}</option><option value="active">Activa</option><option value="past_due">{t('closure.pendingPayment','Pago pendiente')}</option><option value="suspended">Suspendida</option><option value="cancelled">Cancelada</option></select></div>
            <div><Label>{t('saas.licenseStatus','Estado de licencia')}</Label><select value={newLicenseStatus} onChange={e=>setNewLicenseStatus(e.target.value)} className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"><option value="pending">Pendiente</option><option value="active">Activa</option><option value="grace">Gracia</option><option value="suspended">Suspendida</option><option value="revoked">Revocada</option><option value="expired">Vencida</option></select></div>
            <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm"><input type="checkbox" checked={cancelAtPeriodEnd} onChange={e=>setCancelAtPeriodEnd(e.target.checked)} className="mt-1"/><span><strong>{t('closure.cancelPeriodEnd','Cancelar al final del período')}</strong><span className="mt-1 block text-xs text-slate-500">{t('closure.cancelPeriodHelp','Registra la intención comercial. No suspende por sí sola el acceso operativo de la organización.')}</span></span></label>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Facturación, licencia y acceso operativo son estados distintos. Para bloquear el acceso usa Suspender organización.</div>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={()=>setShowLifecycleModal(false)}>{t('residual.cancel','Cancelar')}</Button><Button disabled={commercialBusy || pilotLocked(selectedOrg)} onClick={handleCommercialLifecycle} className="bg-teal-700 hover:bg-teal-800">{t('residual.saveCycle','Guardar ciclo')}</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Suspender Organization */}
      <Dialog open={showSuspenderModal} onOpenChange={setShowSuspenderModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-red-600">{t('saas.suspendOrg','Suspender organización')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">
                <strong>Atención:</strong> Suspender esta organización bloqueará inmediatamente el acceso de todos sus usuarios.
              </p>
            </div>
            {selectedOrg && (
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">Organización:</p>
                <p className="font-semibold text-slate-900">{selectedOrg.name}</p>
              </div>
            )}
            <div>
              <Label htmlFor="suspend-reason">Motivo de suspensión (requerido)</Label>
              <Input
                id="suspend-reason"
                value={suspendReason}
                onChange={(e) => setSuspenderReason(e.target.value)}
                placeholder="Ej.: decisión administrativa, incumplimiento contractual..."
                className="mt-1"
              />
            </div>
            <div className="flex gap-3 justify-end pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowSuspenderModal(false);
                  setSuspenderReason('');
                  setSelectedOrg(null);
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSuspenderOrg}
                className="bg-red-600 hover:bg-red-700"
                disabled={commercialBusy || pilotLocked(selectedOrg) || !suspendReason.trim()}
              >
                Confirmar suspensión
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showActionConfirm} onOpenChange={(open) => { setShowActionConfirm(open); if (!open) setPendingAdminAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pendingAdminAction?.type === 'reactivate' ? 'Reactivar organización' : 'Activar licencia TRP'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {pendingAdminAction?.type === 'reactivate'
                ? `La organización ${pendingAdminAction?.organization?.name || ''} recuperará su estado activo.`
                : `La licencia de ${pendingAdminAction?.organization?.name || ''} quedará activa según su configuración comercial.`}
            </p>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Revisa la organización antes de confirmar. Esta acción afecta su estado administrativo.</div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => { setShowActionConfirm(false); setPendingAdminAction(null); }}>{t('residual.cancel','Cancelar')}</Button>
              <Button disabled={commercialBusy || pilotLocked(pendingAdminAction?.organization)} onClick={executePendingAdminAction} className="bg-teal-700 hover:bg-teal-800">Confirmar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Plan y facturación */}
      <Dialog open={showChangePlanModal} onOpenChange={setShowChangePlanModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{t('saas.managePackage','Administrar paquete TRP')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {selectedOrg && (
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">Organización:</p>
                <p className="font-semibold text-slate-900">{selectedOrg.name}</p>
                <p className="text-xs text-slate-600 mt-1">Paquete actual: <span className="font-semibold">{entitlementsByOrg[selectedOrg.id]?.package_id === 'advanced' ? 'BUSINESS' : (entitlementsByOrg[selectedOrg.id]?.package_id?.toUpperCase() || 'CORE')}</span></p>
                <details className="mt-2 text-xs text-slate-500"><summary className="cursor-pointer hover:text-slate-700">Compatibilidad técnica</summary><p className="mt-1">Plan legacy: {selectedOrg.plan?.toUpperCase() || 'BASIC'} · se conserva únicamente para compatibilidad.</p></details>
              </div>
            )}
            <div>
              <Label htmlFor="new-plan">Paquete TRP</Label>
              <select
                id="new-plan"
                value={newPaquete}
                onChange={(e) => { setNewPaquete(e.target.value); if (e.target.value === 'enterprise') setNewBillingInterval('contract'); }}
                className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-md"
              >
                <option value="core">Core</option>
                <option value="advanced">Business</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <Label htmlFor="billing-interval">Facturación</Label>
              <select id="billing-interval" value={newBillingInterval} onChange={(e) => setNewBillingInterval(e.target.value)} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-md">
                <option value="monthly">Mensual</option>
                <option value="annual">Anual</option>
                <option value="contract">Contrato</option>
              </select>
            </div>
            <div>
              <Label htmlFor="billing-status">Estado de facturación</Label>
              <select id="billing-status" value={newBillingStatus} onChange={(e) => setNewBillingStatus(e.target.value)} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-md">
                <option value="trial">{t('closure.trial','Prueba')}</option><option value="active">{t('finalI18n.active','Activo')}</option><option value="past_due">{t('closure.pendingPayment','Pago pendiente')}</option><option value="suspended">{t('closure.suspended','Suspendido')}</option><option value="cancelled">{t('closure.cancelled','Cancelado')}</option>
              </select>
              <p className="text-xs text-slate-500 mt-1">Este estado comercial no cambia automáticamente el acceso operativo de la organización.</p>
            </div>
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900">
              Esta acción actualiza la configuración comercial de TRP. La compatibilidad histórica permanece aislada y no afecta esta decisión.
            </div>
            <div className="flex gap-3 justify-end pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowChangePlanModal(false);
                  setNewPaquete('core');
                  setNewBillingInterval('monthly');
                  setSelectedOrg(null);
                }}
              >
                Cancelar
              </Button>
              <Button
                disabled={commercialBusy || pilotLocked(selectedOrg)} onClick={handleChangePlan}
                className="bg-teal-700 hover:bg-teal-800"
              >
                Aplicar paquete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Crear organización */}
      <Dialog open={showModal} onOpenChange={(open) => {
        setShowModal(open);
        if (!open) {
          // Reset form state al cerrar
          setSelectedCountry('');
          setSelectedCurrency('');
        }
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">{t('saas.createOrg','Crear nueva organización')}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="name">Nombre Comercial *</Label>
                <Input id="name" name="name" required />
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="legal_name">Razón Social</Label>
                <Input id="legal_name" name="legal_name" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="country">País *</Label>
                <select
                  id="country"
                  value={selectedCountry}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white"
                >
                  <option value="">{t('closure.selectCountry','Seleccionar país')}</option>
                  {COUNTRY_CURRENCY_MAP.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="currency">Moneda *</Label>
                <select
                  id="currency"
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white"
                >
                  <option value="">{t('closure.selectCurrency','Seleccionar moneda')}</option>
                  {Object.keys(CURRENCY_LABELS).map(code => (
                    <option key={code} value={code}>
                      {CURRENCY_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-medium text-slate-900">Paquete comercial</p>
                <p className="text-xs text-slate-600 mt-1">La organización se crea con configuración técnica compatible. Después de crearla, asigna Core, Business o Enterprise desde “Administrar paquete”.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="partner_id">Partner (Opcional)</Label>
                <select
                  id="partner_id"
                  name="partner_id"
                  disabled={!partnersVerified}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md"
                >
                  <option value="">{partnersVerified ? 'Sin partner' : 'Partners no verificados'}</option>
                  {(partnersVerified ? partners : []).map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="admin_email">Correo del administrador *</Label>
                <Input id="admin_email" name="admin_email" type="email" required />
                <p className="text-xs text-slate-500">Este usuario recibirá una invitación y será asignado como administrador de la organización.</p>
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowModal(false);
                  setSelectedCountry('');
                  setSelectedCurrency('');
                        }}
                disabled={creating}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-slate-800 hover:bg-slate-900"
                disabled={creating || !selectedCountry || !selectedCurrency}
              >
                {creating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Creando organización...
                  </>
                ) : (
                  'Crear organización'
                )}
              </Button>
            </div>
            </form>
            </DialogContent>
            </Dialog>
      </div>
      </div>

      {manageOrg && <TenantManageDialog key={`${manageOrg.id}:${manageInitialTab}`} organization={manageOrg} initialTab={manageInitialTab} onClose={() => setManageOrg(null)} onEnterContext={()=>handleImpersonate(manageOrg, '/Settings')} contextBlocked={adminOverview?.pilotByOrg?.[manageOrg.id]?.enabled === true || impersonating} />}
    </>
  );
}