// TRP-E2E-REAL-001: exercise technical queue classification on synthetic legacy records.
import {readFileSync} from 'node:fs';
const runTests = function runTests(source){
 const out=[];const eq=(name,actual,expected)=>out.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
 const fixture=[
 {id:"queue",estado:"EN_COLA_REVISION"},{id:"legacy",estado:"EN_REVISION",diagnostico_habilitado:false},
 {id:"paid",estado:"EN_REVISION",diagnostico_habilitado:true,revision_venta_id:"sale"},
 {id:"active",estado:"EN_REVISION",estado_atencion:"ACTIVO"},
 {id:"assigned",estado:"ASIGNADA"},{id:"paused",estado:"EN_REPARACION",estado_atencion:"PAUSADO"},
 {id:"waiting",estado:"PRUEBAS",estado_atencion:"ESPERANDO"},{id:"unknown",estado:"ASIGNADA",estado_atencion:"INVALID"},
 {id:"delivered",estado:"ENTREGADA"},{id:"cancelled",estado:"CANCELADA"},{id:"diagnosed",estado:"DIAGNOSTICADA"}];
 let result;
 const start=source.indexOf("function partitionTechnicalOrders(");
 if(start>=0){const end=source.indexOf("\nexport default function",start);result=new Function(source.slice(start,end)+"\nreturn partitionTechnicalOrders;")()(fixture);}
 else {
 const expression=source.match(/\.filter\(o=>\['ASIGNADA','EN_REVISION','EN_REPARACION','PRUEBAS'\]\.includes\(o\.estado\)\)/)?.[0];
 const ready=source.match(/const ordenesPorIniciar = ordenes\.filter\(([\s\S]+?)\n  \}\);/)?.[1];
 if(!expression||!ready)throw Error("baseline queue missing");
 const read=new Function("rows","return rows"+expression)(fixture);
 const startable=new Function("ordenes","return ordenes.filter("+ready+"\n  });")(read);
 result={operational:read.filter(x=>["ACTIVO","PAUSADO","ESPERANDO"].includes(x.estado_atencion)||startable.includes(x)),pending:[]};
 }
 eq("partial assignment visible read-only",result.pending.some(x=>x.order.id==="queue"),true);
 eq("unconfirmed legacy review visible read-only",result.pending.some(x=>x.order.id==="legacy"),true);
 eq("unknown attention state visible read-only",result.pending.some(x=>x.order.id==="unknown"),true);
 eq("confirmed paid legacy recovery remains available",result.operational.some(x=>x.id==="paid"),true);
 eq("existing operational work unchanged",result.operational.map(x=>x.id),["paid","active","assigned","paused","waiting"]);
 eq("pending not actionable",result.operational.some(x=>["queue","legacy","unknown"].includes(x.id)),false);
 eq("terminal states remain outside Hoy",[...result.operational,...result.pending.map(x=>x.order)].some(x=>["delivered","cancelled","diagnosed"].includes(x.id)),false);
 eq("read remains scoped to technician",source.includes("effectiveOrgId,{tecnico_asignado_id:user.id}"),true);
 const block=source.split("{/* Read-only visibility for assigned OTs excluded from the technical execution queue. */}")[1]?.split("{/* Sección ACTIVO */}")[0];
 eq("pending panel renders assigned orders",!!block&&block.includes("ordenesPendientesConciliacion.map"),true);
 eq("pending panel has no mutation controls",!!block&&!/\b(?:onClick|invoke|mutate|<Button)\b/.test(block),true);
 eq("failed reads do not render pending panel",!!block&&block.includes("!ordersError &&"),true);
 return out;
};
const results=runTests(readFileSync(new URL('../src/components/midia/MiDiaTech.jsx',import.meta.url),'utf8'));
for(const t of results)console.log(`${t.pass?'PASS':'FAIL'} ${t.name}`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
