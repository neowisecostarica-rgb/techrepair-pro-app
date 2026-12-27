import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const auth = readFileSync('src/components/contexts/AuthContext.jsx','utf8');
const layout = readFileSync('src/Layout.jsx','utf8');
const gateway = readFileSync('base44/functions/identityGateway/entry.ts','utf8');

const beginning = auth.slice(auth.indexOf('  const loadAuthData = async () => {'), auth.indexOf('    try {\n      const context = await getIdentityContext();'));
for (const state of ['setStatus(\'loading\')','setUser(null)','setUserAccount(null)','setAuthorization(null)','setIdentityStatus(null)','setMultiOrgAccounts(null)']) {
  assert.ok(beginning.includes(state), 'previous identity state must clear at transition: '+state);
}
assert.ok(beginning.indexOf("setStatus('loading')") < beginning.indexOf('setAuthorization(null)'));
// SEC-018 supersedes the additional org-status query. AuthContext must expose
// the current identityGateway organization snapshot, and Layout must fail closed.
assert.ok(auth.includes('setAuthorizedOrganizations([])'), 'native identity changes clear previous tenant snapshot');
assert.ok(auth.includes('setAuthorizedOrganizations(Array.isArray(context.organizations) ? context.organizations : [])'));
assert.ok(layout.includes('authorizedOrganizations.find(org => org?.id === effectiveOrgId)'), 'Layout selects only the currently authorized organization');
assert.ok(!layout.includes("queryKey: ['org-status'"), 'no duplicate organization-status fetch gate');
assert.ok(layout.includes("!organization || !['active', 'suspended'].includes(organization.status)"), 'unknown org status fails closed');
assert.ok(layout.includes("organization?.status === 'suspended' && !isImpersonating"), 'suspended organization still blocks tenant');
assert.ok(auth.includes('queryClientInstance.clear()'), 'cache must be invalidated on native identity switch');
assert.ok(auth.includes('window.addEventListener(\'focus\', reconcileNativeSession)'), 'visible switch must be monitored');
// SEC-016 tenant isolation. Quote style is formatting, not contract: what must hold is
// that tenant organization data is reachable only through the server-authorized path,
// authorized before the read, and scoped to the authorized tenant instead of request input.
const orgStart = gateway.search(/if \(action === ["']getOrganization["']/);
const orgEnd = gateway.search(/if \(action === ["']adminListAccounts["']/);
assert.ok(orgStart >= 0 && orgEnd > orgStart, 'organization branch must be located in the gateway');
const orgBlock = gateway.slice(orgStart, orgEnd);
assert.match(orgBlock, /resolveAuthorizedContext\(base44, user/, 'organization lookup must remain server-authorized');
assert.ok(
  orgBlock.indexOf('resolveAuthorizedContext') < orgBlock.search(/entities\.Organization\.(filter|list|get)\(/),
  'authorization must be resolved before any organization read'
);
assert.match(orgBlock, /id:\s*authorization\.organizationId/, 'organization read must be scoped to the authorized tenant');
assert.ok(
  !/entities\.Organization\.(filter|list|get)\(\s*\{[^}]*id:\s*(body|input|payload|params)\./.test(orgBlock),
  'request input must never scope an organization read'
);
assert.ok(
  !/entities\.Organization\.(list|filter|get)\(/.test(auth),
  'the client must never read tenant organization records directly'
);
console.log('PASS SEC-016/018: session isolation, canonical tenant snapshot and fail-closed suspension, backend authorization preserved');