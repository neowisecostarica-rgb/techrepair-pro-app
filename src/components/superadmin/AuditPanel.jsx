import React,{useState} from 'react';
import {useI18n} from '@/i18n';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {filterAuditLogs} from './auditFilters';
export default function AuditPanel({logs}) {
 const {t,locale}=useI18n();const [search,setSearch]=useState(''),[action,setAction]=useState(''),[org,setOrg]=useState(''),[page,setPage]=useState(0),[from,setFrom]=useState(''),[to,setTo]=useState('');
 const filtered=filterAuditLogs(logs,{search,action,org,from,to});
 const pages=Math.max(1,Math.ceil(filtered.length/15)),current=Math.min(page,pages-1);
 const organizations=[...new Map(logs.filter(l=>l.target_organization_id).map(l=>[l.target_organization_id,l.target_organization_name||l.target_organization_id])).entries()];
 return <Card><CardHeader><CardTitle>{t('saas.navAudit','Auditoría')}</CardTitle><p className="text-sm text-slate-600">{t('saas.auditSample','Últimos 200 registros disponibles; no es el historial completo.')}</p></CardHeader><CardContent className="space-y-4">
 <div className="grid gap-2 md:grid-cols-3"><Input aria-label={t('common.search','Buscar')} placeholder={t('common.search','Buscar')} value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/><select aria-label={t('saas.auditAction','Acción')} className="rounded-md border p-2 text-sm" value={action} onChange={e=>{setAction(e.target.value);setPage(0)}}><option value="">{t('saas.auditAllActions','Todas las acciones')}</option>{[...new Set(logs.map(l=>l.action).filter(Boolean))].map(a=><option key={a}>{a}</option>)}</select><select aria-label={t('saas.organizationsTotal','Organizaciones')} className="rounded-md border p-2 text-sm" value={org} onChange={e=>{setOrg(e.target.value);setPage(0)}}><option value="">{t('saas.auditAllOrgs','Todas las organizaciones')}</option>{organizations.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></div>
 <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">UTC · {t('saas.auditFrom','Desde')}<Input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0)}}/></label><label className="text-sm">UTC · {t('saas.auditTo','Hasta')}<Input type="date" min={from||undefined} value={to} onChange={e=>{setTo(e.target.value);setPage(0)}}/></label></div>
 <p role="status" className="text-sm text-slate-600">{filtered.length} / {logs.length}</p>
 {filtered.length===0?<p className="text-sm text-slate-600">{t('saas.noRecords','Sin registros en la consulta')}</p>:filtered.slice(current*15,current*15+15).map(l=><details key={l.id} className="rounded-lg border p-3"><summary className="cursor-pointer space-y-1"><span className="flex flex-wrap items-center gap-2"><Badge variant="outline">{l.action}</Badge><span className="font-medium break-all">{l.target_organization_name||'—'}</span><span className="text-xs text-slate-600">{Number.isFinite(new Date(l.recorded_at||l.created_date).getTime()) ? new Date(l.recorded_at||l.created_date).toLocaleString(locale) : '—'}</span></span><span className="block text-xs text-slate-600 break-all">{l.super_admin_email}</span></summary><div className="mt-3 border-t pt-3 text-sm break-all whitespace-pre-wrap">{l.context||'—'}<p className="mt-2 text-xs text-slate-500">ID: {l.correlation_id||l.id}</p></div></details>)}
 <div className="flex items-center justify-between"><Button variant="outline" disabled={current===0} onClick={()=>setPage(current-1)}>‹</Button><span className="text-sm">{current+1} / {pages}</span><Button variant="outline" disabled={current>=pages-1} onClick={()=>setPage(current+1)}>›</Button></div></CardContent></Card>;
}
