// Offline four-plan contract. Reuses the existing commercial snapshot.
// No policy writer, no migration, no runtime integration, no quota reservation.
import {TRP_PLANS,TRP_CATALOG_VERSION} from '../../src/config/trpCommercialCatalog.js';
const storageMiB = Object.freeze({free:250,professional:2048,business:10240,corporate:30720});
const planIds = TRP_PLANS.map(p=>p.id);
export function candidatePlan(planId, revision) {
  if (revision !== TRP_CATALOG_VERSION || !planIds.includes(planId)) return null;
  const p = TRP_PLANS.find(p=>p.id===planId);
  return {id:p.id,revision,users:p.users,branches:p.branches,newOrdersMonthly:p.newOrdersMonthly,storageMiB:storageMiB[p.id],adsEligible:p.adsEligible,commercialEnabled:false};
}
// No inference from legacy package_id (core/advanced/enterprise).
// A canonical, explicit, unambiguous offer assignment is mandatory.
export function resolveCandidatePlan(assignments,organizationId,revision) {
  if (typeof organizationId !== 'string' || !organizationId.trim() || !Array.isArray(assignments)) return null;
  const rows=assignments.filter(r=>r?.organizationId===organizationId);
  if(rows.length!==1 || rows[0].revision!==revision || rows[0].source!=='explicit_offer')return null;
  return candidatePlan(rows[0].planId,revision);
}
// Advisory only. A positive check is not a reservation or mutation authorization.
export function evaluateCandidateQuota(plan,resource,current,delta=1) {
  if (!plan || !['users','branches','newOrdersMonthly','storageMiB'].includes(resource) ||
      !Number.isSafeInteger(current) || current<0 || !Number.isSafeInteger(delta) || delta<=0 ||
      !Number.isSafeInteger(current+delta)) return 'INVALID';
  const canonical=candidatePlan(plan.id,plan.revision);
  if(!canonical || plan[resource]!==canonical[resource])return 'INVALID';
  const limit=canonical[resource];
  return limit===null || current+delta<=limit ? 'WITHIN_CANDIDATE_LIMIT' : 'OVER_CANDIDATE_LIMIT';
}
// Downgrade never deletes or relocates records; choosing a retained branch and
// completing existing orders are separate authorized operations, not automated.
export function assessCandidateChange(from,to,usage) {
  const a=candidatePlan(from?.id,from?.revision), b=candidatePlan(to?.id,to?.revision);
  if(!a||!b||!usage||!['users','branches','storageMiB'].every(k=>Number.isSafeInteger(usage[k])&&usage[k]>=0))return null;
  return {from:a.id,to:b.id,overLimit:['users','branches','storageMiB'].filter(k=>usage[k]>b[k]),preserveHistory:true,preserveExistingOrders:true,automaticMigration:false,mayActivate:false};
}

