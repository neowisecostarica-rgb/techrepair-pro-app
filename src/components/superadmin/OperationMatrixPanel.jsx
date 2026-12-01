import React,{useState} from 'react';
import {useI18n} from '@/i18n';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {TRP_PLANS} from '@/config/trpCommercialCatalog';
import {PLAN_FEATURES,planIncludesFeature,featureLabel} from '@/config/trpPlanMatrix';
import {OPERATION_MATRIX} from '@/config/trpOperationMatrix.generated';
const copy={
 es:['Matriz de operaciones y roles','Consulta del código canónico; no otorga permisos ni certifica el runtime.','Plan de referencia','Rol','Operación','Alcance comercial','Rol según política','Alcance y condición','Incluido en propuesta','Fuera de propuesta','Requiere contexto','No clasificado','Coincide con rol','Rol insuficiente','No aplica'],
 en:['Operation and role matrix','Canonical source inspection; does not grant access or certify runtime.','Reference plan','Role','Operation','Commercial scope','Policy role','Scope and condition','Included in proposal','Outside proposal','Context required','Unclassified','Role matches','Role insufficient','Not applicable'],
 pt:['Matriz de operações e funções','Consulta do código canônico; não concede acesso nem certifica o runtime.','Plano de referência','Função','Operação','Escopo comercial','Função na política','Escopo e condição','Incluído na proposta','Fora da proposta','Contexto necessário','Não classificado','Função compatível','Função insuficiente','Não aplicável'],
 fr:['Matrice des opérations et rôles','Consultation du code canonique ; aucun accès accordé ni certification du runtime.','Offre de référence','Rôle','Opération','Périmètre commercial','Rôle selon politique','Périmètre et condition','Inclus dans la proposition','Hors proposition','Contexte requis','Non classé','Rôle compatible','Rôle insuffisant','Sans objet'],
 no:['Operasjons- og rollematrise','Visning av kanonisk kode; gir ikke tilgang eller runtime-sertifisering.','Referanseplan','Rolle','Operasjon','Kommersielt omfang','Rolle etter policy','Omfang og vilkår','Inkludert i forslag','Utenfor forslag','Kontekst kreves','Ikke klassifisert','Rolle samsvarer','Utilstrekkelig rolle','Ikke relevant']
};
export default function OperationMatrixPanel(){
 const {locale}=useI18n(),c=copy[locale]||copy.es;
 const [plan,setPlan]=useState('free'),[role,setRole]=useState('ORG_ADMIN');
 return <Card><CardHeader><CardTitle>{c[0]}</CardTitle><p className="text-sm text-slate-600">{c[1]} · {OPERATION_MATRIX.version}</p></CardHeader><CardContent className="space-y-3">
 <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{c[2]}<select className="block w-full rounded border p-2" value={plan} onChange={e=>setPlan(e.target.value)}>{TRP_PLANS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="text-sm">{c[3]}<select className="block w-full rounded border p-2" value={role} onChange={e=>setRole(e.target.value)}>{OPERATION_MATRIX.roles.map(r=><option key={r}>{r}</option>)}</select></label></div>
 <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b">{[c[4],c[5],c[6],c[7]].map(h=><th key={h} scope="col" className="p-2 text-left">{h}</th>)}</tr></thead><tbody>{OPERATION_MATRIX.rows.map(row=>{
 const commercial=row.commercialScope==='single'?(planIncludesFeature(plan,row.features[0].id)?c[8]:c[9]):row.commercialScope==='mixed'?c[10]:c[11];
 const roleStatus={role_matches:c[12],role_denied:c[13],context_required:c[10],not_applicable:c[14]}[row.roles[role]];
 return <tr key={row.id} className="border-b align-top"><th scope="row" className="p-2 text-left font-medium"><div>{row.id}</div><div className="text-xs font-normal break-all">{row.endpoint}</div></th><td className="p-2">{commercial}{row.features.map(f=><div key={f.id} className="text-xs text-slate-500">{featureLabel(PLAN_FEATURES.find(x=>x.id===f.id),locale)} · {f.minimum}</div>)}</td><td className="p-2">{roleStatus}</td><td className="p-2 text-xs break-all">{row.scope} · {row.relationship}<div className="text-slate-500">{row.precondition}</div></td></tr>
 })}</tbody></table></div></CardContent></Card>;
}
