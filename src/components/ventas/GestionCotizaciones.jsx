import {confirmedSentQuote} from '@/components/cotizacion/confirmedQuote';
import {saveQuoteDraft} from '@/api/quoteDraft';
import { quoteConversionError, quoteSaleState } from '@/components/pos/saleInteraction';
import { useI18n } from '@/i18n';
import React, { useState, useRef } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { getIdentityOrganization } from '@/api/identity';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, FileText, AlertCircle, Search, Trash2, Package } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

const DESCUENTO_MAXIMO_SIN_APROBACION = 20;
import { format } from 'date-fns';
import FormularioCotizacion from '@/components/cotizacion/FormularioCotizacion';
import { descargarDocumentoCotizacion } from '@/components/ventas/descargarDocumentoCotizacion';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { customer360QueryKeys, recordCustomerMessage } from '@/api/customer360';
import { issuePublicLink } from '@/api/publicLinks';
import { useToast } from '@/components/ui/use-toast';

export default function GestionCotizaciones({ clienteId, ordenTrabajoId, user, userAccount, clientes = [], openDirectly = false }) {
  const { t } = useI18n();
  const [showModal, setShowModal] = useState(openDirectly);
  const [editingCotizacion, setEditingCotizacion] = useState(null);
  const [items, setItems] = useState([{ tipo: 'servicio', descripcion: '', cantidad: 1, precio_unitario: 0, descuento_porcentaje: 0, subtotal: 0 }]);
  const [busquedaProductos, setBusquedaProductos] = useState({});
  const [productoSeleccionado, setProductoSeleccionado] = useState({});
  const [clienteSeleccionadoInterno, setClienteSeleccionadoInterno] = useState('');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [pendingConversion, setPendingConversion] = useState(null);
  const savingRef = useRef(false);
  const draftAttempt = useRef(null);
  const sendingRef = useRef(false);
  const [sendingQuote, setSendingQuote] = useState(false);

  const clienteActual = clienteId || editingCotizacion?.cliente_id || clienteSeleccionadoInterno;
  const organizationId = userAccount?.organization_id;
  const organizationWide = userAccount?.role === 'ORG_ADMIN';
  const branchId = userAccount?.branch_id;
  const canReadInventory = !!organizationId && (organizationWide || !!branchId);

  const { data: cotizaciones = [] } = useQuery({
    queryKey: ['cotizaciones', organizationId, clienteActual, userAccount?.branch_id],
    queryFn: () => base44.entities.Cotizacion.filter({ organization_id: organizationId, cliente_id: clienteActual, ...(userAccount?.role !== 'ORG_ADMIN' ? { branch_id: userAccount?.branch_id } : {}) }, '-created_date', 200),
    enabled: !!clienteActual && !!organizationId && (userAccount?.role === 'ORG_ADMIN' || !!userAccount?.branch_id),
  });

  const { data: inventario = [] } = useQuery({
    queryKey: ['inventario-disponible', organizationId, organizationWide ? 'all' : branchId],
    queryFn: () => base44.entities.Inventario.filter({
      organization_id: organizationId,
      estado: 'activo',
      ...(!organizationWide ? { branch_id: branchId } : {}),
    }, '-created_date', 500),
    enabled: canReadInventory,
  });

  const { data: servicios = [] } = useQuery({
    queryKey: ['servicios-disponibles', organizationId],
    queryFn: () => base44.entities.Servicio.filter({ organization_id: organizationId, activo: true }, '-created_date', 200),
    enabled: !!organizationId,
  });

  const handleGuardar = (nuevaCotizacion) => {
    setShowModal(false);
    queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    queryClient.invalidateQueries({ queryKey: ['cotizaciones-ventas'] });
    if (openDirectly && nuevaCotizacion) {
      window.dispatchEvent(new CustomEvent('cotizacion-creada', { detail: nuevaCotizacion }));
    }
  };


  const createCotizacionMutation = useMutation({
    mutationFn: (/** @type {Record<string, any>} */ data) => saveQuoteDraft({data,quote:null,organizationId,branchId:organizationWide?null:branchId,attempt:draftAttempt}),
    onSettled: () => { savingRef.current = false; },
    onError: (/** @type {any} */ error) => toast({ variant: 'destructive', title: 'No se guardó la cotización', description: error?.response?.data?.error || error?.message || 'Reintentá después de verificar los datos.' }),
    onSuccess: (nuevaCotizacion) => {
      handleGuardar(nuevaCotizacion);
    },
  });

  const updateCotizacionMutation = useMutation({
    mutationFn: (/** @type {{id: string, data: Record<string, any>}} */ { id, data }) => saveQuoteDraft({data,quote:{...editingCotizacion,id},organizationId,branchId:organizationWide?null:branchId,attempt:draftAttempt}),
    onSettled: () => { savingRef.current = false; },
    onError: (/** @type {any} */ error) => toast({ variant: 'destructive', title: 'No se actualizó la cotización', description: error?.response?.data?.error || error?.message || 'Reintentá después de verificar los datos.' }),
    onSuccess: () => {
      handleGuardar(null);
      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    },
  });

  const enviarSeguimientoMutation = useMutation({
    mutationFn: async (/** @type {{cotizacion: Record<string, any>, cliente: Record<string, any>}} */ { cotizacion: _cotizacion, cliente }) => {
      const canal = cliente.telefono ? 'whatsapp' : 'email';
      const mensaje = `Hola ${cliente.nombre_completo}, te escribo para dar seguimiento a la cotización que te compartimos. Quedo atento(a) si tienes alguna duda. — ${user.full_name || 'El equipo'}`;

      if (canal === 'whatsapp') {
        const telefono = cliente.telefono.replace(/\D/g, '');
        window.open(`https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener,noreferrer');
      } else if (cliente.email) {
        window.open(`mailto:${encodeURIComponent(cliente.email)}?subject=${encodeURIComponent('Seguimiento de tu cotización')}&body=${encodeURIComponent(mensaje)}`, '_blank');
      } else {
        throw new Error('El cliente no tiene teléfono ni correo registrado');
      }
      
      return recordCustomerMessage(clienteActual, {
        orden_trabajo_id: ordenTrabajoId || null,
        tipo: 'seguimiento',
        plantilla_usada: 'Seguimiento de Cotización',
        asunto: 'Seguimiento de tu cotización',
        contenido: mensaje,
        canal: canal,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mensajes-cliente'] });
      queryClient.invalidateQueries({ queryKey: customer360QueryKeys.detail(clienteActual) });
      toast({ title: 'Seguimiento registrado', description: 'Se abrió el canal externo. Confirma el envío en WhatsApp o correo.' });
    },
  });

  const { data: cliente } = useQuery({
    queryKey: ['cliente', organizationId, clienteActual, organizationWide ? 'all' : branchId],
    queryFn: () => base44.entities.Cliente.filter({
      id: clienteActual,
      organization_id: organizationId,
      ...(!organizationWide ? { branch_id: branchId } : {}),
    }, '-created_date', 1).then(res => res[0]),
    enabled: !!clienteActual && canReadInventory,
  });

  const { data: organization } = useQuery({
    queryKey: ['organization', userAccount?.organization_id],
    queryFn: async () => {
      const result = await getIdentityOrganization(userAccount.organization_id);
      return result.organization;
    },
    enabled: !!userAccount?.organization_id,
  });

  const resetForm = () => {
    setItems([{ tipo: 'servicio', descripcion: '', cantidad: 1, precio_unitario: 0, descuento_porcentaje: 0, subtotal: 0 }]);
    setEditingCotizacion(null);
    setBusquedaProductos({});
    setProductoSeleccionado({});
  };

  const buscarProducto = (texto, index) => {
    setBusquedaProductos(prev => ({ ...prev, [index]: texto }));
  };

  const seleccionarItem = (item, index) => {
    const newItems = [...items];
    newItems[index].descripcion = item.nombre;
    newItems[index].precio_unitario = item.precio_venta || 0;
    newItems[index].tipo = item.tipo_sugerido;
    newItems[index].referencia_id = item.id;
    delete newItems[index].item_id;
    newItems[index].origen = item.origen;
    
    // Recalcular subtotal
    const cantidad = parseFloat(String(newItems[index].cantidad)) || 0;
    const precio = parseFloat(String(newItems[index].precio_unitario)) || 0;
    const descuento = parseFloat(String(newItems[index].descuento_porcentaje)) || 0;
    const subtotalSinDescuento = cantidad * precio;
    newItems[index].subtotal = subtotalSinDescuento - (subtotalSinDescuento * descuento / 100);
    
    setItems(newItems);
    setProductoSeleccionado(prev => ({ ...prev, [index]: item }));
    setBusquedaProductos(prev => ({ ...prev, [index]: '' }));
  };

  /** @returns {Array<Record<string, any>>} */
  const getItemsDisponibles = (index) => {
    const busqueda = busquedaProductos[index] || '';
    if (!busqueda || busqueda.length < 2) return [];
    
    const textoLower = busqueda.toLowerCase();
    
    // Buscar en inventario
    const productosInventario = inventario
      .filter(p => 
        p.nombre?.toLowerCase().includes(textoLower) ||
        p.sku?.toLowerCase().includes(textoLower) ||
        p.codigo_barras?.toLowerCase().includes(textoLower) ||
        p.marca?.toLowerCase().includes(textoLower)
      )
      .map(p => ({ 
        ...p, 
        origen: 'inventario',
        tipo_sugerido: 'producto' 
      }));
    
    // Buscar en servicios
    const serviciosDisponibles = servicios
      .filter(s => 
        s.nombre?.toLowerCase().includes(textoLower) ||
        s.descripcion?.toLowerCase().includes(textoLower)
      )
      .map(s => ({ 
        ...s, 
        nombre: s.nombre,
        precio_venta: s.precio || 0,
        cantidad_disponible: null,
        origen: 'servicio',
        tipo_sugerido: 'servicio'
      }));
    
    return [...productosInventario, ...serviciosDisponibles].slice(0, 8);
  };

  const addItem = () => {
    setItems([...items, { tipo: 'servicio', descripcion: '', cantidad: 1, precio_unitario: 0, descuento_porcentaje: 0, subtotal: 0 }]);
  };

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;

    if (field === 'cantidad' || field === 'precio_unitario' || field === 'descuento_porcentaje') {
      const cantidad = parseFloat(String(newItems[index].cantidad)) || 0;
      const precio = parseFloat(String(newItems[index].precio_unitario)) || 0;
      const descuento = parseFloat(String(newItems[index].descuento_porcentaje)) || 0;
      const subtotalSinDescuento = cantidad * precio;
      newItems[index].subtotal = subtotalSinDescuento - (subtotalSinDescuento * descuento / 100);
    }

    setItems(newItems);
  };

  const calcularTotales = () => {
    const subtotal = items.reduce((sum, item) => sum + (item.subtotal || 0), 0);
    const descuentoTotal = items.reduce((sum, item) => {
      const cantidad = parseFloat(String(item.cantidad)) || 0;
      const precio = parseFloat(String(item.precio_unitario)) || 0;
      const descuento = parseFloat(String(item.descuento_porcentaje)) || 0;
      return sum + (cantidad * precio * descuento / 100);
    }, 0);
    const impuesto = subtotal * 0.13; // 13% IVA
    const total = subtotal + impuesto;

    // Mantener la indicación visual alineada con la autoridad backend:
    // cualquier línea por encima del umbral exige aprobación.
    const requiereAprobacion = items.some(
      item => (parseFloat(String(item.descuento_porcentaje)) || 0) > DESCUENTO_MAXIMO_SIN_APROBACION
    );

    return { subtotal, descuentoTotal, impuesto, total, requiereAprobacion };
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!canReadInventory) {
      toast({ variant: 'destructive', title: 'Sucursal requerida', description: 'Se necesita un contexto de empresa y sucursal autorizado.' });
      return;
    }
    if (editingCotizacion && editingCotizacion.estado !== 'borrador') {
      toast({ variant: 'destructive', title: 'Cotización no editable', description: 'Solo se pueden editar borradores.' });
      return;
    }

    if (!clienteActual) {
      toast({ variant: 'destructive', title: t('quote.selectCustomer','Selecciona un cliente'), description: t('quote.needsCustomerSave','La cotización necesita un cliente antes de guardarse.') });
      return;
    }

    const formData = new FormData(e.target);
    const totales = calcularTotales();

    const cotizacionData = {
      cliente_id: clienteActual,
      vendedor_id: user.id,
      vendedor_nombre: user.full_name || user.email,
      orden_trabajo_id: ordenTrabajoId || editingCotizacion?.orden_trabajo_id || null,
      items: items,
      subtotal: totales.subtotal,
      descuento_total: totales.descuentoTotal,
      impuesto: totales.impuesto,
      total: totales.total,
      estado: 'borrador',
      requiere_aprobacion: totales.requiereAprobacion,
      valida_hasta: formData.get('valida_hasta'),
      notas: formData.get('notas'),
    };

    savingRef.current = true;
    if (editingCotizacion) {
      updateCotizacionMutation.mutate({ id: editingCotizacion.id, data: cotizacionData });
    } else {
      createCotizacionMutation.mutate(cotizacionData);
    }
  };

  const handleEnviar = async (cotizacion) => {
    if (sendingRef.current || !cotizacion?.id) return;
    if (!clienteActual) {
      toast({ variant: 'destructive', title: t('quote.selectCustomer','Selecciona un cliente'), description: t('quote.needsCustomerSend','La cotización necesita un cliente antes de enviarse.') });
      return;
    }
    sendingRef.current = true;
    setSendingQuote(true);
    try {
      const response = await base44.functions.invoke('approveCotizacion', {
        cotizacion_id: cotizacion.id,
        expected_updated_date: cotizacion.updated_date,
        canal_envio: 'link',
      });
      if (response?.data?.success !== true) throw new Error(response?.data?.error || 'El servidor no confirmó la operación');
      confirmedSentQuote(response.data,cotizacion);
      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
      queryClient.invalidateQueries({ queryKey: ['cotizaciones-ventas'] });
      queryClient.invalidateQueries({ queryKey: ['ordenes'] });
      toast({ title: 'Cotización preparada', description: 'Usá Link para compartirla con el cliente.' });
    } catch (error) {
      toast({ variant: 'destructive', title: t('quote.sendError','No se pudo preparar la cotización'), description: error.message });
    } finally {
      sendingRef.current = false;
      setSendingQuote(false);
    }
  };

  const copiarLink = async (cotizacion, org) => {
    try {
      const baseUrl = org?.public_base_url || window.location.origin;
      const link = await issuePublicLink('quote', cotizacion.id, baseUrl);
      await navigator.clipboard.writeText(link);
      toast({ title: t('quote.linkCopied','Enlace copiado'), description: t('quote.linkCopiedDesc','El enlace público de la cotización está en el portapapeles.') });
    } catch {
      toast({ variant: 'destructive', title: 'No se pudo copiar el enlace', description: 'Reintentá desde Link.' });
    }
  };

  const descargarPDF = (cotizacion, cliente, organization, tipoDocumento = 'cotizacion') => {
    descargarDocumentoCotizacion(cotizacion, cliente, organization, tipoDocumento);
  };

  const imprimirCotizacion = async (cotizacion, org) => {
    try {
      const baseUrl = org?.public_base_url || window.location.origin;
      const link = await issuePublicLink('quote', cotizacion.id, baseUrl);
      window.open(link, '_blank', 'noopener,noreferrer');
    } catch {
      toast({ variant: 'destructive', title: 'No se pudo abrir la cotización', description: 'Reintentá la impresión.' });
    }
  };

  const handleEditar = (cotizacion) => {
    if (cotizacion.estado !== 'borrador') {
      toast({ title: 'Cotización no editable', description: 'Solo las cotizaciones en borrador se pueden editar.' });
      return;
    }
    setEditingCotizacion(cotizacion);
    setItems(cotizacion.items);
    setShowModal(true);
  };

  const handleConvertirEnFactura = async (cotizacion) => {
    const error = quoteConversionError(cotizacion);
    if (error) { toast({ variant: 'destructive', title: 'Conversión no disponible', description: error }); return; }
    setPendingConversion(cotizacion);
  };

  const confirmarConversion = () => {
    const cotizacion = pendingConversion;
    const error = quoteConversionError(cotizacion);
    if (error) { toast({ variant: 'destructive', title: 'Conversión no disponible', description: error }); return; }
    setPendingConversion(null);
    navigate(createPageUrl('PuntoVenta'), { state: quoteSaleState(cotizacion) });
  };

  const estadoConfig = {
    borrador: { color: 'bg-slate-100 text-slate-700', label: 'Borrador' },
    enviada: { color: 'bg-blue-100 text-blue-700', label: 'Enviada' },
    aprobada: { color: 'bg-emerald-100 text-emerald-700', label: 'Aprobada' },
    rechazada: { color: 'bg-red-100 text-red-700', label: 'Rechazada' },
    vencida: { color: 'bg-orange-100 text-orange-700', label: 'Vencida' },
  };

  const estadoConversionConfig = {
    SIN_CONVERTIR: { color: 'bg-slate-100 text-slate-600', label: 'Sin convertir' },
    EN_PROCESO_FACTURACION: { color: 'bg-yellow-100 text-yellow-700', label: 'En proceso' },
    CONVERTIDA: { color: 'bg-purple-100 text-purple-700', label: 'Convertida' },
  };

  // Si openDirectly es true, solo renderizar el formulario sin wrapper dialog
  if (openDirectly) {
    return (
      <FormularioCotizacion
        clienteId={clienteId}
        ordenTrabajoId={ordenTrabajoId}
        user={user}
        userAccount={userAccount}
        clientes={clientes}
        cotizacionEditar={editingCotizacion}
        onGuardar={handleGuardar}
        onCancelar={() => {
          setShowModal(false);
          setEditingCotizacion(null);
        }}
      />
    );
  }

  return (
    <>
      {/* ── Shell visual homologado ── */}
      <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">

        {/* Header compacto unificado */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-100 bg-slate-50/60">
          <FileText className="w-3.5 h-3.5 text-purple-600" />
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Cotizaciones</span>
          <span className="text-xs text-slate-400 tabular-nums">{cotizaciones.length}</span>
          <div className="ml-auto">
            <Button onClick={() => setShowModal(true)} size="sm" variant="outline"
              className="h-6 px-2 text-[11px] border-slate-200 text-slate-600 hover:text-slate-900">
              <Plus className="w-3 h-3 mr-1" />
              Nueva
            </Button>
          </div>
        </div>

        {/* Lista */}
        {cotizaciones.length === 0 ? (
          <div className="px-4 py-3 text-xs text-slate-400 italic">Sin cotizaciones registradas</div>
        ) : (
          <div className="divide-y divide-slate-50">
            {cotizaciones.map((cot) => {
              const config = estadoConfig[cot.estado];
              const conversionConfig = estadoConversionConfig[cot.estado_conversion || 'SIN_CONVERTIR'];
              return (
                <div key={cot.id} className="px-4 py-2.5 hover:bg-slate-50/70 transition-colors">
                  {/* Fila principal */}
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-xs font-medium text-slate-800 truncate">
                      ₡{cot.total?.toLocaleString()} · {cot.items?.length} ítems
                    </span>
                    <Badge className={`${config?.color} border-0 text-[10px] px-1.5 py-0 leading-tight shrink-0`}>
                      {config?.label}
                    </Badge>
                    {cot.estado_conversion && cot.estado_conversion !== 'SIN_CONVERTIR' && (
                      <Badge className={`${conversionConfig?.color} border-0 text-[10px] px-1.5 py-0 leading-tight shrink-0`}>
                        {conversionConfig?.label}
                      </Badge>
                    )}
                    {cot.requiere_aprobacion && !cot.aprobada_por && (
                      <span title="Requiere aprobación"><AlertCircle className="w-3 h-3 text-yellow-500 shrink-0" /></span>
                    )}
                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                      {format(new Date(cot.created_date), 'dd/MM/yy')}
                    </span>
                  </div>
                  {/* Metadatos secundarios */}
                  <div className="flex items-center gap-2 mt-1">
                    {cot.valida_hasta && (
                      <span className="text-[10px] text-slate-400">
                        Válida: {format(new Date(cot.valida_hasta), 'dd/MM/yy')}
                      </span>
                    )}
                    {cot.convertida_at && (
                      <span className="text-[10px] text-purple-500">
                        Convertida {format(new Date(cot.convertida_at), 'dd/MM/yy')}
                      </span>
                    )}
                    {/* Acciones compactas */}
                    <div className="ml-auto flex items-center gap-1">
                      {cot.estado === 'borrador' && (
                        <>
                          <button onClick={() => handleEditar(cot)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 underline">{t('quoteManage.edit','Editar')}</button>
                          <span className="text-slate-300">·</span>
                          <button onClick={() => handleEnviar(cot)} disabled={sendingQuote}
                            className="text-[10px] text-blue-600 hover:text-blue-800 underline disabled:opacity-50">Preparar</button>
                        </>
                      )}
                      {!quoteConversionError(cot) && (
                        <button
                          onClick={() => handleConvertirEnFactura(cot)}
                          className="text-[10px] text-emerald-600 hover:text-emerald-800 underline">
                          Convertir
                        </button>
                      )}
                      {(cot.estado === 'enviada' || cot.estado === 'aprobada') && (
                        <>
                          <button onClick={() => copiarLink(cot, organization)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 underline">Link</button>
                          <span className="text-slate-300">·</span>
                          <button onClick={() => descargarPDF(cot, cliente, organization)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 underline">PDF</button>
                          <span className="text-slate-300">·</span>
                          <button onClick={() => descargarPDF(cot, cliente, organization, 'proforma')}
                            className="text-[10px] text-slate-500 hover:text-slate-800 underline">Proforma PDF</button>
                          <span className="text-slate-300">·</span>
                          <button onClick={() => imprimirCotizacion(cot, organization)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 underline">Imprimir</button>
                        </>
                      )}
                      {cot.estado === 'enviada' && cliente && (
                        <>
                          <span className="text-slate-300">·</span>
                          <button
                            onClick={() => enviarSeguimientoMutation.mutate({ cotizacion: cot, cliente })}
                            disabled={enviarSeguimientoMutation.isPending}
                            className="text-[10px] text-purple-600 hover:text-purple-800 underline disabled:opacity-50">
                            Seguimiento
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={Boolean(pendingConversion)} onOpenChange={(open) => { if (!open) setPendingConversion(null); }}>
        <DialogContent><DialogHeader><DialogTitle>{t('quoteManage.convert','Convertir cotización en venta')}</DialogTitle></DialogHeader><div className="space-y-4"><p className="text-sm text-slate-600">Se abrirá Punto de Venta con el cliente y los ítems de esta cotización precargados. La venta no queda finalizada hasta completar el flujo del POS.</p><div className="flex justify-end gap-3"><Button variant="outline" onClick={()=>setPendingConversion(null)}>{t('quoteManage.cancel','Cancelar')}</Button><Button onClick={confirmarConversion}>{t('quoteManage.continuePos','Continuar al POS')}</Button></div></div></DialogContent>
      </Dialog>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCotizacion ? 'Editar' : 'Nueva'} Cotización</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!clienteId && (
              <div className="space-y-2">
                <Label>{t('quoteManage.customer','Cliente *')}</Label>
                <Select 
                  value={clienteSeleccionadoInterno} 
                  onValueChange={setClienteSeleccionadoInterno}
                  disabled={!!editingCotizacion}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t('quoteManage.selectCustomer','Selecciona un cliente...')} />
                  </SelectTrigger>
                  <SelectContent>
                    {clientes.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nombre_completo} - {c.telefono}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!clienteSeleccionadoInterno && (
                  <Alert className="bg-amber-50 border-amber-200">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <AlertDescription className="text-amber-800 text-sm">
                      Selecciona un cliente antes de guardar o enviar la cotización
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}

            <Alert className="bg-blue-50 border-blue-200">
              <Package className="w-4 h-4 text-blue-600" />
              <AlertDescription className="text-blue-800 text-sm">
                💡 <strong>{t('closure.inventoryInfo','Inventario informativo')}:</strong> {t('closure.inventoryHelp','El stock mostrado es referencial. Al facturar se validará disponibilidad real.')}
              </AlertDescription>
            </Alert>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>{t('quoteManage.items','Items de la Cotización')}</Label>
                <Button type="button" size="sm" variant="outline" onClick={addItem}>
                  <Plus className="w-4 h-4 mr-2" />
                  Agregar Item
                </Button>
              </div>

              {items.map((item, idx) => {
                const productoActual = productoSeleccionado[idx];
                const resultados = getItemsDisponibles(idx);
                
                return (
                <Card key={idx} className="border-0 shadow-sm">
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
                        <div>
                          <Label className="text-xs">Tipo</Label>
                          <Select
                            value={item.tipo}
                            onValueChange={(value) => {
                              updateItem(idx, 'tipo', value);
                              if (value === 'servicio') {
                                setProductoSeleccionado(prev => ({ ...prev, [idx]: null }));
                              }
                            }}
                          >
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="producto">Producto</SelectItem>
                              <SelectItem value="servicio">Servicio</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2 relative">
                          <Label className="text-xs">{t('quoteManage.searchProduct','Buscar Producto / Descripción')}</Label>
                          <div className="relative">
                            <Search className="absolute left-2 top-2 w-4 h-4 text-slate-400" />
                            <Input
                              value={busquedaProductos[idx] || ''}
                              onChange={(e) => buscarProducto(e.target.value, idx)}
                              placeholder={item.tipo === 'producto' ? 'Buscar en inventario...' : 'Descripción del servicio...'}
                              className="h-9 pl-8"
                            />
                          </div>
                          {resultados.length > 0 && (
                            <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                              {resultados.map(item => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => seleccionarItem(item, idx)}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0"
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <p className="text-sm font-medium text-slate-900">{item.nombre}</p>
                                        <Badge className={item.origen === 'inventario' ? 'bg-blue-100 text-blue-700 border-0' : 'bg-purple-100 text-purple-700 border-0'}>
                                          {item.origen === 'inventario' ? 'Producto' : 'Servicio'}
                                        </Badge>
                                      </div>
                                      {item.codigo_interno && (
                                        <p className="text-xs text-slate-500">{item.codigo_interno}</p>
                                      )}
                                    </div>
                                    <div className="text-right">
                                      <p className="text-sm font-medium text-emerald-600">₡{item.precio_venta?.toLocaleString()}</p>
                                      {item.cantidad_disponible !== null && (
                                        <p className="text-xs text-slate-500">Stock: {item.cantidad_disponible}</p>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="col-span-3">
                          <Label className="text-xs">{t('quote.finalDescription','Descripción Final')}</Label>
                          <Input
                            value={item.descripcion}
                            onChange={(e) => updateItem(idx, 'descripcion', e.target.value)}
                            placeholder={t('quoteManage.description','Descripción que aparecerá en la cotización')}
                            className="h-9"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
                        <div>
                          <Label className="text-xs">Cant.</Label>
                          <Input
                            type="number"
                            value={item.cantidad}
                            onChange={(e) => updateItem(idx, 'cantidad', e.target.value)}
                            min="1"
                            className="h-9"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Precio</Label>
                          <Input
                            type="number"
                            value={item.precio_unitario}
                        disabled={!!(item.referencia_id||item.item_id)}
                            onChange={(e) => updateItem(idx, 'precio_unitario', e.target.value)}
                            className="h-9"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Desc. %</Label>
                          <Input
                            type="number"
                            value={item.descuento_porcentaje}
                            onChange={(e) => updateItem(idx, 'descuento_porcentaje', e.target.value)}
                            min="0"
                            max="100"
                            className="h-9"
                          />
                        </div>
                      </div>

                      {productoActual && (
                        <Alert className="bg-blue-50 border-blue-200">
                          <Package className="w-4 h-4 text-blue-600" />
                          <AlertDescription className="text-blue-800">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">
                                📦 Stock disponible: {productoActual.cantidad_disponible} unidades
                              </span>
                            </div>
                            <p className="text-xs mt-1 text-blue-600">
                              ⚠️ Stock no reservado - Se valida al facturar
                            </p>
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <p className="text-sm font-medium text-slate-700">
                        Subtotal: ₡{item.subtotal.toLocaleString()}
                      </p>
                      {items.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeItem(idx)}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
                );
              })}
            </div>

            <div className="bg-slate-50 p-4 rounded-lg space-y-2">
              {(() => {
                const totales = calcularTotales();
                return (
                  <>
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span className="font-medium">₡{totales.subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Descuento:</span>
                <span className="font-medium text-emerald-600">-₡{totales.descuentoTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>IVA (13%):</span>
                <span className="font-medium">₡{totales.impuesto.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total:</span>
                <span className="text-emerald-600">₡{totales.total.toLocaleString()}</span>
              </div>
              {totales.requiereAprobacion && (
                <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded">
                  <p className="text-xs text-yellow-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    Esta cotización requiere aprobación (descuento &gt; {DESCUENTO_MAXIMO_SIN_APROBACION}%)
                  </p>
                </div>
              )}
                  </>
                );
              })()}
            </div>

            <div className="space-y-2">
              <Label>{t('quoteForm.validUntil','Válida hasta')}</Label>
              <Input
                name="valida_hasta"
                type="date"
                defaultValue={editingCotizacion?.valida_hasta}
              />
            </div>

            <div className="space-y-2">
              <Label>Notas</Label>
              <Textarea
                name="notas"
                placeholder={t('quoteManage.notes','Notas adicionales...')}
                defaultValue={editingCotizacion?.notas}
                rows={2}
              />
            </div>

            <div className="flex gap-3 justify-end">
              <Button type="button" variant="outline" onClick={() => {
                setShowModal(false);
                resetForm();
              }}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createCotizacionMutation.isPending || updateCotizacionMutation.isPending}>
                {createCotizacionMutation.isPending || updateCotizacionMutation.isPending ? 'Guardando...' : 'Guardar Cotización'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}