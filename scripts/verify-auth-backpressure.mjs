// TRP-E2E-REAL-001 MB01. Executes actual AuthContext handlers with controlled dependencies; no Base44 calls.
import { readFileSync } from 'node:fs';
const runTests = async function runTests(s) {
  const results=[];
  const check=(name,actual,expected)=>results.push({name,actual,expected,pass:actual===expected});
  const slice=(start,end)=>{const a=s.indexOf(start),b=s.indexOf(end,a+start.length);if(a<0||b<0)throw Error("Missing source block: "+start);return s.slice(a,b)};
  const load=slice("  const loadAuthData =","\n  useEffect(() => {");
  const refresh=slice("  const refreshAuth =","\n  const selectOrganization =");
  const alias=s.match(/reloadAuth:\s*(\w+)/)?.[1];if(!alias)throw Error("Missing reloadAuth");
  function authHarness(timestamp,initialLoading=false){
    let calls=0;
    const make=new Function("getIdentityContext","timestamp","initialLoading","Date",`const isLoadingRef={current:initialLoading},last429Timestamp={current:timestamp},rateLimitCooldownMs=60000,authRequestVersionRef={current:0},lastSessionUserIdRef={current:null};const setStatus=()=>{},setUser=setStatus,setUserAccount=setStatus,setAuthorization=setStatus,setEntitlement=setStatus,setAuthorizedOrganizations=setStatus,setIdentityStatus=setStatus,setMultiOrgAccounts=setStatus,setErrorCode=setStatus;${load}\n${refresh}\nreturn {reload:${alias},refresh:refreshAuth};`);
    const h=make(async()=>{calls++;return{user:{id:"qa"}}},timestamp,initialLoading,{now:()=>100000});return {...h,calls:()=>calls};
  }
  let a=authHarness(90000);await a.reload();await a.reload();check("manual retry respects cooldown",a.calls(),0);
  a=authHarness(10000);await a.reload();check("manual retry resumes after cooldown",a.calls(),1);
  a=authHarness(null,true);await a.reload();check("manual retry does not start another in-flight identity request",a.calls(),0);
  a=authHarness(90000);await a.refresh();check("explicit identity transition can rebuild authority",a.calls(),1);
  const reconcile=slice("    let disposed = false;","\n    const onVisibilityChange =");
  function nativeHarness(){
    let calls=0,clears=0,loads=0,release;
    const pending=new Promise(resolve=>{release=resolve});
    const make=new Function("base44","queryClientInstance","sessionStorage","loadAuthData",`const isLoadingRef={current:false},lastSessionUserIdRef={current:"old"},last429Timestamp={current:90000};${reconcile}\nreturn {reconcile:reconcileNativeSession,dispose:()=>{disposed=true},cooldown:()=>last429Timestamp.current};`);
    const h=make({auth:{me:()=>{calls++;return pending}}},{clear:()=>{clears++}},{removeItem:()=>{}},async()=>{loads++});
    return {...h,release,counts:()=>({calls,clears,loads})};
  }
  let n=nativeHarness();const p1=n.reconcile(),p2=n.reconcile(),p3=n.reconcile();check("concurrent focus/timer/visibility probes coalesce",n.counts().calls,1);n.release({id:"old"});await Promise.all([p1,p2,p3]);check("same user does not reload authority",n.counts().loads,0);
  n=nativeHarness();const p4=n.reconcile();n.release({id:"new"});await p4;check("verified user switch clears tenant cache",n.counts().clears,1);check("verified user switch rebuilds authority",n.counts().loads,1);check("verified user switch clears old cooldown",n.cooldown(),null);
  n=nativeHarness();const p5=n.reconcile();n.dispose();n.release({id:"new"});await p5;check("disposed session probe cannot reload authority",n.counts().loads,0);
  return results;
};
const results = await runTests(readFileSync(new URL('../src/components/contexts/AuthContext.jsx', import.meta.url), 'utf8'));
for (const t of results) console.log(`${t.pass ? 'PASS' : 'FAIL'} ${t.name} (${String(t.actual)} / ${String(t.expected)})`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if (results.some(t=>!t.pass)) process.exitCode=1;
