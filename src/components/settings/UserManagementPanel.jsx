import { useI18n } from '@/i18n';
import { functionalSecurityCopy } from '@/config/functionalSecurityCopy';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { listIdentityAccounts } from '@/api/identity';
import { confirmedTeamInvitation, confirmedAccountUpdate } from '../onboarding/onboardingConfirmation';
import { useAuthContext } from '../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Search, UserX, Edit, UserCheck } from 'lucide-react';

export default function UserManagementPanel({ organizationId, currentUserId, branches, branchesReady, branchFeedback, onRetryBranches, branchesLoading }) {
  const { t, locale } = useI18n();
  const { effectiveRole, status } = useAuthContext();
  const { toast } = useToast();
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [inviting, setInviting] = useState(false);
  const [pendingSuspendUser, setPendingSuspendUser] = useState(null);
  const queryClient = useQueryClient();

  // Wait for auth to be ready
  const isReady = status === 'ready';

  const { data: users = [] } = useQuery({
    queryKey: ['userAccounts', organizationId],
    queryFn: () => listIdentityAccounts(organizationId).then(result => result.accounts),
    enabled: !!organizationId && isReady,
  });

  // P0.1 TENANT ZERO: Calculate active ORG_ADMIN count
  const activeOrgAdmins = users.filter(u =>
    u.role === 'ORG_ADMIN' && u.status === 'active'
  );
  const isLastActiveOrgAdmin = (user) => {
    const isActive = user.status === 'active';
    return user.role === 'ORG_ADMIN' && isActive && activeOrgAdmins.length === 1;
  };

  const inviteUserMutation = useMutation({
    mutationFn: async (/** @type {Record<string, any>} */ data) => {
      if (!organizationId) {
        throw new Error('No se puede invitar usuarios sin una organización activa');
      }
      const response = await base44.functions.invoke('manageOrgUser', {
        action: 'invite',
        organizationId,
        data,
      });
      if (!confirmedTeamInvitation(response?.data, {organizationId, branchId:data.branch_id, role:data.role, email:data.user_email, allowOrgWide:true})) throw new Error(response?.data?.error || 'Invitación no confirmada. Actualiza la lista antes de repetir.');
      return { ...response.data, email: data.user_email };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['userAccounts', organizationId] });
      setShowInviteModal(false);
      setInviting(false);
      
      // FEEDBACK DIFERENCIADO
      if (result.action === 'created') {
        toast({ title: 'Invitación registrada', description: `La cuenta de ${result.email} está pendiente. La entrega del correo no está confirmada.` });
      } else {
        toast({ title: 'Invitación actualizada', description: `Se actualizaron el rol y la sucursal de ${result.email}.` });
      }
    },
    onError: (error) => {
      setInviting(false);
      toast({ variant: 'destructive', title: 'No se pudo invitar al usuario', description: error.message });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async (/** @type {{id: string, data: Record<string, any>}} */ { id, data }) => {
      const response = await base44.functions.invoke('manageOrgUser', {
        action: 'updateAccount',
        organizationId,
        targetAccountId: id,
        data: { role: data.role, branch_id: data.branch_id, status: data.status },
      });
      if (!confirmedAccountUpdate(response?.data,{organizationId,id,role:data.role,branchId:data.branch_id,status:data.status})) throw new Error(response?.data?.error || 'Actualización no confirmada. Actualiza la lista antes de repetir.');
      return response.data.account;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userAccounts', organizationId] });
      setShowEditModal(false);
      setEditingUser(null);
    },
    onError: (error) => toast({ variant: 'destructive', title: 'No se pudo actualizar el usuario', description: error.message }),
  });



  const handleInviteUser = (e) => {
    e.preventDefault();
    if (!branchesReady || inviting || inviteUserMutation.isPending || !organizationId) return;
    setInviting(true);
    const formData = new FormData(e.target);
    inviteUserMutation.mutate({
      user_email: formData.get('user_email'),
      branch_id: formData.get('branch_id') || null,
      role: formData.get('role'),
    });
  };

  const handleUpdateUser = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    if (!branchesReady || !editingUser || updateUserMutation.isPending) return;
    const newStatus = formData.get('status') || editingUser.status;
    updateUserMutation.mutate({
      id: editingUser.id,
      data: {
        role: formData.get('role') || editingUser.role,
        branch_id: formData.get('branch_id') === '__none__' ? null : (formData.get('branch_id') || editingUser.branch_id || null),
        status: newStatus,
        active: newStatus !== 'suspended',
      },
    });
  };

  const handleDeactivate = (user) => {
    if (isLastActiveOrgAdmin(user)) {
      toast({ variant: 'destructive', title: 'Administrador principal requerido', description: 'Invita o activa otro administrador principal antes de suspender este acceso.' });
      return;
    }
    setPendingSuspendUser(user);
  };

  const confirmDeactivate = () => {
    if (!pendingSuspendUser) return;
    updateUserMutation.mutate({ id: pendingSuspendUser.id, data: { role: pendingSuspendUser.role, branch_id: pendingSuspendUser.branch_id || null, status: 'suspended' } });
    setPendingSuspendUser(null);
  };

  const handleActivate = (user) => {
    if (user.branch_id && !branchesReady) return;
    updateUserMutation.mutate({
      id: user.id,
      data: { role: user.role, branch_id: user.branch_id || null, status: 'active' },
    });
  };



  const getBranchName = (branchId) => {
    if (branchId && !branchesReady) return functionalSecurityCopy(locale).unconfirmed;
    const branch = branches.find(b => b.id === branchId);
    return branch?.name || '-';
  };

  const filteredUsers = users.filter(u =>
    !searchTerm ||
    u.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Determine available roles based on current user's effectiveRole
  const getAvailableRoles = () => {
    if (effectiveRole === 'ORG_ADMIN') {
      return [
        { value: 'ORG_ADMIN', label: 'Administrador principal' },
        { value: 'BRANCH_ADMIN', label: 'Administrador de sucursal' },
        { value: 'TECHNICIAN', label: 'Técnico' },
        { value: 'SALES', label: 'Ventas' },
        { value: 'INVENTORY', label: 'Inventario' },
        { value: 'CUSTOMER_SERVICE', label: 'Servicio al Cliente' },
      ];
    }
    return [];
  };

  const availableRoles = getAvailableRoles();

  if (!isReady) {
    return <div className="p-6 text-center text-slate-500">{t('userAdmin.loading','Cargando usuarios y permisos...')}</div>;
  }

  return (
    <>
      <Card className="border-0 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>{t('userAdmin.title','Gestión de Usuarios')}</CardTitle>
            <Button onClick={() => setShowInviteModal(true)} disabled={!branchesReady} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Invitar usuario
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {!branchesReady && <div role={branchesLoading ? 'status' : 'alert'} className="rounded-lg border p-3 text-sm text-slate-600"><p>{branchFeedback}</p>{!branchesLoading && <Button variant="outline" size="sm" className="mt-2" onClick={onRetryBranches}>{t('retry','Reintentar')}</Button>}</div>}
          {/* Búsqueda */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              placeholder={t('userAdmin.search','Buscar por email o rol...')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Tabla de usuarios */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">{t('userAdmin.email','Email')}</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">{t('userAdmin.role','Rol')}</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">{t('userAdmin.branch','Sucursal')}</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">{t('userAdmin.status','Estado')}</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase">{t('userAdmin.actions','Acciones')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map(user => (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm text-slate-900">{user.user_email}</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-purple-100 text-purple-700 border-0 text-xs">
                        {availableRoles.find(r => r.value === user.role)?.label || user.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {getBranchName(user.branch_id)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={
                        user.status === 'active'
                          ? 'bg-emerald-100 text-emerald-700 border-0 text-xs'
                          : user.status === 'invited'
                          ? 'bg-blue-100 text-blue-700 border-0 text-xs'
                          : 'bg-red-100 text-red-600 border-0 text-xs'
                      }>
                        {user.status === 'invited' ? 'Invitado' : user.status === 'suspended' ? 'Suspendido' : 'Activo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingUser(user);
                            setShowEditModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          disabled={!branchesReady || isLastActiveOrgAdmin(user)}
                          title={isLastActiveOrgAdmin(user) ? 'Esta empresa debe tener al menos un administrador activo' : ''}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        {user.status === 'active' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeactivate(user)}
                            className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                            disabled={user.user_id === currentUserId || isLastActiveOrgAdmin(user)}
                            title={isLastActiveOrgAdmin(user) ? 'Esta empresa debe tener al menos un administrador activo' : ''}
                          >
                            <UserX className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleActivate(user)}
                            disabled={!!user.branch_id && !branchesReady}
                            className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                          >
                            <UserCheck className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>


      <Dialog open={Boolean(pendingSuspendUser)} onOpenChange={(open) => { if (!open) setPendingSuspendUser(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('userAdmin.suspendTitle','Suspender acceso del usuario')}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{pendingSuspendUser?.user_email} dejará de tener acceso operativo a esta organización. Su historial y las acciones ya registradas se conservan.</p>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Esto suspende una membresía de TRP. No ejecuta offboarding laboral ni revoca accesos en sistemas externos.</div>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={()=>setPendingSuspendUser(null)}>{t('userAdmin.cancel','Cancelar')}</Button><Button onClick={confirmDeactivate} className="bg-orange-600 hover:bg-orange-700">{t('userAdmin.suspend','Suspender acceso')}</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Invitar usuario */}
      <Dialog open={showInviteModal} onOpenChange={setShowInviteModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('userAdmin.invite','Invitar usuario')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInviteUser} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="user_email">{t('userAdmin.emailRequired','Email *')}</Label>
              <Input id="user_email" name="user_email" type="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">{t('userAdmin.roleRequired','Rol *')}</Label>
              <Select name="role" required>
                <SelectTrigger>
                  <SelectValue placeholder={t('userAdmin.selectRole','Seleccionar rol')} />
                </SelectTrigger>
                <SelectContent>
                  {availableRoles.map(role => (
                    <SelectItem key={role.value} value={role.value}>
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="branch_id">{t('userAdmin.branchOptional','Sucursal (Opcional)')}</Label>
              <Select name="branch_id">
                <SelectTrigger>
                  <SelectValue placeholder="Sin sucursal" />
                </SelectTrigger>
                <SelectContent>
                  {branches.filter(b => b.organization_id === organizationId && b.active === true).map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-3 justify-end">
              <Button type="button" variant="outline" onClick={() => setShowInviteModal(false)} disabled={inviting}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!branchesReady || inviting}>
                {inviting ? 'Invitando...' : 'Invitar usuario'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Usuario */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('userAdmin.edit','Editar usuario')}</DialogTitle>
          </DialogHeader>
          {editingUser && (
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div className="space-y-2">
                <Label>{t('userAdmin.email','Email')}</Label>
                <Input value={editingUser.user_email} disabled className="bg-slate-50" />
              </div>

              {/* P0.1 TENANT ZERO: Warning for last ORG_ADMIN */}
              {isLastActiveOrgAdmin(editingUser) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-sm text-amber-800 font-medium">
                    ⚠️ Este es el único administrador activo de la empresa.
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    No puedes cambiar el rol ni desactivar este usuario. Invita a otro administrador primero.
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="role">{t('userAdmin.roleRequired','Rol *')}</Label>
                <Select 
                  name="role" 
                  defaultValue={editingUser.role} 
                  required
                  disabled={isLastActiveOrgAdmin(editingUser)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRoles.map(role => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="branch_id">{t('userAdmin.branch','Sucursal')}</Label>
                <Select name="branch_id" defaultValue={editingUser.branch_id || '__none__'}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sin sucursal" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t('userAdmin.noBranch','Sin sucursal')}</SelectItem>
                    {branches.map(b => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">{t('userAdmin.statusRequired','Estado *')}</Label>
                <Select
                  name="status"
                  defaultValue={editingUser.status || (editingUser.active ? 'active' : 'suspended')}
                  required
                  disabled={isLastActiveOrgAdmin(editingUser)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">{t('finalI18n.active','Activo')}</SelectItem>
                    <SelectItem value="invited">{t('userAdmin.invitedPending','Invitado (pendiente)')}</SelectItem>
                    <SelectItem value="suspended">{t('status.suspended','Suspendido')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-3 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowEditModal(false)}>
                  Cancelar
                </Button>
                <Button 
                  type="submit"
                  disabled={!branchesReady || isLastActiveOrgAdmin(editingUser) || updateUserMutation.isPending}
                >
                  Guardar Cambios
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
