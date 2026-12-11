import { useI18n } from '@/i18n';
import { formatLongDate, localCalendarDate } from '@/i18n/format';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { listIdentityAccounts } from '@/api/identity';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, Video, MapPin, ExternalLink, AlertCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthContext } from '@/components/contexts/AuthContext';
import { createPageUrl } from '../utils';
import PageGuard from '@/components/guards/PageGuard';
import { useToast } from '@/components/ui/use-toast';

// Componente inline para selector de OT (UX FIX + BUG FIX: filtrado por cliente)
function CitaSelectorOT({ tipo, defaultValue, effectiveOrgId, clienteId, onOTChange }) {
  const { t } = useI18n();
  const requiereOT = ['diagnostico', 'reparacion', 'entrega'].includes(tipo);

  const { data: ordenesTrabajo = [] } = useQuery({
    queryKey: ['ordenes-trabajo', effectiveOrgId],
    queryFn: () => base44.entities.OrdenTrabajo.filter({
      organization_id: effectiveOrgId
    }, '-created_date', 200),
    enabled: !!effectiveOrgId && requiereOT,
  });

  if (!requiereOT) return null;

  // BUG FIX: Filtrar por cliente cuando está seleccionado
  const otsFiltradas = ordenesTrabajo.filter(ot => {
    // Excluir estados finales
    if (['ENTREGADA', 'CANCELADA'].includes(ot.estado)) return false;
    
    // Si hay cliente seleccionado, SOLO mostrar OTs de ese cliente
    if (clienteId && ot.cliente_id !== clienteId) return false;
    
    return true;
  });

  return (
    <div className="space-y-2 col-span-2">
      <Label htmlFor="orden_trabajo_id">{t('residual.agendaWorkOrder','Orden de Trabajo asociada *')}</Label>
      <Select 
        name="orden_trabajo_id" 
        value={defaultValue} 
        onValueChange={onOTChange}
        required
      >
        <SelectTrigger>
          <SelectValue placeholder={t('residual.selectWorkOrder','Selecciona la OT correspondiente')} />
        </SelectTrigger>
        <SelectContent>
          {otsFiltradas.length > 0 ? (
            otsFiltradas.map((ot) => (
              <SelectItem key={ot.id} value={ot.id}>
                {ot.codigo_ot} - {ot.motivo_ingreso}
              </SelectItem>
            ))
          ) : (
            <SelectItem value={null} disabled>
              {clienteId ? t('agenda.noOTsForClient','No hay OTs activas para este cliente') : t('agenda.noOTsActive','No hay OTs activas')}
            </SelectItem>
          )}
        </SelectContent>
      </Select>
      <p className="text-xs text-slate-500">
        {clienteId 
          ? t('agenda.showingClientOTs','Mostrando solo OTs del cliente seleccionado') 
          : t('agenda.selectOTHelp','Selecciona la OT correspondiente al diagnóstico o reparación.')}
      </p>
    </div>
  );
}

const estadoCitaConfig = {
  programada: { color: 'bg-blue-100 text-blue-700', label: 'Programada' },
  confirmada: { color: 'bg-green-100 text-green-700', label: 'Confirmada' },
  en_curso: { color: 'bg-yellow-100 text-yellow-700', label: 'En Curso' },
  completada: { color: 'bg-emerald-100 text-emerald-700', label: 'Completada' },
  cancelada: { color: 'bg-red-100 text-red-700', label: 'Cancelada' },
  no_asistio: { color: 'bg-slate-100 text-slate-700', label: 'No Asistió' },
};

export default function Agenda() {
  const { locale, t } = useI18n();
  return (
    <PageGuard allowedRoles={['ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN', 'SALES', 'CUSTOMER_SERVICE']}>
      <AgendaContent />
    </PageGuard>
  );
}

