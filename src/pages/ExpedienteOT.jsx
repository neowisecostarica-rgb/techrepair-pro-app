/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SFHS: ExpedienteOT — Página Principal
 * ═══════════════════════════════════════════════════════════════════════════
 * STATUS: ACTIVE
 * ROUTE: /expediente/:id
 * DESCRIPTION: Expediente OT Unificado V1. Centro de mando completo por OT.
 * PHASES: F1 (Estructura) + F2 (Header) + F3 (Centro Mando) + F4 (Timeline)
 *         + F5 (Técnica) + F6 (Comercial)
 * ═══════════════════════════════════════════════════════════════════════════
 */

import { useI18n } from '@/i18n';
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { readWorkshopRecord, readWorkshopRows } from '@/api/workshopRead';
import { functionalSecurityCopy } from '@/config/functionalSecurityCopy';
import { listIdentityAccounts } from '@/api/identity';
import { useAuthContext } from '@/components/contexts/AuthContext';
import { Loader2, ArrowLeft, AlertCircle, Recycle, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import ExpedienteHeader from '@/components/expediente/ExpedienteHeader';
import CentroMando from '@/components/expediente/CentroMando';
import TimelineViewer from '@/components/expediente/TimelineViewer';
import ExpedienteTecnico from '@/components/expediente/ExpedienteTecnico';
import ExpedienteComercial from '@/components/expediente/ExpedienteComercial';
import PageGuard from '@/components/guards/PageGuard';

export default function ExpedienteOT() {
  return (
    <PageGuard allowedRoles={['SALES', 'ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN', 'CUSTOMER_SERVICE']}>
      <ExpedienteOTContent />
    </PageGuard>
  );
}

function ExpedienteOTContent() {
  const { t, locale } = useI18n();
  const securityCopy = functionalSecurityCopy(locale);
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { effectiveOrgId, effectiveRole, user, userAccount } = useAuthContext();
  const invoke=(name,payload)=>base44.functions.invoke(name,payload);
  const identityScope=[effectiveOrgId,user?.id,userAccount?.id,effectiveRole];
  const canReadCommercial = ['ORG_ADMIN', 'BRANCH_ADMIN', 'SALES', 'CUSTOMER_SERVICE'].includes(effectiveRole);
  const canReadQuality = ['ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN'].includes(effectiveRole);

  // Callback para que los subcomponentes (AccionesCustodia) refresquen la OT
  const handleOTUpdated = () => {
    queryClient.invalidateQueries({ queryKey: ['expediente-ot', id] });
  };

  // ── Carga de OT principal ─────────────────────────────────────────────────
  const { data: ot, isLoading: loadingOT, isError: otLoadFailed, error: otLoadError, refetch: retryOTLoad } = useQuery({
    queryKey: ['expediente-ot', id, ...identityScope],
    queryFn: () => readWorkshopRecord(invoke,'OrdenTrabajo',effectiveOrgId,id),
    enabled: !!id && !!effectiveOrgId,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: false, // Las mutaciones invalidan esta OT; no sondea cada 10 segundos.
  });

  // ── Carga paralela de datos relacionados ─────────────────────────────────
  const { data: cliente } = useQuery({
    queryKey: ['expediente-cliente', ot?.cliente_id, ...identityScope],
    queryFn: () => readWorkshopRecord(invoke,'Cliente',effectiveOrgId,ot.cliente_id),
    enabled: !!ot?.cliente_id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: equipo } = useQuery({
    queryKey: ['expediente-equipo', ot?.equipo_id, ...identityScope],
    queryFn: () => readWorkshopRecord(invoke,'Equipo',effectiveOrgId,ot.equipo_id),
    enabled: !!ot?.equipo_id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: tecnico } = useQuery({
    queryKey: ['expediente-tecnico', ot?.tecnico_asignado_id, ...identityScope],
    queryFn: () => listIdentityAccounts(effectiveOrgId).then(({ accounts }) =>
      accounts.find(account => account.user_id === ot.tecnico_asignado_id)
    ),
    enabled: !!ot?.tecnico_asignado_id,
    staleTime: 5 * 60 * 1000,
  });

  // ── Carga de ventas relacionadas (para indicadores del header) ────────────
  const ventasQuery = useQuery({
    queryKey: ['expediente-ventas', id, ...identityScope],
    queryFn: () => readWorkshopRows(invoke,'Venta',effectiveOrgId,{referencia_ot_id:id}),
    enabled: !!ot?.id && canReadCommercial,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: false,
    retry: false,
  });

  // ── Carga de cotizaciones ─────────────────────────────────────────────────
  const cotizacionesQuery = useQuery({
    queryKey: ['expediente-cotizaciones', id, ...identityScope],
    queryFn: () => readWorkshopRows(invoke,'Cotizacion',effectiveOrgId,{orden_trabajo_id:id}),
    enabled: !!ot?.id && canReadCommercial,
    staleTime: 60 * 1000,
  });

  // ── Registros contextuales avanzados ─────────────────────────────────────
  // Permanecen como capabilities, pero su contexto natural es la OT.
  const { data: noConformidades = [] } = useQuery({
    queryKey: ['expediente-no-conformidades', id],
    queryFn: () => base44.entities.NoConformidad.filter({ orden_trabajo_id: id }),
    enabled: !!id && canReadQuality,
    staleTime: 60 * 1000,
  });

  const { data: reciclaje = [] } = useQuery({
    queryKey: ['expediente-reciclaje', id],
    queryFn: () => base44.entities.Reciclaje.filter({ orden_trabajo_id: id }),
    enabled: !!id && ['ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN'].includes(effectiveRole),
    staleTime: 60 * 1000,
  });

  // ── Estados de pago derivados ────────────────────────────────────────────
  const commercialConfirmed = canReadCommercial && ventasQuery.isSuccess && !ventasQuery.isError && cotizacionesQuery.isSuccess && !cotizacionesQuery.isError;
  const ventas = commercialConfirmed ? ventasQuery.data : [];
  const cotizaciones = commercialConfirmed ? cotizacionesQuery.data : [];
  const commercialLoading = ventasQuery.isPending || cotizacionesQuery.isPending;
  const ventaPagada = ventas.find(v => v.estado === 'pagada' && v.tipo_concepto !== 'revision_diagnostico');
  const revisionPagada = ot?.diagnostico_habilitado;
  const cotizacionAprobada = cotizaciones.find(c => c.estado === 'aprobada');

  // ── Loading / Error states ────────────────────────────────────────────────
  if (loadingOT) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mr-3" />
        <span className="text-slate-500">{t('sweep.loadingRecord','Cargando expediente...')}</span>
      </div>
    );
  }

  if (otLoadFailed) {
    return (
      <div role="alert" className="max-w-xl mx-auto mt-16 text-center space-y-4">
        <AlertCircle className="w-16 h-16 text-amber-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">No se pudo consultar el expediente</h2>
        <p className="text-slate-600">No podemos confirmar el estado de la orden en este momento. {otLoadError?.message || 'Revisá la conexión e intentá de nuevo.'}</p>
        <div className="flex justify-center gap-2">
          <Button onClick={() => retryOTLoad()}>Reintentar consulta</Button>
          <Button variant="outline" onClick={() => navigate('/OrdenesTrabajo')}>Volver a Órdenes</Button>
        </div>
      </div>
    );
  }

  if (!ot) {
    return (
      <div className="max-w-xl mx-auto mt-16 text-center">
        <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Expediente no encontrado</h2>
        <p className="text-slate-500 mb-6">La orden de trabajo solicitada no existe o no tienes acceso.</p>
        <Button variant="outline" onClick={() => navigate('/OrdenesTrabajo')}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Volver a Órdenes
        </Button>
      </div>
    );
  }

  // Guard multitenant
  if (ot.organization_id !== effectiveOrgId) {
    return (
      <div className="max-w-xl mx-auto mt-16 text-center">
        <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Acceso denegado</h2>
        <Button variant="outline" onClick={() => navigate('/OrdenesTrabajo')}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Volver
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4">

      {/* ── Navegación de regreso ──────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/OrdenesTrabajo')}
          className="text-slate-500 hover:text-slate-900 -ml-2"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Órdenes
        </Button>
        <span className="text-slate-300">/</span>
        <span className="text-sm text-slate-600 font-mono">{ot.codigo_ot}</span>
      </div>

      {/* ── FASE 2: Header Ejecutivo ───────────────────────────────────────── */}
      <ExpedienteHeader
        ot={ot}
        cliente={cliente}
        equipo={equipo}
        tecnico={tecnico}
        revisionPagada={revisionPagada}
        cotizacionAprobada={commercialConfirmed ? !!cotizacionAprobada : null}
        ventaPagada={commercialConfirmed ? !!ventaPagada : null}
      />

      {/* ── Centro de mando: la OT es la fuente única de verdad operativa ─── */}
      <CentroMando ot={ot} effectiveRole={effectiveRole} />

      {/* ── Contexto avanzado ligado a esta OT ─────────────────────────────── */}
      {(noConformidades.length > 0 || reciclaje.length > 0) && (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="mr-auto">
                <p className="text-sm font-semibold text-slate-900">Registros vinculados</p>
                <p className="text-xs text-slate-500">Calidad y disposición forman parte de la historia de esta orden.</p>
              </div>
              {noConformidades.length > 0 && (
                <Badge variant="outline" className="gap-1.5 border-amber-200 text-amber-700">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {noConformidades.length} no conformidad{noConformidades.length === 1 ? '' : 'es'}
                </Badge>
              )}
              {reciclaje.length > 0 && (
                <Badge variant="outline" className="gap-1.5 border-emerald-200 text-emerald-700">
                  <Recycle className="w-3.5 h-3.5" />
                  {reciclaje.length} registro{reciclaje.length === 1 ? '' : 's'} de reciclaje
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Cuerpo principal en tabs ───────────────────────────────────────── */}
      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className={`grid w-full ${canReadCommercial ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <TabsTrigger value="timeline">📋 Bitácora</TabsTrigger>
          <TabsTrigger value="tecnico">🔬 {t('finalI18n.technician','Técnico')}</TabsTrigger>
          {canReadCommercial && <TabsTrigger value="comercial">💰 Comercial</TabsTrigger>}
        </TabsList>

        {/* ── FASE 4: Timeline ──────────────────────────────────────────────── */}
        <TabsContent value="timeline" className="mt-4">
          <TimelineViewer
            ordenTrabajoId={id}
            organizationId={effectiveOrgId}
          />
        </TabsContent>

        {/* ── FASE 5: Integración Técnica ───────────────────────────────────── */}
        <TabsContent value="tecnico" className="mt-4">
          <ExpedienteTecnico
            ot={ot}
            organizationId={effectiveOrgId}
            effectiveRole={effectiveRole}
            cliente={cliente}
            equipo={equipo}
            tecnico={tecnico}
            onOTUpdated={handleOTUpdated}
          />
        </TabsContent>

        {/* ── FASE 6: Integración Comercial ─────────────────────────────────── */}
        {canReadCommercial && (
          <TabsContent value="comercial" className="mt-4">
            {!commercialConfirmed ? <div role={commercialLoading?'status':'alert'} className="rounded-lg border p-4 text-sm text-slate-600">
              <p>{commercialLoading?t('closure.loading','Cargando…'):securityCopy.unconfirmed}</p>
              {!commercialLoading&&<Button variant="outline" onClick={()=>{ventasQuery.refetch();cotizacionesQuery.refetch();}}>{t('retry','Reintentar')}</Button>}
            </div> : <ExpedienteComercial
              ot={ot}
              ventas={ventas}
              cotizaciones={cotizaciones}
              effectiveRole={effectiveRole}
            />}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}