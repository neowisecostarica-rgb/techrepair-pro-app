import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as interaction from '../src/components/ot/receptionDeliveryInteraction.js';
const scope={organizationId:'org-a',userId:'operator-a',membershipId:'member-a'};
test('closed unconfirmed reception retains only scoped correlation, never PIN or payload',()=>{
 const request={correlation_id:'receipt-ref',contrasena_ingreso:'do-not-store',cliente_id:'client-a',equipment:{serie:'secret'}};
 const pending=interaction.createPendingReceptionReference(request,scope);
 assert.deepEqual(pending,{...scope,correlationId:'receipt-ref'});
 assert.equal(interaction.pendingReceptionForScope(pending,scope),pending);
 for(const field of Object.keys(scope))assert.equal(interaction.pendingReceptionForScope(pending,{...scope,[field]:'other'}),null);
 assert.equal(interaction.createPendingReceptionReference({},scope),null);
});
test('pending reference blocks opening a new receipt and role is fail-closed',()=>{
 const pending=interaction.createPendingReceptionReference({correlation_id:'receipt-ref'},scope);
 assert.equal(interaction.canOpenNewReception('ORG_ADMIN',pending),false);
 assert.equal(interaction.canOpenNewReception('CUSTOMER_SERVICE',null),true);
 for(const r of ['TECHNICIAN','INVENTORY','SUPER_ADMIN',null])assert.equal(interaction.canOpenNewReception(r,null),false);
});
test('all closing paths centralize preserving reference before reset; operator acknowledgement only',()=>{
 const page=readFileSync(new URL('../src/pages/OrdenesTrabajo.jsx',import.meta.url),'utf8');
 assert.match(page,/createPendingReceptionReference\(receptionRequestRef\.current, receptionRequestScopeRef\.current\)/);
 assert.match(page,/setPendingReception\(reference\)/);
 assert.match(page,/receptionRequestScopeRef\.current = \{\.\.\.receptionScope\}/);
 assert.match(page,/if \(!open\) closeReception\(\)/);
 assert.match(page,/onClick=\{closeReception\}/);
 assert.match(page,/onClick=\{openNewReception\}/);
 assert.match(page,/canOpenNewReception\(effectiveRole, pendingReference\)/);
 assert.match(page,/pendingReference\.correlationId/);
 assert.match(page,/window\.confirm\('Confirmá que verificaste/);
 assert.doesNotMatch(page,/localStorage\.setItem\([^\n]*reception|sessionStorage\.setItem\([^\n]*reception/i);
});
