// Il server vero (supabase/functions/api/main.ts) con un database finto in memoria: per provare chi può fare cosa e che cosa resta
// scritto, senza rete e senza dati di nessuno. Uso: const {T,chiama,EMAIL,PUSH}=await avvia(); T.members=[…]; await chiama(utente,'azione',{…}).
// EMAIL e PUSH raccolgono quello che partirebbe davvero: {a,oggetto,testo} e {a,testo} (a = indirizzo della persona o del telefono).
import {build} from 'esbuild';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const FUNZIONI=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../supabase/functions');
const MAX=1000; // come il database vero: al massimo 1000 righe per lettura
// chiavi primarie delle tabelle vere che non sono "id": senza, un upsert riscriverebbe la prima riga che trova
const CHIAVI=Object.fromEntries(Object.entries({'member_id':'access_codes calendar_tokens chat_prefs contracts notify_prefs pref_control','member_id,day':'assignments availability call_confirms cell_locks loans punches',
  'business_id,month':'attendance_reports months','department_id,month':'draft_shares publications','member_id,year':'leave_balances','business_id,day':'occupancy','member_id,snapshot_id':'acknowledgements','announcement_id,member_id':'announcement_reads',
  'member_id,thread_id':'chat_reads','course_id,member_id':'course_people','poll_id,member_id':'holiday_votes','meeting_id,member_id':'meeting_guests','member_id,department_id':'member_teams','member_id,side':'pref_profiles','business_id,alias':'punch_aliases',
  'business_id,key':'alert_log','key':'platform_settings','name':'app_secrets','endpoint':'dev_push push_subs','key,window_start':'rate_limits','user_id':'platform_admins'}).flatMap(([k,t])=>t.split(' ').map(x=>[x,k.split(',')])));
const BASE={leaves:{status:'pending',days:0,hours:null,note:null,cut:null,cut_n:0},board_posts:{status:'open'},offers:{status:'pending'},holiday_polls:{status:'open'},members:{active:true}}; // valori predefiniti delle colonne, come nel database vero
const T={},EMAIL=[],PUSH=[];
const righe=t=>T[t]||=[];
class Lettura{
  constructor(t){this.t=t;this.f=[];this.o=[];this.op='select'}
  select(){if(this.op!=='select')this.torna=true;return this}
  insert(v){this.op='insert';this.v=v;return this}
  upsert(v,o){this.op='upsert';this.v=v;this.k=o&&o.onConflict?o.onConflict.split(','):CHIAVI[this.t]||['id'];return this}
  update(v){this.op='update';this.v=v;return this}
  delete(){this.op='delete';return this}
  eq(k,v){this.f.push(r=>r[k]===v);return this} neq(k,v){this.f.push(r=>r[k]!==v);return this}
  in(k,a){this.f.push(r=>a.includes(r[k]));return this} is(k,v){this.f.push(r=>(r[k]??null)===v);return this}
  gte(k,v){this.f.push(r=>r[k]!=null&&r[k]>=v);return this} lte(k,v){this.f.push(r=>r[k]!=null&&r[k]<=v);return this}
  not(k,op,v){this.f.push(r=>(r[k]??null)!==v);return this}
  or(x){const p=x.split(',').map(c=>c.split('.'));this.f.push(r=>p.some(([k,...o])=>o[0]==='not'?r[k]!=null:o[0]==='is'?r[k]==null:String(r[k])===o[1]));return this}
  gt(k,v){this.f.push(r=>r[k]!=null&&r[k]>v);return this} lt(k,v){this.f.push(r=>r[k]!=null&&r[k]<v);return this}
  order(k,o){this.o.push([k,!(o&&o.ascending===false)]);return this}
  limit(n){this.n=n;return this} range(a,b){this.da=a;this.n=b-a+1;return this}
  single(){this.una=true;return this} maybeSingle(){this.una=true;this.forse=true;return this}
  then(si,no){return Promise.resolve().then(()=>this.fai()).then(si,no)}
  fai(){const R=righe(this.t),va=r=>this.f.every(x=>x(r)),L=[].concat(this.v||[]);let out;
    if(this.op==='insert')R.push(...(out=L.map(v=>({id:crypto.randomUUID(),created_at:new Date().toISOString(),...BASE[this.t],...v}))));
    else if(this.op==='upsert')out=L.map(v=>{const i=R.findIndex(r=>this.k.every(k=>r[k]===v[k]));if(i>=0)return R[i]={...R[i],...v};R.push({...v});return v});
    else if(this.op==='update')out=R.filter(va).map(r=>Object.assign(r,this.v));
    else if(this.op==='delete'){out=R.filter(va);T[this.t]=R.filter(r=>!va(r))}
    else{out=R.filter(va);for(const[k,su]of[...this.o].reverse())out.sort((a,b)=>(a[k]===b[k]?0:a[k]<b[k]?-1:1)*(su?1:-1));
      out=out.slice(this.da||0,(this.da||0)+Math.min(this.n??MAX,MAX))}
    out=structuredClone(out);
    if(!this.una)return{data:out,error:null};
    return out.length===1||(this.forse&&!out.length)?{data:out[0]||null,error:null}:{data:null,error:{message:'attesa una riga, trovate '+out.length}}}
}
// le stesse regole di lettura del database vero, per la pagina: ferie e permessi li legge solo la persona, chi le prepara i turni e la
// direzione; una bozza la vede solo chi la prepara
const guida=(chi,dep)=>{const m=righe('members').find(x=>x.user_id===chi),d=righe('departments').find(x=>x.id===dep);return!!m&&(m.role==='manager'||(!!d&&[d.scheduler_id,d.deputy_id].includes(m.id)))};
const reparto=id=>(righe('members').find(m=>m.id===id)||{}).department_id;
const vede={leaves:(chi,r)=>r.member_id===chi||guida(chi,reparto(r.member_id)),notifications:(chi,r)=>r.member_id===chi,
  assignments:(chi,r)=>guida(chi,reparto(r.member_id))||righe('publications').some(p=>p.department_id===reparto(r.member_id)&&p.month.slice(0,7)===r.day.slice(0,7))};
