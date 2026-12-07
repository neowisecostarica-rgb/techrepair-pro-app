import { useI18n } from '@/i18n';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { readAuthorizedBranches, branchReadState } from '@/api/branchRead';
import { getIdentityOrganization } from '@/api/identity';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, MapPin, Users, Plus, Power, RotateCcw, AlertCircle } from 'lucide-react';
import PageGuard from '../components/guards/PageGuard';
import UserManagementPanel from '../components/settings/UserManagementPanel';
import ConfiguracionPanel from '../components/admin/ConfiguracionPanel';
import ConfiguracionNegocio from '../components/settings/ConfiguracionNegocio';
import { useAuthContext } from '../components/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { confirmedBranchChange } from '../components/onboarding/onboardingConfirmation';

function branchLifecycleError(error, fallback) {
  const payload = error?.data || error?.response?.data || error || {};
  const blockers = (payload.blockers || [])
    .map(blocker => `${blocker.category}: ${(blocker.ids || []).join(', ') || 'detectado'}`)
    .join('\n');
  const message = payload.error || payload.message || fallback;
  return new Error(`${message}${blockers ? `\n${blockers}` : ''}`);
}

export default function Settings() {
  return (
    <PageGuard allowedRoles={['ORG_ADMIN']}>
      <SettingsContent />
    </PageGuard>
  );
}

