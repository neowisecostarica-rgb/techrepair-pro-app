import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminListIdentityAccounts, adminListIdentityBranches, adminUpdateIdentityOrganization } from '@/api/identity';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Building2, Users, MapPin, Save } from 'lucide-react';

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
    queryFn: () => adminListIdentityAccounts(organization.id).then(r => { if(!Array.isArray(r?.accounts)) throw new Error('Consulta no confirmada'); return r.accounts; }),
    enabled: !!organization?.id,
  });

  const { data: branches = [], isLoading: loadingBranches, isError: branchesError, refetch: retryBranches } = useQuery({
    queryKey: ['tenant-branches', organization?.id],
    queryFn: () => adminListIdentityBranches(organization.id).then(r => { if(!Array.isArray(r?.branches)) throw new Error('Consulta no confirmada'); return r.branches; }),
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
                <Button onClick={handleSaveDetails} disabled={updateDetailsMutation.isPending || contextBlocked} className="bg-teal-700 hover:bg-teal-800">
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

