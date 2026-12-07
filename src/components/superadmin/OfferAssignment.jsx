import React,{useRef,useState} from 'react';
import {useI18n} from '@/i18n';
import {Button} from '@/components/ui/button';
import {adminAssignCommercialOffer} from '@/api/identity';
import {TRP_CATALOG_VERSION} from '@/config/trpCommercialCatalog';
import {confirmedCommercialOffer,eligibleOfferAssignments,confirmedOfferAssignment,confirmedOfferReadback,commercialOfferCopy} from '@/config/commercialOfferPresentation';
export default function OfferAssignment({organization,entitlement,onRefresh,controlsAvailable}){
 const {locale}=useI18n();const c=commercialOfferCopy[locale]||commercialOfferCopy.es;
 const [choice,setChoice]=useState('');const [pending,setPending]=useState(false);const [uncertain,setUncertain]=useState(false);const [message,setMessage]=useState('');const lock=useRef(false);const attempted=useRef(null);
 const plan=confirmedCommercialOffer(entitlement);
 const options=eligibleOfferAssignments(entitlement);
 const save=async()=>{
  if(!controlsAvailable||lock.current||uncertain||!options.some(p=>p.id===choice)||choice===plan?.id)return;
  lock.current=true;setPending(true);setMessage('');
  const expected={organization_id:organization.id,policy_id:entitlement.policy_id,expected_updated_date:entitlement.policy_updated_date,plan_id:choice,revision:TRP_CATALOG_VERSION,correlation_id:crypto.randomUUID()};
  attempted.current=expected;
  try{
   const result=await adminAssignCommercialOffer(expected);
   if(!confirmedOfferAssignment(result,expected))throw Error('OFFER_UNCONFIRMED');
   setUncertain(true);
   const refreshed=await onRefresh();
   if(!confirmedOfferReadback(refreshed,expected))throw Error('REFRESH_UNCONFIRMED');
   attempted.current=null;setChoice('');setMessage(c.saved);setUncertain(false);
  }catch{setUncertain(true);setMessage(c.uncertain);}
  finally{lock.current=false;setPending(false);}
 };
 const refresh=async()=>{
  if(lock.current)return;lock.current=true;setPending(true);
  try{const r=await onRefresh();if(!attempted.current||!confirmedOfferReadback(r,attempted.current))throw Error('REFRESH_UNCONFIRMED');attempted.current=null;setUncertain(false);setChoice('');setMessage(c.saved);}
  catch{setUncertain(true);setMessage(c.uncertain);}
  finally{lock.current=false;setPending(false);}
 };
 return <section className="space-y-3 rounded-xl border bg-slate-50 p-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs text-slate-600">{c.plan}</p><h3 className="text-lg font-semibold">{plan?.name||c.legacy}</h3></div>{plan&&<span className="text-xs font-medium text-amber-800">{c.pending}</span>}</div>
 {plan&&<dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">{[[c.users,plan.users],[c.branches,plan.branches],[c.orders,plan.newOrdersMonthly??c.unlimited]].map(([k,v])=><div key={k} className="rounded-lg border bg-white p-3"><dt className="text-xs text-slate-600">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>}
 <p className="text-sm text-slate-600">{c.notActive}</p>
 {options.length>0&&<div className="flex flex-wrap items-end gap-2"><label className="flex-1 min-w-[160px] text-sm font-medium">{c.assign}<select className="mt-1 w-full rounded-md border bg-white p-2" value={choice} disabled={!controlsAvailable||pending||uncertain} onChange={e=>setChoice(e.target.value)}><option value="">{c.choose}</option>{options.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><Button onClick={save} disabled={!controlsAvailable||!choice||choice===plan?.id||pending||uncertain}>{c.confirm}</Button></div>}
 {uncertain&&<Button variant="outline" onClick={refresh} disabled={pending}>{c.refresh}</Button>}
 {message&&<p role="status" className="text-sm text-slate-700">{message}</p>}
 </section>;
}
