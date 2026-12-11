// TRP-E2E-REAL-001: execute the actual gateway handlers with synthetic SDK dependencies; never calls Base44.
import {readFileSync} from 'node:fs';
const runTests = async function runTests(listSource,clientSource){
  const out=[];
  const eq=(name,actual,expected)=>out.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
  const quota=()=>new Error("Rate limit exceeded: entity_list allows 140 requests per 60s. Retry after 2s");
  function compile(source,bindings){
    const executable=source.replace(/^import[\s\S]*?from ['"][^'"]+['"];?\s*$/gm,"");
    let handler;
    const response={json:(data,opts={})=>({data,status:opts.status||200,headers:opts.headers||{}})};
    const deno={serve:fn=>{handler=fn;}};
    new Function("Deno","Response","console",...Object.keys(bindings),executable)(deno,response,{log:()=>{},warn:()=>{},error:()=>{}},...Object.values(bindings));
    return handler;
  }
  async function list(role,empty=false){
    const calls=[];
    const org="org-a";
    const rows=empty?[]:[{id:"ot",organization_id:org,branch_id:"branch-a",cliente_id:"c",equipo_id:"e",created_date:"2026-01-01"}];
    const entity=(name,items)=>({filter:async(q)=>{calls.push({name,q});return items;}});
    const api={auth:{me:async()=>({id:"u"})},asServiceRole:{entities:{OrdenTrabajo:entity("OrdenTrabajo",rows),Cliente:entity("Cliente",[{id:"c",nombre_completo:"Ficticio"}]),Equipo:entity("Equipo",[{id:"e",display:"PC"}])}}};
    const fn=compile(listSource,{createClientFromRequest:()=>api,resolveAuthorizedContext:async()=>({ok:true,role,organizationId:org}),getCanonicalBranchScope:()=>({ok:true,organizationWide:false,branchId:"branch-a"}),projectWorkOrderList:(o,c,e)=>({id:o.id,customer:c?.nombre_completo,equipment:e?.display}),projectWorkOrderTeamAwareness:(o,e)=>({id:o.id,equipment:e?.display})});
    return {res:await fn({json:async()=>({})}),calls};
  }
  let l=await list("TECHNICIAN");
  eq("Taller no consulta entidad Cliente",l.calls.filter(c=>c.name==="Cliente").length,0);
  eq("Taller conserva equipo sin nombre de cliente",l.res.data.records,[{id:"ot",equipment:"PC"}]);
  eq("Taller conserva filtro empresa y sucursal",l.calls[0].q,{organization_id:"org-a",branch_id:"branch-a"});
  l=await list("SALES");
  eq("Ventas conserva lectura de clientes",l.calls.filter(c=>c.name==="Cliente").length,1);
  eq("Ventas conserva nombre y equipo",l.res.data.records,[{id:"ot",customer:"Ficticio",equipment:"PC"}]);
  l=await list("TECHNICIAN",true);
  eq("Lista vacía no consulta relaciones",l.calls.length,1);
  async function create(mode){
    let filters=0,writes=0,deletes=0;
    let record=null;
    const entity={
      filter:async(q)=>{filters++;if(mode==="before"&&filters===1||mode==="after"&&filters===2)throw quota();if(mode==="duplicate"&&filters===1)return [{id:"existing"}];if(mode==="cleanup"&&filters===2)return [{id:"older",created_date:"2025-01-01"},record];return record?[record]:[];},
      create:async(data)=>{writes++;record={...data,id:"new",created_date:"2026-01-01"};if(mode==="transport")throw quota();return record;},
      delete:async()=>{deletes++;throw Error("delete failed");}
    };
    const api={auth:{me:async()=>({id:"u"})},asServiceRole:{entities:{Cliente:entity}}};
    const fn=compile(clientSource,{createClientFromRequest:()=>api,resolveAuthorizedContext:async()=>mode==="deny"?{ok:false,status:403,error:"denied"}:{ok:true,organizationId:"org"},resolveAuthorizedBranch:async()=>({ok:true,branchId:"b"}),projectOperationalReadResult:(_,r)=>r});
    const res=await fn({json:async()=>({nombre_completo:"QA",identificacion:"QA-FICTICIO",telefono:"00000000"})});
    return {res,writes,filters,deletes};
  }
  let c=await create("before");
  eq("Cuota antes de escritura: HTTP 429",c.res.status,429);
  eq("Cuota antes de escritura: Retry-After",c.res.headers["Retry-After"],"2");
  eq("Cuota antes de escritura: cero altas",c.writes,0);
  c=await create("after");
  eq("Cuota después de escritura: estado incierto explícito",c.res.data.code,"CLIENT_WRITE_UNCONFIRMED");
  eq("Cuota después de escritura: no reintentar a ciegas",c.res.data.retryable,false);
  eq("Cuota después de escritura: una única alta en la solicitud",c.writes,1);
  c=await create("transport");
  eq("Transporte ambiguo de alta: no declara fracaso seguro",c.res.data.code,"CLIENT_WRITE_UNCONFIRMED");
  c=await create("cleanup");
  eq("Fallo de compensación no anuncia éxito",c.res.data.code,"CLIENT_WRITE_UNCONFIRMED");
  eq("Fallo de compensación no reintenta borrado",c.deletes,1);
  c=await create("normal");
  eq("Alta exitosa mantiene contrato de respuesta",c.res.data.id,"new");
  eq("Alta exitosa mantiene empresa y sucursal",[c.res.data.organization_id,c.res.data.branch_id],["org","b"]);
  c=await create("duplicate");
  eq("Duplicado conocido no se recrea",[c.res.status,c.writes],[409,0]);
  c=await create("deny");
  eq("Permiso denegado no escribe",[c.res.status,c.writes],[403,0]);
  return out;
};
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const results = await runTests(read('base44/functions/listWorkOrders/entry.ts'),read('base44/functions/createClient/entry.ts'));
for(const t of results) console.log(`${t.pass?'PASS':'FAIL'} ${t.name} (${JSON.stringify(t.actual)} / ${JSON.stringify(t.expected)})`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
