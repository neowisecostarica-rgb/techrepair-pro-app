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
const extraCopy={
 es:['Evidencia pendiente de validar','Revisión retirada','Adjuntar referencia','Retirar revisión','Referencia de evidencia (ID, no datos personales)','Confirmar retiro: no se reabre en esta revisión','Registrar referencia','Cancelar'],
 en:['Evidence awaiting validation','Review withdrawn','Attach reference','Withdraw review','Evidence reference (ID, no personal data)','Confirm withdrawal: cannot reopen in this revision','Save reference','Cancel'],
 pt:['Evidência pendente de validação','Revisão retirada','Anexar referência','Retirar revisão','Referência de evidência (ID, sem dados pessoais)','Confirmar retirada: não reabre nesta revisão','Registrar referência','Cancelar'],
 fr:['Preuve en attente de validation','Revue retirée','Joindre une référence','Retirer la revue','Référence de preuve (ID, sans données personnelles)','Confirmer le retrait : pas de réouverture dans cette révision','Enregistrer la référence','Annuler'],
 no:['Bevis venter på validering','Gjennomgang trukket','Legg ved referanse','Trekk gjennomgang','Bevisreferanse (ID, ingen persondata)','Bekreft tilbaketrekking: kan ikke gjenåpnes i denne revisjonen','Lagre referanse','Avbryt']
};
export default function CapabilityQaRegistry({userId}){
 const {locale}=useI18n(),c=copy[locale]||copy.es,x=extraCopy[locale]||extraCopy.es;
 const [selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[uncertain,setUncertain]=useState(false);
 const [mode,setMode]=useState('request'),[evidenceId,setEvidenceId]=useState('');
 const lock=useRef(false);
 const invoke=async(action,extra={})=>{const r=await base44.functions.invoke('manageCommercialCatalog',{action,...extra});const d=r?.data??r;if(d?.ok!==true||d.administrativeOnly!==true||d.commercialEnabled!==false||typeof d.revision!=='string')throw Error('UNCONFIRMED');return d;};
 const q=useQuery({queryKey:['trp-capability-qa',userId],queryFn:async()=>{const d=await invoke('readCapabilityQa');if(!Array.isArray(d.modules))throw Error('UNCONFIRMED');return d;},enabled:!!userId,retry:false});
 const status=id=>{if(q.isError||!q.data||uncertain)return 'unconfirmed';const rows=q.data.modules.filter(m=>m.capability===id);return rows.length===1&&['locked','requested','conflict','unconfirmed','withdrawn','evidence_pending'].includes(rows[0].state)?rows[0].state:'unconfirmed';};
 const refresh=async()=>{if(lock.current)return;setMessage('');setSelected('');const result=await q.refetch();setUncertain(result.isError);};
 const allowed=(id,kind)=>kind==='request'?status(id)==='locked':kind==='evidence'?status(id)==='requested':['requested','evidence_pending'].includes(status(id));
 const choose=(id,kind)=>{setSelected(id);setMode(kind);setEvidenceId('');};
 const submit=async()=>{if(lock.current||!selected||!allowed(selected,mode)||(mode==='evidence'&&!/^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,159}$/.test(evidenceId)))return;lock.current=true;setBusy(true);setMessage('');
 const action=mode==='request'?'requestCapabilityQa':mode==='evidence'?'attachCapabilityEvidence':'withdrawCapabilityQa';
 const expected=mode==='request'?'requested':mode==='evidence'?'evidence_pending':'withdrawn';
 try{const d=await invoke(action,{capability:selected,...(mode==='evidence'?{evidenceId}:{})});if(d.module?.capability!==selected||d.module?.state!==expected)throw Error('UNCONFIRMED');const result=await q.refetch();if(result.isError||result.data?.modules?.find(m=>m.capability===selected)?.state!==expected)throw Error('UNCONFIRMED');setMessage(c[9]);setSelected('');}
 catch{setMessage(c[8]);setUncertain(true);setSelected('');}finally{lock.current=false;setBusy(false);}};
 return <Card><CardHeader><CardTitle>{c[0]}</CardTitle><p className="text-sm text-slate-600">{c[1]}</p></CardHeader><CardContent className="space-y-3">
 <Button variant="outline" disabled={busy||q.isFetching||!userId} onClick={refresh}>{c[7]}</Button>
 {q.isError&&<p role="alert" className="text-sm text-amber-800">{c[8]}</p>}
 {PLAN_FEATURES.map(f=>{const s=status(f.id);const label=s==='evidence_pending'?x[0]:s==='withdrawn'?x[1]:c[({locked:2,requested:3,conflict:4,unconfirmed:5})[s]];return <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"><span className="text-sm font-medium">{featureLabel(f,locale)}</span><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{label}</Badge>{s==='locked'&&<Button size="sm" variant="outline" disabled={busy||q.isFetching} onClick={()=>choose(f.id,'request')}>{c[6]}</Button>}{s==='requested'&&<Button size="sm" variant="outline" disabled={busy||q.isFetching} onClick={()=>choose(f.id,'evidence')}>{x[2]}</Button>}{['requested','evidence_pending'].includes(s)&&<Button size="sm" variant="outline" disabled={busy||q.isFetching} onClick={()=>choose(f.id,'withdraw')}>{x[3]}</Button>}</div></div>})}
 {selected&&<div className="rounded border p-3 space-y-2"><p className="text-sm">{mode==='withdraw'?x[5]:mode==='evidence'?x[2]:c[10]} · {featureLabel(PLAN_FEATURES.find(f=>f.id===selected),locale)}</p>{mode==='evidence'&&<label className="block text-sm">{x[4]}<input className="block w-full rounded border p-2" maxLength={160} value={evidenceId} onChange={e=>setEvidenceId(e.target.value)} disabled={busy}/></label>}<div className="flex gap-2"><Button disabled={busy||q.isFetching||!allowed(selected,mode)||(mode==='evidence'&&!evidenceId)} onClick={submit}>{mode==='withdraw'?x[3]:mode==='evidence'?x[6]:c[6]}</Button><Button variant="outline" disabled={busy} onClick={()=>setSelected('')}>{x[7]}</Button></div></div>}
 {message&&<p role="status" className="text-sm">{message}</p>}
 </CardContent></Card>;
}
