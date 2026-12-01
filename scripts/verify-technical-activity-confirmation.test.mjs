import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {confirmTechnicalActivity,selectActiveTechnicalActivity} from '../src/components/ot/technicalActivityConfirmation.js';
const s={id:'activity',organization_id:'org',orden_trabajo_id:'ot',tecnico_id:'tech',estado:'en_progreso',soft_deleted:false};
const scope={orderId:'ot',organizationId:'org',technicianId:'tech'};
test('start needs confirmed active attention and canonical segment',()=>{
 assert.equal(confirmTechnicalActivity({success:true,actividad:s,estado_atencion:'ACTIVO'},{...scope,action:'START'}),s);
 assert.throws(()=>confirmTechnicalActivity({success:true,actividad:s,estado_atencion:'PAUSADO'},{...scope,action:'START'}));
});
test('resume rejects unconfirmed or cross-context response',()=>{
 for(const patch of [{organization_id:'x'},{tecnico_id:'x'},{orden_trabajo_id:'x'},{estado:'finalizada'},{soft_deleted:true}])assert.throws(()=>confirmTechnicalActivity({success:true,segment:{...s,...patch}},{...scope,action:'RESUME'}));
 assert.throws(()=>confirmTechnicalActivity({segment:s},{...scope,action:'RESUME'}));
 assert.equal(confirmTechnicalActivity({success:true,segment:s},{...scope,action:'RESUME'}),s);
});
test('pause requires completed segment',()=>{assert.throws(()=>confirmTechnicalActivity({success:true,segment:s},{...scope,action:'PAUSE'}));assert.equal(confirmTechnicalActivity({success:true,segment:{...s,estado:'finalizada'}},{...scope,action:'PAUSE'}).estado,'finalizada');});
test('active activity cannot silently choose first of ambiguous rows',()=>{assert.equal(selectActiveTechnicalActivity([],'org','tech'),null);assert.equal(selectActiveTechnicalActivity([s],'org','tech'),s);assert.throws(()=>selectActiveTechnicalActivity([s,s],'org','tech'));assert.throws(()=>selectActiveTechnicalActivity([s],'other','tech'));});
test('UI locks commands and confirms switch pause before resume',()=>{const src=readFileSync('src/components/midia/MiDiaTech.jsx','utf8');assert.match(src,/commandLock.current=true/);assert.match(src,/handleRetomar\(ot,true\)/);assert.ok(src.indexOf('confirmTechnicalActivity(pauseResponse')<src.indexOf('await retomarOrdenTrabajo'));assert.match(src,/setReconciliationRequired\(true\)/);});
test('Kanban no longer fabricates optimistic state',()=>{const src=readFileSync('src/components/kanban/KanbanBoard.jsx','utf8');assert.ok(!src.includes('setLocalOrdenes'));assert.match(src,/moveLock.current=true/);assert.match(src,/await retryOrders\(\)/);});
