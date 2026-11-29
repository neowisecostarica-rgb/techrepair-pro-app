import React,{useState,useRef} from 'react';
import {useQuery} from '@tanstack/react-query';
import {base44} from '@/api/base44Client';
import {TRP_PLANS} from '@/config/trpCommercialCatalog';
import {Button} from '@/components/ui/button';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
const baseline=()=>Object.fromEntries(TRP_PLANS.map(p=>[p.id,{crc:p.crc,usd:p.usd}]));
export default function CommercialCatalogEditor({userId}){
 const [draft,setDraft]=useState(null),[parent,setParent]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const lock=useRef(false);
 const invoke=async(action,extra={})=>{const r=await base44.functions.invoke('manageCommercialCatalog',{action,...extra});const d=r?.data??r;if(d?.ok!==true||d?.draftOnly!==true)throw new Error('UNCONFIRMED');return d};
 const q=useQuery({queryKey:['trp-catalog-drafts',userId],queryFn:()=>invoke('read'),retry:false,enabled:!!userId});
 const revisions=q.data?.revisions??[];
 const disabled=busy||q.isLoading||q.isError||!q.data;
 const values=draft??baseline();
 const select=id=>{const r=revisions.find(x=>x.id===id);setParent(r?.id??null);setDraft(r?structuredClone(r.prices):baseline());setMessage('');};
 const edit=(id,currency,value)=>setDraft({...values,[id]:{...values[id],[currency]:value}});
 const save=async()=>{
  if(lock.current||disabled||!draft)return;
  const prices=Object.fromEntries(TRP_PLANS.map(p=>[p.id,Object.fromEntries(['crc','usd'].map(c=>[c,values[p.id][c]===''?null:Number(values[p.id][c])]))]));
  if(TRP_PLANS.some(p=>['crc','usd'].some(c=>!Number.isSafeInteger(prices[p.id][c])||(p.id==='free'?prices[p.id][c]!==0:prices[p.id][c]<=0)))){setMessage('Revisa los importes enteros. Free debe permanecer gratuito.');return}
  lock.current=true;setBusy(true);setMessage('');
  try{const result=await invoke('saveDraft',{parent_revision_id:parent,prices});if(!result.revision?.id)throw new Error();setParent(result.revision.id);setDraft(structuredClone(result.revision.prices));const next=await q.refetch();setMessage(next.isError?'Borrador registrado; consulta pendiente.':'Borrador registrado. Selecciónalo en el historial para continuar.');}
  catch{setMessage('Guardado no confirmado. Consulta el historial antes de repetir.');}
  finally{lock.current=false;setBusy(false);}
 };
 return <Card><CardHeader><CardTitle>Editor de tarifas · borradores</CardTitle><p className="text-sm text-slate-600">Los cambios no publican precios, no modifican contratos y no activan cobros. Cada guardado crea una revisión independiente.</p></CardHeader><CardContent className="space-y-4">
 <label className="block text-sm">Revisión de origen<select className="block w-full rounded border p-2" disabled={disabled} value={parent??''} onChange={e=>select(e.target.value)}><option value="">Catálogo base v2</option>{revisions.map(r=><option key={r.id} value={r.id}>{r.saved_at} · {r.id}</option>)}</select></label>
 <div className="grid gap-3 sm:grid-cols-2">{TRP_PLANS.map(p=><div key={p.id} className="rounded border p-3"><p className="font-medium">{p.name}</p>{['crc','usd'].map(c=><label key={c} className="block text-sm mt-2">{c.toUpperCase()} / mes<input type="number" min="0" step="1" value={values[p.id][c]} disabled={disabled||p.id==='free'} onChange={e=>edit(p.id,c,e.target.value)} className="block w-full rounded border p-2"/></label>)}</div>)}</div>
 <div className="flex gap-2 flex-wrap"><Button disabled={disabled||!draft} onClick={save}>Guardar borrador</Button><Button variant="outline" disabled={busy} onClick={()=>q.refetch()}>Consultar historial</Button></div>
 {q.isError&&<p role="alert">No se pudo confirmar el historial. Edición deshabilitada.</p>}{message&&<p role="status">{message}</p>}</CardContent></Card>;
}
