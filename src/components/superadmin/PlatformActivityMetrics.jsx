import React from 'react';
import { useI18n } from '@/i18n';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PlatformActivityMetrics({ organizations, compact = false }) {
  const { t } = useI18n();
  const { data: allVentas = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['super-admin-platform-activity'],
    queryFn: () => base44.entities.Venta.filter({ estado: 'pagada' }, '-created_date', 500),
    enabled: organizations?.length > 0,
    staleTime: 60000,
  });

  const today = new Date().toISOString().split('T')[0];
  const transaccionesHoy = allVentas.filter(v => v.created_date?.startsWith(today));

  // Top orgs por volumen transaccional (actividad, no rentabilidad)
  const actividadPorOrg = organizations.map(org => ({
    id: org.id,
    name: org.name,
    transacciones: allVentas.filter(v => v.organization_id === org.id).length,
  })).sort((a, b) => b.transacciones - a.transacciones).slice(0, 5);

  if (isLoading) {
    return (
      <Card className="border border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="h-6 bg-slate-100 rounded animate-pulse w-64 mb-4" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-20 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isError) return <Card><CardContent className="p-4 flex flex-wrap items-center justify-between gap-3" role="alert"><p className="text-sm">{t('saas.activityError','No se pudo consultar la actividad')}</p><Button variant="outline" onClick={()=>refetch()}>{t('saas.refresh','Actualizar')}</Button></CardContent></Card>;
  return <Card className="border border-slate-200 shadow-sm"><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Activity className="w-4 h-4 text-teal-700"/>{t('saas.navActivity','Actividad')}</CardTitle><p className="text-xs text-slate-600">{t('saas.activitySample','Últimos 500 registros pagados como máximo; no son ingresos de TRP.')}</p></CardHeader><CardContent className="space-y-4">
    <div className="grid grid-cols-2 gap-3">{[[t('saas.transactionCount','Transacciones registradas'),allVentas.length],[t('saas.transactionsToday','Transacciones hoy'),transaccionesHoy.length]].map(([label,count])=><div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-600">{label}</p><p className="text-2xl font-semibold tabular-nums">{count}</p></div>)}</div>
    {!compact && <div className="space-y-3"><h3 className="font-medium text-sm">{t('saas.activityByOrg','Actividad por organización')}</h3>{allVentas.length===0 && <p className="text-sm text-slate-600">{t('saas.activityEmpty','Sin transacciones en la muestra.')}</p>}{actividadPorOrg.map(org=><div key={org.id} className="space-y-1"><div className="flex justify-between gap-2 text-sm"><span className="break-all">{org.name}</span><span className="tabular-nums font-medium">{org.transacciones}</span></div><div className="h-2 bg-slate-100 rounded-full"><div className="h-2 bg-teal-600 rounded-full" style={{width:`${allVentas.length?100*org.transacciones/allVentas.length:0}%`}}/></div></div>)}</div>}
  </CardContent></Card>;
}
