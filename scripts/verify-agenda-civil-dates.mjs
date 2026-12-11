// TRP-E2E-REAL-001: exercises actual format helpers using Intl in four time zones and actual Agenda initializer.
import {readFileSync} from 'node:fs';
const runTests = function runTests(source,page){
 const results=[];const eq=(name,actual,expected)=>results.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
 const locales=['es','en','pt','fr','no'];
 const zones=['America/Costa_Rica','America/Los_Angeles','Europe/Oslo','Pacific/Auckland'];
 const realIntl=Intl;
 for(const zone of zones){
   const formatIntl={DateTimeFormat:function(locale,options){return new realIntl.DateTimeFormat(locale,{timeZone:zone,...options});}};
   const instant=new Date('2027-03-11T02:00:00Z');
   class LocalDate extends Date {
     constructor(...args){super(...(args.length?args:[instant.getTime()]));}
     parts(){return Object.fromEntries(new realIntl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(this).map(x=>[x.type,x.value]));}
     getFullYear(){return Number(this.parts().year);}
     getMonth(){return Number(this.parts().month)-1;}
     getDate(){return Number(this.parts().day);}
   }
   const api=new Function('Intl','Date',source.replace(/^export /gm,'')+"\nreturn {formatDate,formatLongDate,formatDateTime,intlLocale,localCalendarDate:typeof localCalendarDate==='function'?localCalendarDate:undefined};")(formatIntl,LocalDate);
   for(const loc of locales){
     const opts={weekday:'long',day:'2-digit',month:'long',year:'numeric'};
     const expected=new realIntl.DateTimeFormat(api.intlLocale(loc),{...opts,timeZone:'UTC'}).format(new Date('2027-03-10T00:00:00Z'));
     eq(zone+' '+loc+' civil 10 marzo',api.formatLongDate('2027-03-10',loc),expected);
   }
   eq(zone+' date only preserves day',api.formatDate('2027-03-10','en',{year:'numeric',month:'2-digit',day:'2-digit'}),'03/10/2027');
   eq(zone+' timestamp remains local',api.formatDateTime(instant,'en'),new realIntl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(instant));
   eq(zone+' invalid civil date',api.formatDate('2027-02-30','en'),'—');
   const expr=page.match(/const \[fechaFiltro, setFechaFiltro\] = useState\((.+)\);/)?.[1];if(!expr)throw Error('Agenda initializer missing');
   const init=new Function('Date','localCalendarDate',`return (${expr})`)(LocalDate,api.localCalendarDate);
   const actual=typeof init==='function'?init():init;
   const parts=Object.fromEntries(new realIntl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant).map(x=>[x.type,x.value]));
   eq(zone+' agenda today uses local day',actual,`${parts.year}-${parts.month}-${parts.day}`);
 }
 return results;
};
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const results=runTests(read('src/i18n/format.js'),read('src/pages/Agenda.jsx'));
for(const t of results)console.log(`${t.pass?'PASS':'FAIL'} ${t.name}`);
console.log(`${results.filter(t=>t.pass).length}/${results.length} checks PASS`);
if(results.some(t=>!t.pass))process.exitCode=1;
