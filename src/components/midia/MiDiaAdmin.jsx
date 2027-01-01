import { useI18n } from '@/i18n';
import {formatNominalAmount} from '@/components/finanzas/financialReadConfirmation';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {readWorkshopRows} from '@/api/workshopRead';
import {useAuthContext} from '@/components/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  AlertCircle, 
  ArrowRight,
  TrendingUp,
  DollarSign,
  Calendar,
  Wrench,
  FileText,
  CreditCard,
  Play
} from 'lucide-react';
import { format } from 'date-fns';
import MensajesMotivacion from '@/components/tecnico/MensajesMotivacion';
import AprobacionesPanel from '@/components/admin/AprobacionesPanel';
import SenalesNegocio from '@/components/admin/SenalesNegocio';
import { createPageUrl } from '../../utils';
import { Link } from 'react-router-dom';

export default function MiDiaAdmin({ user, effectiveOrgId, effectiveRole }) {
  const { t, locale } = useI18n();
  const {userAccount}=useAuthContext();
  const scope=[effectiveOrgId,user?.id,userAccount?.id,effectiveRole,userAccount?.branch_id];
  const scopeReady=!!effectiveOrgId&&!!user?.id&&(effectiveRole!=='BRANCH_ADMIN'||!!userAccount?.branch_id);
  const invoke=(name,payload)=>base44.functions.invoke(name,payload);
  const localDay=format(new Date(),'yyyy-MM-dd');
  const todasOrdenesQuery = useQuery({
    queryKey: ['todas-ordenes', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'OrdenTrabajo',effectiveOrgId,{}),
    enabled:scopeReady,retry: false,staleTime:60000,refetchInterval:60 * 1000,refetchIntervalInBackground:false,refetchOnWindowFocus:false
  });
  const todasOrdenes=todasOrdenesQuery.data??[];

  const ventasQuery = useQuery({
    queryKey: ['ventas', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'Venta',effectiveOrgId,{}),
    enabled:scopeReady,retry: false,staleTime:60000
  });
  const ventas=ventasQuery.data??[];

  const cotizacionesQuery = useQuery({
    queryKey: ['cotizaciones', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'Cotizacion',effectiveOrgId,{}),
    enabled:scopeReady,retry: false,staleTime:60000
  });
  const cotizaciones=cotizacionesQuery.data??[];

  const citasQuery = useQuery({
    queryKey: ['citas-hoy', ...scope,localDay],
    queryFn:()=>readWorkshopRows(invoke,'Cita',effectiveOrgId,{fecha:localDay}),
    enabled:scopeReady,retry: false,staleTime:60000
  });
  const citas=citasQuery.data??[];

  const clientesQuery = useQuery({
    queryKey: ['clientes', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'Cliente',effectiveOrgId,{}),
    enabled:scopeReady,retry: false,staleTime:60000
  });
  const clientes=clientesQuery.data??[];

  const getClienteName = (clienteId) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return cliente?.nombre_completo || 'Cliente sin identificar';
  };

  const equiposQuery = useQuery({
    queryKey: ['equipos', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'Equipo',effectiveOrgId,{}),
    enabled:scopeReady,retry: false,staleTime:60000
  });
  const equipos=equiposQuery.data??[];

  const garantiasQuery = useQuery({
    queryKey: ['garantias-midia', ...scope],
    queryFn:()=>readWorkshopRows(invoke,'Garantia',effectiveOrgId,{}),
    enabled:scopeReady,retry: false,staleTime:60000
  });
  const garantias=garantiasQuery.data??[];

  const getEquipoInfo = (equipoId) => {
    const equipo = equipos.find(e => e.id === equipoId);
    return equipo ? `${equipo.marca} ${equipo.modelo}` : 'Equipo desconocido';
  };

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const ventasHoy = ventas.filter(v => {
    const fechaVenta = new Date(v.created_date);
    fechaVenta.setHours(0, 0, 0, 0);
    return fechaVenta.getTime() === hoy.getTime();
  });

  const citasHoy = citas;

  const otsVencidas = todasOrdenes.filter(o => {
    if (!o.fecha_entrega_estimada) return false;
    const fechaEntrega = new Date(o.fecha_entrega_estimada);
    return fechaEntrega < hoy && !['ENTREGADA', 'CANCELADA'].includes(o.estado);
  });

  const cotizacionesPorVencer = cotizaciones
    .filter(c => c.estado === 'enviada' && c.valida_hasta)
    .sort((a, b) => new Date(a.valida_hasta).getTime() - new Date(b.valida_hasta).getTime())
    .slice(0, 5);

  const ventasSinCobrar = ventas.filter(v =>
    v.estado !== 'pagada' && v.estado !== 'anulada'
  ).slice(0, 5);

  // Garantías por vencer (≤15 días)
  const garantiasPorVencer = garantias.filter(g => {
    if (g.estado !== 'ACTIVA') return false;
    const hoy = new Date();
    const fin = new Date(g.fecha_fin);
    const diffDays = Math.ceil((fin.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays > 0 && diffDays <= 15;
  });

  const otsColaRevision = todasOrdenes.filter(o => 
    o.estado === 'EN_COLA_REVISION'
  );

  const otsCriticas = todasOrdenes.filter(o =>
    ['PAUSADO', 'ESPERANDO'].includes(o.estado_atencion) && 
    !['ENTREGADA', 'CANCELADA'].includes(o.estado)
  );

  const otsPropias = todasOrdenes.filter(o => o.tecnico_asignado_id === user?.id);

  // Bandeja accionable para ORG_ADMIN/BRANCH_ADMIN. "Hoy" administrativo
  // antes ocultaba por completo las OTs ASIGNADA que el técnico veía en su
  // propia bandeja.
  const otsPendientesCobroDiagnostico = todasOrdenes.filter(o =>
    o.estado === 'ASIGNADA' && !o.diagnostico_habilitado
  );
  const otsListasParaRevision = todasOrdenes.filter(o =>
    o.estado === 'ASIGNADA' && o.diagnostico_habilitado
  );
  const otsFlujoDiagnostico = [
    ...otsPendientesCobroDiagnostico,
    ...otsListasParaRevision,
  ].slice(0, 8);

  const reads=[todasOrdenesQuery,ventasQuery,cotizacionesQuery,citasQuery,clientesQuery,equiposQuery,garantiasQuery];
  if(!scopeReady||reads.some(q=>q.isError))return <div role="alert" className="rounded-lg border p-4 space-y-2"><p>{t('ops.dashboardPartialError','No se pudo confirmar la bandeja operativa.')}</p><Button variant="outline" disabled={!scopeReady} onClick={()=>reads.filter(q=>q.isError).forEach(q=>q.refetch())}>{t('retry','Reintentar')}</Button></div>;
  if(reads.some(q=>q.isPending))return <p role="status">{t('closure.loading','Cargando…')}</p>;
  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950">{t('adminDay.today','Hoy')}</h1>
            <p className="text-slate-600">{t('adminDay.subtitle','Lo que requiere atención y acción ahora.')}</p>
          </div>
        </div>
      </div>

      <MensajesMotivacion tipo="diaria" role={effectiveRole} />

      {otsFlujoDiagnostico.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-200">
            <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
              <Wrench className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('adminDay.diagnostics','Diagnósticos por activar')}</h2>
              <p className="text-sm text-slate-500">{t('adminDay.diagnosticsHelp','Cobra la revisión o inicia el trabajo cuando ya esté habilitado.')}</p>
            </div>
            <Badge variant="outline" className="ml-auto border-amber-300 text-amber-700">
              {otsFlujoDiagnostico.length}
            </Badge>
          </div>

          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-4 space-y-3">
              {otsFlujoDiagnostico.map(ot => {
                const pendienteCobro = !ot.diagnostico_habilitado;
                return (
                  <div key={ot.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-slate-50 rounded-lg">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{ot.codigo_ot}</p>
                        <Badge className={pendienteCobro
                          ? 'bg-amber-100 text-amber-800 border-0'
                          : 'bg-teal-50 text-teal-800 border-0'
                        }>
                          {pendienteCobro ? 'Pendiente de cobro' : 'Lista para iniciar'}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-600 truncate">
                        {getClienteName(ot.cliente_id)} · {getEquipoInfo(ot.equipo_id)}
                      </p>
                    </div>

                    {pendienteCobro ? (
                      <Link to={`${createPageUrl('PuntoVenta')}?ot_id=${ot.id}&concepto=revision_diagnostico`}>
                        <Button size="sm" className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white">
                          <CreditCard className="w-4 h-4 mr-2" />
                          Cobrar diagnóstico
                        </Button>
                      </Link>
                    ) : (
                      <Link to={`/expediente/${encodeURIComponent(ot.id)}`}>
                        <Button size="sm" className="w-full sm:w-auto">
                          <Play className="w-4 h-4 mr-2" />
                          Abrir e iniciar
                        </Button>
                      </Link>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Aprobaciones Pendientes - CRÍTICO P0 */}
      <div className="mb-8">
        <AprobacionesPanel 
          userAccount={{ organization_id: effectiveOrgId }} 
        />
      </div>

      {/* Señales de Negocio - OPERATIVO P1 */}
      <div className="mb-8">
        <SenalesNegocio 
          userAccount={{ organization_id: effectiveOrgId }} 
        />
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-red-200">
          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('adminDay.priorities','Prioridades del Día')}</h2>
        </div>
      <Card className="border-2 border-red-200 bg-red-50/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-red-800">
            Atención Urgente Requerida
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {otsVencidas.length === 0 && cotizacionesPorVencer.length === 0 && ventasSinCobrar.length === 0 ? (
            <p className="text-sm text-slate-500">✅ No hay prioridades urgentes</p>
          ) : (
            <>
              {otsVencidas.slice(0, 3).map(ot => (
                <Link key={ot.id} to={`/expediente/${encodeURIComponent(ot.id)}`}>
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="w-5 h-5 text-red-500" />
                      <div>
                        <p className="font-medium text-slate-900">{ot.codigo_ot}</p>
                        <p className="text-sm text-slate-500">{getClienteName(ot.cliente_id)} - Vencida</p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">{t('adminDay.openRecord','Abrir expediente')}</Button>
                  </div>
                </Link>
              ))}

              {cotizacionesPorVencer.slice(0, 2).map(cot => (
                <Link key={cot.id} to={createPageUrl('VentasCotizaciones')}>
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-orange-500" />
                      <div>
                        <p className="font-medium text-slate-900">{t('adminDay.pendingQuote','Cotización pendiente')}</p>
                        <p className="text-sm text-slate-500">
                          Vence: {cot.valida_hasta ? format(new Date(cot.valida_hasta), 'dd/MM/yyyy') : 'N/A'}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">{t('adminDay.followUp','Seguimiento')}</Button>
                  </div>
                  </Link>
                  ))}

                  {garantiasPorVencer.slice(0, 2).map(g => (
                  <Link key={g.id} to={createPageUrl('VentasGarantias') + '?porVencer=true'}>
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="w-5 h-5 text-amber-500" />
                      <div>
                        <p className="font-medium text-slate-900">{t('adminDay.warrantyExpiring','Garantía por vencer')}</p>
                        <p className="text-sm text-slate-500">
                          Cliente: {getClienteName(g.cliente_id)} - Vence: {format(new Date(g.fecha_fin), 'dd/MM/yyyy')}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">{t('adminDay.viewWarranties','Ver Garantías')}</Button>
                  </div>
                  </Link>
                  ))}
                  </>
                  )}
                  </CardContent>
                  </Card>
                  </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-emerald-200">
          <div className="w-10 h-10 bg-slate-900 rounded-lg flex items-center justify-center">
            <Wrench className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('adminDay.workshop','Taller Hoy')}</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Operaciones Activas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {otsColaRevision.length > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Cola de Revisión ({otsColaRevision.length})</p>
              <div className="space-y-2">
                {otsColaRevision.slice(0, 3).map(ot => (
                  <Link key={ot.id} to={`/expediente/${encodeURIComponent(ot.id)}`}>
                    <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
                      <div>
                        <p className="font-medium text-slate-900">{ot.codigo_ot}</p>
                        <p className="text-sm text-slate-500">{getClienteName(ot.cliente_id)}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {otsCriticas.length > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">OTs Críticas ({otsCriticas.length})</p>
              <div className="space-y-2">
                {otsCriticas.slice(0, 3).map(ot => (
                  <Link key={ot.id} to={`/expediente/${encodeURIComponent(ot.id)}`}>
                    <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg hover:bg-yellow-100 transition-colors cursor-pointer">
                      <div>
                        <p className="font-medium text-slate-900">{ot.codigo_ot}</p>
                        <p className="text-sm text-slate-500">{ot.estado_atencion}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {otsPropias.length > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Mis OTs ({otsPropias.length})</p>
              <div className="space-y-2">
                {otsPropias.slice(0, 3).map(ot => (
                  <Link key={ot.id} to={`/expediente/${encodeURIComponent(ot.id)}`}>
                    <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer">
                      <div>
                        <p className="font-medium text-slate-900">{ot.codigo_ot}</p>
                        <p className="text-sm text-slate-500">{getClienteName(ot.cliente_id)}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {otsColaRevision.length === 0 && otsCriticas.length === 0 && otsPropias.length === 0 && (
            <p className="text-sm text-slate-500">{t('adminDay.noWorkOrders','No hay OTs pendientes')}</p>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-green-200">
          <div className="w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center">
            <DollarSign className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('adminDay.sales','Ventas Hoy')}</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Registro de Ventas del Día
          </CardTitle>
          <p className="text-xs text-slate-500">{t('ops.nominalAmountsUnverified','Importes nominales; moneda por documento no certificada.')}</p>
        </CardHeader>
        <CardContent>
          {ventasHoy.length > 0 ? (
            <div className="space-y-2">
              {ventasHoy.slice(0, 5).map(venta => (
                <Link key={venta.id} to={createPageUrl('PuntoVenta')}>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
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
                </Link>
              ))}
              <Link to={createPageUrl('PuntoVenta')}>
                <Button variant="outline" className="w-full mt-2">
                  Ir a Caja y Cobros
                </Button>
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">{t('adminDay.noSales','No hay ventas registradas hoy')}</p>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b-2 border-blue-200">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">{t('adminDay.agenda','Agenda Hoy')}</h2>
        </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-800">
            Citas y Eventos Programados
          </CardTitle>
        </CardHeader>
        <CardContent>
          {citasHoy.length > 0 ? (
            <div className="space-y-2">
              {citasHoy.slice(0, 5).map(cita => (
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
                  Ver Agenda Completa
                </Button>
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">{t('adminDay.noAppointments','No hay citas programadas hoy')}</p>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  );
}