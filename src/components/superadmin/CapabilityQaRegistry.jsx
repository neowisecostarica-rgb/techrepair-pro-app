import React,{useState,useRef} from 'react';
import {useQuery} from '@tanstack/react-query';
import {base44} from '@/api/base44Client';
import {useI18n} from '@/i18n';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {PLAN_FEATURES,featureLabel} from '@/config/trpPlanMatrix';
const copy={
 es:['Registro de solicitudes de QA','Solicitar revisión administrativa no certifica ni concede acceso.','Sin solicitud','Solicitado','Conflicto: requiere revisión','Sin verificar','Solicitar QA','Consultar registro','No se confirmó la operación. Consulta antes de repetir.','Solicitud registrada','Confirmar solicitud de revisión administrativa'],
 en:['QA request registry','Requesting administrative review does not certify or grant access.','Not requested','Requested','Conflict: review required','Unverified','Request QA','Refresh registry','Operation not confirmed. Check before repeating.','Request registered','Confirm administrative review request'],
 pt:['Registro de solicitações de QA','Solicitar revisão administrativa não certifica nem concede acesso.','Sem solicitação','Solicitado','Conflito: revisão necessária','Não verificado','Solicitar QA','Consultar registro','Operação não confirmada. Consulte antes de repetir.','Solicitação registrada','Confirmar solicitação de revisão administrativa'],
 fr:['Registre des demandes QA','Une demande de revue administrative ne certifie ni ne donne accès.','Non demandé','Demandé','Conflit : revue nécessaire','Non vérifié','Demander QA','Actualiser le registre','Opération non confirmée. Vérifiez avant de répéter.','Demande enregistrée','Confirmer la demande de revue administrative'],
 no:['Register for QA-forespørsler','Administrativ gjennomgang sertifiserer ikke eller gir tilgang.','Ikke forespurt','Forespurt','Konflikt: gjennomgang kreves','Ikke verifisert','Be om QA','Oppdater register','Operasjon ikke bekreftet. Kontroller før gjentakelse.','Forespørsel registrert','Bekreft administrativ gjennomgang']
};
export default function CapabilityQaRegistry({userId}){
 const {locale}=useI18n(),c=copy[locale]||copy.es;
 const [selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false);
 const invoke=async(action,extra={})=>{const r=await base44.functions.invoke('manageCommercialCatalog',{action,...extra});const d=r?.data??r;if(d?.ok!==true||d.administrativeOnly!==true||d.commercialEnabled!==false||typeof d.revision!=='string')throw Error('UNCONFIRMED');return d;};
 const q=useQuery({queryKey:['trp-capability-qa',userId],queryFn:async()=>{const d=await invoke('readCapabilityQa');if(!Array.isArray(d.modules))throw Error('UNCONFIRMED');return d;},enabled:!!userId,retry:false});
 const status=id=>{if(q.isError||!q.data||uncertain)return 'unconfirmed';const rows=q.data.modules.filter(m=>m.capability===id);return rows.length===1&&['locked','requested','conflict','unconfirmed'].includes(rows[0].state)?rows[0].state:'unconfirmed';};
 const refresh=async()=>{if(lock.current)return;setMessage('');setSelected('');const result=await q.refetch();setUncertain(result.isError);};
 const submit=async()=>{if(lock.current||!selected||status(selected)!=='locked')return;lock.current=true;setBusy(true);setMessage('');
 try{const d=await invoke('requestCapabilityQa',{capability:selected});if(d.module?.capability!==selected||d.module?.state!=='requested')throw Error('UNCONFIRMED');const result=await q.refetch();if(result.isError)throw Error('UNCONFIRMED');setMessage(c[9]);setSelected('');}
 catch{setMessage(c[8]);setUncertain(true);setSelected('');}finally{lock.current=false;setBusy(false);}};
 return <Card><CardHeader><CardTitle>{c[0]}</CardTitle><p className="text-sm text-slate-600">{c[1]}</p></CardHeader><CardContent className="space-y-3">
 <Button variant="outline" disabled={busy||q.isFetching||!userId} onClick={refresh}>{c[7]}</Button>
 {q.isError&&<p role="alert" className="text-sm text-amber-800">{c[8]}</p>}
 {PLAN_FEATURES.map(f=>{const s=status(f.id);return <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"><span className="text-sm font-medium">{featureLabel(f,locale)}</span><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{c[({locked:2,requested:3,conflict:4,unconfirmed:5})[s]]}</Badge><Button size="sm" variant="outline" disabled={busy||q.isFetching||s!=='locked'} onClick={()=>setSelected(f.id)}>{c[6]}</Button></div></div>})}
 {selected&&<div className="rounded border p-3"><p className="text-sm">{c[10]} · {featureLabel(PLAN_FEATURES.find(f=>f.id===selected),locale)}</p><Button disabled={busy||q.isFetching||status(selected)!=='locked'} onClick={submit}>{c[6]}</Button></div>}
 {message&&<p role="status" className="text-sm">{message}</p>}
 </CardContent></Card>;
}
