import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, FileText, Calendar, Package } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '../../utils';
import {useAuthContext} from '@/components/contexts/AuthContext';
import {useI18n} from '@/i18n';
import {MENU_ITEMS} from '@/config/menuConfig';
import {isMenuItemEligible} from '@/components/layout/SidebarMenu';

export default function QuickActions() {
  const navigate = useNavigate();
  const {effectiveRole,capabilities}=useAuthContext();
  const {t}=useI18n();

  const actions = [
    { 
      label: 'Recibir equipo',
      required:'RECEPTION_OPERATIONS',
      query:'?activation=first_work_order', 
      icon: FileText, 
      color: 'from-emerald-500 to-teal-500',
      page: 'OrdenesTrabajo'
    },
    { 
      label: 'Caja y cobros',
      i18nKey:'nav.checkout',
      required:'SALE_OPERATIONS', 
      icon: Plus, 
      color: 'from-blue-500 to-indigo-500',
      page: 'PuntoVenta'
    },
    { 
      label: 'Agenda',
      i18nKey:'nav.agenda',
      required:'AGENDA_OPERATIONS', 
      icon: Calendar, 
      color: 'from-purple-500 to-pink-500',
      page: 'Agenda'
    },
    { 
      label: 'Inventario',
      i18nKey:'nav.inventory',
      required:'INVENTORY_READ', 
      icon: Package, 
      color: 'from-orange-500 to-red-500',
      page: 'Inventario'
    },
  ].filter(action=>Array.isArray(capabilities)&&capabilities.includes(action.required)&&MENU_ITEMS.some(item=>item.path===action.page&&isMenuItemEligible(item,{effectiveRole,capabilities})));
  if(!actions.length)return null;

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="text-lg font-semibold">Acciones Rápidas</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Button
                key={action.label}
                onClick={() => navigate(createPageUrl(action.page)+(action.query||''))}
                className={`min-h-20 h-auto py-3 flex flex-col items-center justify-center gap-2 bg-gradient-to-br ${action.color} hover:shadow-lg transition-all duration-300 border-0`}
              >
                <Icon className="w-6 h-6" />
                <span className="text-sm font-medium">{action.i18nKey?t(action.i18nKey,action.label):action.label}</span>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}