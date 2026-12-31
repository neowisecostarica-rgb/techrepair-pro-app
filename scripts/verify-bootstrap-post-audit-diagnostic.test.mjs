import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../scripts/base44-function-sources/identityGateway/entry.ts',import.meta.url),'utf8');
test('each post-audit failure has a fixed non-sensitive diagnostic step',()=>{
  assert.match(source,/contextStep\('PROVISIONING_MARK_READY',/);
  assert.match(source,/contextStep\('PROVISIONING_READBACK',/);
  assert.match(source,/contextStep\('BOOTSTRAP_BIND_USER',/);
});
test('diagnostic helper preserves exact error identity and does not return success',async()=>{
  const start=source.indexOf('async function contextStep(');
  const end=source.indexOf('async function buildContext(',start);
  const logs=[];
  const step=new Function('console',source.slice(start,end)+'\nreturn contextStep;')({error:(...args)=>logs.push(args)});
  const error=Object.assign(new Error('private fixture payload'),{response:{status:403}});
  await assert.rejects(step('BOOTSTRAP_BIND_USER',async()=>{throw error;}),e=>e===error);
  assert.deepEqual(logs,[['[identityGateway:context-step]',{step:'BOOTSTRAP_BIND_USER',status:403}]]);
  assert.equal(await step('PROVISIONING_READBACK',async()=>123),123);
});
test('no authority is expanded; compensation and strict readiness remain',()=>{
  const block=source.slice(source.indexOf("if (action === 'bootstrapOrganization')"),source.indexOf("if (action === 'configureControlledPilot')"));
  assert.match(block,/hasPlatformAuthority\(\)/);
  assert.match(block,/identity.activeMemberships.length > 0/);
  assert.match(block,/await compensate\(base44, created\);\s*throw error;/);
  assert.match(block,/is_super_admin: false/);
});
