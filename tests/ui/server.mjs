// Il server vero (supabase/functions/api/main.ts) con un database finto in memoria: per provare chi può fare cosa e che cosa resta
// scritto, senza rete e senza dati di nessuno. Uso: const {T,chiama}=await avvia(); T.members=[…]; await chiama(utente,'azione',{…}).
import {build} from 'esbuild';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const API=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../supabase/functions/api/main.ts');
const MAX=1000; // come il database vero: al massimo 1000 righe per lettura
const CHIAVI={leave_balances:['member_id','year'],contracts:['member_id'],assignments:['member_id','day']};
const BASE={leaves:{status:'pending',days:0,hours:null,note:null}}; // valori predefiniti delle colonne, come nel database vero
const T={};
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
globalThis.__finto=()=>({from:t=>new Lettura(t),rpc:async()=>({data:true,error:null}),auth:{getUser:async id=>({data:{user:id?{id}:null},error:null})}});
export async function avvia(oggi='2026-12-22T10:00:00Z'){
  const ora=Date.parse(oggi),Vera=Date;globalThis.Date=class extends Vera{constructor(...a){super(...(a.length?a:[ora]))}static now(){return ora}};
  let porta;globalThis.Deno={env:{get:k=>/^SUPABASE_/.test(k)?'finto':undefined},serve:f=>{porta=f}};
  const b=await build({entryPoints:[API],bundle:true,write:false,format:'esm',platform:'neutral',logLevel:'error',plugins:[{name:'finto',setup(x){
    x.onResolve({filter:/^npm:@supabase/},()=>({path:'db',namespace:'finto'}));x.onLoad({filter:/.*/,namespace:'finto'},()=>({contents:'export const createClient=()=>globalThis.__finto()'}));
    x.onResolve({filter:/^npm:/},a=>({path:a.path,external:true}))}}]});
  await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
  const chiama=async(chi,action,p={})=>{const r=await porta(new Request('http://finto/api',{method:'POST',headers:{Authorization:'Bearer '+chi},body:JSON.stringify({action,...p})}));return{stato:r.status,...await r.json()}};
  return{T,chiama};
}
