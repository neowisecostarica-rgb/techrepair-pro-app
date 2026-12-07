import React,{useState} from 'react';
import {useI18n} from '@/i18n';
import {functionalSecurityCopy} from '@/config/functionalSecurityCopy';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import OfferAssignment from './OfferAssignment';
import {offerControlsAvailable} from '@/config/commercialOfferPresentation';

export default function CommercialEntitlementsPanel({organizations,entitlements,accounts,onManage,onRefresh,pilotByOrg,refreshing,impersonating,userId}){
 const {t,locale}=useI18n();
 const [selected,setSelected]=useState('');
 const org=organizations.find(o=>o.id===selected);
 const e=org?entitlements?.[org.id]:null;
 const controlsAvailable=offerControlsAvailable({refreshing,impersonating,pilotState:pilotByOrg?.[org?.id]});
 const activeAccounts=org&&accounts.length<2000?accounts.filter(a=>a.organization_id===org.id&&a.status==='active').length:null;
 const limits=e?.limits&&typeof e.limits==='object'?Object.entries(e.limits):[];
 return <Card><CardHeader><CardTitle>{t('saas.effectiveContracts','Licencias y capacidades efectivas')}</CardTitle><p className="text-sm text-slate-600">{t('saas.contractSeparation','Los cuatro planes ofertados no equivalen automáticamente a los paquetes actuales. No se migran licencias ni se aplican límites del catálogo desde esta vista.')}</p></CardHeader><CardContent className="space-y-4">
 <label className="block text-sm font-medium">{t('saas.colOrg','Organización')}<select className="mt-1 block w-full rounded-md border p-2" value={selected} onChange={ev=>setSelected(ev.target.value)}><option value="">{t('saas.selectOrg','Seleccionar organización')}</option>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
 {org&&!e&&<p role="status" className="text-sm text-amber-800">{t('saas.contractUnverified','No se recibió una licencia efectiva para esta organización.')}</p>}
 {org&&e&&<div className="space-y-4">
 <OfferAssignment key={userId+":"+org.id} userId={userId} organization={org} entitlement={e} onRefresh={onRefresh} controlsAvailable={controlsAvailable}/>
 {!controlsAvailable&&<p role="status" className="text-sm text-slate-600">{functionalSecurityCopy(locale).offerUnavailable}</p>}
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[[t('saas.colPackage','Paquete'),e.package_id],[t('saas.colBilling','Facturación'),e.billing_status],[t('saas.colLicense','Licencia'),e.license_status],[t('residual.activeUsers','Usuarios activos'),activeAccounts]].map(([label,value])=><div key={label} className="rounded-lg border bg-slate-50 p-3"><p className="text-xs text-slate-600">{label}</p><p className="mt-1 font-semibold break-all">{value??'—'}</p></div>)}</div>
 <div className="text-xs text-slate-600">{e.source==='legacy_compatibility'?t('saas.legacyCompat','Compatibilidad legacy'):e.source==='explicit_policy'?t('saas.trpCommercialPolicy','Política comercial TRP'):'—'} · {e.policy_version||'—'}</div>
 <div><h3 className="text-sm font-medium mb-2">{t('saas.effectiveCapabilities','Capacidades del contrato')}</h3><div className="flex flex-wrap gap-2">{Array.isArray(e.capabilities)?e.capabilities.map(c=><Badge key={c} variant="outline" className="max-w-full whitespace-normal break-all">{c}</Badge>):'—'}</div></div>
 <div><h3 className="text-sm font-medium mb-2">{t('saas.effectiveLimits','Límites del contrato')}</h3>{limits.length?<dl className="grid gap-2 sm:grid-cols-2">{limits.map(([key,value])=><div className="rounded-lg border p-2" key={key}><dt className="text-xs break-all text-slate-600">{key}</dt><dd className="font-medium break-all">{JSON.stringify(value)}</dd></div>)}</dl>:<p className="text-sm text-slate-600">{t('saas.noEffectiveLimits','No se recibieron límites explícitos; esto no demuestra que el uso sea ilimitado.')}</p>}</div>
 <Button variant="outline" onClick={()=>onManage(org)}>{t('saas.viewDetails','Ver detalle')}</Button>
 </div>}
 </CardContent></Card>;
}
