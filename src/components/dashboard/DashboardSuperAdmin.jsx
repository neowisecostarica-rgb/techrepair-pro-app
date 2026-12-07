import { useI18n } from '@/i18n';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import StatsCard from './StatsCard';
import { Building2, Users, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../../utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getIdentityAdminOverview } from '@/api/identity';
import {useAuthContext} from '@/components/contexts/AuthContext';
import {readPlatformCollection} from '@/api/platformCollectionRead';
import {functionalSecurityCopy} from '@/config/functionalSecurityCopy';

export default function DashboardSuperAdmin() {
  const { t,locale } = useI18n();
  const {user}=useAuthContext();
  // Global queries (no org filter)
  const { data: overview = {}, isLoading: loadingIdentity,isError:identityError,refetch:retryIdentity } = useQuery({
    queryKey: ['identity', 'admin-overview',user?.id],
    queryFn: async()=>{const result=await getIdentityAdminOverview();if(!Array.isArray(result?.organizations)||!Array.isArray(result?.accounts)||!Array.isArray(result?.auditLogs)||!result?.entitlements)throw Error('PLATFORM_METRICS_UNCONFIRMED');return result;},
    enabled:!!user?.id,retry:false,
  });
  const organizations = overview.organizations || [];
  const userAccounts = overview.accounts || [];

  const { data: ordenes = [], isLoading: loadingOrdenes,isError:ordersError,refetch:retryOrders } = useQuery({
    queryKey: ['all-orders',user?.id],
    queryFn: () => readPlatformCollection((name,payload)=>base44.functions.invoke(name,payload),'OrdenTrabajo'),
    enabled:!!user?.id,retry:false,
  });

  const isLoading = loadingIdentity || loadingOrdenes;

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center">
        <p className="text-slate-500">{t('finalI18n.loadingPlatformMetrics','Cargando métricas de plataforma...')}</p>
      </div>
    );
  }

  const orgsActivas = organizations.filter(o => o.status === 'active').length;
  const usuariosActivos = userAccounts.filter(u => u.status === 'active').length;
  const totalOrdenes = ordenes.length;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-slate-900 mb-2">{t('ops.superAdminTitle','Administración de plataforma')}</h1>
        <p className="text-slate-500">{t('finalI18n.globalMetrics','Métricas globales de la plataforma')}</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatsCard
          title="Organizaciones activas"
          value={identityError||organizations.length>=500?'—':orgsActivas}
          icon={Building2}
          bgColor="bg-purple-500"
          subtitle={identityError||organizations.length>=500?functionalSecurityCopy(locale).unconfirmed:`${organizations.length} totales`}
        />
        <StatsCard
          title="Usuarios activos"
          value={identityError||userAccounts.length>=2000?'—':usuariosActivos}
          icon={Users}
          bgColor="bg-blue-500"
          subtitle={identityError||userAccounts.length>=2000?functionalSecurityCopy(locale).unconfirmed:`${userAccounts.length} totales`}
        />
        <StatsCard
          title="Órdenes globales"
          value={ordersError?'—':totalOrdenes}
          icon={Wrench}
          bgColor="bg-emerald-500"
        />
      </div>

      {(identityError||ordersError||organizations.length>=500||userAccounts.length>=2000)&&<div role="alert" className="rounded-lg border p-4 text-sm"><p>{functionalSecurityCopy(locale).metricsUnavailable}</p><Button variant="link" onClick={()=>{retryIdentity();retryOrders();}}>{t('retry','Reintentar')}</Button></div>}
      {/* Quick Action */}
      <Card className="border-0 shadow-lg">
        <CardContent className="p-6 text-center">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">{t('ops.superAdminPanel','Panel de administración')}</h3>
          <Link to={createPageUrl('Saas')}>
            <Button size="lg">{t('finalI18n.openAdmin','Abrir administración')}</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}