// L'app vera in un browser vero, con il server vero e un database finto in memoria. Uso: node finto-sito.mjs <cartella app> <porta> [piano]
// Pagina: http://localhost:<porta>/turnario/?chi=<persona>[&lang=de]   Tutto inventato: niente rete, niente dati di nessuno.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const ROOT=path.resolve(process.argv[2]),PORTA=+process.argv[3]||8790,PIANO=process.argv[4]||'completo';
const m=await import(pathToFileURL(ROOT+'/tests/ui/server.mjs').href),srv=await m.avvia(new Date().toISOString()),{T,chiama}=srv;
const B='hotel',oggi=new Date(Date.now()),iso=d=>d.toISOString().slice(0,10),mese=k=>{const d=new Date(Date.UTC(oggi.getUTCFullYear(),oggi.getUTCMonth()+k,1));return iso(d).slice(0,7)};
const REP={fo:['Front Office','elena',[['elena','Elena'],['marco','Marco'],['giulia','Giulia'],['pietro','Pietro'],['sara','Sara'],['luca','Luca'],['davide','Davide']]],sala:['Sala','bruno',[['bruno','Bruno'],['anna','Anna'],['nina','Nina'],['omar','Omar'],['clara','Clara'],['ivan','Ivan']]]};
T.businesses=[{id:B,name:'Hotel Riviera',plan:PIANO,kind:'hotel',rules:{totalRooms:80,minRest:11,maxConsec:5,maxConsecEx:6,restPerWeek:+(process.env.RIPOSI||2),restAfterNight:2,restBlock:2,freeWeekends:1,sendTo:3,noSingleDays:true,privacy:{referente:'giorgia',accepted:{version:'2026-12-12',by:'giorgia',name:'Giorgia',at:iso(oggi)}}},created_at:iso(oggi)+'T00:00:00Z'}];
T.departments=Object.entries(REP).map(([id,[name,capo]],i)=>({id,business_id:B,name,position:i,scheduler_id:capo,deputy_id:null}));
const pers=(id,name,role,dep,job)=>({id,user_id:id,business_id:B,department_id:dep,name,email:'',role,active:true,skills:[],job,lang:'it',languages:[],created_at:'2026-01-10T09:00:00+00:00'});
T.members=[pers('giorgia','Giorgia','manager',null,'Direttrice'),...Object.entries(REP).flatMap(([d,[n,c,L]])=>L.map(([id,nm])=>pers(id,nm,'employee',d,d==='fo'?(id===c?'Capo ricevimento':'Receptionist'):(id===c?'Maître':'Cameriere'))))];
const S=(d,code,name,a,z,need,color,o={})=>({id:d+code,business_id:B,department_id:d,code,name,start_time:a,end_time:z,start2:null,end2:null,break_min:30,need,position:0,color,is_course:false,...o});
T.shift_types=[S('fo','M','Mattina','07:00','15:30',2,'#D97706'),S('fo','P','Pomeriggio','15:00','23:30',1,'#2563EB'),S('fo','N','Notte','23:00','07:30',1,'#4C1D95'),S('sala','M','Mattina','06:30','15:00',2,'#D97706'),S('sala','S','Sera','15:30','24:00'.replace('24','00'),2,'#7C3AED')];
T.months=[{business_id:B,month:mese(0)+'-01'},{business_id:B,month:mese(1)+'-01'}];
// turni veri, fatti dal generatore dell'app: questo mese e il prossimo pubblicati per il Front Office
for(const k of[0,1])for(const d of['fo','sala']){const g=await chiama(REP[d][1],'generate',{month:mese(k),department_id:d});if(!g.ok){console.log('generate',g);continue}
  const v=g.variants[0];for(const[id,i,c,sk]of v.rows)(T.assignments||=[]).push({business_id:B,member_id:id,day:mese(k)+'-'+String(i+1).padStart(2,'0'),code:c,skill:sk,custom_start:null,custom_end:null,custom_start2:null,custom_end2:null,custom_break:null});
  (T.publications||=[]).push({business_id:B,department_id:d,month:mese(k)+'-01',published_at:iso(oggi)+'T08:00:00Z'})}
const SHIM=`<script>window.__COLLAUDO=1;(()=>{const u=new URLSearchParams(location.search);const chi=u.get('chi')||sessionStorage.getItem('chi')||'giorgia';sessionStorage.setItem('chi',chi);const f0=window.fetch.bind(window),manda=(p,b)=>f0(p,{method:'POST',body:JSON.stringify(b)}).then(r=>r.json());
['emp','lead','dir'].forEach(k=>localStorage.setItem('turnario:tour:'+k,'1'));
const cat=t=>{const c=[],p=new Proxy({},{get:(_,k)=>k==='then'?(a,b)=>manda('/__db',{chi,t,c}).then(a,b):(...x)=>{c.push([k,x]);return p}});return p},S={user:{id:chi,email:'x'},access_token:chi};
window.supabase={createClient:()=>({from:cat,rpc:(n,p)=>manda('/__rpc',{chi,n,p}),auth:{getSession:async()=>({data:{session:S}}),onAuthStateChange(cb){setTimeout(()=>cb('SIGNED_IN',S),0);return{data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){}})};
window.fetch=(q,o)=>/functions\\/v1\\/api/.test(String(q))?f0('/__api',{method:'POST',headers:{'x-chi':chi},body:o.body}):f0(q,o)})()</script>`;
const TIPI={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x'),dai=(s,b,t='application/json')=>{r.writeHead(s,{'content-type':t,'cache-control':'no-store'});r.end(b)};
  try{if(q.method==='POST'){let b='';for await(const x of q)b+=x;b=JSON.parse(b||'{}');
    if(u.pathname==='/__db'){let L=m.leggi(b.chi,b.t);for(const[k,a]of b.c)L=L[k](...a);return dai(200,JSON.stringify(await L))}
    if(u.pathname==='/__rpc')return dai(200,JSON.stringify({data:b.n==='team_absences'?m.assenti(b.chi,b.p.a,b.p.z):null,error:null}));
    if(u.pathname==='/__T'){for(const[k,v]of Object.entries(b))T[k]=v;return dai(200,'{}')}
    if(u.pathname==='/__api'){const x=await chiama(q.headers['x-chi'],b.action,b);if(x.stato!==200)console.log(q.headers['x-chi'],b.action,x.stato,String(x.error).slice(0,120));return dai(x.stato,JSON.stringify(x))}}
    if(u.pathname==='/__T')return dai(200,JSON.stringify(T));if(u.pathname==='/__chiudi'){dai(200,'{}');return process.exit(0)}
    const f=u.pathname.replace(/^\/turnario\//,'')||'index.html';if(f==='sw.js'||f.includes('..'))return dai(404,'');
    const p=path.join(ROOT,f);if(!fs.existsSync(p)||fs.statSync(p).isDirectory())return dai(404,'');let c=fs.readFileSync(p);
    if(f==='index.html')c=c.toString().replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/,()=>SHIM);dai(200,c,TIPI[f.split('.').pop()]||'application/octet-stream')}
  catch(e){console.log('ERRORE',q.url,e.message);dai(500,JSON.stringify({error:e.message}))}}).listen(PORTA,()=>console.log('pronto su '+PORTA+', '+(T.assignments||[]).length+' turni'));
