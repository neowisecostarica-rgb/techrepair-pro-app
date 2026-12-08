import { confirmedInventory } from '@/components/inventario/confirmedInventory';
import { useI18n } from '@/i18n';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { getIdentityOrganization } from '@/api/identity';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Search, Package, AlertTriangle, DollarSign, Leaf, Shield, CheckCircle2, XCircle, SlidersHorizontal } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useUserAccount } from '@/components/hooks/useOrgData';
import { useAuthContext } from '@/components/contexts/AuthContext';
import ExportarInventario from '@/components/inventario/ExportarInventario';
import ImportarCatalogo from '@/components/inventario/ImportarCatalogo';
import QuickCreateCategoria from '@/components/inventario/QuickCreateCategoria';
import { generarCodigoInterno } from '@/components/inventario/utils/generarCodigoInterno';
import ModalAjusteStock from '@/components/inventario/ModalAjusteStock';
import ProductPhotoUploader from '@/components/inventario/ProductPhotoUploader';
import PageGuard from '@/components/guards/PageGuard';
import TechnicalRequestFulfillmentPanel from '@/components/inventario/TechnicalRequestFulfillmentPanel';
import { useToast } from '@/components/ui/use-toast';

export default function Inventario() {
  return (
    <PageGuard allowedRoles={['ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN', 'INVENTORY', 'SALES']}>
      <InventarioContent />
    </PageGuard>
  );
}

