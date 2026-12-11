// TRP-E2E-REAL-001: synthetic SDK scenarios for source and deployed bundle; no live data.
import {readFileSync} from 'node:fs';
const runTests = async function runTests(source,label){
 const tests=[];const eq=(name,actual,expected)=>tests.push({name:label+" "+name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
 const a=source.lastIndexOf("Deno.serve(");if(a<0)throw Error("No handler");
 async function scenario(mode){
 let handler,created=null,writes=0,deletes=0,ledgerReads=0,moves=0;
 const mock={auth:{me:async()=>({id:"u"})},asServiceRole:{entities:{
 CategoriaInventario:{filter:async()=>[{id:"cat",permite_stock:true,es_vendible:true}]},
 Inventario:{create:async d=>{writes++;created={...d,id:"item"};return created;},filter:async()=>{if(mode==="read-fails")throw Error("rate limit");if(mode==="empty")return [];if(mode==="wrong-org")return [{...created,organization_id:"other",cantidad_disponible:5,cantidad_reservada:0,last_inventory_operation_key:"inventory-initial:item"}];return [created];},delete:async()=>{deletes++;}},
 InventarioHistorial:{filter:async()=>{ledgerReads++;if(mode==="ledger-fails")throw Error("rate limit");return [{id:"ledger"}];}}
 }}};
 const bindings={Deno:{serve:h=>{handler=h}},Response:{json:(data,opts={})=>({data,status:opts.status||200})},console:{warn:()=>{}},createClientFromRequest:()=>mock,resolveAuthorizedContext:async()=>mode==="deny"?{ok:false,status:403,error:"denied"}:{ok:true,organizationId:"org"},resolveAuthorizedBranch:async()=>({ok:true,branchId:"b"}),internalCode:()=>"QA",duplicateOutside:()=>null,projectInventoryAdmin:x=>x,InventoryCommandError:Error,executeInventoryCommand:async()=>{moves++;if(mode==="ledger-fails"||mode==="audit-fails"){if(mode==="audit-fails")created={...created,cantidad_disponible:5,last_inventory_operation_key:"inventory-initial:item"};throw Error("command failed");}if(mode!=="stale")created={...created,cantidad_disponible:5,last_inventory_operation_key:"inventory-initial:item"};return {success:true,audit_event_id:"audit"};}};
 new Function(...Object.keys(bindings),source.slice(a))(...Object.values(bindings));
 const res=await handler({method:"POST",json:async()=>({itemData:{nombre:"QA",categoria_id:"cat",costo_unitario:1,precio_venta:2,cantidad_disponible:mode==="zero"?0:5}})});
 return {res,writes,deletes,ledgerReads,moves};
 }
 for(const mode of ["read-fails","empty","wrong-org","stale","ledger-fails","audit-fails"]){const x=await scenario(mode);eq(mode+" does not report successful inventory",[x.res.status,x.res.data.code,x.res.data.retryable],[503,"INVENTORY_WRITE_UNCONFIRMED",false]);eq(mode+" preserves created catalog row",x.deletes,0);}
 let x=await scenario("normal");eq("confirmed stock success",[x.res.status,x.res.data.data?.cantidad_disponible,x.moves],[201,5,1]);x=await scenario("zero");eq("zero stock creation unchanged",[x.res.status,x.res.data.data?.cantidad_disponible,x.moves],[201,0,0]);x=await scenario("deny");eq("authorization denies before mutation",[x.res.status,x.writes],[403,0]);return tests;
};
const paths=["scripts/base44-function-sources/createInventoryItem/entry.ts","base44/functions/createInventoryItem/entry.ts"];
const results=(await Promise.all(paths.map(p=>runTests(readFileSync(new URL('../'+p,import.meta.url),'utf8'),p)))).flat();
for(const t of results)console.log(`${t.pass?'PASS':'FAIL'} ${t.name}`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