function AgendaContent() {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editingCita, setEditingCita] = useState(null);
  const [fechaFiltro, setFechaFiltro] = useState(() => localCalendarDate());
  const [validando, setValidando] = useState(false);
  const [tipoSeleccionado, setTipoSeleccionado] = useState('');
  const [clienteSeleccionado, setClienteSeleccionado] = useState('');
  const [otSeleccionada, setOtSeleccionada] = useState('');
  const queryClient = useQueryClient();

  const { effectiveOrgId, effectiveRole, user, userAccount } = useAuthContext();

  // P0.3 RBAC: Filtrar según rol
  const { data: citas = [] } = useQuery({
    queryKey: ['citas', effectiveOrgId, userAccount?.user_id],
    queryFn: async () => {
      const todasCitas = await base44.entities.Cita.filter({
        organization_id: effectiveOrgId
      }, '-created_date', 200);

      // TECHNICIAN: solo su agenda
      if (effectiveRole === 'TECHNICIAN') {
        return todasCitas.filter(c => c.tecnico_asignado_id === userAccount?.user_id);
      }

      // SALES, ADMIN: todas
      return todasCitas;
    },
    enabled: !!effectiveOrgId,
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes', effectiveOrgId],
    queryFn: () => base44.entities.Cliente.filter({ organization_id: effectiveOrgId }),
    enabled: !!effectiveOrgId,
  });

  // Obtener técnicos (UserAccount con role TECHNICIAN)
  const { data: tecnicos = [] } = useQuery({
    queryKey: ['tecnicos', effectiveOrgId],
    queryFn: async () => {
      const { accounts } = await listIdentityAccounts(effectiveOrgId);
      return accounts.filter(account => account.role === 'TECHNICIAN' && account.status === 'active');
    },
    enabled: !!effectiveOrgId && ['ORG_ADMIN', 'BRANCH_ADMIN', 'SALES', 'CUSTOMER_SERVICE'].includes(effectiveRole),
  });

  const createMutation = useMutation({
    mutationFn: async (/** @type {Record<string, any>} */ data) => {
      // P1-06: Validación atómica backend (overlap check + create en una operación)
      return await base44.functions.invoke('createAppointment', {
        action: 'create',
        ...data,
        created_by_user_id: user?.id,
        created_by_role: effectiveRole,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citas'] });
      setShowModal(false);
      setEditingCita(null);

    },
    onError: (error) => {
      toast({ variant: 'destructive', title: 'No se pudo crear la cita', description: error.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (/** @type {{id: string, data: Record<string, any>}} */ { id, data }) => {
      // P1-06: Validación atómica backend (overlap check + update en una operación)
      return await base44.functions.invoke('createAppointment', {
        action: 'update',
        cita_id: id,
        ...data,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citas'] });
      setShowModal(false);
      setEditingCita(null);

    },
    onError: (error) => {
      toast({ variant: 'destructive', title: 'No se pudo actualizar la cita', description: error.message });
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidando(true);

    const formData = new FormData(e.target);
    
    // BUG FIX: Validación defensiva - bloquear asociaciones cruzadas
    const clienteId = clienteSeleccionado || formData.get('cliente_id');
    const otId = otSeleccionada || formData.get('orden_trabajo_id');
    
    if (clienteId && otId) {
      // Verificar que la OT pertenece al cliente
      const ots = await base44.entities.OrdenTrabajo.filter({ id: otId, organization_id: effectiveOrgId });
      if (ots[0]?.cliente_id !== clienteId) {
        toast({ variant: 'destructive', title: 'Orden incompatible', description: 'La orden seleccionada no pertenece al cliente elegido.' });
        setValidando(false);
        return;
      }
    }
    
    // P0.3 RBAC: Técnico asignado
    let tecnicoAsignadoId;
    if (effectiveRole === 'TECHNICIAN') {
      // Técnico solo puede crear para sí mismo
      tecnicoAsignadoId = userAccount?.user_id;
    } else {
      // Admin/Sales pueden asignar
      tecnicoAsignadoId = formData.get('tecnico_asignado_id');
    }

    if (!tecnicoAsignadoId) {
      toast({ variant: 'destructive', title: 'Técnico requerido', description: 'Seleccioná un técnico activo antes de guardar el evento.' });
      setValidando(false);
      return;
    }

    const fecha = formData.get('fecha');
    const horaInicio = formData.get('hora_inicio');
    const horaFin = formData.get('hora_fin');
    if (!fecha || !horaInicio || !horaFin || String(horaFin) <= String(horaInicio)) {
      toast({ variant: 'destructive', title: 'Horario inválido', description: 'Indicá la fecha y un horario de finalización posterior al inicio.' });
      setValidando(false);
      return;
    }

    const data = {
      cliente_id: formData.get('cliente_id') || null,
      tipo: formData.get('tipo'),
      fecha: formData.get('fecha'),
      hora_inicio: formData.get('hora_inicio'),
      hora_fin: formData.get('hora_fin'),
      motivo: formData.get('motivo'),
      estado: formData.get('estado') || 'programada',
      notas: formData.get('notas'),
      tecnico_asignado_id: tecnicoAsignadoId,
      tecnico_asignado_email: tecnicos.find(t => t.user_id === tecnicoAsignadoId)?.user_email || user?.email,
      orden_trabajo_id: formData.get('orden_trabajo_id') || null,
    };

    // P0.4: Validar que si es diagnóstico/reparación, debe tener OT
    if (['diagnostico', 'reparacion'].includes(String(data.tipo)) && !data.orden_trabajo_id) {
      toast({ variant: 'destructive', title: 'Orden requerida', description: 'Los eventos de diagnóstico y reparación deben estar asociados a una orden de trabajo.' });
      setValidando(false);
      return;
    }

    try {
      if (editingCita) {
        await updateMutation.mutateAsync({ id: editingCita.id, data });
      } else {
        await createMutation.mutateAsync(data);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setValidando(false);
    }
  };

  const handleVerOT = (otId) => {
    if (otId) {
      window.open(createPageUrl('OrdenesTrabajo') + '?id=' + otId, '_blank');
    }
  };

  const citasFiltradas = citas.filter(c => c.fecha === fechaFiltro);

  // Agrupar por hora
  const horas = Array.from({ length: 11 }, (_, i) => `${8 + i}:00`);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 mb-1">{t('agenda.title','Agenda de Citas')}</h1>
          <p className="text-slate-500">{t('agenda.subtitle','Programación de diagnósticos y soportes')}</p>
        </div>
        {/* P0.3 RBAC: Solo ADMIN y TECHNICIAN pueden crear */}
        {['ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN'].includes(effectiveRole) && (
          <Button
            onClick={() => { setEditingCita(null); setShowModal(true); }}
            className="bg-teal-700 hover:bg-teal-800 hover:shadow-lg transition-all"
          >
            <Plus className="w-5 h-5 mr-2" />
            {t('agenda.newEvent','Nuevo Evento')}
          </Button>
        )}
      </div>

      {/* Selector de Fecha */}
      <Card className="border border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <Label>{t('agenda.date','Fecha:')}</Label>
            <Input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              className="w-64"
            />
            <Badge variant="outline" className="ml-auto">
              {citasFiltradas.length} {t('agenda.scheduled','citas programadas')}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Calendario del Día */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-lg font-semibold">
            {formatLongDate(fechaFiltro, locale)}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-3">
            {horas.map((hora) => {
              const citasHora = citasFiltradas.filter(c => c.hora_inicio?.startsWith(hora.split(':')[0]));

              return (
                <div key={hora} className="flex gap-4">
                  <div className="w-20 text-sm font-semibold text-slate-600 pt-2">
                    {hora}
                  </div>
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {citasHora.length > 0 ? (
                      citasHora.map((cita) => {
                        const config = estadoCitaConfig[cita.estado] || estadoCitaConfig.programada;
                        const cliente = clientes.find(c => c.id === cita.cliente_id);

                        return (
                          <Card
                            key={cita.id}
                            className="border-l-4 border-l-emerald-500 hover:shadow-md transition-shadow"
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  {cita.tipo === 'soporte_remoto' ? (
                                    <Video className="w-4 h-4 text-blue-500" />
                                  ) : (
                                    <MapPin className="w-4 h-4 text-emerald-500" />
                                  )}
                                  <span className="text-xs font-semibold text-slate-600">
                                    {cita.hora_inicio} - {cita.hora_fin || 'Sin fin'}
                                  </span>
                                </div>
                                <Badge className={`${config.color} border-0 text-xs`}>
                                  {config.label}
                                </Badge>
                              </div>

                              {/* P0.3 RBAC: Vista según rol */}
                              {effectiveRole === 'SALES' ? (
                                // SALES: solo ve disponibilidad
                                <div>
                                  <p className="text-sm text-slate-600">Ocupado - {cita.tipo.replace('_', ' ')}</p>
                                </div>
                              ) : (
                                // ADMIN y TECHNICIAN: vista completa
                                <div>
                                  <p className="font-semibold text-slate-900 text-sm mb-1">{cita.motivo || 'Sin motivo'}</p>
                                  {cita.cliente_id && (
                                    <p className="text-xs text-slate-500">{cliente?.nombre_completo || 'Cliente'}</p>
                                  )}
                                  
                                  {/* P0.4: Link a OT */}
                                  {cita.orden_trabajo_id && (
                                    <button
                                      onClick={() => handleVerOT(cita.orden_trabajo_id)}
                                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 mt-2"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      Ver OT
                                    </button>
                                  )}

                                  {/* Botón editar solo para admin o dueño */}
                                  {(['ORG_ADMIN', 'BRANCH_ADMIN'].includes(effectiveRole) || 
                                    cita.tecnico_asignado_id === userAccount?.user_id) && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => { setEditingCita(cita); setShowModal(true); }}
                                      className="mt-2 text-xs"
                                    >
                                      Editar
                                    </Button>
                                  )}
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })
                    ) : (
                      <div className="h-16 border-2 border-dashed border-slate-200 rounded-lg" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Modal Crear/Editar Cita — P0.2: responsive, max-height, botones siempre visibles */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-2xl w-full flex flex-col" style={{ maxHeight: '90vh' }}>
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-2xl font-bold">
              {editingCita ? 'Editar Evento' : 'Nuevo Evento'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="overflow-y-auto flex-1 pr-1">
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              {/* P0.3 RBAC: Admin puede asignar técnico */}
              {['ORG_ADMIN', 'BRANCH_ADMIN'].includes(effectiveRole) && (
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="tecnico_asignado_id">{t('agenda.technician','Técnico Asignado *')}</Label>
                  <Select name="tecnico_asignado_id" defaultValue={editingCita?.tecnico_asignado_id} required>
                    <SelectTrigger>
                      <SelectValue placeholder={t('residual.selectTech','Seleccionar técnico')} />
                    </SelectTrigger>
                    <SelectContent>
                      {tecnicos.map(t => (
                        <SelectItem key={t.user_id} value={t.user_id}>
                          {t.user_email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="tipo">{t('agenda.eventType','Tipo de Evento *')}</Label>
                <Select 
                  name="tipo" 
                  defaultValue={editingCita?.tipo} 
                  onValueChange={setTipoSeleccionado}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diagnostico">{t('sweep.diagnosisRequires','Diagnóstico (requiere OT)')}</SelectItem>
                    <SelectItem value="reparacion">{t('sweep.repairRequires','Reparación (requiere OT)')}</SelectItem>
                    <SelectItem value="entrega">{t('tail.delivery','Entrega')}</SelectItem>
                    <SelectItem value="soporte_remoto">Soporte Remoto</SelectItem>
                    <SelectItem value="soporte_sitio">Soporte en Sitio</SelectItem>
                    <SelectItem value="consulta">Consulta</SelectItem>
                    <SelectItem value="reunion_interna">Reunión Interna</SelectItem>
                    <SelectItem value="bloqueo_personal">Bloqueo Personal</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="cliente_id">{t('agenda.customer','Cliente (opcional)')}</Label>
                <Select 
                  name="cliente_id" 
                  value={clienteSeleccionado || editingCita?.cliente_id}
                  onValueChange={(value) => {
                    setClienteSeleccionado(value);
                    // BUG FIX: Limpiar OT al cambiar cliente
                    setOtSeleccionada('');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sin cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>Sin cliente</SelectItem>
                    {clientes.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nombre_completo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* P0.4: Selector de OT (UX FIX + BUG FIX APLICADO) */}
              <CitaSelectorOT
                tipo={tipoSeleccionado || editingCita?.tipo}
                defaultValue={otSeleccionada || editingCita?.orden_trabajo_id}
                effectiveOrgId={effectiveOrgId}
                clienteId={clienteSeleccionado || editingCita?.cliente_id}
                onOTChange={setOtSeleccionada}
              />

              <div className="space-y-2">
                <Label htmlFor="estado">{t('agenda.status','Estado')}</Label>
                <Select name="estado" defaultValue={editingCita?.estado || 'programada'}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(estadoCitaConfig).map(([key, value]) => (
                      <SelectItem key={key} value={key}>{value.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fecha">Fecha *</Label>
                <Input
                  type="date"
                  id="fecha"
                  name="fecha"
                  defaultValue={editingCita?.fecha || fechaFiltro}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hora_inicio">Hora Inicio *</Label>
                <Input
                  type="time"
                  id="hora_inicio"
                  name="hora_inicio"
                  defaultValue={editingCita?.hora_inicio}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hora_fin">Hora Fin *</Label>
                <Input
                  type="time"
                  id="hora_fin"
                  name="hora_fin"
                  defaultValue={editingCita?.hora_fin}
                  required
                />
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="motivo">{t('agenda.reason','Motivo / Descripción')}</Label>
                <Textarea
                  id="motivo"
                  name="motivo"
                  defaultValue={editingCita?.motivo}
                  placeholder={t('residual.description','Descripción del evento...')}
                  rows={2}
                />
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="notas">{t('agenda.notes','Notas')}</Label>
                <Textarea
                  id="notas"
                  name="notas"
                  defaultValue={editingCita?.notas}
                  placeholder={t('residual.notes','Notas adicionales...')}
                  rows={2}
                />
              </div>

              {/* P0.2: Advertencia de validación */}
              <div className="col-span-2 bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium">Validación automática de conflictos</p>
                    <p className="text-xs mt-1">
                      El sistema verificará que no haya solapamientos con otros eventos del técnico.
                    </p>
                  </div>
                </div>
              </div>
            </div>

          </div>
          </div>
          {/* P0.2: botones siempre visibles al fondo */}
          <div className="flex gap-3 justify-end pt-4 mt-2 border-t border-slate-200 shrink-0">
              <Button type="button" variant="outline" onClick={() => setShowModal(false)} disabled={validando}>
                Cancelar
              </Button>
              <Button 
                type="submit" 
                className="bg-teal-700 hover:bg-teal-800"
                disabled={validando}
              >
                {validando ? 'Validando...' : (editingCita ? 'Actualizar' : 'Crear')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}