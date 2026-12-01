// Navigation context only: never grants authority. The existing gateway
// must return the selected client under the current authenticated scope.
export function resolveCrmQuoteFocus(candidate, context) {
  if (!candidate || !context || context.authorized !== true) return null;
  if (!['ORG_ADMIN', 'BRANCH_ADMIN', 'SALES'].includes(context.role)) return null;
  if (![candidate.clienteId, context.organizationId, context.userId].every(v => typeof v === 'string' && v.trim())) return null;
  if (candidate.organizationId !== context.organizationId || candidate.userId !== context.userId || candidate.role !== context.role || candidate.branchId !== context.branchId) return null;
  if (context.role !== 'ORG_ADMIN' && !context.branchId) return null;
  return candidate;
}
export function verifiedCrmQuoteCustomer(focus, records) {
  if (!focus || !Array.isArray(records) || records.length !== 1) return null;
  const row = records[0];
  if (row?.id !== focus.clienteId || row.organization_id !== focus.organizationId) return null;
  if (focus.role !== 'ORG_ADMIN' && row.branch_id !== focus.branchId) return null;
  return row;
}
