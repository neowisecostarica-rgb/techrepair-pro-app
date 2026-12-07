import { confirmedSentQuote } from '@/components/cotizacion/confirmedQuote';
import { quoteConversionError, quoteSaleState } from '@/components/pos/saleInteraction';
import { useI18n } from '@/i18n';
import { formatDateTime, formatDate } from '@/i18n/format';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { readWorkshopRows } from '@/api/workshopRead';
import { getIdentityOrganization } from '@/api/identity';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import PageGuard from '@/components/guards/PageGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Eye, FileText, CheckCircle2, XCircle, Clock, ArrowRight, ShoppingCart, Plus, Pencil, Send, LinkIcon, Printer } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { resolveCrmQuoteFocus, verifiedCrmQuoteCustomer } from '@/components/cotizacion/crmQuoteFocus';
import FormularioCotizacion from '@/components/cotizacion/FormularioCotizacion';
import { descargarDocumentoCotizacion } from '@/components/ventas/descargarDocumentoCotizacion';
import { useAuthContext } from '@/components/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { getPublicBaseUrl } from '@/components/ventas/getPublicBaseUrl';
import { useToast } from '@/components/ui/use-toast';

export default function VentasCotizaciones() {
  return (
    <PageGuard allowedRoles={['SALES', 'ORG_ADMIN', 'BRANCH_ADMIN']}>
      <VentasCotizacionesContent />
    </PageGuard>
  );
}

