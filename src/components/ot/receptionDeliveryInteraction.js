// UI response contracts; no transaction or authorization authority.
export function confirmReception(result, correlationId) {
  if (result?.success !== true || !result.work_order?.id || !result.equipment?.id || !result.dmr?.id || !result.event?.id || result.correlation_id !== correlationId) {
    throw new Error(result?.error || 'Recepción no confirmada. Verificá el expediente antes de repetir el registro.');
  }
  return result;
}
export function confirmEquipment(result, customerId) {
  if (!result?.id || result.cliente_id !== customerId || result.error) {
    throw new Error(result?.error || 'El servidor no confirmó el equipo de este cliente.');
  }
  return result;
}
export function confirmDelivery(result, order) {
  if (result?.success !== true || !order?.id || result.work_order?.id !== order.id || result.work_order?.estado !== 'ENTREGADA' || result.work_order?.organization_id !== order.organization_id || result.work_order?.branch_id !== order.branch_id || !result.delivery_log?.id) {
    throw new Error(result?.error || 'Entrega no confirmada. Verificá el expediente antes de repetir.');
  }
  return result;
}
export function deliveryNotice(result) {
  const warranty = result.warranty_outcome === 'ISSUED' && result.warranty?.id ? 'Garantía registrada.' : result.warranty_outcome === 'NOT_APPLICABLE' ? 'Garantía no aplicable.' : 'Garantía pendiente de verificación.';
  return warranty + (result.non_critical_side_effects?.event_status === 'PENDING_RETRY' ? ' Seguimiento pendiente de conciliación. No repitás la entrega.' : '');
}


// Preview must reflect the active terms of this exact organization. A stale,
// failed or saturated read is not evidence of valid current terms.
export function currentReceptionTerms(rows, organizationId, confirmed) {
  if (confirmed !== true || !organizationId || !Array.isArray(rows) || rows.length >= 50) return null;
  if (rows.some(r => !r?.id || r.organization_id !== organizationId || r.activo !== true)) return null;
  if (new Set(rows.map(r => r.id)).size !== rows.length) return null;
  const latest = rows[0];
  return latest && typeof latest.texto === 'string' && latest.texto.trim() ? latest : null;
}

// This is only a volatile UI guard, not backend idempotency. A retry must
// preserve the full effective request; never store device PINs in storage.
export function sameReceptionRequest(previous, next) {
  if (!previous || !next) return false;
  return JSON.stringify(previous) === JSON.stringify(next);
}
export function canOpenReception(role) {
  return ['ORG_ADMIN','BRANCH_ADMIN','SALES','CUSTOMER_SERVICE'].includes(role);
}

// Preserve the completeness envelope of the authorized gateway.
export async function readReceptionTerms(invoke, organizationId) {
  if (!organizationId) throw Error('RECEPTION_TERMS_UNCONFIRMED');
  const response = await invoke('operationalGateway', {
    operation:'read',method:'filter',entity:'TerminosYCondiciones',
    filter:{organization_id:organizationId,activo:true},sort:'-created_date',limit:50,
  });
  const result = response?.data ?? response;
  if (result?.error || result?.complete !== true || !Array.isArray(result.records) ||
      result.records.length >= 50 ||
      (result.records.length && !currentReceptionTerms(result.records, organizationId, true))) {
    throw Error('RECEPTION_TERMS_UNCONFIRMED');
  }
  return result.records;
}

// Keep only a volatile, identity-scoped correlation reference when the operator
// closes an uncertain reception. The device PIN and entire draft are discarded.
export function createPendingReceptionReference(request, scope) {
  const correlationId=request?.correlation_id;
  if(typeof correlationId!=='string'||!correlationId.trim()||correlationId.length>240||
     !scope?.organizationId||!scope?.userId||!scope?.membershipId) return null;
  return {organizationId:scope.organizationId,userId:scope.userId,membershipId:scope.membershipId,correlationId};
}
export function pendingReceptionForScope(pending, scope) {
  return pending&&scope&&pending.organizationId===scope.organizationId&&pending.userId===scope.userId&&pending.membershipId===scope.membershipId ? pending : null;
}
export function canOpenNewReception(role, pending) {
  return canOpenReception(role)&&!pending;
}
