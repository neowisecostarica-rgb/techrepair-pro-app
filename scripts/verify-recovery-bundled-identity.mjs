// TRP-E2E-REAL-001: verify actual bundled identity snapshots; no calls to Base44.
import {readFileSync} from 'node:fs';
const runTests = async function runTests(source,label){
 const out=[];const eq=(name,actual,expected)=>out.push({name:label+" "+name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
 const start=source.indexOf("function isCanonicalActiveUserAccount("),end=source.indexOf("async function resolveAuthorizedContext(",start);
 if(start<0||end<0)throw Error("identity helper block not found");
 const fn=new Function(source.slice(start,end)+"\nreturn resolveIdentitySnapshot;")();
 async function scenario(user,accounts){
 const calls=[];
 const ctx={asServiceRole:{entities:{UserAccount:{filter:async(q)=>{calls.push(q);return accounts.filter(a=>Object.entries(q).every(([k,v])=>a[k]===v));}}}}};
 return {identity:await fn(ctx,user),calls};
 }
 const member={id:"member",user_id:"u",user_email:"qa@example.invalid",organization_id:"org",branch_id:"b",status:"active",role:"SALES"};
 const user={id:"u",email:"qa@example.invalid",role:"admin"};
 let r=await scenario(user,[member]);
 eq("native admin with tenant membership is tenant",r.identity.isSuperAdmin,false);
 eq("native admin resolves sales membership",r.identity.activeAccount?.role,"SALES");
 r=await scenario({...user,data:{is_super_admin:true,impersonating_org_id:"other"}},[member]);
 eq("active tenant membership wins over stale marker",r.identity.isSuperAdmin,false);
 eq("stale impersonation not carried into tenant",r.identity.user.impersonating_org_id,null);
 eq("active organization remains tenant",r.identity.user.organization_id,"org");
 r=await scenario(user,[]);
 eq("native admin alone not sovereign",r.identity.isSuperAdmin,false);
 r=await scenario({...user,data:{is_super_admin:true,impersonating_org_id:"org"}},[]);
 eq("explicit sovereign admin remains valid",r.identity.isSuperAdmin,true);
 eq("authorized impersonation marker preserved",r.identity.user.impersonating_org_id,"org");
 r=await scenario({...user,role:"user",data:{is_super_admin:true}},[{...member,role:"TECHNICIAN"}]);
 eq("ordinary technician cannot become sovereign",r.identity.isSuperAdmin,false);
 eq("ordinary technician retains membership",r.identity.activeAccount?.role,"TECHNICIAN");
 r=await scenario({...user,role:"user"},[{...member,user_id:"different"}]);
 eq("email alone cannot grant active membership",r.identity.activeAccount,null);
 return out;
};
const paths=["base44/functions/createEquipment/entry.ts","base44/functions/reassignWorkOrderTechnician/entry.ts"];
const results=(await Promise.all(paths.map(p=>runTests(readFileSync(new URL('../'+p,import.meta.url),'utf8'),p)))).flat();
for(const t of results)console.log(`${t.pass?'PASS':'FAIL'} ${t.name}`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
