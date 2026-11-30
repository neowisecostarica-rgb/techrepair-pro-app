import { TRP_PLANS, annualPrice } from '@/config/trpCommercialCatalog';
import { commercialCopy } from '@/config/trpCommercialCopy';
import AdConfiguration from '@/components/advertising/AdConfiguration';
import CommercialCatalogEditor from '@/components/superadmin/CommercialCatalogEditor';
import AdPlacementPreview from '@/components/advertising/AdPlacementPreview';
import { useI18n } from '@/i18n';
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
import { CONSOLE_SECTIONS, getConsoleSection, consoleSectionUrl } from '@/components/superadmin/consoleNavigation';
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
  const { t } = useI18n();
  const { toast } = useToast();
  const location = useLocation();
  const consoleSection = getConsoleSection(location);
  const sectionLabel = t(`nav.${consoleSection}`, consoleSection);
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
  const [impersonating, setImpersonating] = useState(false);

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

  const { data: adminOverview, isLoading: adminOverviewLoading, isError: adminOverviewFailed, error: adminOverviewError, refetch: reloadAdminOverview } = useQuery({
    queryKey: ['identity', 'admin-overview'],
    queryFn: getIdentityAdminOverview,
    enabled: !authIsImpersonating,
  });
  const organizations = adminOverview?.organizations || [];
  const allUserAccounts = adminOverview?.accounts || [];
  const auditLogs = adminOverview?.auditLogs || [];
  const entitlementsByOrg = adminOverview?.entitlements || {};

  const { data: allSucursales, isError: branchesQueryError, isPending: branchesQueryPending, refetch: retryBranchesQuery } = useQuery({
    queryKey: ['all-branches'],
    queryFn: () => base44.entities.Branch.list(),
    enabled: !authIsImpersonating,
  });

  const { data: allOrders, isError: ordersQueryError, isPending: ordersQueryPending, refetch: retryOrdersQuery } = useQuery({
    queryKey: ['all-orders'],
    queryFn: () => base44.entities.OrdenTrabajo.list(),
    enabled: !authIsImpersonating,
  });

  const { data: allGarantias, isError: warrantiesQueryError, isPending: warrantiesQueryPending, refetch: retryWarrantiesQuery } = useQuery({
    queryKey: ['all-garantias'],
    queryFn: () => base44.entities.Garantia.list(),
    enabled: !authIsImpersonating,
  });

  const { data: partners, isError: partnersQueryError, isPending: partnersQueryPending, refetch: retryPartnersQuery } = useQuery({
    queryKey: ['partners'],
    queryFn: () => base44.entities.Partner.list(),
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
    if (!selectedOrg || !suspendReason.trim()) {
      toast({ variant: 'destructive', title: t('saas.reasonRequired','Motivo requerido'), description: t('saas.reasonRequiredDesc','Explica por qué se suspende la organización antes de continuar.') });
      return;
    }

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
    }
  };

  const requestReactivarOrg = async (organization) => {
    setPendingAdminAction({ type: 'reactivate', organization });
    setShowActionConfirm(true);
  };

  const handleChangePlan = async () => {
    if (!selectedOrg || !newPaquete) {
      toast({ variant: 'destructive', title: t('saas.selectPackage','Selecciona un paquete'), description: t('saas.selectPackageDesc','Elige el paquete comercial antes de aplicar cambios.') });
      return;
    }
    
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
    }
  };


  const handleCommercialLifecycle = async () => {
    if (!selectedOrg) return;
    try {
      await adminSetIdentityCommercialLifecycle(selectedOrg.id, { billing_status: newBillingStatus, license_status: newLicenseStatus, cancel_at_period_end: cancelAtPeriodEnd });
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      toast({ title: t('saas.lifecycleUpdated','Ciclo comercial actualizado'), description: t('saas.lifecycleUpdatedDesc','Facturación y licencia quedaron actualizadas sin alterar por sí solas el acceso operativo.') });
      setShowLifecycleModal(false); setSelectedOrg(null); setCancelAtPeriodEnd(false);
    } catch (error) { toast({ variant: 'destructive', title: t('saas.lifecycleError','No se pudo actualizar el ciclo comercial'), description: error?.message || t('saas.actionErrorDesc','Inténtalo nuevamente.') }); }
  };

  const requestActivateLicense = async (organization) => {
    setPendingAdminAction({ type: 'activateLicense', organization });
    setShowActionConfirm(true);
  };


  const executePendingAdminAction = async () => {
    const action = pendingAdminAction;
    if (!action?.organization) return;
    setShowActionConfirm(false);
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
    }
  };

  const handleImpersonate = async (organization) => {
    if (impersonating) return;
    setImpersonating(true);
    try {
      await startIdentityImpersonation(organization.id);
      toast({ title: t('saas.enteringContext','Entrando al contexto'), description: `${t('saas.enteringContextDesc','Operando como')} ${organization.name}. ${t('saas.enteringContextDesc2','Usa "Terminar soporte" para salir.')}` });
      // Reload so AuthContext re-fetches with impersonated identity
      setTimeout(() => { window.location.href = '/'; }, 600);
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
    const effectivePaquete = entitlementsByOrg[org.id]?.package_id || 'core';
    const matchesPlan = planFilter === 'all' || effectivePaquete === planFilter;
    return matchesSearch && matchesStatus && matchesPlan;
  });

  // Facturación package distribution. Legacy Organization.plan is compatibility only.
  const planDistribution = {
    core: organizations.filter(o => (entitlementsByOrg[o.id]?.package_id || 'core') === 'core').length,
    advanced: organizations.filter(o => entitlementsByOrg[o.id]?.package_id === 'advanced').length,
    enterprise: organizations.filter(o => entitlementsByOrg[o.id]?.package_id === 'enterprise').length,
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
      <div id="overview" className="min-h-screen min-w-0 bg-[#f6f8fb] px-4 py-6 sm:p-6 lg:p-8 scroll-mt-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between mb-8">
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 mb-1">{consoleSection === 'overview' ? t('saas.consoleTitle','TRP Platform Console') : sectionLabel}</h1>
            <p className="text-slate-600">{t('saas.consoleSubtitle','Administración de organizaciones, operación comercial y estado de plataforma')}</p>
            {user && (
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <Badge className="bg-slate-800 text-white border-0">
                  {t('saas.platformAdmin','🔒 Administración de plataforma')}
                </Badge>
                <span className="min-w-0 break-all text-sm text-slate-600 font-mono">{user.email}</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => base44.auth.logout()}
              variant="outline"
              className="border-slate-300"
            >
              {t('saas.logout','Cerrar Sesión')}
            </Button>
            <Button
              onClick={() => setShowModal(true)}
              className="bg-slate-800 hover:bg-slate-900"
              disabled={authIsImpersonating}
            >
              <Plus className="w-5 h-5 mr-2" />
              {t('saas.createOrg','Crear organización')}
            </Button>
          </div>
        </div>

      <Card className="border border-slate-200 shadow-sm bg-white">
        <CardContent className="p-4 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-2">{t('saas.consoleNav','Platform Console')}</span>
          {CONSOLE_SECTIONS.map(target => (
            <Button key={target} type="button" variant={consoleSection === target ? 'default' : 'outline'} size="sm" aria-pressed={consoleSection === target} onClick={() => navigate(consoleSectionUrl(target))}>
              {t(`nav.${target}`, target)}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Platform Metrics */}
      {consoleSection === 'overview' && <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-5 h-5 text-blue-600" />
              <p className="text-xs font-semibold text-slate-600">{t('saas.activeOrgs','Organizaciones activas')}</p>
            </div>
            <p className="text-3xl font-bold text-slate-900">
              {organizations.filter(o => o.status === 'active').length}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-xs font-semibold text-slate-600">{t('saas.suspended','Suspendidas')}</p>
            </div>
            <p className="text-3xl font-bold text-slate-900">
              {organizations.filter(o => o.status === 'suspended').length}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <ShieldAlert className="w-5 h-5 text-purple-600" />
              <p className="text-xs font-semibold text-slate-600">{t('saas.commercialPackages','Paquetes comerciales')}</p>
            </div>
            <div className="text-xs space-y-1 mt-2">
              <p className="text-slate-700">{t('saas.core','Core')}: <span className="font-bold">{planDistribution.core}</span></p>
              <p className="text-slate-700">{t('saas.business','Business')}: <span className="font-bold">{planDistribution.advanced}</span></p>
              <p className="text-slate-700">{t('saas.enterprise','Enterprise')}: <span className="font-bold">{planDistribution.enterprise}</span></p>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <ShieldAlert className="w-5 h-5 text-green-600" />
              <p className="text-xs font-semibold text-slate-600">{t('residual.activeUsers','Usuarios activos')}</p>
            </div>
            <p className="text-3xl font-bold text-slate-900">{totalActiveUsuarios}</p>
            <p className="text-xs text-slate-600 mt-1">{t('saas.inActiveOrgs','En organizaciones activas')}</p>
          </CardContent>
        </Card>

        <Card className={`border border-slate-200 shadow-sm ${totalHealthIssues === null || totalHealthIssues > 0 ? 'bg-amber-50' : 'bg-white'}`}>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className={`w-5 h-5 ${totalHealthIssues > 0 ? 'text-amber-600' : 'text-slate-600'}`} />
              <p className="text-xs font-semibold text-slate-600">{t('saas.integrityAlerts','Alertas de integridad')}</p>
            </div>
            <p className={`text-3xl font-bold ${totalHealthIssues > 0 ? 'text-amber-600' : 'text-green-600'}`}>
              {totalHealthIssues === null ? '—' : totalHealthIssues}
            </p>
            <p className="text-xs text-slate-600 mt-1">{t('saas.dataIntegrity','Data integrity')}</p>
          </CardContent>
        </Card>
      </div>}

      {/* Global Sales Metrics (Super Admin) */}
      {!authIsImpersonating && consoleSection === 'overview' && (
        <PlatformActivityMetrics organizations={organizations} />
      )}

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

      {/* Audit Log */}
      {showSection('audit') && (
        <Card className="border border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">{t('saas.audit','Auditoría de plataforma · últimas 10 acciones')}</CardTitle>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? <p role="status" className="text-sm text-slate-600">{t('saas.auditEmpty','No se recibieron registros de auditoría.')}</p> : <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">Date/Time</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">Admin</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">Action</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">Target Org</th>
                    <th className="text-left p-3 text-xs font-semibold text-slate-600">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 10).map((log) => (
                    <tr key={log.id} className="border-t hover:bg-slate-50">
                      <td className="p-3 text-xs text-slate-600">
                        {new Date(log.recorded_at || log.created_date).toLocaleString('es-ES', {
                          dateStyle: 'short',
                          timeStyle: 'short'
                        })}
                      </td>
                      <td className="p-3 text-xs font-mono text-slate-700">{log.super_admin_email}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-xs">{log.action}</Badge>
                      </td>
                      <td className="p-3 text-xs text-slate-700">{log.target_organization_name || 'N/A'}</td>
                      <td className="p-3 text-xs text-slate-600">{log.context || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
          </CardContent>
        </Card>
      )}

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
                    const packageName = entitlement?.package_id || 'core';
                    const entitlementSource = entitlement?.source || 'legacy_fallback';
                    const billingStatus = entitlement?.billing_status || 'active';
                    const billingInterval = entitlement?.billing_interval || 'monthly';
                    const licenseStatus = entitlement?.license_status || (entitlementSource === 'legacy_compatibility' ? 'active' : 'pending');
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
                          {new Date(org.created_date).toLocaleDateString('es-ES')}
                        </td>
                        <td className="hidden 2xl:table-cell p-3 text-sm text-slate-700">{stats.users}</td>
                        <td className="hidden 2xl:table-cell p-3 text-sm text-slate-700">{stats.branches === null ? '—' : stats.branches}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleImpersonate(org)}
                              disabled={authIsImpersonating || impersonating || org.status !== 'active'}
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
                                <DropdownMenuItem onClick={() => setManageOrg(org)}>
                                  <Building2 className="w-4 h-4 mr-2" />Gestionar tenant
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => {
                                  setSelectedOrg(org);
                                  setNewPaquete(entitlementsByOrg[org.id]?.package_id || 'core');
                                  setNewBillingInterval(entitlementsByOrg[org.id]?.billing_interval || 'monthly');
                                  setNewBillingStatus(entitlementsByOrg[org.id]?.billing_status || 'active');
                                  setShowChangePlanModal(true);
                                }}>
                                  Plan y facturación
                                </DropdownMenuItem>
                                {entitlementSource === 'explicit_policy' && (
                                  <DropdownMenuItem onClick={() => { setSelectedOrg(org); setNewBillingStatus(billingStatus); setNewLicenseStatus(licenseStatus); setCancelAtPeriodEnd(Boolean(entitlement?.cancel_at_period_end)); setShowLifecycleModal(true); }}>
                                    Ciclo comercial
                                  </DropdownMenuItem>
                                )}
                                {licenseStatus !== 'active' && entitlementSource === 'explicit_policy' && (
                                  <DropdownMenuItem onClick={() => requestActivateLicense(org)}>
                                    Activar licencia
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator />
                                {org.status === 'active' ? (
                                  <DropdownMenuItem className="text-red-600" onClick={() => { setSelectedOrg(org); setShowSuspenderModal(true); }}>
                                    Suspender
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem className="text-green-600" onClick={() => requestReactivarOrg(org)}>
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

      {consoleSection === 'pilot' && (
        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardHeader><CardTitle className="text-lg">{t('saas.pilot','Control de piloto')}</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">Vista informativa del piloto controlado. Las protecciones y mutaciones permanecen gobernadas por backend; esta consola no ofrece controles que todavía no tengan una operación canónica segura.</p>
          </CardContent>
        </Card>
      )}

      {consoleSection === 'commercial' && (
        <div className="space-y-5">
          <AdPlacementPreview/>
          <AdConfiguration organizations={organizations} userId={user?.id}/>
          <CommercialCatalogEditor key={user?.id} userId={user?.id}/>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950">{t('saas.commercial','Comercial y planes')}</h2>
            <p className="text-sm text-slate-600 mt-1">{t('saas.commercialOfferDesc','Oferta comercial de TRP. La configuración contractual de cada organización se administra desde esta consola.')}</p>
          </div>
          <p className="text-sm text-slate-600">{commercialCopy.es.note} Catálogo de referencia, separado de las licencias vigentes.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {TRP_PLANS.map((plan,i) => (
              <Card key={plan.id} className="border border-slate-200 shadow-sm bg-white">
                <CardHeader><CardTitle className="text-lg">TRP {plan.name}</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-semibold text-slate-950">{plan.startingAt ? 'Desde ' : ''}₡{plan.crc.toLocaleString('es-CR')} /mes</div>
                  <p className="text-sm text-slate-600">US${plan.usd} /mes · ₡{annualPrice(plan,'crc').toLocaleString('es-CR')} /año</p>
                  <p className="mt-3 text-sm font-medium">{plan.users} usuarios · {plan.branches} sucursales</p>
                  <p className="text-xs text-slate-600">{plan.newOrdersMonthly === null ? commercialCopy.es.unlimited : plan.newOrdersMonthly+' '+commercialCopy.es.orders}</p>
                  <p className="mt-2 text-xs text-slate-600">{plan.adsEligible ? commercialCopy.es.ads : commercialCopy.es.noads}</p>
                  <p className="mt-3 text-sm">{commercialCopy.es.descs[i]}</p>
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
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={()=>setShowLifecycleModal(false)}>{t('residual.cancel','Cancelar')}</Button><Button onClick={handleCommercialLifecycle} className="bg-teal-700 hover:bg-teal-800">{t('residual.saveCycle','Guardar ciclo')}</Button></div>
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
                disabled={!suspendReason.trim()}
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
              <Button onClick={executePendingAdminAction} className="bg-teal-700 hover:bg-teal-800">Confirmar</Button>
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
                onClick={handleChangePlan}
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

      <TenantManageDialog organization={manageOrg} onClose={() => setManageOrg(null)} />
    </>
  );
}