function SettingsContent() {
  const { t } = useI18n();
  const { toast } = useToast();
  const { user, userAccount, effectiveOrgId } = useAuthContext();
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [branchToDeactivate, setBranchToDeactivate] = useState(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const queryClient = useQueryClient();

  const { data: organization, isLoading: isLoadingOrg } = useQuery({
    queryKey: ['organization', effectiveOrgId],
    queryFn: async () => {
      const result = await getIdentityOrganization(effectiveOrgId);
      return result.organization;
    },
    enabled: !!effectiveOrgId,
  });

  const branchQuery = useQuery({
    queryKey: ['branches', effectiveOrgId, user?.id, userAccount?.id, 'confirmed'],
    queryFn: () => readAuthorizedBranches((name, payload) => base44.functions.invoke(name, payload), effectiveOrgId),
    enabled: !!effectiveOrgId && !!user?.id && !!userAccount?.id,
    retry: false,
  });
  const branchState = branchReadState(branchQuery);
  const branchesReady = branchState === 'confirmed';
  const branches = branchesReady ? branchQuery.data : [];
  const branchFeedback = branchState === 'loading' ? t('closure.loading','Cargando sucursales…')
    : branchState === 'denied' ? 'Acceso a sucursales no autorizado. Verifica tu sesión y tus permisos.'
    : 'No se pudo confirmar el listado de sucursales. Vuelve a consultar antes de realizar cambios.';

  const createBranchMutation = useMutation({
    mutationFn: async (/** @type {any} */ data) => {
      try {
        const response = await base44.functions.invoke('manageBranchLifecycle', /** @type {any} */ (data));
        const result = response?.data ?? response;
        if (!confirmedBranchChange(result,{...data,organizationId:effectiveOrgId})) throw branchLifecycleError(result, t('settings.errorCreateBranch','No se pudo crear la sucursal'));
        return result;
      } catch (error) {
        throw branchLifecycleError(error, t('settings.errorCreateBranch','No se pudo crear la sucursal'));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches', effectiveOrgId] });
      setShowBranchModal(false);
    },
    onError: error => toast({ variant: 'destructive', title: 'Creación no confirmada', description: error.message }),
  });

  const lifecycleMutation = useMutation({
    mutationFn: async (/** @type {any} */ data) => {
      try {
        const response = await base44.functions.invoke('manageBranchLifecycle', /** @type {any} */ (data));
        const result = response?.data ?? response;
        if (!confirmedBranchChange(result,{...data,organizationId:effectiveOrgId})) throw branchLifecycleError(result, t('settings.errorChangeBranch','No se pudo cambiar la sucursal'));
        return result;
      } catch (error) {
        throw branchLifecycleError(error, t('settings.errorChangeBranch','No se pudo cambiar la sucursal'));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches', effectiveOrgId] });
    },
    onError: error => toast({ variant: 'destructive', title: 'No se pudo guardar la configuración', description: error.message }),
  });

  const handleCreateBranch = (e) => {
    e.preventDefault();
    if (!branchesReady || createBranchMutation.isPending || lifecycleMutation.isPending || !effectiveOrgId) return;
    const formData = new FormData(e.target);
    createBranchMutation.mutate({
      action: 'CREATE',
      operation_key: `branch_create_${crypto.randomUUID()}`,
      name: formData.get('name'),
      address: formData.get('address'),
      phone: formData.get('phone'),
    });
  };

  const handleBranchLifecycle = (branch) => {
    if (!branchesReady || !branches.some(b => b.id === branch.id && b.active === branch.active)) return;
    if (branch.active) {
      setBranchToDeactivate(branch);
      setDeactivationReason('');
      return;
    }
    lifecycleMutation.mutate({
      action: 'REACTIVATE',
      branch_id: branch.id,
      operation_key: `branch_reactivate_${crypto.randomUUID()}`,
    });
  };

  // Fallback explícito para org no encontrada (NO loading infinito)
  if (!userAccount) {
    return <div className="p-8 text-center">{t('finalI18n.loadingUser','Cargando información de usuario...')}</div>;
  }

  if (!effectiveOrgId) {
    return (
      <div className="max-w-2xl mx-auto mt-12">
        <Card className="border border-slate-200 shadow-sm">
          <CardContent className="p-12 text-center">
            <Building2 className="w-16 h-16 mx-auto mb-6 text-slate-400" />
            <h2 className="text-2xl font-bold text-slate-900 mb-3">No se encontró tu empresa</h2>
            <p className="text-slate-600 mb-6">
              Parece que no tienes una organización configurada. Crea tu empresa para comenzar.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoadingOrg) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600">{t('finalI18n.loadingSettings','Cargando configuración...')}</p>
        </div>
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="max-w-2xl mx-auto mt-12">
        <Card className="border border-slate-200 shadow-sm">
          <CardContent className="p-12 text-center">
            <AlertCircle className="w-16 h-16 mx-auto mb-6 text-red-400" />
            <h2 className="text-2xl font-bold text-slate-900 mb-3">Error al cargar configuración</h2>
            <p className="text-slate-600 mb-6">
              No se pudo cargar la información de tu organización. Intenta recargar la página.
            </p>
            <Button
              onClick={() => window.location.reload()}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Recargar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // NOTA: Suspensión ahora se maneja globalmente en Layout.js
  // Este bloque ya no es necesario pero se mantiene como fallback defensivo
  // En teoría, si Layout detecta suspensión, Settings nunca se monta

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 mb-1">{t('settings.title','Configuración')}</h1>
        <p className="text-slate-500">Gestión de empresa, sucursales y usuarios</p>
      </div>

      <Tabs defaultValue="negocio" className="space-y-6">
        <TabsList className="bg-white border border-slate-200 p-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <TabsTrigger value="negocio" className="data-[state=active]:bg-emerald-500 data-[state=active]:text-white">
            <Building2 className="w-4 h-4 mr-2" />
            Negocio
          </TabsTrigger>
          <TabsTrigger value="empresa" className="data-[state=active]:bg-emerald-500 data-[state=active]:text-white">
            <Building2 className="w-4 h-4 mr-2" />
            Empresa
          </TabsTrigger>
          <TabsTrigger value="sucursales" className="data-[state=active]:bg-emerald-500 data-[state=active]:text-white">
            <MapPin className="w-4 h-4 mr-2" />
            Sucursales
          </TabsTrigger>
          <TabsTrigger value="usuarios" className="data-[state=active]:bg-emerald-500 data-[state=active]:text-white">
            <Users className="w-4 h-4 mr-2" />
            Usuarios
          </TabsTrigger>
          <TabsTrigger value="config" className="data-[state=active]:bg-emerald-500 data-[state=active]:text-white">
            ⚙️ Config
          </TabsTrigger>
        </TabsList>

        {/* Tab Negocio */}
        <TabsContent value="negocio">
          <ConfiguracionNegocio />
        </TabsContent>

        {/* Tab Empresa */}
        <TabsContent value="empresa">
          <Card className="border border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100">
              <CardTitle>{t('settings.companyData','Datos de la Empresa')}</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <Label className="text-slate-500">Nombre</Label>
                  <p className="font-semibold text-slate-900">{organization.name}</p>
                </div>
                {organization.legal_name && (
                  <div>
                    <Label className="text-slate-500">Razón Social</Label>
                    <p className="font-semibold text-slate-900">{organization.legal_name}</p>
                  </div>
                )}
                <div>
                  <Label className="text-slate-500">País</Label>
                  <p className="font-semibold text-slate-900">{organization.country}</p>
                </div>
                <div>
                  <Label className="text-slate-500">Moneda</Label>
                  <p className="font-semibold text-slate-900">{organization.currency}</p>
                </div>
                <div>
                  <Label className="text-slate-500">Plan</Label>
                  <Badge className="bg-blue-100 text-blue-700 border-0">{organization.plan}</Badge>
                </div>
                <div>
                  <Label className="text-slate-500">Estado</Label>
                  <Badge className={organization.status === 'active' 
                    ? 'bg-emerald-100 text-emerald-700 border-0' 
                    : 'bg-red-100 text-red-700 border-0'}>
                    {organization.status}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Sucursales */}
        <TabsContent value="sucursales">
          <Card className="border border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between">
              <CardTitle>{t('settings.branches','Sucursales')}</CardTitle>
              <Button onClick={() => setShowBranchModal(true)} disabled={!branchesReady} size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Nueva Sucursal
              </Button>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3">
                {!branchesReady && <div role={branchState === 'loading' ? 'status' : 'alert'} className="space-y-3 py-5 text-center text-sm text-slate-600"><p>{branchFeedback}</p>{branchState !== 'loading' && <Button variant="outline" onClick={() => branchQuery.refetch()}>{t('retry','Reintentar')}</Button>}</div>}
                {branches.map(branch => (
                  <div key={branch.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                    <div>
                      <p className="font-semibold text-slate-900">{branch.name}</p>
                      {branch.address && <p className="text-sm text-slate-500">{branch.address}</p>}
                      {branch.phone && <p className="text-sm text-slate-500">{branch.phone}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={branch.active 
                        ? 'bg-emerald-100 text-emerald-700 border-0' 
                        : 'bg-slate-100 text-slate-700 border-0'}>
                        {branch.active ? 'Activa' : 'Inactiva'}
                      </Badge>
                      <Button
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleBranchLifecycle(branch)}
                        disabled={lifecycleMutation.isPending}
                        title={branch.active ? 'Desactivar sucursal' : 'Reactivar sucursal'}
                      >
                        {branch.active
                          ? <Power className="w-4 h-4 text-amber-600" />
                          : <RotateCcw className="w-4 h-4 text-emerald-600" />}
                      </Button>
                    </div>
                  </div>
                ))}
                {branchesReady && branches.length === 0 && (
                  <p className="text-center text-slate-400 py-8">No hay sucursales registradas</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Usuarios */}
        <TabsContent value="usuarios">
          <UserManagementPanel
            organizationId={effectiveOrgId}
            currentUserId={user?.id}
            branches={branches}
            branchesReady={branchesReady}
            branchFeedback={branchFeedback}
            onRetryBranches={() => branchQuery.refetch()}
            branchesLoading={branchState === 'loading'}
          />
        </TabsContent>

        {/* Tab Configuración */}
        <TabsContent value="config">
          <ConfiguracionPanel />
        </TabsContent>
      </Tabs>

      {/* Modal Nueva Sucursal */}
      <Dialog open={!!branchToDeactivate} onOpenChange={(open) => { if (!open) setBranchToDeactivate(null); }}>
        <DialogContent><DialogHeader><DialogTitle>{t('settings.deactivate','Desactivar sucursal')}</DialogTitle></DialogHeader>
          <div className="space-y-4"><p className="text-sm text-slate-600">Indica el motivo para desactivar <strong>{branchToDeactivate?.name}</strong>.</p><div><Label>Motivo</Label><Input value={deactivationReason} onChange={(e) => setDeactivationReason(e.target.value)} /></div><div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setBranchToDeactivate(null)}>{t('finalI18n.cancel','Cancelar')}</Button><Button variant="destructive" disabled={!branchesReady || !deactivationReason.trim() || !branches.some(b => b.id === branchToDeactivate?.id && b.active)} onClick={() => { if (!branchesReady || !branches.some(b => b.id === branchToDeactivate?.id && b.active)) return; lifecycleMutation.mutate({ action: 'DEACTIVATE', branch_id: branchToDeactivate.id, reason: deactivationReason.trim(), operation_key: `branch_deactivate_${crypto.randomUUID()}` }); setBranchToDeactivate(null); }}>Desactivar sucursal</Button></div></div>
        </DialogContent>
      </Dialog>

      <Dialog open={showBranchModal} onOpenChange={setShowBranchModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('settings.newBranch','Nueva Sucursal')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateBranch} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre *</Label>
              <Input id="name" name="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Dirección</Label>
              <Input id="address" name="address" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Teléfono</Label>
              <Input id="phone" name="phone" />
            </div>
            <div className="flex gap-3 justify-end">
              <Button type="button" variant="outline" onClick={() => setShowBranchModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!branchesReady || createBranchMutation.isPending || lifecycleMutation.isPending}>{t('finalI18n.createBranch','Crear Sucursal')}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>


    </div>
  );
}