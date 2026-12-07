/**
 * SidebarMenu — navegación declarativa
 * Filtra MENU_ITEMS por capacidades resueltas por el backend.
 * La navegación no es una frontera de autorización.
 */
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getConsoleSection, consoleSectionUrl } from '@/components/superadmin/consoleNavigation';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { createPageUrl } from '@/utils';
import { MENU_ITEMS } from '@/config/menuConfig';
import { useI18n } from '@/i18n';

export function isMenuItemEligible(item, { effectiveRole, capabilities }) {
  if (item.platformRoles) return item.platformRoles.includes(effectiveRole);
  if (item.tenantRoles && !item.tenantRoles.includes(effectiveRole)) return false;
  if (!Array.isArray(capabilities)) return false;
  return item.anyCapabilities?.some(capability => capabilities.includes(capability)) === true;
}

export default function SidebarMenu({ effectiveRole, capabilities = [], currentPageName, sidebarOpen, sectionsOpen, toggleSection, onNavigate = undefined }) {
  const { t } = useI18n();
  const location = useLocation();
  const activeSection = getConsoleSection(location);
  const categoryKey = {NEGOCIO:'cat.business',TALLER:'cat.workshop','CLIENTES Y VENTAS':'cat.sales','CONFIGURACIÓN':'cat.settings',PLATAFORMA:'cat.platform',CONTROL:'cat.control',SENSITIVE:'cat.sensitive'};
  const allowedItems = MENU_ITEMS.filter(item => isMenuItemEligible(item, { effectiveRole, capabilities }));

  // Agrupar por categoría manteniendo orden de aparición
  const categories = [];
  const seenCats = new Set();
  for (const item of allowedItems) {
    const cat = item.category;
    if (!seenCats.has(cat)) {
      seenCats.add(cat);
      categories.push(cat);
    }
  }

  return (
    <div className="space-y-1">
      {categories.map((category, catIndex) => {
        const items = allowedItems.filter(item => item.category === category);
        const needsSeparator = catIndex > 0 && category !== null;
        const isOpen = !sidebarOpen || category === null || sectionsOpen?.[category] !== false;

        return (
          <div key={category ?? '__home__'} className={needsSeparator ? 'pt-4 mt-4 border-t border-white/10' : ''}>
            {/* Encabezado de sección colapsable */}
            {sidebarOpen && category && (
              <button
                type="button" aria-expanded={isOpen} onClick={() => toggleSection(category)}
                className="w-full px-3 mb-2 flex items-center gap-2 hover:bg-white/[0.06] rounded-lg py-1 transition-colors"
              >
                {isOpen
                  ? <ChevronDown className="w-4 h-4 text-slate-500" />
                  : <ChevronRight className="w-4 h-4 text-slate-500" />}
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.2em]">
                  {categoryKey[category] ? t(categoryKey[category], category) : category}
                </p>
              </button>
            )}

            {/* Ítems de la sección */}
            {isOpen && items.map((item) => {
              const Icon = item.icon;
              const isActive = currentPageName === item.path && (item.path !== 'Saas' || activeSection === item.hash);
              return (
                <Link
                  key={`${item.path}-${item.label}`}
                  to={item.path === 'Saas' ? consoleSectionUrl(item.hash) : `${createPageUrl(item.path)}${item.hash ? `#${item.hash}` : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={item.i18nKey ? t(item.i18nKey, item.label) : item.label}
                  title={item.i18nKey ? t(item.i18nKey, item.label) : item.label}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 ${sidebarOpen?'px-4':'justify-center px-2'} py-3 rounded-[14px] transition-all duration-200 group ${
                    isActive
                      ? 'bg-teal-400/15 text-teal-100 ring-1 ring-inset ring-teal-300/25 shadow-[inset_3px_0_0_0_#2dd4bf]'
                      : 'text-slate-300/80 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-teal-300' : 'text-slate-500 group-hover:text-teal-300'}`} />
                  {sidebarOpen && (
                    <>
                      <span className="flex-1 font-medium truncate">{item.i18nKey ? t(item.i18nKey, item.label) : item.label}</span>
                      {isActive && <ChevronRight className="w-4 h-4" />}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
