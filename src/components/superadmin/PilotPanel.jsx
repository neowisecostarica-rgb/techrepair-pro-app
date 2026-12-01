import React from 'react';
import {useI18n} from '@/i18n';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
export default function PilotPanel({organizations,pilotByOrg}){
 const {t}=useI18n();
 const statusFor=id=>{
  const value=pilotByOrg?.[id];
  if(!value||typeof value.enabled!=='boolean'||typeof value.configurationValid!=='boolean')return t('saas.pilotUnknown','Sin verificar');
  return !value.enabled?t('saas.pilotOff','Desactivado'):value.configurationValid?t('saas.pilotConfigured','Configurado'):t('saas.pilotInvalid','Configuración incompleta');
 };
 return <Card><CardHeader><CardTitle>{t('saas.pilot','Control de piloto')}</CardTitle><p className="text-sm text-slate-600">{t('saas.pilotReadOnly','Consulta de solo lectura; ninguna configuración de piloto se modifica aquí.')}</p></CardHeader><CardContent className="space-y-3">
 {!pilotByOrg&&<p role="status" className="text-sm text-amber-800">{t('saas.pilotUnavailable','Estado de piloto no disponible en esta consulta.')}</p>}
 <p className="text-xs text-slate-600">{t('saas.pilotStructural','La configuración no certifica al operador, la sucursal ni la operación real del piloto.')}</p>
 {organizations.map(org=><div key={org.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><span className="font-medium break-all">{org.name}</span><Badge variant="outline">{statusFor(org.id)}</Badge></div>)}
 {!organizations.length&&<p className="text-sm">{t('saas.noRecords','Sin registros en la consulta')}</p>}
 </CardContent></Card>;
}
