// NEO-Q-SECURITY-FLOW-001: branch reads retain the existing server authority.
export function confirmBranchRead(result, organizationId, primaryOnly = false) {
  if (result?.error || result?.complete !== true || !Array.isArray(result.records)) {
    throw new Error('BRANCH_READ_UNCONFIRMED');
  }
  const ids = new Set();
  for (const branch of result.records) {
    if (!branch || typeof branch.id !== 'string' || !branch.id || ids.has(branch.id) ||
        branch.organization_id !== organizationId || typeof branch.active !== 'boolean' ||
        (primaryOnly && (branch.active !== true || branch.is_primary !== true))) {
      throw new Error('BRANCH_READ_UNCONFIRMED');
    }
    ids.add(branch.id);
  }
  return result.records;
}
export function confirmPrimaryBranch(records, expectedId = null) {
  if (records.length !== 1 || (expectedId && records[0].id !== expectedId)) {
    throw new Error('PRIMARY_BRANCH_UNCONFIRMED');
  }
  return records[0];
}
export async function readAuthorizedBranches(invoke, organizationId, primaryOnly = false) {
  if (!organizationId) throw new Error('BRANCH_ORGANIZATION_REQUIRED');
  const response = await invoke('operationalGateway', {
    operation: 'read', method: 'filter', entity: 'Branch',
    filter: { organization_id: organizationId, ...(primaryOnly ? { active: true, is_primary: true } : {}) },
    sort: '-created_date', limit: primaryOnly ? 2 : 500,
  });
  return confirmBranchRead(response?.data ?? response, organizationId, primaryOnly);
}
export function branchReadState(query) {
  if (query.isFetching || query.isPending) return 'loading';
  if (query.isError) {
    const status = query.error?.response?.status ?? query.error?.status;
    return status === 401 || status === 403 ? 'denied' : 'unavailable';
  }
  return query.isSuccess && Array.isArray(query.data) ? 'confirmed' : 'unavailable';
}
