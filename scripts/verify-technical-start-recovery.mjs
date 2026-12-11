// TRP-E2E-REAL-001: real technical-start handler with synthetic authorization and SDK. No live writes.
import {readFileSync} from 'node:fs';
const runTests = async function runTests(source){
  const out=[];const eq=(name,actual,expected)=>out.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
  const quota=()=>new Error("Rate limit exceeded: entity_list allows 140 requests per 60s. Retry after 2s");
  const marker="Deno.serve(async (req) => {";const at=source.lastIndexOf(marker);if(at<0)throw Error("Handler not found");
  const handlerSource=source.slice(at);
  async function scenario(mode){
    let fn,creates=0,locks=0,audits=0,releases=0,transitions=0;
    const ot={id:"ot",organization_id:"org",branch_id:"b",estado:mode==="recover"||mode==="audit"?"EN_REVISION":"ASIGNADA",estado_atencion:"ACTIVO",diagnostico_habilitado:true,tecnico_asignado_id:mode==="wrongtech"?"other":"u"};
    const existing={id:"activity",organization_id:"org",orden_trabajo_id:"ot",tecnico_id:"u",estado:"en_progreso",soft_deleted:false};
    const api={auth:{me:async()=>({id:"u",email:"qa@example.invalid"})},asServiceRole:{entities:{
      OrdenTrabajo:{filter:async()=>{if(mode==="readquota")throw quota();return [ot];}},
      ActividadTecnica:{filter:async()=>mode==="recover"||mode==="audit"?[existing]:[],create:async()=>{creates++;if(mode==="create")throw quota();return existing;}},
    }},functions:{invoke:async()=>{transitions++;return {status:200,data:{success:true}};}}};
    const bindings={Deno:{serve:f=>{fn=f}},Response:{json:(data,opts={})=>({data,status:opts.status||200,headers:opts.headers||{}})},console:{log:()=>{},warn:()=>{},error:()=>{}},crypto:{randomUUID:()=>"qa"},createClientFromRequest:()=>api,
      resolveAuthorizedContext:async()=>{if(mode==="authquota")throw quota();return mode==="deny"?{ok:false,status:403,error:"denied"}:{ok:true,organizationId:"org",role:"TECHNICIAN",persistedRole:"TECHNICIAN"};},
      authorizeRecordBranch:()=>mode==="branchdeny"?{ok:false,status:403,error:"branch denied"}:{ok:true},
      assertActiveBranch:async()=>{},BranchProtectionError:Error,
      ROLES_INICIO_TECNICO:["TECHNICIAN","ORG_ADMIN","BRANCH_ADMIN"],ROLES_ADMIN:["ORG_ADMIN","BRANCH_ADMIN"],ESTADOS_OT_PERMITIDOS:["ASIGNADA","EN_REVISION"],ESTADO_ACTIVO:"en_progreso",
      acquireInitLock:async()=>{locks++;if(mode==="lock")throw quota();return {acquired:true,owned:true,token:"t"};},
      releaseInitLock:async()=>{releases++;},ensureTechnicalStartAudit:async()=>{audits++;if(mode==="audit")throw quota();},
      projectTechnicalActivity:a=>a
    };
    new Function(...Object.keys(bindings),handlerSource)(...Object.values(bindings));
    const res=await fn({json:async()=>({orden_trabajo_id:"ot",tecnico_id:"u",tipo_actividad:"diagnostico"})});
    return {res,creates,locks,audits,releases,transitions};
  }
  let s=await scenario("authquota");eq("cuota identidad previa: 429",s.res.status,429);eq("cuota previa: Retry-After",s.res.headers["Retry-After"],"2");eq("cuota previa sin lock ni actividad",[s.locks,s.creates],[0,0]);
  s=await scenario("readquota");eq("cuota lectura OT previa: 429",s.res.status,429);
  s=await scenario("lock");eq("lock incierto: 503 sin retry ciego",[s.res.status,s.res.data.codigo,s.res.data.retryable],[503,"TECHNICAL_START_UNCONFIRMED",false]);eq("lock incierto: no crea actividad",s.creates,0);
  s=await scenario("create");eq("creación incierta: 503 sin retry ciego",[s.res.status,s.res.data.codigo,s.res.data.retryable],[503,"TECHNICAL_START_UNCONFIRMED",false]);eq("creación incierta: no transición",[s.creates,s.transitions],[1,0]);eq("creación incierta: libera lock",s.releases,1);
  s=await scenario("recover");eq("recupera actividad existente sin duplicar",[s.res.status,s.res.data.idempotent,s.creates,s.audits],[200,true,0,1]);
  s=await scenario("audit");eq("auditoría pendiente no anuncia éxito",[s.res.status,s.res.data.codigo,s.creates],[500,"TECHNICAL_AUDIT_PENDING",0]);
  s=await scenario("normal");eq("inicio normal conserva contrato",[s.res.status,s.res.data.success,s.creates,s.audits,s.releases],[200,true,1,1,1]);
  s=await scenario("deny");eq("rol denegado: no escribe",[s.res.status,s.creates,s.locks],[403,0,0]);
  s=await scenario("branchdeny");eq("sucursal denegada: no escribe",[s.res.status,s.creates,s.locks],[403,0,0]);
  s=await scenario("wrongtech");eq("técnico no asignado: no escribe",[s.res.status,s.creates,s.locks],[403,0,0]);
  return out;
};
const results=await runTests(readFileSync(new URL('../base44/functions/initTechnicalActivity/entry.ts',import.meta.url),'utf8'));
for(const t of results)console.log(`${t.pass?'PASS':'FAIL'} ${t.name} (${JSON.stringify(t.actual)} / ${JSON.stringify(t.expected)})`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
