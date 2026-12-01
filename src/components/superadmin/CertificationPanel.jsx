import React from 'react';
import {useI18n} from '@/i18n';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {MENU_ITEMS} from '@/config/menuConfig';
import {consoleSectionUrl} from './consoleNavigation';
import {useNavigate} from 'react-router-dom';

// Administrative QA inventory, not a capability authority or a persistent certification record.
export default function CertificationPanel(){
 const {t}=useI18n(),navigate=useNavigate();
 const modules=MENU_ITEMS.filter(m=>m.path==='Saas' && m.hash!=='certification' && m.platformRoles?.includes('SUPER_ADMIN'));
 return <Card><CardHeader><CardTitle>{t('saas.navCertification','Certificación')}</CardTitle><p className="text-sm text-slate-600">{t('saas.certIntro','Seguimiento de QA administrativo. No existe aún un registro canónico de certificaciones conectado; ninguna capacidad se habilita desde esta vista.')}</p></CardHeader><CardContent className="space-y-4">
 <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"><p className="font-medium">{t('saas.certGates','Evidencia requerida')}</p><p className="mt-1 text-slate-600">{t('saas.certChecklist','Funcionalidad · permisos · persistencia · accesibilidad · prueba autenticada')}</p></div>
 {modules.map(m=><div key={m.hash} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div className="flex min-w-0 items-center gap-2"><m.icon className="h-5 w-5 shrink-0 text-teal-700"/><span className="font-medium">{t(m.i18nKey,m.label)}</span></div><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{t('saas.certPending','QA integral pendiente')}</Badge><Button size="sm" variant="outline" onClick={()=>navigate(consoleSectionUrl(m.hash))}>{t('saas.viewDetails','Ver detalle')}</Button></div></div>)}
 </CardContent></Card>;
}
