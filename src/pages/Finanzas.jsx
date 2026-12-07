import { useI18n } from '@/i18n';
import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {readAuthorizedBranches} from '@/api/branchRead';
import PageGuard from '@/components/guards/PageGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Users,
  Megaphone,
  BarChart2,
  Lightbulb,
  CalendarSearch,
  AlertCircle,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  subMonths,
} from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuthContext } from '@/components/contexts/AuthContext';
import FiltrosFinanzas from '@/components/finanzas/FiltrosFinanzas';
import ResumenCobros from '@/components/finanzas/ResumenCobros';
import ArqueoPreliminar from '@/components/finanzas/ArqueoPreliminar';

export default function Finanzas() {
  return (
    <PageGuard allowedRoles={['ORG_ADMIN', 'BRANCH_ADMIN']}>
      <FinanzasContent />
    </PageGuard>
  );
}

function fmt(number) {
  if (number === null || number === undefined) return 'No disponible';
  return `${Number(number).toLocaleString('es-CR', { maximumFractionDigits: 0 })}`;
}

function pct(number) {
  if (number === null || number === undefined) return '0.0%';
  return `${Number(number).toFixed(1)}%`;
}

function FinanzasContent() {
  const { t } = useI18n();
  const { effectiveOrgId, userAccount, effectiveRole, user } = useAuthContext();
  const [periodoPreset, setPeriodoPreset] = useState('mes');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [sucursalId, setSucursalId] = useState(null);

  const isBranchAdmin = effectiveRole === 'BRANCH_ADMIN';
  const branchIdFijo = isBranchAdmin ? userAccount?.branch_id : null;

  useEffect(() => {
    const hoy = new Date();
    let desde, hasta;
    switch (periodoPreset) {
      case 'mes':
        desde = startOfMonth(hoy);
        hasta = endOfMonth(hoy);
        break;
      case 'mes_anterior': {
        const mesAnterior = subMonths(hoy, 1);
        desde = startOfMonth(mesAnterior);
        hasta = endOfMonth(mesAnterior);
        break;
      }
      case 'trimestre':
        desde = startOfQuarter(hoy);
        hasta = endOfQuarter(hoy);
        break;
      case 'año':
        desde = startOfYear(hoy);
        hasta = endOfYear(hoy);
        break;
      case 'personalizado':
        return;
      default:
        desde = startOfMonth(hoy);
        hasta = endOfMonth(hoy);
    }
    setFechaDesde(format(desde, 'yyyy-MM-dd'));
    setFechaHasta(format(hasta, 'yyyy-MM-dd'));
  }, [periodoPreset]);

  const validPeriod = !!fechaDesde && !!fechaHasta && fechaDesde <= fechaHasta;
  const { data: metrics, isLoading: isLoadingMetrics, isError: isErrorMetrics, refetch: retryMetrics } = useQuery({
    queryKey: ['financial-metrics', effectiveOrgId, effectiveRole, fechaDesde, fechaHasta, sucursalId, branchIdFijo,user?.id,userAccount?.id],
    queryFn: async () => {
      const payload = {
        organization_id: effectiveOrgId,
        start_date: fechaDesde,
        end_date: fechaHasta,
      };
      if (branchIdFijo) payload.branch_id = branchIdFijo;
      else if (sucursalId) payload.branch_id = sucursalId;
      const res = await base44.functions.invoke('getFinancialMetrics', payload);
      if (!res.data?.sales || !res.data?.marketing) throw new Error("FINANCIAL_METRICS_UNAVAILABLE");
      return res.data;
    },
    enabled: !!effectiveOrgId && validPeriod && (!isBranchAdmin || !!branchIdFijo),
    retry: false,
  });

  const { data: ventasPagadas = [], isError: salesError, isLoading: loadingSales, refetch: retrySales } = useQuery({
    queryKey: ['finanzas-linea', effectiveOrgId, effectiveRole, fechaDesde, fechaHasta, sucursalId, branchIdFijo,user?.id,userAccount?.id],
    queryFn: async () => {
      let query = { organization_id: effectiveOrgId, estado: 'pagada' };
      if (branchIdFijo) query.branch_id = branchIdFijo;
      else if (sucursalId) query.branch_id = sucursalId;
      const response = await base44.functions.invoke('operationalGateway', { operation: 'read', method: 'filter', entity: 'Venta', filter: query, sort: '-created_date', limit: 500 });
      const result = response?.data ?? response;
      if (result?.error || result?.complete !== true || !Array.isArray(result?.records) || result.records.length >= 500) throw new Error('Historial de ventas incompleto o no confirmado');
      const all = result.records;
      return all.filter(v => {
        const d = new Date(v.created_date);
        const desde = new Date(fechaDesde + "T00:00:00");
        const hasta = new Date(fechaHasta + "T23:59:59.999");

        return d >= desde && d <= hasta;
      });
    },
    enabled: !!effectiveOrgId && validPeriod && (!isBranchAdmin || !!branchIdFijo),
    retry: false,
  });

  const { data: sucursales = [] } = useQuery({
    queryKey: ['branches-finanzas', effectiveOrgId,user?.id,userAccount?.id],
    queryFn: () => readAuthorizedBranches((name,payload)=>base44.functions.invoke(name,payload),effectiveOrgId),
    retry:false,
    enabled: !!effectiveOrgId && !isBranchAdmin,
  });

  const ventasPorDia = {};
  ventasPagadas.forEach(v => {
    const fecha = format(new Date(v.created_date), 'yyyy-MM-dd');
    ventasPorDia[fecha] = (ventasPorDia[fecha] || 0) + v.total;
  });
  const dataLinea = Object.keys(ventasPorDia)
    .sort()
    .map(fecha => ({
      fecha: format(new Date(fecha + 'T12:00:00'), 'dd MMM', { locale: es }),
      total: ventasPorDia[fecha],
    }));

  const revenue      = metrics?.sales?.total_revenue     ?? 0;
  const grossMargin  = metrics?.sales?.gross_margin       ?? 0;
  const salesCount   = metrics?.sales?.total_sales_count  ?? 0;
  const cac          = metrics?.marketing?.cac             ?? 0;
  const marketingSpend = metrics?.marketing?.marketing_spend    ?? 0;
  const newClients   = metrics?.marketing?.total_new_clients ?? 0;
  const marginAmount = revenue * (grossMargin / 100);

  const sinDatos = !!metrics && !loadingSales && !salesError && !isLoadingMetrics && !isErrorMetrics && revenue === 0 && salesCount === 0 && dataLinea.length === 0;

  let insight = null;
  if (revenue > 0 && marketingSpend > 0) {
    if (revenue > marketingSpend * 3) {
      insight = 'Estás generando más ingresos que lo que inviertes en atraer clientes — un buen ratio de retorno.';
    } else if (revenue > marketingSpend) {
      insight = 'Estás generando más ingresos que lo que inviertes en marketing este período.';
    } else {
      insight = 'Tu inversión en marketing supera los ingresos actuales — vale la pena revisar la estrategia de adquisición.';
    }
  }

  const sucursalFijaNombre = isBranchAdmin && branchIdFijo
    ? (sucursales.find(s => s.id === branchIdFijo)?.name || 'Tu Sucursal')
    : null;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">

      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t('financeDash.title','Finanzas')}</h1>
          {isBranchAdmin && sucursalFijaNombre && (
            <p className="text-sm text-slate-400 mt-0.5">{sucursalFijaNombre}</p>
          )}
        </div>
        <FiltrosFinanzas
          periodoPreset={periodoPreset}
          onPeriodoPresetChange={setPeriodoPreset}
          fechaDesde={fechaDesde}
          fechaHasta={fechaHasta}
          onFechaDesdeChange={setFechaDesde}
          onFechaHastaChange={setFechaHasta}
          sucursalId={sucursalId}
          onSucursalChange={setSucursalId}
          sucursales={sucursales}
          mostrarSelectorSucursal={!isBranchAdmin}
          sucursalFija={sucursalFijaNombre}
        />
      </div>

      {isBranchAdmin && !branchIdFijo && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t("sweep.branchUnassigned", "Sucursal no asignada")}</div>
      )}

      {!validPeriod && fechaDesde && fechaHasta && <p role="alert">El rango de fechas no es válido.</p>}
      {validPeriod && effectiveOrgId && (!isBranchAdmin || branchIdFijo) && <ResumenCobros key={effectiveOrgId + ':' + (branchIdFijo || sucursalId || 'all')} sales={ventasPagadas} loading={loadingSales} error={salesError} onRetry={retrySales} />}
      {validPeriod && effectiveOrgId && (!isBranchAdmin || branchIdFijo) && <ArqueoPreliminar key={effectiveOrgId + ':' + (branchIdFijo || sucursalId || 'all') + ':' + fechaDesde + ':' + fechaHasta} sales={ventasPagadas} loading={loadingSales} error={salesError} branchId={branchIdFijo || sucursalId} singleDay={fechaDesde === fechaHasta} orgId={effectiveOrgId} businessDate={fechaDesde} userId={user?.id} />}
      <p className="text-xs text-slate-500">Importes nominales; moneda histórica no certificada. Margen estimado con costos registrados o actuales, no utilidad contable.</p>
      {/* ── ERROR ── */}
      {isErrorMetrics && !isLoadingMetrics && (
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4">
          <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
          <p className="text-sm text-slate-500" role="alert">{t('financeDash.error','No se pudieron calcular las métricas en este momento.')}</p>
          <button type="button" className="text-sm underline" onClick={() => retryMetrics()}>{t('common.retry','Reintentar')}</button>
        </div>
      )}

      {/* ── LOADING ── */}
      {isLoadingMetrics && (
        <div className="flex items-center justify-center py-24">
          <div className="text-center">
            <div className="w-9 h-9 border-[3px] border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-slate-400 text-sm">{t('financeDash.calculating','Calculando métricas...')}</p>
          </div>
        </div>
      )}

      {!isLoadingMetrics && !isErrorMetrics && !!metrics && (!isBranchAdmin || !!branchIdFijo) && (
        <>
          {/* ── KPI CARDS ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

            {/* Ingresos */}
            <Card className="border-0 shadow-sm ring-1 ring-slate-100 rounded-2xl bg-white">
              <CardContent className="p-7">
                <div className="flex justify-between items-start mb-5">
                  <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center">
                    <DollarSign className="w-4 h-4 text-emerald-500 opacity-80" />
                  </div>
                </div>
                <p className="text-4xl font-bold text-slate-900 leading-none tracking-tight">
                  {fmt(revenue)}
                </p>
                <p className="text-sm text-slate-400 mt-2 font-medium">{t('financeDash.income','Ingresos')}</p>
              </CardContent>
            </Card>

            {/* Margen */}
            <Card className="border-0 shadow-sm ring-1 ring-slate-100 rounded-2xl bg-white">
              <CardContent className="p-7">
                <div className="flex justify-between items-start mb-5">
                  <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center">
                    <BarChart2 className="w-4 h-4 text-blue-500 opacity-80" />
                  </div>
                </div>
                <p className="text-4xl font-bold text-slate-900 leading-none tracking-tight">
                  {pct(grossMargin)}
                </p>
                <p className="text-sm text-slate-400 mt-2 font-medium">{t('financeDash.margin','Margen')}</p>
                <p className="text-xs text-slate-400 mt-0.5">{fmt(marginAmount)} margen estimado</p>
              </CardContent>
            </Card>

            {/* CAC */}
            <Card className="border-0 shadow-sm ring-1 ring-slate-100 rounded-2xl bg-white">
              <CardContent className="p-7">
                <div className="flex justify-between items-start mb-5">
                  <div className="w-9 h-9 bg-violet-50 rounded-xl flex items-center justify-center">
                    <Users className="w-4 h-4 text-violet-500 opacity-80" />
                  </div>
                </div>
                <p className="text-4xl font-bold text-slate-900 leading-none tracking-tight">
                  {fmt(cac)}
                </p>
                <p className="text-sm text-slate-400 mt-2 font-medium">{t('financeDash.cac','CAC')}</p>
                <p className="text-xs text-slate-400 mt-0.5">{t('financeDash.perNew','por cliente nuevo')}</p>
              </CardContent>
            </Card>

            {/* Ventas */}
            <Card className="border-0 shadow-sm ring-1 ring-slate-100 rounded-2xl bg-white">
              <CardContent className="p-7">
                <div className="flex justify-between items-start mb-5">
                  <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center">
                    <ShoppingCart className="w-4 h-4 text-amber-500 opacity-80" />
                  </div>
                </div>
                <p className="text-4xl font-bold text-slate-900 leading-none tracking-tight">
                  {salesCount}
                </p>
                <p className="text-sm text-slate-400 mt-2 font-medium">{t('financeDash.sales','Ventas')}</p>
              </CardContent>
            </Card>
          </div>

          {/* ── BLOQUE SECUNDARIO ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-center gap-4 bg-slate-50 rounded-2xl px-6 py-5">
              <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
                <Megaphone className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-800">{fmt(marketingSpend)}</p>
                <p className="text-xs text-slate-400 font-medium">{t('financeDash.marketing','Inversión Marketing')}</p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-slate-50 rounded-2xl px-6 py-5">
              <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
                <Users className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-800">{newClients}</p>
                <p className="text-xs text-slate-400 font-medium">{t('financeDash.newCustomers','Clientes Nuevos')}</p>
              </div>
            </div>
          </div>

          {/* ── SIN DATOS ── */}
          {sinDatos && (
            <div className="flex flex-col items-center justify-center gap-4 bg-slate-50 border border-slate-100 rounded-2xl px-8 py-10 text-center">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
                <CalendarSearch className="w-5 h-5 text-slate-300" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-700">{t('financeDash.empty','No hay ventas registradas en este período.')}</p>
                <p className="text-sm text-slate-400">{t('financeDash.emptyHelp','Amplía el rango de fechas o selecciona un período anterior con actividad.')}</p>
              </div>
              {periodoPreset !== 'año' && (
                <button
                  onClick={() => setPeriodoPreset('año')}
                  className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-4 py-2 rounded-xl transition-colors"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Ver todo el año
                </button>
              )}
            </div>
          )}

          {/* ── GRÁFICO ── */}
          <Card className="border-0 shadow-sm ring-1 ring-slate-100 rounded-2xl bg-white">
            <CardHeader className="px-7 pt-7 pb-2">
              <CardTitle className="text-sm font-semibold text-slate-500 flex items-center gap-2 uppercase tracking-wider">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                Ingresos en el tiempo
              </CardTitle>
            </CardHeader>
            <CardContent className="px-7 pb-7 pt-2">
              {salesError ? (
                <div role="alert" className="p-6 text-sm text-slate-600">{t("financeDash.error", "No se pudo consultar el historial de ventas.")} <button type="button" className="underline" onClick={() => retrySales()}>{t("common.retry", "Reintentar")}</button></div>
              ) : loadingSales ? (
                <div className="p-6 text-sm text-slate-500">{t("financeDash.calculating", "Calculando métricas...")}</div>
              ) : dataLinea.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={dataLinea} margin={{ top: 8, right: 4, bottom: 4, left: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" />
                    <XAxis
                      dataKey="fecha"
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={v => `₡${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={v => [fmt(v), 'Ingresos']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '0',
                        boxShadow: '0 4px 24px rgba(0,0,0,0.07)',
                        fontSize: '13px',
                        padding: '8px 14px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, fill: '#10b981', strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[280px] flex flex-col items-center justify-center gap-3">
                  <TrendingUp className="w-8 h-8 text-slate-200" />
                  <p className="text-sm text-slate-400">{t('financeDash.noChart','No hay movimiento de ingresos para graficar en este período.')}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── INSIGHT ── */}
          {insight && (
            <div className="flex items-start gap-3 rounded-2xl px-6 py-4 bg-emerald-50 border border-emerald-100">
              <Lightbulb className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              <p className="text-sm text-emerald-800 leading-relaxed">{insight}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}