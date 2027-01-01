import React from 'react';
import { useI18n } from '@/i18n';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {readWorkshopRows} from '@/api/workshopRead';
import {confirmPersonalSales,formatNominalAmount} from '@/components/finanzas/financialReadConfirmation';
import {useAuthContext} from '@/components/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp,
  DollarSign,
  Calendar,
  Phone,
  FileText
} from 'lucide-react';
import { format } from 'date-fns';
import MensajesMotivacion from '@/components/tecnico/MensajesMotivacion';
import { createPageUrl } from '../../utils';
import { Link } from 'react-router-dom';
import { crmQueryKeys, invokeCrm } from '@/api/crm';

export default function MiDiaSales({ user, effectiveOrgId }) {
  const { t, locale } = useI18n();
  const {userAccount}=useAuthContext();
  const scope=[effectiveOrgId,user?.id,userAccount?.id,userAccount?.branch_id,'SALES'];
  const invoke=(name,payload)=>base44.functions.invoke(name,payload);
  const localDay=format(new Date(),'yyyy-MM-dd');
  const { data: crmData, isError: crmError, isPending: crmLoading } = useQuery({
    queryKey: [...crmQueryKeys.list(effectiveOrgId),...scope.slice(1)],
    queryFn: () => invokeCrm('list', effectiveOrgId),
    enabled: !!effectiveOrgId&&!!user?.id,
    staleTime: 30000,
  });
  const leads = crmData?.leads || [];

  const { data: cotizaciones = [], isError: quotesError, isPending: quotesLoading } = useQuery({
    queryKey: ['cotizaciones', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'Cotizacion',effectiveOrgId,{vendedor_id:user.id}),
    retry:false,
    enabled: !!effectiveOrgId&&!!user?.id,
    staleTime: 30000,
  });

  const { data: ventas = [], isError: salesError, isPending: salesLoading } = useQuery({
    queryKey: ['ventas', ...scope],
    queryFn:()=>invoke('operationalGateway',{operation:'read',entity:'Venta',method:'filter',filter:{organization_id:effectiveOrgId,created_by_user_id:user.id},sort:'-created_date',limit:500}).then(r=>confirmPersonalSales(r?.data??r,effectiveOrgId,500)),
    retry:false,
    enabled: !!effectiveOrgId&&!!user?.id,
    staleTime: 30000,
  });

  const { data: citas = [], isError: agendaError, isPending: agendaLoading } = useQuery({
    queryKey: ['citas-hoy', ...scope,localDay],
    queryFn:()=>readWorkshopRows(invoke,'Cita',effectiveOrgId,{fecha:localDay}),
    retry:false,
    enabled: !!effectiveOrgId&&!!user?.id,
    staleTime: 60000,
  });

  const hoyLocal = format(new Date(), 'yyyy-MM-dd');
  const ventasHoy = ventas.filter(v =>
    v.created_date && !Number.isNaN(new Date(v.created_date).getTime()) &&
    format(new Date(v.created_date), 'yyyy-MM-dd') === hoyLocal
  );

  const ventasPropias = ventasHoy.filter(v => v.estado === 'pagada');
  const citasPropias = citas.filter(c => c.tecnico_asignado_id === user?.id);

  const leadsSeguimiento = leads.filter(l => 
    l.assigned_to === user?.id && 
    ['new', 'contacted', 'qualified'].includes(l.status)
  );

  const cotizacionesPendientesSales = cotizaciones
    .filter(c => c.estado === 'enviada' && c.vendedor_id === user?.id)
    .sort((a, b) => new Date(a.valida_hasta).getTime() - new Date(b.valida_hasta).getTime());

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950">Hoy</h1>
            <p className="text-slate-600">Seguimiento y cierres</p>
          </div>
        </div>
      </div>

      <MensajesMotivacion tipo="diaria" role="SALES" />

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-blue-200">
          <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
            <Phone className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">Seguimientos CRM</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Prospectos pendientes de contacto
          </CardTitle>
        </CardHeader>
        <CardContent>
          {crmError ? (<p role="alert" className="text-sm text-red-700">No se pudieron consultar los prospectos. Abrí CRM para reintentar.</p>) : crmLoading ? (<p className="text-sm text-slate-500">Consultando datos…</p>) : leadsSeguimiento.length > 0 ? (
            <div className="space-y-2">
              {leadsSeguimiento.slice(0, 5).map(lead => (
                <Link key={lead.id} to={createPageUrl('CRM')}>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
                    <div>
                      <p className="font-medium text-slate-900">{lead.name}</p>
                      <p className="text-sm text-slate-500">{lead.phone}</p>
                    </div>
                    <Badge>{lead.status}</Badge>
                  </div>
                </Link>
              ))}
              <Link to={createPageUrl('CRM')}>
                <Button variant="outline" className="w-full mt-2">
                  Abrir CRM
                </Button>
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No hay leads pendientes de seguimiento</p>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-orange-200">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('sweep.pendingQuotes','Cotizaciones Pendientes')}</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Propuestas en Espera de Respuesta
          </CardTitle>
          <p className="text-xs text-slate-500">{t('ops.nominalAmountsUnverified','Importes nominales; moneda por documento no certificada.')}</p>
        </CardHeader>
        <CardContent>
          {quotesError ? (<p role="alert" className="text-sm text-red-700">No se pudieron consultar las cotizaciones. Abrí Cotizaciones para reintentar.</p>) : quotesLoading ? (<p className="text-sm text-slate-500">Consultando datos…</p>) : cotizacionesPendientesSales.length > 0 ? (
            <div className="space-y-2">
              {cotizacionesPendientesSales.slice(0, 5).map(cot => (
                <Link key={cot.id} to={createPageUrl('VentasCotizaciones')}>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
                    <div>
                      <p className="font-medium text-slate-900">
                        {formatNominalAmount(cot.total,locale)}
                      </p>
                      <p className="text-sm text-slate-500">
                        Vence: {cot.valida_hasta ? format(new Date(cot.valida_hasta), 'dd/MM/yyyy') : 'N/A'}
                      </p>
                    </div>
                    <Button size="sm" variant="outline">Dar Seguimiento</Button>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No hay cotizaciones pendientes</p>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-emerald-200">
          <div className="w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center">
            <DollarSign className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('sweep.myDailySales','Mis Ventas del Día')}</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Registro de Ventas Personales
          </CardTitle>
          <p className="text-xs text-slate-500">{t('ops.nominalAmountsUnverified','Importes nominales; moneda por documento no certificada.')}</p>
        </CardHeader>
        <CardContent>
          {salesError ? (<p role="alert" className="text-sm text-red-700">No se pudieron consultar las ventas. Abrí Caja y Cobros para reintentar.</p>) : salesLoading ? (<p className="text-sm text-slate-500">Consultando datos…</p>) : ventasPropias.length > 0 ? (
            <div className="space-y-2">
              {ventasPropias.map(venta => (
                <div key={venta.id} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                  <div>
                    <p className="font-medium text-slate-900">
                      {formatNominalAmount(venta.total,locale)}
                    </p>
                    <p className="text-sm text-slate-500">
                      {format(new Date(venta.created_date), 'HH:mm')}
                    </p>
                  </div>
                  <Badge variant={venta.estado === 'pagada' ? 'default' : 'outline'}>
                    {venta.estado}
                  </Badge>
                </div>
              ))}
              <Link to={createPageUrl('PuntoVenta')}>
                <Button variant="outline" className="w-full mt-2">
                  Ir a Caja y Cobros
                </Button>
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No hay ventas registradas hoy</p>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-purple-200">
          <div className="w-10 h-10 bg-violet-100 rounded-lg flex items-center justify-center">
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">Mi agenda hoy</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Reuniones y visitas programadas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {agendaError ? (<p role="alert" className="text-sm text-red-700">No se pudo consultar la agenda. Abrí Agenda para reintentar.</p>) : agendaLoading ? (<p className="text-sm text-slate-500">Consultando datos…</p>) : citasPropias.length > 0 ? (
            <div className="space-y-2">
              {citasPropias.map(cita => (
                <div key={cita.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <p className="font-medium text-slate-900">{cita.motivo || cita.tipo}</p>
                    <p className="text-sm text-slate-500">
                      {cita.hora_inicio} - {cita.hora_fin}
                    </p>
                  </div>
                  <Badge>{cita.estado}</Badge>
                </div>
              ))}
              <Link to={createPageUrl('Agenda')}>
                <Button variant="outline" className="w-full mt-2">
                  Ver agenda completa
                </Button>
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No hay citas programadas hoy</p>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  );
}