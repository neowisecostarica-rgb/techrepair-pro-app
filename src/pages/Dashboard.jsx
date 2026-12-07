import { useI18n } from '@/i18n';
import React from 'react';
import { useAuthContext } from '../components/contexts/AuthContext';
import PageGuard from '../components/guards/PageGuard';
import DashboardOrgAdmin from '../components/dashboard/DashboardOrgAdmin';
import DashboardTechnician from '../components/dashboard/DashboardTechnician';
import DashboardSuperAdmin from '../components/dashboard/DashboardSuperAdmin';

import MiDiaErrorBoundary from '@/components/midia/MiDiaErrorBoundary';

export default function Dashboard() {
  return (
    <PageGuard allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'BRANCH_ADMIN', 'TECHNICIAN']}>
      <MiDiaErrorBoundary panel="Dashboard">
        <DashboardContent />
      </MiDiaErrorBoundary>
    </PageGuard>
  );
}

function DashboardContent() {
  const { t } = useI18n();
  const { effectiveRole, effectiveOrgId, user, userAccount, status } = useAuthContext();

  // Wait for auth to be ready
  if (status !== 'ready') {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center">
        <p className="text-slate-500">{t('closure.loadingDashboard','Cargando dashboard...')}</p>
      </div>
    );
  }

  // Render role-specific dashboard
  if (effectiveRole === 'SUPER_ADMIN') {
    return <DashboardSuperAdmin />;
  }

  if (effectiveRole === 'TECHNICIAN') {
    return <DashboardTechnician effectiveOrgId={effectiveOrgId} userId={user?.id} />;
  }

  // ORG_ADMIN sees the whole organization; BRANCH_ADMIN uses the same visual
  // shell but every dashboard query is explicitly scoped to the canonical branch.
  return (
    <DashboardOrgAdmin
      effectiveOrgId={effectiveOrgId}
      effectiveRole={effectiveRole}
      branchId={effectiveRole === 'BRANCH_ADMIN' ? userAccount?.branch_id || null : null}
    />
  );
}
