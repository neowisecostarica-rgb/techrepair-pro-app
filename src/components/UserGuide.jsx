import {useId,useState} from "react";
import {guideTopics,searchGuide} from "@/lib/user-guide";
export default function UserGuide({locale="es",embedded=false}){
 const id=useId(),[query,setQuery]=useState("");
 const es=locale==="es",topics=searchGuide(guideTopics(locale),query);
 const Heading=embedded?"h2":"h1";
 return <section lang={es?"es":"en"} className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-6 space-y-4">
 <header><Heading className="text-2xl font-semibold">{es?"TRP · Centro de ayuda":"TRP · User guide (English)"}</Heading><p className="mt-2 text-sm leading-relaxed opacity-80">{es?"Encontrá los pasos para utilizar las herramientas de tu cuenta. La disponibilidad depende de tus permisos y el estado de cada función.":"Find the steps for your workspace. Availability depends on your permissions and feature status."}</p></header>
 <label htmlFor={id} className="block text-sm font-medium">{es?"Buscar una guía":"Find a guide"}</label>
 <input id={id} type="search" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground" />
 <p role="status" className="text-xs opacity-80">{topics.length} {es?"temas":"topics"}</p>
 {topics.map(t=><details key={t.id} className="rounded-lg border border-border px-4 py-2" open={query.trim()?true:undefined}><summary className="cursor-pointer py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t.title}</summary><ol className="list-decimal space-y-2 pb-3 pl-5 text-sm leading-relaxed">{t.steps.map(s=><li key={s}>{s}</li>)}</ol></details>)}
 {!topics.length&&<p className="text-sm">{es?"Probá con otra búsqueda.":"Try another search."}</p>}
 </section>;
}
