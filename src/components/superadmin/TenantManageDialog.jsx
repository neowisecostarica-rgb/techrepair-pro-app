import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { adminListIdentityAccounts, adminListIdentityBranches, adminUpdateIdentityOrganization } from '@/api/identity';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Building2, Users, MapPin, Save, Plus, Power, RotateCcw } from 'lucide-react';

async function confirmedCommand(name, payload) {
  const response = await base44.functions.invoke(name, payload);
  const result = response?.data ?? response;
  if (result?.success !== true) throw new Error(result?.error || 'Operación no confirmada. Consultá el estado antes de repetir.');
  return result;
}

const ROLES = [
  { value: 'ORG_ADMIN', label: 'Administrador' },
  { value: 'BRANCH_ADMIN', label: 'Admin de sucursal' },
  { value: 'TECHNICIAN', label: 'Técnico' },
  { value: 'SALES', label: 'Ventas' },
  { value: 'INVENTORY', label: 'Inventario' },
  { value: 'CUSTOMER_SERVICE', label: 'Servicio al cliente' },
];

export default function TenantManageDialog({ organization, onClose, initialTab = 'detalles', onEnterContext, contextBlocked = false }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [details, setDetails] = useState({
    name: organization?.name || '',
    legal_name: organization?.legal_name || '',
    telefono_negocio: organization?.telefono_negocio || '',
    email: organization?.email || '',
    direccion_comercial: organization?.direccion_comercial || '',
  });

  const { data: accounts = [], isLoading: loadingAccounts, isError: accountsError, refetch: retryAccounts } = useQuery({
    queryKey: ['identity', 'accounts', organization?.id],
    queryFn: () => adminListIdentityAccounts(organization.id).then(r => r.accounts),
    enabled: !!organization?.id,
  });

  const { data: branches = [], isLoading: loadingBranches, isError: branchesError, refetch: retryBranches } = useQuery({
    queryKey: ['tenant-branches', organization?.id],
    queryFn: () => adminListIdentityBranches(organization.id).then(r => r.branches),
    enabled: !!organization?.id,
  });

  const updateDetailsMutation = useMutation({
    mutationFn: (/** @type {Record<string, any>} */ changes) => adminUpdateIdentityOrganization(organization.id, changes, 'Edición de detalles del tenant desde consola'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['identity', 'organization', organization.id] });
      toast({ title: 'Detalles actualizados' });
    },
    onError: (/** @type {any} */ e) => toast({ variant: 'destructive', title: 'No se pudo actualizar', description: e?.message }),
  });

  const inviteMutation = useMutation({
    mutationFn: (/** @type {Record<string, any>} */ data) => confirmedCommand('manageOrgUser', { action: 'invite', organizationId: organization.id, data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['identity', 'accounts', organization.id] });
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      toast({ title: 'Invitación enviada' });
    },
    onError: (/** @type {any} */ e) => toast({ variant: 'destructive', title: 'No se pudo invitar', description: e?.data?.error || e?.message }),
  });

  const updateAccountMutation = useMutation({
    mutationFn: (/** @type {{targetAccountId: string, data: Record<string, any>}} */ { targetAccountId, data }) => confirmedCommand('manageOrgUser', { action: 'updateAccount', organizationId: organization.id, targetAccountId, data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['identity', 'accounts', organization.id] });
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
      toast({ title: 'Cuenta actualizada' });
    },
    onError: (/** @type {any} */ e) => toast({ variant: 'destructive', title: 'No se pudo actualizar', description: e?.data?.error || e?.message }),
  });

  const branchMutation = useMutation({
    mutationFn: (/** @type {Record<string, any>} */ data) => confirmedCommand('manageBranchLifecycle', { ...data, organization_id: organization.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-branches', organization.id] });
      queryClient.invalidateQueries({ queryKey: ['all-branches'] });
      queryClient.invalidateQueries({ queryKey: ['identity', 'admin-overview'] });
    },
    onError: (/** @type {any} */ e) => toast({ variant: 'destructive', title: 'No se pudo gestionar la sucursal', description: e?.message }),
  });

  if (!organization) return null;

  const handleSaveDetails = () => {
    const changes = {};
    Object.keys(details).forEach(k => { if (details[k] !== (organization[k] || '')) changes[k] = details[k]; });
    if (Object.keys(changes).length === 0) { toast({ title: 'Sin cambios' }); return; }
    updateDetailsMutation.mutate(changes);
  };

  const orgBranches = branches.filter(b => b.organization_id === organization.id);

  return (
    <Dialog open={!!organization} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Building2 className="w-5 h-5 text-slate-600" />
            {organization.name}
            <Badge className={organization.status === 'active' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}>
              {organization.status}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid grid-cols-3">
            <TabsTrigger value="detalles"><Building2 className="w-4 h-4 mr-2" />Detalles</TabsTrigger>
            <TabsTrigger value="usuarios"><Users className="w-4 h-4 mr-2" />Usuarios</TabsTrigger>
            <TabsTrigger value="sucursales"><MapPin className="w-4 h-4 mr-2" />Sucursales</TabsTrigger>
          </TabsList>

          {/* Detalles */}
          <TabsContent value="detalles">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><Label>Nombre comercial</Label><Input value={details.name} onChange={e => setDetails({ ...details, name: e.target.value })} /></div>
                <div><Label>Razón social</Label><Input value={details.legal_name} onChange={e => setDetails({ ...details, legal_name: e.target.value })} /></div>
                <div><Label>Teléfono</Label><Input value={details.telefono_negocio} onChange={e => setDetails({ ...details, telefono_negocio: e.target.value })} /></div>
                <div><Label>Email</Label><Input type="email" value={details.email} onChange={e => setDetails({ ...details, email: e.target.value })} /></div>
                <div className="sm:col-span-2"><Label>Dirección comercial</Label><Input value={details.direccion_comercial} onChange={e => setDetails({ ...details, direccion_comercial: e.target.value })} /></div>
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSaveDetails} disabled={updateDetailsMutation.isPending} className="bg-teal-700 hover:bg-teal-800">
                  <Save className="w-4 h-4 mr-2" />{updateDetailsMutation.isPending ? 'Guardando...' : 'Guardar detalles'}
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="usuarios">
            <p className="mb-3 text-sm text-slate-600">Consulta de plataforma. Para modificar accesos, entra al contexto autorizado de la organización.</p>
            {accountsError ? <Button variant="outline" onClick={()=>retryAccounts()}>Reintentar consulta</Button> : loadingAccounts ? <p role="status">Cargando usuarios…</p> : <div className="space-y-2">{accounts.map(a=><div key={a.id} className="rounded-lg border p-3"><p className="font-medium break-all">{a.user_email}</p><p className="text-xs text-slate-600">{a.role} · {a.status}</p></div>)}{!accounts.length&&<p>Sin usuarios en la consulta.</p>}</div>}
            {organization.status==='active'&&<Button className="mt-3" disabled={contextBlocked} onClick={onEnterContext}>Entrar al contexto autorizado</Button>}
          </TabsContent>
          <TabsContent value="sucursales">
            <p className="mb-3 text-sm text-slate-600">Consulta de plataforma. Los cambios requieren contexto autorizado.</p>
            {branchesError ? <Button variant="outline" onClick={()=>retryBranches()}>Reintentar consulta</Button> : loadingBranches ? <p role="status">Cargando sucursales…</p> : <div className="space-y-2">{orgBranches.map(b=><div key={b.id} className="rounded-lg border p-3"><p className="font-medium">{b.name}</p><p className="text-xs text-slate-600">{b.active?'Activa':'Inactiva'}</p></div>)}{!orgBranches.length&&<p>Sin sucursales en la consulta.</p>}</div>}
            {organization.status==='active'&&<Button className="mt-3" disabled={contextBlocked} onClick={onEnterContext}>Entrar al contexto autorizado</Button>}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function UserTab({ accounts, loading, branches, onInvite, onUpdate, busy }) {
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('TECHNICIAN');
  const [branchId, setBranchId] = useState('');
  const [pendingChange, setPendingChange] = useState(null);
  const lock = useRef(false);
  const activeBranches = branches.filter(b=>b.active === true);
  const requiresBranch = role !== 'ORG_ADMIN';

  if (loading) return <p className="text-sm text-slate-500 p-4">Cargando usuarios...</p>;

  const handleInvite = async (e) => {
    e.preventDefault();
    if (busy || lock.current || (requiresBranch && !activeBranches.some(b=>b.id===branchId))) return;
    lock.current = true;
    try { await onInvite({ user_email: email, role, branch_id: branchId || null }); setShowInvite(false); setEmail(''); setRole('TECHNICIAN'); setBranchId(''); }
    catch { /* mutation displays the error; preserve form */ }
    finally { lock.current = false; }
  };
  const applyChange = async () => {
    if (!pendingChange || busy || lock.current) return;
    lock.current = true;
    try { await onUpdate(pendingChange.payload); setPendingChange(null); }
    catch { /* refresh and review before a new attempt */ setPendingChange(null); }
    finally { lock.current = false; }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">{accounts.length} usuario(s)</p>
        <Button size="sm" variant="outline" disabled={busy || !!pendingChange} onClick={() => setShowInvite(s => !s)}><Plus className="w-4 h-4 mr-1" />Invitar</Button>
      </div>
      {showInvite && (
        <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 bg-slate-50 rounded-lg">
          <Input type="email" placeholder="email@empresa.com" value={email} onChange={e => setEmail(e.target.value)} required />
          <select value={role} onChange={e => setRole(e.target.value)} className="px-2 py-2 border border-slate-200 rounded-md text-sm">
            {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <select aria-label="Sucursal" required={requiresBranch} value={branchId} onChange={e => setBranchId(e.target.value)} className="px-2 py-2 border border-slate-200 rounded-md text-sm">
            <option value="">Sin sucursal</option>
            {activeBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <Button type="submit" size="sm" disabled={busy || !!pendingChange || (requiresBranch && !activeBranches.some(b=>b.id===branchId))} className="bg-teal-700 hover:bg-teal-800">Enviar</Button>
        </form>
      )}
      {pendingChange && <div role="group" aria-label="Confirmar cambio de acceso" className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2"><p className="text-sm font-medium break-all">{pendingChange.label}</p><div className="flex gap-2 flex-wrap"><Button size="sm" disabled={busy} onClick={applyChange}>Confirmar cambio</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>setPendingChange(null)}>Cancelar</Button></div></div>}
      <div className="space-y-2">
        {accounts.map(a => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-3 border border-slate-200 rounded-lg">
            <div>
              <p className="text-sm font-medium text-slate-900">{a.user_email}</p>
              <p className="text-xs text-slate-500">{a.role} · {a.status}</p>
            </div>
            <div className="flex gap-2">
              <select
                value={a.role}
                aria-label="Rol" disabled={busy || !!pendingChange || !['active','suspended','invited'].includes(a.status)}
                onChange={e => setPendingChange({ label: `${a.user_email} · ${a.role} → ${e.target.value}`, payload: { targetAccountId: a.id, data: { role: e.target.value, branch_id: a.branch_id || null, status: a.status } } })}
                className="px-2 py-1 border border-slate-200 rounded text-xs"
              >
                {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              {a.status === 'active' ? (
                <Button size="sm" variant="outline" className="text-xs border-red-300 text-red-600"
                  disabled={busy || !!pendingChange} onClick={() => setPendingChange({ label: `${a.user_email} · ${a.status} → suspended`, payload: { targetAccountId: a.id, data: { role: a.role, branch_id: a.branch_id || null, status: 'suspended' } } })}>
                  Suspender
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="text-xs border-green-300 text-green-600"
                  disabled={busy || !!pendingChange} onClick={() => setPendingChange({ label: `${a.user_email} · ${a.status} → active`, payload: { targetAccountId: a.id, data: { role: a.role, branch_id: a.branch_id || null, status: 'active' } } })}>
                  Activar
                </Button>
              )}
            </div>
          </div>
        ))}
        {accounts.length === 0 && <p className="text-sm text-slate-400 text-center py-4">Sin usuarios invitados</p>}
      </div>
    </div>
  );
}

function BranchTab({ branches, onCreate, onLifecycle, busy }) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const createAttempt = useRef(null);
  const lock = useRef(false);
  const [pendingBranch, setPendingBranch] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (busy || lock.current) return;
    const fingerprint = JSON.stringify([name,address,phone]);
    if (createAttempt.current?.fingerprint !== fingerprint) createAttempt.current = { fingerprint, key: `branch_create_${crypto.randomUUID()}` };
    lock.current = true;
    try { await onCreate({ action:'CREATE', operation_key:createAttempt.current.key, name,address,phone }); createAttempt.current=null; setShowCreate(false); setName(''); setAddress(''); setPhone(''); }
    catch { /* retain form and key for the same command */ }
    finally { lock.current=false; }
  };
  const applyLifecycle = async () => {
    if (!pendingBranch || busy || lock.current) return;
    lock.current=true;
    try { await onLifecycle(pendingBranch.payload); setPendingBranch(null); }
    catch { /* keep the same operation key; operator may cancel */ }
    finally { lock.current=false; }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">{branches.length} sucursal(es)</p>
        <Button size="sm" variant="outline" disabled={busy || !!pendingBranch} onClick={() => setShowCreate(s => !s)}><Plus className="w-4 h-4 mr-1" />Crear</Button>
      </div>
      {showCreate && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-slate-50 rounded-lg">
          <Input placeholder="Nombre *" value={name} onChange={e => setName(e.target.value)} required />
          <Input placeholder="Dirección" value={address} onChange={e => setAddress(e.target.value)} />
          <Input placeholder="Teléfono" value={phone} onChange={e => setPhone(e.target.value)} />
          <div className="sm:col-span-3"><Button type="submit" size="sm" disabled={busy || !!pendingBranch} className="bg-teal-700 hover:bg-teal-800">Crear sucursal</Button></div>
        </form>
      )}
      {pendingBranch && <div role="group" aria-label="Confirmar cambio de sucursal" className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2"><p className="text-sm font-medium">{pendingBranch.label} · {pendingBranch.payload.action==='DEACTIVATE'?'Desactivar':'Reactivar'}</p><div className="flex gap-2"><Button size="sm" disabled={busy} onClick={applyLifecycle}>Confirmar cambio</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>setPendingBranch(null)}>Cancelar</Button></div></div>}
      <div className="space-y-2">
        {branches.map(b => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 p-3 border border-slate-200 rounded-lg">
            <div>
              <p className="text-sm font-medium text-slate-900">{b.name} {b.is_primary && <Badge className="ml-1 bg-teal-50 text-teal-800 border-0 text-xs">Principal</Badge>}</p>
              <p className="text-xs text-slate-500">{b.address || 'Sin dirección'} · {b.phone || 'Sin teléfono'}</p>
            </div>
            {b.active ? (
              <Button size="sm" variant="outline" className="text-xs border-red-300 text-red-600"
                disabled={busy || !!pendingBranch} onClick={() => setPendingBranch({ label: b.name, payload: { action: 'DEACTIVATE', branch_id: b.id, operation_key: `branch_deact_${crypto.randomUUID()}` } })}>
                <Power className="w-3 h-3 mr-1" />Desactivar
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="text-xs border-green-300 text-green-600"
                disabled={busy || !!pendingBranch} onClick={() => setPendingBranch({ label: b.name, payload: { action: 'REACTIVATE', branch_id: b.id, operation_key: `branch_react_${crypto.randomUUID()}` } })}>
                <RotateCcw className="w-3 h-3 mr-1" />Reactivar
              </Button>
            )}
          </div>
        ))}
        {branches.length === 0 && <p className="text-sm text-slate-400 text-center py-4">Sin sucursales</p>}
      </div>
    </div>
  );
}