function InventarioContent() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [showImportar, setShowImportar] = useState(false);
  const [showQuickCreateCategoria, setShowQuickCreateCategoria] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [ajusteItem, setAjusteItem] = useState(null);
  const [fotos, setFotos] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [selectedCategoriaId, setSelectedCategoriaId] = useState('');
  const [codigoInternoPreview, setCodigoInternoPreview] = useState('');
  const queryClient = useQueryClient();
  const { userAccount } = useUserAccount();
  const { effectiveRole, effectiveOrgId, user } = useAuthContext();
  const [organization, setOrganization] = useState(null);

  // Obtener nombre de organización para export
  React.useEffect(() => {
    if (effectiveOrgId) {
      getIdentityOrganization(effectiveOrgId).then(result => setOrganization(result.organization));
    }
  }, [effectiveOrgId]);

  const isOrgAdmin = effectiveRole === 'ORG_ADMIN';
  const isSalesReadOnly = effectiveRole === 'SALES';
  // Never broaden a branch-scoped inventory query when the membership has no branch.
  const inventoryScopeReady = !!effectiveOrgId && (isOrgAdmin || !!userAccount?.branch_id);
  const { data: items = [], isError: inventoryReadError, isPending: inventoryReadPending, refetch: retryInventoryRead } = useQuery({
    queryKey: ['inventario', effectiveOrgId, isOrgAdmin ? 'all' : userAccount?.branch_id,user?.id,userAccount?.id,effectiveRole],
    queryFn: () => base44.entities.Inventario.filter({
      organization_id: effectiveOrgId,
      ...(!isOrgAdmin ? { branch_id: userAccount.branch_id } : {})
    }, '-created_date', 200),
    enabled: inventoryScopeReady,
  });

  // CARGAR CATEGORÍAS DINÁMICAS
  const { data: categorias = [] } = useQuery({
    queryKey: ['categorias', effectiveOrgId,user?.id,userAccount?.id,effectiveRole],
    queryFn: () => base44.entities.CategoriaInventario.filter({
      organization_id: effectiveOrgId,
      activo: true
    }, '-created_date', 200),
    enabled: !!effectiveOrgId,
  });

  const createMutation = useMutation({
    mutationFn: async (/** @type {Record<string, any>} */ data) => {
      const res = await base44.functions.invoke('createInventoryItem', {
        itemData: { ...data, organization_id: effectiveOrgId, foto_url: fotos[0] || null, galeria_fotos: fotos },
      });
      return confirmedInventory(res,null,effectiveOrgId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventario'] });
      setShowModal(false);
      setEditingItem(null);
      setSelectedCategoriaId('');
      setCodigoInternoPreview('');
    },
    onError: (error) => {
      toast({ variant: 'destructive', title: t('common.error','No se pudo completar la operación'), description: error.message === 'INVENTORY_WRITE_UNCONFIRMED' ? t('inv.writeUnconfirmed','Guardado no confirmado. Consulta inventario antes de repetir.') : error.message });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (/** @type {{id: string, data: Record<string, any>}} */ { id, data }) => {
      const res = await base44.functions.invoke('updateInventoryItem', {
        id,
        updateData: { ...data, foto_url: fotos[0] || null, galeria_fotos: fotos },
      });
      return confirmedInventory(res,id,effectiveOrgId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventario'] });
      setShowModal(false);
      setEditingItem(null);
      setSelectedCategoriaId('');
    },
    onError: (error) => {
      toast({ variant: 'destructive', title: t('common.error','No se pudo completar la operación'), description: error.message === 'INVENTORY_WRITE_UNCONFIRMED' ? t('inv.writeUnconfirmed','Guardado no confirmado. Consulta inventario antes de repetir.') : error.message });
    }
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isOrgAdmin) return; // Backend is still the mutation authority.
    const formData = new FormData(e.target);
    const codigoBarras = formData.get('codigo_barras');
    
    // Validar código único (opcional)
    if (codigoBarras) {
      const duplicado = items.find(i => 
        i.codigo_barras === codigoBarras && 
        i.id !== editingItem?.id
      );
      if (duplicado) {
        toast({ variant: 'destructive', title: t('inv.barcodeDuplicate','Código de barras duplicado'), description: `${t('inv.barcodeDuplicateDesc','Ya está asignado a')} ${duplicado.nombre}.` });
        return;
      }
    }

    const categoriaSeleccionada = categorias.find(c => c.id === selectedCategoriaId);
    
    const data = {
      codigo_barras: codigoBarras || undefined,
      sku: formData.get('sku') || undefined,
      nombre: formData.get('nombre'),
      descripcion: formData.get('descripcion'),
      categoria_id: selectedCategoriaId,
      tipo_item: formData.get('tipo_item') || 'producto',
      marca: formData.get('marca'),
      modelo: formData.get('modelo'),
      ubicacion: formData.get('ubicacion'),
      costo_unitario: parseFloat(String(formData.get('costo_unitario') ?? '')) || 0,
      precio_venta: categoriaSeleccionada?.es_vendible ? (parseFloat(String(formData.get('precio_venta') ?? '')) || 0) : 0,
      punto_reorden: formData.get('punto_reorden') === '' ? 5 : Number(formData.get('punto_reorden')),
      proveedor: formData.get('proveedor'),
      fecha_compra: formData.get('fecha_compra') || undefined,
      documento_compra: formData.get('documento_compra') || undefined,
      garantia_proveedor_meses: parseFloat(String(formData.get('garantia_proveedor_meses') ?? '')) || undefined,
      estado: formData.get('estado') || 'activo',
      // Campos de reciclaje (opcionales)
      co2_evitado: parseFloat(String(formData.get('co2_evitado') ?? '')) || 0,
      valor_recuperado: parseFloat(String(formData.get('valor_recuperado') ?? '')) || 0,
      notas_reciclaje: formData.get('notas_reciclaje') || undefined
    };

    if (!editingItem) {
      data.cantidad_disponible = categoriaSeleccionada?.permite_stock
        ? (parseFloat(String(formData.get('cantidad_disponible') ?? '')) || 0)
        : 0;
    }

    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  // Generar código interno al abrir modal para crear
  React.useEffect(() => {
    if (showModal && !editingItem && effectiveOrgId) {
      const preview = generarCodigoInterno(effectiveOrgId);
      setCodigoInternoPreview(preview);
    }
  }, [showModal, editingItem, effectiveOrgId]);

  // Auto-seleccionar categoría al editar
  React.useEffect(() => {
    if (editingItem) {
      setSelectedCategoriaId(editingItem.categoria_id || '');
      setFotos(editingItem.galeria_fotos?.length
        ? editingItem.galeria_fotos
        : (editingItem.foto_url ? [editingItem.foto_url] : []));
    } else {
      setSelectedCategoriaId('');
      setFotos([]);
    }
  }, [editingItem]);

  const handleSearchKeyDown = (e) => {
    if (isOrgAdmin && e.key === 'Enter' && searchTerm) {
      // Buscar exacto por código de barras
      const exacto = items.find(i => i.codigo_barras === searchTerm);
      if (exacto) {
        setEditingItem(exacto);
        setShowModal(true);
        setSearchTerm('');
      }
    }
  };

  const itemsFiltrados = items.filter(i => {
    const matchSearch = !searchTerm ||
      i.codigo_barras?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.nombre?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCategoria = filtroCategoria === 'todas' || i.categoria_id === filtroCategoria;
    return matchSearch && matchCategoria;
  });

  const valorTotal = items.reduce((sum, i) => sum + (i.cantidad_disponible * i.costo_unitario || 0), 0);
  const itemsBajoStock = items.filter(i => i.cantidad_disponible <= i.punto_reorden).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 mb-1">{t('inventory.title','Inventario')}</h1>
          <p className="text-slate-500">{t('inv.subtitle','Control de repuestos y productos')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {effectiveRole === 'ORG_ADMIN' && (
            <>
              <ExportarInventario 
                items={itemsFiltrados} 
                organizationName={organization?.name}
              />
              <Button variant="outline" onClick={() => setShowImportar(true)}>
                Importar productos y servicios
              </Button>
              
              <Button
                onClick={() => { setEditingItem(null); setShowModal(true); }}
                className="bg-teal-700 hover:bg-teal-800 hover:shadow-lg transition-all"
              >
                <Plus className="w-5 h-5 mr-2" />
                {t('inv.newArticle','Nuevo artículo')}
              </Button>
            </>
          )}
          
          {effectiveRole !== 'ORG_ADMIN' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
              <p className="text-sm text-blue-800">
                {t('inv.readOnlyView','👀 Vista de solo lectura. La edición está reservada a la administración principal.')}
              </p>
            </div>
          )}
        </div>
      </div>

      {['ORG_ADMIN', 'BRANCH_ADMIN', 'INVENTORY'].includes(effectiveRole) && <TechnicalRequestFulfillmentPanel items={items} />}

      {!inventoryScopeReady && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          No se pudo confirmar la sucursal autorizada. El inventario permanece sin consultar.
        </div>
      )}
      {inventoryReadError && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Falló la consulta de inventario. No interpretes los valores como existencias cero.
          <Button type="button" variant="outline" size="sm" className="ml-2" onClick={() => retryInventoryRead()}>Reintentar</Button>
        </div>
      )}
      {inventoryReadPending && inventoryScopeReady && <p role="status" className="text-sm text-slate-500">Consultando existencias…</p>}
      {/* KPIs */}
      {inventoryScopeReady && !inventoryReadError && !inventoryReadPending && <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{t('inv.totalArticles','Total de artículos')}</p>
                <p className="text-3xl font-bold text-slate-900">{items.length}</p>
              </div>
              <Package className="w-10 h-10 text-emerald-500" />
            </div>
          </CardContent>
        </Card>

        {!isSalesReadOnly && <Card className="border border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{t('inv.stockValue','Valor en Stock')}</p>
                <p className="text-3xl font-bold text-slate-900">₡{valorTotal.toLocaleString()}</p>
              </div>
              <DollarSign className="w-10 h-10 text-blue-500" />
            </div>
          </CardContent>
        </Card>}

        <Card className="border border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{t('inv.lowStock','Bajo Stock')}</p>
                <p className="text-3xl font-bold text-orange-600">{itemsBajoStock}</p>
              </div>
              <AlertTriangle className="w-10 h-10 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>
      }

      {/* Filtros */}
      <Card className="border border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                placeholder={t('inventory.search','Buscar por código, SKU o nombre... (Enter para buscar exacto)')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="pl-10"
              />
            </div>
            <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
              <SelectTrigger className="w-full md:w-64">
                <SelectValue placeholder={t('inventory.category','Filtrar por categoría')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">{t('inv.allCategories','Todas las categorías')}</SelectItem>
                {categorias.map(cat => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tabla de Inventario */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-lg font-semibold">{t('inventory.items','Artículos en inventario')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colCode','Código Interno')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colCodeSKU','Código/SKU')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colProduct','Producto')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colCategory','Categoría')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colStock','Stock')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colLocation','Ubicación')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colPrice','Precio')}</th>
                  {!isSalesReadOnly && <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colMargin','Margen')}</th>}
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('docResidual.supplierWarrantyShort','Garantía Prov.')}</th>
                  <th className="text-left p-4 text-sm font-semibold text-slate-700">{t('inv.colActions','Acciones')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemsFiltrados.map((item) => {
                  const margen = ((item.precio_venta - item.costo_unitario) / item.precio_venta * 100) || 0;
                  const bajoStock = item.cantidad_disponible <= item.punto_reorden;
                  const categoria = categorias.find(c => c.id === item.categoria_id);

                  // Calcular estado de garantía del proveedor
                  let estadoGarantiaProveedor = null;
                  if (item.garantia_proveedor_vence) {
                    const hoy = new Date();
                    const vence = new Date(item.garantia_proveedor_vence);
                    estadoGarantiaProveedor = vence >= hoy ? 'ACTIVA' : 'VENCIDA';
                  }

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4">
                        <span className="font-mono text-sm font-bold text-emerald-600">{item.codigo_interno}</span>
                      </td>
                      <td className="p-4">
                        <div>
                          {item.codigo_barras && (
                            <span className="font-mono text-xs text-blue-600 block">{item.codigo_barras}</span>
                          )}
                          {item.sku && (
                            <span className="font-mono text-xs text-slate-500 block">{item.sku}</span>
                          )}
                          {!item.codigo_barras && !item.sku && (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {item.foto_url ? (
                            <img
                              src={item.foto_url}
                              alt={item.nombre}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                              <Package className="w-5 h-5 text-slate-400" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-slate-900">{item.nombre}</p>
                            <p className="text-xs text-slate-500">{item.marca} {item.modelo}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge variant="outline" className="capitalize">
                          {categoria?.nombre || t('inv.noCategory','Sin categoría')}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${bajoStock ? 'text-orange-600' : 'text-slate-900'}`}>
                            {item.cantidad_disponible}
                          </span>
                          {bajoStock && <AlertTriangle className="w-4 h-4 text-orange-500" />}
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge className={`${
                          item.ubicacion === 'vitrina' ? 'bg-blue-100 text-blue-700' :
                          item.ubicacion === 'taller' ? 'bg-purple-100 text-purple-700' :
                          'bg-slate-100 text-slate-700'
                        } border-0 capitalize`}>
                          {item.ubicacion}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <p className="font-bold text-emerald-600">₡{item.precio_venta?.toLocaleString()}</p>
                        {!isSalesReadOnly && <p className="text-xs text-slate-500">{t('inv.cost','Costo:')} ₡{item.costo_unitario?.toLocaleString()}</p>}
                      </td>
                      {!isSalesReadOnly && <td className="p-4">
                        <span className={`font-semibold ${margen > 30 ? 'text-green-600' : 'text-slate-600'}`}>
                          {margen.toFixed(1)}%
                        </span>
                      </td>}
                      <td className="p-4">
                        {estadoGarantiaProveedor ? (
                          <Badge className={`${
                            estadoGarantiaProveedor === 'ACTIVA'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-600'
                          } border-0 flex items-center gap-1 w-fit`}>
                            {estadoGarantiaProveedor === 'ACTIVA' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            {estadoGarantiaProveedor === 'ACTIVA' ? t('inv.warrantyActive','Activa') : t('inv.warrantyExpired','Vencida')}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-4">
                        {effectiveRole === 'ORG_ADMIN' ? (
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => { setEditingItem(item); setShowModal(true); }}
                            >
                              {t('inv.edit','Editar')}
                            </Button>
                            {categoria?.permite_stock && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setAjusteItem(item)}
                                className="gap-1 text-slate-600 hover:text-emerald-700 hover:border-emerald-400"
                              >
                                <SlidersHorizontal className="w-3 h-3" />
                                {t('inv.adjust','Ajustar')}
                              </Button>
                            )}
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-slate-400">
                            {t('inv.readOnly','Solo lectura')}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {itemsFiltrados.length === 0 && (
              <div className="p-12 text-center">
                <Package className="w-16 h-16 mx-auto mb-4 text-slate-300" />
                <p className="text-slate-400">{t('inv.noItems','No se encontraron artículos')}</p>
                <p className="mt-1 text-sm text-slate-500">{t('inv.noItemsDesc','Ajusta los filtros o crea un artículo nuevo si tienes permisos de edición.')}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal Crear/Editar */}
      {isOrgAdmin && <ImportarCatalogo
        open={showImportar}
        onOpenChange={setShowImportar}
        organizationId={effectiveOrgId}
        categorias={categorias}
        existingItems={items}
        onImported={() => queryClient.invalidateQueries({ queryKey: ['inventario'] })}
      />}
      {isOrgAdmin && <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">
              {editingItem ? t('inv.editArticle','Editar artículo') : t('inv.newArticleFull','Nuevo artículo de inventario')}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* CÓDIGO INTERNO - AUTO GENERADO */}
              {!editingItem && (
                <div className="space-y-2 col-span-2">
                  <Label>{t('inv.internalCode','Código Interno del Sistema')}</Label>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
                    <span className="font-mono text-sm font-bold text-emerald-600">
                      {codigoInternoPreview}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {t('inv.internalCodeHelp','Este código se generará automáticamente al crear el producto')}
                  </p>
                </div>
              )}

              {editingItem && (
                <div className="space-y-2 col-span-2">
                  <Label>Código Interno</Label>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
                    <span className="font-mono text-sm font-bold text-emerald-600">
                      {editingItem.codigo_interno}
                    </span>
                  </div>
                </div>
              )}

              {/* CATEGORÍA CON QUICK CREATE */}
              <div className="space-y-2 col-span-2">
                <Label htmlFor="categoria">Categoría *</Label>
                <div className="flex gap-2">
                  <Select 
                    value={selectedCategoriaId} 
                    onValueChange={setSelectedCategoriaId}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder={t('docResidual.selectCategory','Seleccionar categoría')} />
                    </SelectTrigger>
                    <SelectContent>
                      {categorias.length === 0 && (
                        <div className="p-2 text-sm text-slate-500">
                          No hay categorías. Crea una nueva.
                        </div>
                      )}
                      {categorias.map(cat => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowQuickCreateCategoria(true)}
                    className="shrink-0"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Nueva
                  </Button>
                </div>
                {!selectedCategoriaId && (
                  <p className="text-xs text-slate-500">
                    Ej: Repuestos, Servicios, Reciclaje
                  </p>
                )}
              </div>

              {/* TIPO DE ITEM */}
              <div className="space-y-2 col-span-2">
                <Label htmlFor="tipo_item">{t('inventory.itemType','Tipo de Item *')}</Label>
                <Select name="tipo_item" defaultValue={editingItem?.tipo_item || 'producto'} disabled={effectiveRole !== 'ORG_ADMIN'}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="producto">Producto</SelectItem>
                    <SelectItem value="servicio_diagnostico">{t('docResidual.serviceDiagnosis','Servicio / Diagnóstico')}</SelectItem>
                    <SelectItem value="servicio_estandar">Servicio Estándar</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500">
                  {effectiveRole === 'ORG_ADMIN' 
                    ? 'Define el tipo de ítem (POS usará esto para inferir el concepto de venta)' 
                    : t('inventory.adminOnlyField','Solo la administración principal puede modificar este campo')}
                </p>
              </div>

              {/* CÓDIGO DE BARRAS Y SKU */}
              <div className="space-y-2">
                <Label htmlFor="codigo_barras">Código de Barras</Label>
                <Input
                  id="codigo_barras"
                  name="codigo_barras"
                  defaultValue={editingItem?.codigo_barras}
                  placeholder="Ej: 7501234567890"
                />
                <p className="text-xs text-slate-500">Opcional - Escanear o ingresar</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sku">SKU</Label>
                <Input
                  id="sku"
                  name="sku"
                  defaultValue={editingItem?.sku}
                  placeholder="Ej: SKU-DELL-65W"
                />
                <p className="text-xs text-slate-500">Opcional</p>
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="nombre">{t('inventory.name','Nombre del Producto *')}</Label>
                <Input
                  id="nombre"
                  name="nombre"
                  defaultValue={editingItem?.nombre}
                  placeholder="Ej: Cargador Dell 65W, SSD Kingston 500GB"
                  required
                />
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="descripcion">Descripción</Label>
                <Input
                  id="descripcion"
                  name="descripcion"
                  defaultValue={editingItem?.descripcion}
                />
              </div>

              <div className="col-span-2">
                <ProductPhotoUploader fotos={fotos} onChange={setFotos} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="marca">Marca</Label>
                <Input
                  id="marca"
                  name="marca"
                  defaultValue={editingItem?.marca}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="modelo">Modelo</Label>
                <Input
                  id="modelo"
                  name="modelo"
                  defaultValue={editingItem?.modelo}
                />
              </div>

              {/* CAMPOS DINÁMICOS SEGÚN CATEGORÍA */}
              {!editingItem && selectedCategoriaId && categorias.find(c => c.id === selectedCategoriaId)?.permite_stock && (
                <div className="space-y-2">
                  <Label htmlFor="cantidad_disponible">Cantidad Disponible</Label>
                  <Input
                    type="number"
                    id="cantidad_disponible"
                    name="cantidad_disponible"
                    defaultValue={editingItem?.cantidad_disponible || 0}
                    min="0"
                  />
                </div>
              )}
              {editingItem && (
                <p className="text-xs text-slate-500">
                  Existencia disponible: {editingItem.cantidad_disponible ?? 0}. Usa Ajustar stock para registrar un movimiento fisico.
                </p>
              )}

              <div className="space-y-2">
                <Label htmlFor="ubicacion">Ubicación</Label>
                <Select name="ubicacion" defaultValue={editingItem?.ubicacion || 'bodega'}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bodega">Bodega</SelectItem>
                    <SelectItem value="vitrina">Vitrina</SelectItem>
                    <SelectItem value="taller">Taller</SelectItem>
                    <SelectItem value="otro">Otro</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="costo_unitario">Costo Unitario (₡) *</Label>
                <Input
                  type="number"
                  id="costo_unitario"
                  name="costo_unitario"
                  defaultValue={editingItem?.costo_unitario}
                  step="0.01"
                  min="0"
                  required
                />
              </div>

              {selectedCategoriaId && categorias.find(c => c.id === selectedCategoriaId)?.es_vendible && (
                <div className="space-y-2">
                  <Label htmlFor="precio_venta">{t('docResidual.salePrice','Precio de Venta (₡) *')}</Label>
                  <Input
                    type="number"
                    id="precio_venta"
                    name="precio_venta"
                    defaultValue={editingItem?.precio_venta}
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
              )}

              {/* CAMPOS DE RECICLAJE */}
              {selectedCategoriaId && categorias.find(c => c.id === selectedCategoriaId)?.nombre === 'Reciclaje' && (
                <>
                  <div className="space-y-2 col-span-2">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
                      <Leaf className="w-5 h-5 text-green-600 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-green-900 mb-1">
                          Información de Reciclaje
                        </p>
                        <p className="text-xs text-green-700">
                          Los siguientes campos son opcionales y sirven para tracking interno de impacto ambiental.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="co2_evitado">CO₂ Evitado (kg)</Label>
                    <Input
                      type="number"
                      id="co2_evitado"
                      name="co2_evitado"
                      defaultValue={editingItem?.co2_evitado || 0}
                      step="0.01"
                      min="0"
                      placeholder="0"
                    />
                    <p className="text-xs text-slate-500">
                      Estimación opcional del CO₂ evitado al reutilizar o reciclar este componente. Puede dejarse en 0.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="valor_recuperado">Valor Recuperado (₡)</Label>
                    <Input
                      type="number"
                      id="valor_recuperado"
                      name="valor_recuperado"
                      defaultValue={editingItem?.valor_recuperado || 0}
                      step="0.01"
                      min="0"
                      placeholder="0"
                    />
                    <p className="text-xs text-slate-500">
                      Valor económico estimado recuperado. Opcional.
                    </p>
                  </div>

                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="notas_reciclaje">Notas de Reciclaje</Label>
                    <Textarea
                      id="notas_reciclaje"
                      name="notas_reciclaje"
                      defaultValue={editingItem?.notas_reciclaje}
                      placeholder="Observaciones internas sobre el destino del material..."
                      rows={3}
                    />
                    <p className="text-xs text-slate-500">
                      Observaciones internas sobre el destino del material.
                    </p>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="punto_reorden">Punto de Reorden</Label>
                <Input
                  type="number"
                  id="punto_reorden"
                  name="punto_reorden"
                  defaultValue={editingItem?.punto_reorden || 5}
                  min="0"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="proveedor">{t('docResidual.supplier','Proveedor')}</Label>
                <Input
                  id="proveedor"
                  name="proveedor"
                  defaultValue={editingItem?.proveedor}
                />
              </div>

              {/* SECCIÓN COMPRA Y GARANTÍA DEL PROVEEDOR */}
              <div className="col-span-2 space-y-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-5 h-5 text-blue-600" />
                  <h4 className="font-semibold text-slate-900">
                    Información de Compra y Garantía del Proveedor
                  </h4>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="fecha_compra">Fecha de Compra</Label>
                    <Input
                      type="date"
                      id="fecha_compra"
                      name="fecha_compra"
                      defaultValue={editingItem?.fecha_compra}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="documento_compra">Documento de Compra (opcional)</Label>
                    <Input
                      id="documento_compra"
                      name="documento_compra"
                      defaultValue={editingItem?.documento_compra}
                      placeholder="Ej: FAC-12345"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="garantia_proveedor_meses">{t('docResidual.supplierWarranty','Garantía del Proveedor (meses)')}</Label>
                    <Input
                      type="number"
                      id="garantia_proveedor_meses"
                      name="garantia_proveedor_meses"
                      defaultValue={editingItem?.garantia_proveedor_meses}
                      min="0"
                      placeholder="Ej: 12"
                    />
                    <p className="text-xs text-slate-500">
                      Duración en meses de la garantía del proveedor
                    </p>
                  </div>

                  {editingItem?.garantia_proveedor_vence && (
                    <div className="space-y-2">
                      <Label>{t('docResidual.warrantyStatus','Estado de Garantía')}</Label>
                      <div className="flex items-center gap-2 p-3 bg-white rounded-lg border border-slate-200">
                        <Badge className={`${
                          new Date(editingItem.garantia_proveedor_vence) >= new Date()
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-600'
                        } border-0`}>
                          {new Date(editingItem.garantia_proveedor_vence) >= new Date() ? '✅ ACTIVA' : '❌ VENCIDA'}
                        </Badge>
                        <span className="text-sm text-slate-600">
                          Vence: {new Date(editingItem.garantia_proveedor_vence).toLocaleDateString('es-ES')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="bg-white rounded-lg p-3 border border-blue-100">
                  <p className="text-xs text-slate-600">
                    ⚠️ <strong>Importante:</strong> Esta garantía es del proveedor hacia tu negocio, <strong>NO</strong> la garantía al cliente final.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-6">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => {
                  setShowModal(false);
                  setSelectedCategoriaId('');
                  setCodigoInternoPreview('');
                }}
              >
                Cancelar
              </Button>
              <Button 
                type="submit" 
                className="bg-teal-700 hover:bg-teal-800"
                disabled={!selectedCategoriaId}
              >
                {editingItem ? 'Actualizar' : 'Crear'} Item
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>}

      {/* MODAL AJUSTE STOCK */}
      {isOrgAdmin && <ModalAjusteStock
        open={!!ajusteItem}
        onOpenChange={(open) => { if (!open) setAjusteItem(null); }}
        item={ajusteItem}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['inventario'] });
          setAjusteItem(null);
        }}
      />}

      {/* QUICK CREATE CATEGORÍA */}
      {isOrgAdmin && <QuickCreateCategoria
        open={showQuickCreateCategoria}
        onOpenChange={setShowQuickCreateCategoria}
        organizationId={effectiveOrgId}
        onCreated={(newCategoria) => {
          queryClient.invalidateQueries({ queryKey: ['categorias'] });
          setSelectedCategoriaId(newCategoria.id);
        }}
      />}
    </div>
  );
}