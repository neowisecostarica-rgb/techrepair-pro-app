import React,{useRef,useState,useEffect} from 'react';
import {useI18n} from '@/i18n';
import {Button} from '@/components/ui/button';
import {adminAssignCommercialOffer} from '@/api/identity';
import {appParams} from '@/lib/app-params';
import {optionalProgressStorage} from '../onboarding/onboardingProgress';
import {TRP_CATALOG_VERSION} from '@/config/trpCommercialCatalog';
import {confirmedCommercialOffer,eligibleOfferAssignments,confirmedOfferAssignment,commercialOfferCopy} from '@/config/commercialOfferPresentation';
import {offerAttemptKey,loadOfferAttempt,storeOfferAttempt,clearConfirmedOfferAttempt,offerReconciliationState} from './offerReconciliation';
const recoveryCopy={
 es:{storage:'No se puede conservar la referencia de recuperación. Asignación no disponible.',recorded_unverified:'El contrato coincide, pero falta confirmar la auditoría de este intento.',conflict:'El contrato o la auditoría no coinciden. Requiere revisión administrativa.',unconfirmed:'No se confirmó que se aplicara el cambio. No repitas la asignación sin conciliarla.',unavailable:'No se pudo consultar la evidencia. Conservamos la referencia.',reference:'Referencia de recuperación'},
 en:{storage:'The recovery reference cannot be retained. Assignment unavailable.',recorded_unverified:'The contract matches, but this attempt’s audit is unconfirmed.',conflict:'Contract or audit mismatch. Administrative review required.',unconfirmed:'The change is not confirmed. Reconcile before repeating the assignment.',unavailable:'Evidence unavailable. The reference is retained.',reference:'Recovery reference'},
 pt:{storage:'Não foi possível conservar a referência. Atribuição indisponível.',recorded_unverified:'O contrato coincide, mas falta confirmar a auditoria desta tentativa.',conflict:'Contrato ou auditoria divergente. Revisão administrativa necessária.',unconfirmed:'Alteração não confirmada. Concilie antes de repetir.',unavailable:'Evidência indisponível. A referência foi conservada.',reference:'Referência de recuperação'},
 fr:{storage:'Impossible de conserver la référence. Attribution indisponible.',recorded_unverified:'Le contrat correspond, mais l’audit de cette tentative reste à confirmer.',conflict:'Contrat ou audit divergent. Revue administrative requise.',unconfirmed:'Modification non confirmée. Réconciliez avant de réessayer.',unavailable:'Preuve indisponible. La référence est conservée.',reference:'Référence de récupération'},
 no:{storage:'Gjenopprettingsreferansen kan ikke lagres. Tildeling utilgjengelig.',recorded_unverified:'Kontrakten samsvarer, men revisjon av forsøket er ikke bekreftet.',conflict:'Kontrakt eller revisjon samsvarer ikke. Administrativ gjennomgang kreves.',unconfirmed:'Endringen er ikke bekreftet. Avstem før nytt forsøk.',unavailable:'Bevis utilgjengelig. Referansen beholdes.',reference:'Gjenopprettingsreferanse'}
};
export default function OfferAssignment({organization,entitlement,onRefresh,controlsAvailable,userId}){
 const {locale}=useI18n();const c=commercialOfferCopy[locale]||commercialOfferCopy.es;const x=recoveryCopy[locale]||recoveryCopy.es;
 const key=offerAttemptKey(appParams.appId,userId,organization.id);
 const [recovery,setRecovery]=useState(()=>loadOfferAttempt(optionalProgressStorage(),key,organization.id));
 const [choice,setChoice]=useState('');const [pending,setPending]=useState(false);const [message,setMessage]=useState('');const lock=useRef(false);
 const plan=confirmedCommercialOffer(entitlement);
 const options=eligibleOfferAssignments(entitlement);
 const uncertain=recovery.state==='pending';
 useEffect(()=>{
  const sync=()=>{if(!lock.current)setRecovery(loadOfferAttempt(optionalProgressStorage(),key,organization.id));};
  window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);
 },[key,organization.id]);
 const reconcile=async(expected)=>{
  const result=await onRefresh();
  const state=offerReconciliationState(result,expected,userId);
  if(state==='confirmed'&&clearConfirmedOfferAttempt(optionalProgressStorage(),key,expected)){
   setRecovery({state:'empty'});setChoice('');setMessage(c.saved);
  }else{
   setRecovery(loadOfferAttempt(optionalProgressStorage(),key,organization.id));
   setMessage(state==='confirmed'?x.storage:x[state]);
  }
 };
 const save=async()=>{
  if(!controlsAvailable||lock.current||recovery.state!=='empty'||!options.some(p=>p.id===choice)||choice===plan?.id)return;
  lock.current=true;setPending(true);setMessage('');
  const expected={organization_id:organization.id,policy_id:entitlement.policy_id,expected_updated_date:entitlement.policy_updated_date,plan_id:choice,revision:TRP_CATALOG_VERSION,correlation_id:crypto.randomUUID()};
  try{
   if(!storeOfferAttempt(optionalProgressStorage(),key,expected)){setRecovery(loadOfferAttempt(optionalProgressStorage(),key,organization.id));setMessage(x.storage);return;}
   setRecovery({state:'pending',value:expected});
   const result=await adminAssignCommercialOffer(expected);
   if(!confirmedOfferAssignment(result,expected))throw Error('OFFER_UNCONFIRMED');
   await reconcile(expected);
  }catch{setRecovery(loadOfferAttempt(optionalProgressStorage(),key,organization.id));setMessage(c.uncertain);}
  finally{lock.current=false;setPending(false);}
 };
 const refresh=async()=>{
  if(lock.current)return;
  const current=loadOfferAttempt(optionalProgressStorage(),key,organization.id);
  setRecovery(current);
  if(current.state!=='pending')return;
  lock.current=true;setPending(true);
  try{await reconcile(current.value);}
  catch{setMessage(x.unavailable);}
  finally{lock.current=false;setPending(false);}
 };
 return <section className="space-y-3 rounded-xl border bg-slate-50 p-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs text-slate-600">{c.plan}</p><h3 className="text-lg font-semibold">{plan?.name||c.legacy}</h3></div>{plan&&<span className="text-xs font-medium text-amber-800">{c.pending}</span>}</div>
 {plan&&<dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">{[[c.users,plan.users],[c.branches,plan.branches],[c.orders,plan.newOrdersMonthly??c.unlimited]].map(([k,v])=><div key={k} className="rounded-lg border bg-white p-3"><dt className="text-xs text-slate-600">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>}
 <p className="text-sm text-slate-600">{c.notActive}</p>
 {options.length>0&&<div className="flex flex-wrap items-end gap-2"><label className="flex-1 min-w-[160px] text-sm font-medium">{c.assign}<select className="mt-1 w-full rounded-md border bg-white p-2" value={choice} disabled={!controlsAvailable||pending||recovery.state!=='empty'} onChange={e=>setChoice(e.target.value)}><option value="">{c.choose}</option>{options.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><Button onClick={save} disabled={!controlsAvailable||!choice||choice===plan?.id||pending||recovery.state!=='empty'}>{c.confirm}</Button></div>}
 {recovery.state==='unavailable'&&<p role="alert" className="text-sm text-amber-800">{x.storage}</p>}
 {uncertain&&<div className="space-y-2"><p role="status" className="text-sm text-amber-800">{c.uncertain}</p><p className="text-xs break-all">{x.reference}: {recovery.value.correlation_id}</p><Button variant="outline" onClick={refresh} disabled={pending}>{c.refresh}</Button></div>}
 {message&&<p role="status" className="text-sm text-slate-700">{message}</p>}
 </section>;
}