export const leggi=(chi,t)=>{const q=new Lettura(t);if(vede[t])q.f.push(r=>vede[t](chi,r));return q};
export const assenti=(chi,a,z)=>righe('leaves').filter(l=>l.status==='approved'&&!l.time_from&&l.date_from<=z&&l.date_to>=a&&reparto(l.member_id)===reparto(chi)&&l.member_id!==chi).map(({id,member_id,date_from,date_to})=>({id,member_id,date_from,date_to}));
globalThis.__finto=()=>({from:t=>new Lettura(t),rpc:async()=>({data:true,error:null}),auth:{admin:{createUser:async u=>({data:{user:{id:'nuovo-'+u.email}},error:null}),updateUserById:async()=>({data:{},error:null}),getUserById:async()=>({data:{user:{}},error:null})},getUser:async id=>({data:{user:id?{id}:null},error:null})}});
// file='calendar/index.ts' avvia il calendario del telefono: lì si usa scarica('?t=…') → {stato,testo}
export async function avvia(oggi='2026-12-22T10:00:00Z',file='api/main.ts'){
  const ora=Date.parse(oggi),Vera=Date;globalThis.Date=class extends Vera{constructor(...a){super(...(a.length?a:[ora]))}static now(){return ora}};
  const CHIAVE={RESEND_API_KEY:'finta',APP_URL:'https://hotel.test/turnario/'};
  let porta;globalThis.Deno={env:{get:k=>/^SUPABASE_/.test(k)?'finto':CHIAVE[k]},serve:f=>{porta=f}};
  globalThis.__push=PUSH;globalThis.fetch=async(u,o)=>{if(!String(u).startsWith('https://api.resend.com/'))throw new Error('la prova non esce in rete: '+u);const b=JSON.parse(o.body);EMAIL.push({a:b.to[0],oggetto:b.subject,testo:b.text});return{ok:true,status:200,text:async()=>''}};
  const b=await build({entryPoints:[path.join(FUNZIONI,file)],bundle:true,write:false,format:'esm',platform:'neutral',logLevel:'error',plugins:[{name:'finto',setup(x){
    x.onResolve({filter:/^npm:@supabase/},()=>({path:'db',namespace:'finto'}));x.onLoad({filter:/.*/,namespace:'finto'},()=>({contents:'export const createClient=()=>globalThis.__finto()'}));
    x.onResolve({filter:/^npm:web-push/},()=>({path:'push',namespace:'push'}));x.onLoad({filter:/.*/,namespace:'push'},()=>({contents:'export default {setVapidDetails(){},async sendNotification(s,p){globalThis.__push.push({a:s.endpoint,testo:JSON.parse(p).body})}}'}));
    x.onResolve({filter:/^npm:/},a=>({path:a.path,external:true}))}}]});
  await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
  const chiama=async(chi,action,p={})=>{const r=await porta(new Request('http://finto/api',{method:'POST',headers:{Authorization:'Bearer '+chi},body:JSON.stringify({action,...p})}));return{stato:r.status,...await r.json()}};
  const scarica=async u=>{const r=await porta(new Request('http://finto/calendar'+u));return{stato:r.status,testo:await r.text()}};
  return{T,chiama,scarica,EMAIL,PUSH};
}
