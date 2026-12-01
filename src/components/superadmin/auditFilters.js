export function filterAuditLogs(logs, {search='',action='',org='',from='',to=''} = {}) {
  const needle=search.trim().toLowerCase();
  return logs.filter(l=>{
    const raw=l.recorded_at||l.created_date;
    const time=raw?new Date(raw):null;
    const day=time&&Number.isFinite(time.getTime())?time.toISOString().slice(0,10):'';
    return (!action||l.action===action)&&(!org||l.target_organization_id===org)
      &&(!from||Boolean(day)&&day>=from)&&(!to||Boolean(day)&&day<=to)
      &&[l.action,l.context,l.super_admin_email,l.target_organization_name,l.correlation_id].some(v=>String(v||'').toLowerCase().includes(needle));
  });
}
