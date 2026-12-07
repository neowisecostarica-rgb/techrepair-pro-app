import { useI18n } from '@/i18n';
import React, { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { readWorkshopRows } from '@/api/workshopRead';
import PageGuard from '@/components/guards/PageGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Eye, Shield, Copy, ExternalLink, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuthContext } from '@/components/contexts/AuthContext';
import { issuePublicLink } from '@/api/publicLinks';
import { useToast } from '@/components/ui/use-toast';

export default function VentasGarantias() {
  return (
    <PageGuard allowedRoles={['SALES', 'ORG_ADMIN', 'BRANCH_ADMIN']}>
      <VentasGarantiasContent />
    </PageGuard>
  );
}

function VentasGarantiasContent() {
  const { t } = useI18n();
  const { toast } = useToast();
  const { effectiveOrgId, userAccount, effectiveRole, user } = useAuthContext();
  const isOrgAdmin = effectiveRole === 'ORG_ADMIN';
  const branchFilter = !isOrgAdmin && userAccount?.branch_id ? { branch_id: userAccount.branch_id } : {};
  const [busqueda, setBusqueda] = useState('');
  const [garantiaSeleccionada, setGarantiaSeleccionada] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState('ACTIVA');
  const [copiedToken, setCopiedToken] = useState(null);
  const linkLock = useRef(false);
  const canRead = !!effectiveOrgId && (isOrgAdmin || !!userAccount?.branch_id);

  // Detectar filtro "porVencer" desde query params
  const urlParams = new URLSearchParams(window.location.search);
  const filtroPorVencer = urlParams.get('porVencer') === 'true';

  const { data: garantias = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['garantias-ventas', effectiveOrgId, isOrgAdmin ? 'all' : userAccount?.branch_id,user?.id,userAccount?.id],
    queryFn: () => readWorkshopRows((name,payload)=>base44.functions.invoke(name,payload),'Garantia',effectiveOrgId,branchFilter),
    retry:false,
    select: (data) => data.sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime()),
    enabled: canRead
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes-gar', effectiveOrgId, isOrgAdmin ? 'all' : userAccount?.branch_id],
    queryFn: () => base44.entities.Cliente.filter({ organization_id: effectiveOrgId, ...branchFilter }, '-created_date', 500),
    enabled: canRead
  });

  const { data: ordenesTrabajo = [] } = useQuery({
    queryKey: ['ot-gar', effectiveOrgId, isOrgAdmin ? 'all' : userAccount?.branch_id],
    queryFn: () => base44.entities.OrdenTrabajo.filter({ organization_id: effectiveOrgId, ...branchFilter }, '-created_date', 500),
    enabled: canRead
  });

  const { data: ventas = [] } = useQuery({
    queryKey: ['ventas-gar', effectiveOrgId, isOrgAdmin ? 'all' : userAccount?.branch_id],
    queryFn: () => base44.entities.Venta.filter({ organization_id: effectiveOrgId, ...branchFilter }, '-created_date', 500),
    enabled: canRead
  });

  const getClienteName = (clienteId) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return cliente?.nombre_completo || t('warranty.noClient','Sin cliente');
  };

  const getClienteTelefono = (clienteId) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return cliente?.telefono;
  };

  const getOrigen = (garantia) => {
    if (garantia.origen_tipo === 'OT') {
      const ot = ordenesTrabajo.find(o => o.id === garantia.origen_id);
      return ot?.codigo_ot || t('warranty.otNotFound','OT no encontrada');
    } else {
      const venta = ventas.find(v => v.id === garantia.origen_id);
      return venta ? `${t('warranty.sale','Venta')} ₡${venta.total.toLocaleString()}` : t('warranty.saleNotFound','Venta no encontrada');
    }
  };

  const calcularDiasParaVencer = (fechaFin) => {
    const hoy = new Date();
    const fin = new Date(fechaFin);
    const diffTime = fin.getTime() - hoy.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getEstadoEfectivo = (garantia) => {
    const hoy = new Date().toISOString().slice(0, 10);
    return garantia.estado === 'ACTIVA' && garantia.fecha_fin < hoy ? 'VENCIDA' : garantia.estado;
  };

  const garantiasFiltradas = garantias.filter(g => {
    if (busqueda) {
      const cliente = getClienteName(g.cliente_id).toLowerCase();
      const origen = getOrigen(g).toLowerCase();
      if (!cliente.includes(busqueda.toLowerCase()) && !origen.includes(busqueda.toLowerCase())) {
        return false;
      }
    }

    const estadoEfectivo = getEstadoEfectivo(g);
    if (filtroEstado !== 'todas' && estadoEfectivo !== filtroEstado) {
      return false;
    }

    // Filtro "Por Vencer" (≤15 días)
    if (filtroPorVencer) {
      const dias = calcularDiasParaVencer(g.fecha_fin);
      if (estadoEfectivo !== 'ACTIVA' || dias <= 0 || dias > 15) {
        return false;
      }
    }

    return true;
  });

  const copiarLink = async (garantia) => {
    if (linkLock.current || !canRead) return;
    linkLock.current = true;
    try {
      const link = await issuePublicLink('warranty', garantia.id);
      await navigator.clipboard.writeText(link);
      setCopiedToken(garantia.id);
      setTimeout(() => setCopiedToken(current => current === garantia.id ? null : current), 2000);
    } catch (error) {
      toast({ title: 'No se pudo copiar el enlace', description: error?.message, variant: 'destructive' });
    } finally { linkLock.current = false; }
  };

  const abrirPortal = async (garantia) => {
    if (linkLock.current || !canRead) return;
    linkLock.current = true;
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      linkLock.current = false;
      toast({ title: 'Ventana bloqueada', description: 'Permite ventanas emergentes o copia el enlace.' });
      return;
    }
    tab.opener = null;
    try {
      const link = await issuePublicLink('warranty', garantia.id);
      tab.location.href = link;
    } catch (error) {
      tab.close();
      toast({ title: 'No se pudo abrir la garantía', description: error?.message, variant: 'destructive' });
    } finally { linkLock.current = false; }
  };

  const estadoConfig = {
    ACTIVA: { color: 'bg-emerald-100 text-emerald-700', label: 'Activa' },
    VENCIDA: { color: 'bg-orange-100 text-orange-700', label: 'Vencida' },
    ANULADA: { color: 'bg-red-100 text-red-700', label: 'Anulada' },
  };

  if (!canRead || isError) return <div role="alert">No se pudieron consultar las garantías de la sucursal autorizada. <Button variant="link" onClick={() => refetch()}>Reintentar</Button></div>;
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600">{t('closure.loadingWarranties','Cargando garantías...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{t('warranty.title','Garantías')}</h1>
          <p className="text-slate-600">{t('warranty.subtitle','Consulta de garantías emitidas (solo lectura)')}</p>
        </div>
      </div>

      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            {t('warranty.registered','Garantías Registradas')} ({garantiasFiltradas.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {/* Filtros */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 flex-1">
              <Search className="w-4 h-4 text-slate-400" />
              <Input
                placeholder={t('warranty.search','Buscar por cliente u origen...')}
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
              <option value="todas">{t('warranty.all','Todos los estados')}</option>
              <option value="ACTIVA">{t('warranty.active','Activas')}</option>
              <option value="VENCIDA">{t('warranty.expired','Vencidas')}</option>
              <option value="ANULADA">{t('warranty.voided','Anuladas')}</option>
            </select>
          </div>

          {/* Lista */}
          <div className="space-y-3">
            {garantiasFiltradas.map((gar) => {
              const estadoEfectivo = getEstadoEfectivo(gar);
              const config = estadoConfig[estadoEfectivo];
              const origen = getOrigen(gar);
              const telefono = getClienteTelefono(gar.cliente_id);
              const diasRestantes = calcularDiasParaVencer(gar.fecha_fin);
              const porVencer = estadoEfectivo === 'ACTIVA' && diasRestantes > 0 && diasRestantes <= 15;

              return (
                <div
                  key={gar.id}
                  className="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className={`${config.color} border-0`}>
                        {config.label}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        {gar.origen_tipo === 'OT' ? 'Reparación' : 'Venta'}
                      </Badge>
                      {porVencer && (
                        <Badge className="bg-amber-100 text-amber-700 border-0">
                          Vence en {diasRestantes} día{diasRestantes !== 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold text-slate-900">
                      {getClienteName(gar.cliente_id)}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                      <span>Origen: {origen}</span>
                      {telefono && <span>📱 {telefono}</span>}
                      <span>
                        Vigencia: {format(new Date(gar.fecha_inicio), 'dd MMM', { locale: es })} - {format(new Date(gar.fecha_fin), 'dd MMM yyyy', { locale: es })}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => setGarantiaSeleccionada(gar)}
                      variant="outline"
                      size="sm"
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      Ver
                    </Button>
                    <Button
                      onClick={() => copiarLink(gar)}
                      variant="outline"
                      size="sm"
                      className={copiedToken === gar.id ? 'bg-emerald-50 border-emerald-200' : ''}
                    >
                      {copiedToken === gar.id ? (
                        <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 mr-1" />
                      )}
                      {copiedToken === gar.id ? 'Copiado' : 'Copiar Link'}
                    </Button>
                    <Button
                      onClick={() => abrirPortal(gar)}
                      size="sm"
                      className="bg-indigo-600 hover:bg-indigo-700"
                    >
                      <ExternalLink className="w-3 h-3 mr-1" />
                      Abrir
                    </Button>
                  </div>
                </div>
              );
            })}

            {garantiasFiltradas.length === 0 && (
              <div className="text-center py-12">
                <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">{t('warranty.notFound','No se encontraron garantías')}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal Detalle */}
      <Dialog open={!!garantiaSeleccionada} onOpenChange={() => setGarantiaSeleccionada(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-600" />
              {t('warranty.detail','Detalle de Garantía')}
            </DialogTitle>
          </DialogHeader>
          {garantiaSeleccionada && (
            <div className="space-y-6 mt-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-xs text-blue-800 font-medium">📋 Solo lectura - No puede editar garantías desde esta vista</p>
              </div>

              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg">
                <div>
                  <p className="text-xs text-slate-500">{t('finalI18n.customer','Cliente')}</p>
                  <p className="font-semibold text-slate-900">
                    {getClienteName(garantiaSeleccionada.cliente_id)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Estado</p>
                  <Badge className={estadoConfig[getEstadoEfectivo(garantiaSeleccionada)].color}>
                    {estadoConfig[getEstadoEfectivo(garantiaSeleccionada)].label}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Tipo</p>
                  <Badge variant="outline" className="capitalize">
                    {garantiaSeleccionada.origen_tipo === 'OT' ? 'Reparación' : 'Venta de Producto'}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Origen</p>
                  <p className="text-slate-900">{getOrigen(garantiaSeleccionada)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{t('publicDocs.issued','Fecha de Emisión')}</p>
                  <p className="text-slate-900">
                    {format(new Date(garantiaSeleccionada.fecha_emision), 'dd MMM yyyy', { locale: es })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Vigencia</p>
                  <p className="text-slate-900">
                    {format(new Date(garantiaSeleccionada.fecha_inicio), 'dd MMM', { locale: es })} - {format(new Date(garantiaSeleccionada.fecha_fin), 'dd MMM yyyy', { locale: es })}
                  </p>
                </div>
              </div>

              {/* Texto de Garantía */}
              <div>
                <h4 className="font-semibold text-slate-900 mb-3">{t('warranty.terms','Términos de la Garantía')}</h4>
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                  <pre className="text-sm whitespace-pre-wrap font-sans text-slate-700">
                    {garantiaSeleccionada.texto_snapshot}
                  </pre>
                </div>
              </div>

              {/* Acciones Comerciales */}
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-semibold text-slate-900">Acciones de Postventa</h4>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      const cliente = clientes.find(c => c.id === garantiaSeleccionada.cliente_id);
                      if (cliente?.telefono) {
                        const mensaje = `Hola ${cliente.nombre_completo}, tu garantía vence el ${format(new Date(garantiaSeleccionada.fecha_fin), 'dd/MM/yyyy')}. ¿Te gustaría renovarla o programar un mantenimiento preventivo?`;
                        const url = `https://wa.me/${cliente.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`;
                        window.open(url, '_blank');
                      } else {
                        toast({ variant: 'destructive', title: 'Teléfono requerido', description: 'Registra un teléfono del cliente antes de enviar la garantía.' });
                      }
                    }}
                  >
                    📱 Contactar Cliente
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      window.location.href = `/VentasCotizaciones?clienteId=${garantiaSeleccionada.cliente_id}&prefill=renovacion`;
                    }}
                  >
                    🔄 Ofrecer Renovación
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      window.location.href = `/VentasCotizaciones?clienteId=${garantiaSeleccionada.cliente_id}&prefill=mantenimiento`;
                    }}
                  >
                    🔧 Ofrecer Mantenimiento
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      window.location.href = `/Clientes?clienteId=${garantiaSeleccionada.cliente_id}`;
                    }}
                  >
                    👤 Ver Historial Cliente
                  </Button>
                </div>
                <p className="text-xs text-slate-500 italic">
                  💡 Las acciones comerciales crearán cotizaciones. El proceso de venta debe completarse desde POS.
                </p>
              </div>

              {/* Acciones Portal */}
              <div className="flex gap-3 pt-4 border-t">
                <Button
                  onClick={() => copiarLink(garantiaSeleccionada)}
                  variant="outline"
                  className="flex-1"
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copiar Enlace Público
                </Button>
                <Button
                  onClick={() => abrirPortal(garantiaSeleccionada)}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Abrir Portal de Garantía
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}