function VentasCotizacionesContent() {
  const { t, locale } = useI18n();
  const { effectiveOrgId, user, userAccount, effectiveRole, authorizationReady, hasCapability } = useAuthContext();
  const location = useLocation();
  const rawFocus = location.state?.crmQuoteFocus;
  const focus = resolveCrmQuoteFocus(rawFocus, { organizationId: effectiveOrgId, userId: user?.id, branchId: userAccount?.branch_id ?? null, role: effectiveRole, authorized: authorizationReady && hasCapability('QUOTE_OPERATIONS') });
  const focusedCustomerQuery = useQuery({
    queryKey: ['crm-quote-customer', focus?.organizationId, focus?.userId, focus?.branchId, focus?.role, focus?.clienteId],
    queryFn: () => base44.entities.Cliente.filter({ id: focus.clienteId, organization_id: focus.organizationId }, '-created_date', 1),
    enabled: !!focus, retry: false, staleTime: 0, refetchOnMount: 'always',
  });
  const focusedCustomer = !focusedCustomerQuery.isFetching && !focusedCustomerQuery.isError ? verifiedCrmQuoteCustomer(focus, focusedCustomerQuery.data) : null;
  const inventoryBranchId = userAccount?.branch_id;
  const inventoryOrganizationWide = userAccount?.role === 'ORG_ADMIN';
  const { data: productosCotizacion = [] } = useQuery({
    queryKey: ['quote-product-photos', effectiveOrgId, inventoryOrganizationWide ? 'all' : inventoryBranchId],
    queryFn: () => base44.entities.Inventario.filter({
      organization_id: effectiveOrgId,
      ...(!inventoryOrganizationWide ? { branch_id: inventoryBranchId } : {}),
    }, '-created_date', 500),
    enabled: !!effectiveOrgId && (inventoryOrganizationWide || !!inventoryBranchId),
  });
  const { toast } = useToast();
  const { data: organization } = useQuery({
    queryKey: ['org-ventascot', effectiveOrgId],
    queryFn: async () => {
      const result = await getIdentityOrganization(effectiveOrgId);
      return result.organization || null;
    },
    enabled: !!effectiveOrgId,
  });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busqueda, setBusqueda] = useState('');
  const [cotizacionSeleccionada, setCotizacionSeleccionada] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [showNuevaCotizacion, setShowNuevaCotizacion] = useState(false);
  const [cotizacionEditar, setCotizacionEditar] = useState(null);
  React.useEffect(() => { setShowNuevaCotizacion(false); setCotizacionEditar(null); setCotizacionSeleccionada(null); }, [effectiveOrgId, user?.id, effectiveRole, userAccount?.branch_id, location.key]);
  const [sendingQuoteId, setSendingQuoteId] = useState(null);
  const quoteActionRef = React.useRef(false);

  const emitirEnlaceCotizacion = async (quoteId) => {
    const response = await base44.functions.invoke('issuePublicDocumentToken', {
      type: 'quote',
      resource_id: quoteId,
      correlation_id: crypto.randomUUID(),
    });
    const token = response?.data?.token;
    if (!token) throw new Error(response?.data?.error || 'No se pudo emitir el enlace de cotizacion');
    return `${getPublicBaseUrl(organization)}/PortalCotizacion?token=${token}`;
  };

  const enviarCotizacion = async (cotizacion) => {
    if (!cotizacion || sendingQuoteId || quoteActionRef.current) return;
    if (cotizacion.requiere_aprobacion && !cotizacion.aprobada_por) {
      toast({ variant: 'destructive', title: 'Aprobación requerida', description: 'El descuento aplicado requiere aprobación antes de continuar.' });
      return;
    }
    quoteActionRef.current = true;
    setSendingQuoteId(cotizacion.id);
    try {
      const response = await base44.functions.invoke('approveCotizacion', {
        cotizacion_id: cotizacion.id,
        expected_updated_date: cotizacion.updated_date,
        canal_envio: 'link',
      });
      if (!response?.data?.success) throw new Error(response?.data?.error || 'El servidor no confirmó el envío de la cotización');
      const updatedQuote = confirmedSentQuote(response.data, cotizacion);
      void Promise.allSettled(['cotizaciones-ventas','cotizaciones','cotizaciones-op','cotizaciones-metricas','ordenes','expediente-ot','expediente-cotizaciones'].map(key=>Promise.resolve().then(()=>queryClient.invalidateQueries({queryKey:[key]}))));
      setCotizacionSeleccionada(updatedQuote);
      try {
        const link = await emitirEnlaceCotizacion(cotizacion.id);
        await navigator.clipboard.writeText(link);
        toast({ title: 'Cotización lista para compartir', description: 'La cotización cambió a enviada y el enlace se copió. Compartilo con el cliente.' });
      } catch (sharingError) {
        toast({ variant: 'destructive', title: 'Cotización preparada; enlace no copiado', description: 'El cambio de estado se guardó, pero no pudimos copiar el enlace. Usá Copiar Link para reintentarlo.' });
      }
    } catch (error) {
      toast({ variant: 'destructive', title: 'No se pudo preparar la cotización', description: error?.message === 'QUOTE_SEND_UNCONFIRMED' ? 'Envío no confirmado. Consultá la cotización antes de repetir.' : error?.message || 'Volvé a intentarlo.' });
    } finally {
      quoteActionRef.current = false;
      setSendingQuoteId(null);
    }
  };

  // Escuchar eventos de cotización creada/actualizada
  React.useEffect(() => {
    const handleCotizacionCreada = (e) => {
      setShowNuevaCotizacion(false);
      setCotizacionSeleccionada(e.detail);
    };
    const handleCotizacionActualizada = (e) => {
      setShowNuevaCotizacion(false);
      setCotizacionSeleccionada(e.detail);
    };
    window.addEventListener('cotizacion-creada', handleCotizacionCreada);
    window.addEventListener('cotizacion-actualizada', handleCotizacionActualizada);
    return () => {
      window.removeEventListener('cotizacion-creada', handleCotizacionCreada);
      window.removeEventListener('cotizacion-actualizada', handleCotizacionActualizada);
    };
  }, []);

  const { data: cotizaciones = [], isLoading, isError: quotesFailed, refetch: retryQuotes } = useQuery({
    queryKey: ['cotizaciones-ventas', effectiveOrgId,user?.id,userAccount?.id,effectiveRole],
    queryFn: () => readWorkshopRows((name,payload)=>base44.functions.invoke(name,payload),'Cotizacion',effectiveOrgId),
    retry:false,
    select: (data) => data.sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime()),
    enabled: !!effectiveOrgId
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes-cot', effectiveOrgId],
    queryFn: () => base44.entities.Cliente.filter({ organization_id: effectiveOrgId }, '-created_date', 500),
    enabled: !!effectiveOrgId
  });

  const { data: ordenesTrabajo = [] } = useQuery({
    queryKey: ['ot-cot', effectiveOrgId],
    queryFn: () => base44.entities.OrdenTrabajo.filter({ organization_id: effectiveOrgId }, '-created_date', 500),
    enabled: !!effectiveOrgId
  });

  const getClienteName = (clienteId) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return cliente?.nombre_completo || 'Sin cliente';
  };

  const getOT = (otId) => {
    if (!otId) return null;
    return ordenesTrabajo.find(o => o.id === otId);
  };

  const convertirAVenta = (cotizacion) => {
    const error = quoteConversionError(cotizacion);
    if (error) { toast({ variant: 'destructive', title: 'Conversión no disponible', description: error }); return; }
    navigate(createPageUrl('PuntoVenta'), { state: quoteSaleState(cotizacion) });
  };

  const cotizacionesFiltradas = cotizaciones.filter(c => {
    if (rawFocus && (!focusedCustomer || c.cliente_id !== focusedCustomer.id)) return false;
    if (busqueda) {
      const cliente = getClienteName(c.cliente_id).toLowerCase();
      const total = c.total.toString();
      const ot = getOT(c.orden_trabajo_id);
      const otCodigo = ot?.codigo_ot?.toLowerCase() || '';
      if (!cliente.includes(busqueda.toLowerCase()) && 
          !total.includes(busqueda) && 
          !otCodigo.includes(busqueda.toLowerCase())) {
        return false;
      }
    }

    if (filtroEstado !== 'todas' && c.estado !== filtroEstado) {
      return false;
    }

    return true;
  });

  const estadoConfig = {
    borrador: { color: 'bg-slate-100 text-slate-700', icon: FileText, label: 'Borrador', i18nKey: 'quotes.draft', indicador: '⚪' },
    enviada: { color: 'bg-blue-100 text-blue-700', icon: Clock, label: 'Enviada', i18nKey: 'quotes.sent', indicador: '🟢' },
    aprobada: { color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2, label: 'Aprobada', i18nKey: 'quotes.approved', indicador: '🟢' },
    rechazada: { color: 'bg-red-100 text-red-700', icon: XCircle, label: 'Rechazada', i18nKey: 'quotes.rejected', indicador: '🔴' },
    vencida: { color: 'bg-orange-100 text-orange-700', icon: XCircle, label: 'Vencida', i18nKey: 'quotes.expired', indicador: '🔴' },
  };

  if (quotesFailed) return <div role="alert" className="rounded-lg border p-4 space-y-3"><p>{t('common.error','No se pudo confirmar el listado de cotizaciones.')}</p><Button variant="outline" onClick={()=>retryQuotes()}>{t('retry','Reintentar')}</Button></div>;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600">{t('quotes.loading','Cargando cotizaciones...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{t('quotes.title','Cotizaciones')}</h1>
          <p className="text-slate-600">{t('quotes.subtitle','Gestión de cotizaciones comerciales')}</p>
        </div>
        <Button
          disabled={!!rawFocus && !focusedCustomer}
          onClick={() => {
            setCotizacionEditar(null);
            setShowNuevaCotizacion(true);
          }}
          className="bg-teal-700 hover:bg-teal-800 hover:shadow-lg transition-all"
        >
          <Plus className="w-5 h-5 mr-2" />
          Nueva Cotización
        </Button>
      </div>

      {rawFocus && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3" role="status">
        <div>{focusedCustomer ? <><strong>{t('quotes.customer','Cliente')}: </strong>{focusedCustomer.nombre_completo}</> : focusedCustomerQuery.isFetching ? t('customers.loading','Cargando expediente del cliente...') : t('customers.loadError','No se pudo cargar el expediente del cliente.')}</div>
        <Button variant="outline" onClick={() => navigate(createPageUrl('VentasCotizaciones'), { replace: true, state: null })}>{t('quotes.title','Cotizaciones')} · {t('quotes.allStates','Todos los estados')}</Button>
      </div>}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Cotizaciones Registradas ({cotizacionesFiltradas.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {/* Filtros */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 flex-1">
              <Search className="w-4 h-4 text-slate-400" />
              <Input
                placeholder={t('quotes.search','Buscar por cliente, OT o monto...')}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="flex-1"
              />
            </div>
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-md"
            >
              <option value="todas">{t('quotes.allStates','Todos los estados')}</option>
              <option value="borrador">{t('quotes.draft', 'Borrador')}</option>
              <option value="enviada">{t('quotes.sent', 'Enviada')}</option>
              <option value="aprobada">{t('quotes.approved', 'Aprobada')}</option>
              <option value="rechazada">{t('quotes.rejected', 'Rechazada')}</option>
              <option value="vencida">{t('quotes.expired', 'Vencida')}</option>
            </select>
          </div>

          {/* Lista */}
          <div className="space-y-3">
            {cotizacionesFiltradas.map((cot) => {
              const config = estadoConfig[cot.estado];
              const Icon = config.icon;
              const ot = getOT(cot.orden_trabajo_id);

              return (
                <div
                  key={cot.id}
                  className="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="text-2xl">{config.indicador}</div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className={`${config.color} border-0`}>
                          <Icon className="w-3 h-3 mr-1" />
                          {config.label}
                        </Badge>
                        {cot.requiere_aprobacion && !cot.aprobada_por && (
                          <Badge className="bg-yellow-100 text-yellow-700 border-0 text-xs">
                            Requiere Aprobación
                          </Badge>
                        )}
                      </div>
                      <p className="font-semibold text-slate-900">
                        {getClienteName(cot.cliente_id)} - ₡{cot.total.toLocaleString()}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                        <span>{cot.items?.length || 0} ítems</span>
                        {ot && (
                          <Badge variant="outline" className="text-xs">
                            {ot.codigo_ot}
                          </Badge>
                        )}
                        {cot.valida_hasta && (
                          <span>Válida hasta: {formatDate(cot.valida_hasta, locale, {year:'numeric',month:'2-digit',day:'2-digit'})}</span>
                        )}
                      </div>
                      {cot.ultimo_envio && (
                        <p className="text-xs text-slate-500">
                          📤 Enviada por {cot.ultimo_envio.canal === 'whatsapp' ? 'WhatsApp' : cot.ultimo_envio.canal === 'correo' ? 'Email' : 'Link'} - {formatDateTime(cot.ultimo_envio.fecha, locale, {year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => setCotizacionSeleccionada(cot)}
                      variant="outline"
                      size="sm"
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      Ver
                    </Button>
                    {cot.orden_trabajo_id && (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                      >
                        <Link to={createPageUrl('OrdenesTrabajo')}>
                          <ArrowRight className="w-3 h-3 mr-1" />
                          Ir a OT
                        </Link>
                      </Button>
                    )}
                    {!quoteConversionError(cot) && (
                      <Button
                        onClick={() => convertirAVenta(cot)}
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <ShoppingCart className="w-3 h-3 mr-1" />
                        Convertir a Venta
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}

            {cotizacionesFiltradas.length === 0 && (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">{t('quotes.empty','No se encontraron cotizaciones')}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal Detalle */}
      <Dialog open={!!cotizacionSeleccionada} onOpenChange={() => setCotizacionSeleccionada(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{t('quotes.detail','Detalle de Cotización')}</span>
              {cotizacionSeleccionada && (
                <Badge className={estadoConfig[cotizacionSeleccionada.estado].color}>
                  {t(estadoConfig[cotizacionSeleccionada.estado].i18nKey, estadoConfig[cotizacionSeleccionada.estado].label)}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          {cotizacionSeleccionada && (
            <div className="space-y-6 mt-4">
              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg">
                <div>
                  <p className="text-xs text-slate-500">{t('finalI18n.customer','Cliente')}</p>
                  <p className="font-semibold text-slate-900">
                    {getClienteName(cotizacionSeleccionada.cliente_id)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Estado</p>
                  <Badge className={estadoConfig[cotizacionSeleccionada.estado].color}>
                    {t(estadoConfig[cotizacionSeleccionada.estado].i18nKey, estadoConfig[cotizacionSeleccionada.estado].label)}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Vendedor</p>
                  <p className="text-slate-900">{cotizacionSeleccionada.vendedor_nombre}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Fecha</p>
                  <p className="text-slate-900">
                    {formatDate(cotizacionSeleccionada.created_date, locale)}
                  </p>
                </div>
              </div>

              {/* Items */}
              <div>
                <h4 className="font-semibold text-slate-900 mb-3">{t('quotes.items','Ítems de la Cotización')}</h4>
                <div className="space-y-2">
                  {cotizacionSeleccionada.items?.map((item, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded-lg">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          {productosCotizacion.find(product => product.id === item.referencia_id)?.foto_url && (
                            <img
                              src={productosCotizacion.find(product => product.id === item.referencia_id).foto_url}
                              alt={item.descripcion || 'Producto'}
                              className="h-12 w-12 rounded-md object-cover border border-slate-200"
                            />
                          )}
                          <div>
                          <p className="font-medium text-slate-900">{item.descripcion}</p>
                          <p className="text-xs text-slate-500">
                            {item.cantidad} x ₡{item.precio_unitario?.toLocaleString()}
                            {item.descuento_porcentaje > 0 && ` (-${item.descuento_porcentaje}%)`}
                          </p>
                          </div>
                        </div>
                        <p className="font-semibold text-slate-900">₡{item.subtotal?.toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totales */}
              <div className="border-t pt-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">Subtotal:</span>
                    <span className="font-medium">₡{cotizacionSeleccionada.subtotal?.toLocaleString()}</span>
                  </div>
                  {cotizacionSeleccionada.descuento_total > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">Descuento:</span>
                      <span className="font-medium text-emerald-600">-₡{cotizacionSeleccionada.descuento_total?.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">IVA (13%):</span>
                    <span className="font-medium">₡{cotizacionSeleccionada.impuesto?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold border-t pt-2">
                    <span>Total:</span>
                    <span className="text-emerald-600">₡{cotizacionSeleccionada.total?.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {cotizacionSeleccionada.notas && (
                <div>
                  <h4 className="font-semibold text-slate-900 mb-2">Notas</h4>
                  <p className="text-sm text-slate-600">{cotizacionSeleccionada.notas}</p>
                </div>
              )}

              {cotizacionSeleccionada.ultimo_envio && (
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <strong>Último envío:</strong> {cotizacionSeleccionada.ultimo_envio.canal === 'whatsapp' ? 'WhatsApp' : cotizacionSeleccionada.ultimo_envio.canal === 'correo' ? 'Correo Electrónico' : 'Link Compartido'}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    {formatDateTime(cotizacionSeleccionada.ultimo_envio.fecha, locale)} por {cotizacionSeleccionada.ultimo_envio.enviado_por_nombre}
                  </p>
                </div>
              )}

              {/* Acciones según estado */}
              <div className="border-t pt-6">
                <h4 className="font-semibold text-slate-900 mb-4">{t('quotes.actions','Acciones Disponibles')}</h4>
                <div className="flex flex-wrap gap-3">
                  {cotizacionSeleccionada.estado === 'borrador' && (
                    <>
                      <Button
                        onClick={() => {
                          setCotizacionEditar(cotizacionSeleccionada);
                          setCotizacionSeleccionada(null);
                          setShowNuevaCotizacion(true);
                        }}
                        variant="outline"
                        className="border-slate-300"
                      >
                        <Pencil className="w-4 h-4 mr-2" />
                        Editar Cotización
                      </Button>
                      <Button
                        onClick={() => enviarCotizacion(cotizacionSeleccionada)}
                        disabled={!!sendingQuoteId}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        {sendingQuoteId === cotizacionSeleccionada.id ? 'Preparando cotización…' : 'Preparar y copiar enlace'}
                      </Button>
                    </>
                  )}
                  {(cotizacionSeleccionada.estado === 'enviada' || cotizacionSeleccionada.estado === 'aprobada') && (
                    <>
                      <Button
                        onClick={async () => {
                          try {
                            const link = await emitirEnlaceCotizacion(cotizacionSeleccionada.id);
                            await navigator.clipboard.writeText(link);
                            toast({ title: 'Enlace copiado', description: 'Ya puedes compartirlo con el cliente.' });
                          } catch {
                            toast({ variant: 'destructive', title: 'No se pudo copiar el enlace', description: 'Reintentá desde Copiar Link.' });
                          }
                        }}
                        variant="outline"
                        className="bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                      >
                        <LinkIcon className="w-4 h-4 mr-2" />
                        Copiar Link
                      </Button>
                      <Button
                        onClick={() => descargarDocumentoCotizacion(
                          cotizacionSeleccionada,
                          clientes.find(c => c.id === cotizacionSeleccionada.cliente_id),
                          organization,
                          'proforma',
                        )}
                        variant="outline"
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Proforma PDF
                      </Button>
                      <Button
                        onClick={async () => {
                          try {
                            const link = await emitirEnlaceCotizacion(cotizacionSeleccionada.id);
                            window.open(link, '_blank', 'noopener,noreferrer');
                          } catch {
                            toast({ variant: 'destructive', title: 'No se pudo abrir la cotización', description: 'Reintentá la impresión.' });
                          }
                        }}
                        variant="outline"
                      >
                        <Printer className="w-4 h-4 mr-2" />
                        Imprimir
                      </Button>
                    </>
                  )}
                  <Button
                    onClick={() => setCotizacionSeleccionada(null)}
                    variant="outline"
                  >
                    Cerrar
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Nueva Cotización */}
      <Dialog open={showNuevaCotizacion && (!rawFocus || !!focusedCustomer)} onOpenChange={(open) => {
        setShowNuevaCotizacion(open);
        if (!open) setCotizacionEditar(null);
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{cotizacionEditar ? t('quotes.edit','Editar Cotización') : t('quotes.new','Nueva Cotización')}</DialogTitle>
          </DialogHeader>
          
          <FormularioCotizacion
            clienteId={cotizacionEditar ? null : focusedCustomer?.id ?? null}
            ordenTrabajoId={null}
            user={user}
            userAccount={userAccount}
            clientes={clientes}
            cotizacionEditar={cotizacionEditar}
            onGuardar={(cot) => {
              setShowNuevaCotizacion(false);
              setCotizacionEditar(null);
              setCotizacionSeleccionada(cot);
            }}
            onCancelar={() => {
              setShowNuevaCotizacion(false);
              setCotizacionEditar(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}