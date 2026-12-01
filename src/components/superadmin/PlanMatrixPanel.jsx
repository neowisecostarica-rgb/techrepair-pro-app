import React from 'react';
import {useI18n} from '@/i18n';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {TRP_PLANS} from '@/config/trpCommercialCatalog';
import {PLAN_FEATURES,PLAN_MATRIX_REVISION,planIncludesFeature,featureLabel} from '@/config/trpPlanMatrix';
const copy={
 es:['Matriz comercial por módulo','Alcance previsto, no permiso ni certificación activa.','Módulo','Incluido en propuesta','No incluido','Certificación pendiente'],
 en:['Commercial module matrix','Proposed scope, not an active permission or certification.','Module','Included in proposal','Not included','Certification pending'],
 pt:['Matriz comercial por módulo','Escopo proposto, não é permissão nem certificação ativa.','Módulo','Incluído na proposta','Não incluído','Certificação pendente'],
 fr:['Matrice commerciale par module','Périmètre proposé, sans permission ni certification active.','Module','Inclus dans la proposition','Non inclus','Certification en attente'],
 no:['Kommersiell modulmatrise','Foreslått omfang, ikke aktiv tilgang eller sertifisering.','Modul','Inkludert i forslaget','Ikke inkludert','Sertifisering venter']
};
export default function PlanMatrixPanel(){
 const {locale}=useI18n();const c=copy[locale]||copy.es;
 return <Card><CardHeader><CardTitle>{c[0]}</CardTitle><p className="text-sm text-slate-600">{c[1]} · {PLAN_MATRIX_REVISION}</p></CardHeader>
 <CardContent><p className="mb-3 text-xs text-amber-800">{c[5]}</p><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b"><th scope="col" className="p-2 text-left">{c[2]}</th>{TRP_PLANS.map(p=><th key={p.id} scope="col" className="p-2 text-center">{p.name}</th>)}</tr></thead><tbody>{PLAN_FEATURES.map(f=><tr key={f.id} className="border-b last:border-0"><th scope="row" className="p-2 text-left font-medium">{featureLabel(f,locale)}</th>{TRP_PLANS.map(p=>{const included=planIncludesFeature(p.id,f.id);return <td key={p.id} className="p-2 text-center"><span aria-label={included?c[3]:c[4]} className={included?'text-teal-800':'text-slate-400'}>{included?'✓':'—'}</span></td>})}</tr>)}</tbody></table></div></CardContent></Card>;
}
