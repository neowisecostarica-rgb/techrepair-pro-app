// TRP-E2E-REAL-001: controlled role and query configuration checks, not browser E2E.
import {readFileSync} from 'node:fs';
const runTests = function runTests(source){
const out=[];const eq=(name,actual,expected)=>out.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
const roleExpr=source.match(/const canReadCustomer = (.+);/)?.[1];
const canRead=role=>roleExpr?new Function("effectiveRole","return "+roleExpr)(role):true;
const customer=source.match(/const \{ data: clientes = \[\] \} = useQuery\(\{([\s\S]*?)\n  \}\);/)?.[1]||"";
const enable=customer.match(/enabled: (.+),/)?.[1]||"false";
const enabled=role=>new Function("effectiveOrgId","user","canReadCustomer","return "+enable)("org",{id:"u"},canRead(role));
eq("technician does not request denied customer data",enabled("TECHNICIAN"),false);
eq("admin retains authorized customer query",enabled("ORG_ADMIN"),true);
const name=source.match(/const getClienteName = (.+?)\n  \};/s)?.[1];if(!name)throw Error("Missing label");
const customerName=role=>new Function("clientes","canReadCustomer","t","return "+name+"\n  };")([{id:"c",nombre_completo:"PRIVATE"}],canRead(role),(k,f)=>f)("c");
eq("technician cannot display cached customer name",customerName("TECHNICIAN"),"Datos del cliente reservados");
eq("authorized admin can display customer",customerName("ORG_ADMIN"),"PRIVATE");
for(const entity of ["DiagnosticoTecnico","Cliente","Equipo"]){const block=source.split("queryFn: () => base44.entities."+entity+".filter(")[1]?.split("\n  });")[0]||"";eq(entity+" no automatic retry",block.includes("retry: false"),true);eq(entity+" no focus refresh",block.includes("refetchOnWindowFocus: false"),true);}
for(const key of ["diagnosticos","clientes","equipos"]){const line=source.split("\n").find(s=>s.includes("queryKey: ['"+key+"'"))||"";eq(key+" cache isolates user membership and role",["user?.id","userAccount?.id","userAccount?.branch_id","effectiveRole"].every(s=>line.includes(s)),true);}
const orders=source.split("queryKey: ['mis-ordenes'")[1]?.split("\n  });")[0]||"";eq("assigned orders no additional focus reload",orders.includes("refetchOnWindowFocus: false"),true);eq("periodic assigned orders refresh retained",orders.includes("refetchInterval: 60 * 1000"),true);
return out;
};
const results=runTests(readFileSync(new URL('../src/components/midia/MiDiaTech.jsx',import.meta.url),'utf8'));
for(const t of results)console.log(`${t.pass?'PASS':'FAIL'} ${t.name}`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
