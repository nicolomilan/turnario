// Controllo leggibilità: per ogni testo visibile calcola il contrasto con lo sfondo reale (chiaro e scuro)
import {boot} from '../ui/h.mjs';
import {chromium,devices} from 'playwright';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const role=process.argv[2]||'manager',scheme=process.argv[3]||'dark',SHOT=process.env.SHOT;
const B=await boot({role});const T=B.T;T.export_templates=[];
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const stub=`window.supabase={createClient:()=>{const T=window.__T;const q=t=>{const o={f:[],s:false};const ch=new Proxy(o,{get(x,k){if(k==='then')return(res,rej)=>{let rows=(T[t]||[]).filter(r=>x.f.every(([a,b])=>r[a]===undefined||r[a]===b));return Promise.resolve({data:x.s?rows[0]:rows,error:null}).then(res,rej)};if(k==='single'||k==='maybeSingle')return()=>{x.s=true;return ch};if(k==='eq')return(a,b)=>{if(typeof b!=='object')x.f.push([a,b]);return ch};return()=>ch}});return ch};
 const S={user:{id:'u1'},access_token:'t'};return{rpc:async()=>({data:null,error:null}),auth:{getSession:async()=>({data:{session:S}}),onAuthStateChange:cb=>{setTimeout(()=>cb('SIGNED_IN',S),0);return{data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},from:q,channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){}}}}`;
const br=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined),args:['--no-sandbox']});
const ctx=await br.newContext({...devices['iPhone 13'],colorScheme:scheme});const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.addInitScript(t=>{window.__T=t;['emp','lead','dir'].forEach(k=>localStorage.setItem('turnario:tour:'+k,'1'));window.__COLLAUDO=true;window.print=()=>{};window.open=()=>null},T);
await page.route('**/*',async r=>{const u=r.request().url();
 if(u.startsWith('http://app.test/'))return r.fulfill({contentType:'text/html',body:html});
 if(u.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:stub});
 if(u.includes('xlsx'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(ROOT,'node_modules/xlsx/dist/xlsx.full.min.js'),'utf8')});
 if(u.includes('functions/v1/')){const res=await B.w.fetch(u,{body:r.request().postData()||'{}'});return r.fulfill({contentType:'application/json',body:JSON.stringify(await res.json())})}
 return r.fulfill({contentType:'text/javascript',body:''})});
await page.goto('http://app.test/');await page.waitForFunction(()=>typeof D!=='undefined'&&D&&D.me,null,{timeout:20000});
const CHECK=()=>{const parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
  const lum=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const mix=(top,bot)=>({r:top.r*top.a+bot.r*(1-top.a),g:top.g*top.a+bot.g*(1-top.a),b:top.b*top.a+bot.b*(1-top.a),a:1});
  const pageBg=matchMedia('(prefers-color-scheme: dark)').matches?{r:6,g:7,b:10,a:1}:{r:242,g:242,b:247,a:1};
  const bgOf=el=>{const layers=[];let e=el;let op=1;while(e&&e.nodeType===1){const cs=getComputedStyle(e);op*=Number(cs.opacity);if(cs.backgroundImage.includes('gradient'))return null;const c=parse(cs.backgroundColor);if(c&&c.a>0){layers.push(c);if(c.a>=.99)break}e=e.parentElement}
    let col=pageBg;for(let i=layers.length-1;i>=0;i--)col=mix(layers[i],col);return{col,op}};
  const out=[];const seen=new Set();
  for(const el of document.querySelectorAll('#app *, #modal *, #toast *, .asbox *, body > div *')){
    if(!el.childNodes.length||![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1))continue;
    const r=el.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight*3)continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')continue;
    if(el.closest('button:disabled,[disabled],.past,.ghosted'))continue;
    const fg=parse(cs.color);if(!fg)continue;const bo=bgOf(el);if(!bo)continue;const {col:bg,op}=bo;const f2=mix({...fg,a:fg.a*op},bg);
    const L1=lum(f2),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
    const big=parseFloat(cs.fontSize)>=18||(parseFloat(cs.fontSize)>=14&&Number(cs.fontWeight)>=700);
    if(ratio<(big?3:4.5)*0.78){const txt=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').slice(0,40);const key=el.className+'|'+txt.slice(0,12);if(seen.has(key))continue;seen.add(key);
      out.push(`${ratio.toFixed(1)} ${el.tagName.toLowerCase()}.${String(el.className).slice(0,30)} «${txt}» (${el.closest('[class]')?.className?.slice?.(0,20)||''} < ${(el.parentElement?.closest('.card,.box,.vcard,.tile,section')||{}).className||''})`)}}
  return out};
const tabs=await page.evaluate(()=>navItems().map(x=>x.id));const report={};const add=(k,v)=>{(report[k]||=[]).push(...v)};
const SKIP=['logout','hardlogout','print','printmonth','go','impchoose','impset','impexit','devhome','bizswitch','passkeyadd','pushon','pushoff','pushtest','codeprint','ofprint','ofdl'];
for(const t of tabs){await page.evaluate(id=>{closeModal();ui.tab=id;ui.preview=null;render();scrollTo(0,0)},t);await page.waitForTimeout(400);
 const wide=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2?document.documentElement.scrollWidth:0);if(wide)add('pagina '+t,['più larga dello schermo: '+wide+'px']);
 const acts=await page.evaluate(sk=>[...document.querySelectorAll('#app main [data-act]')].filter(b=>b.offsetParent&&!b.disabled&&!sk.includes(b.dataset.act)).map(b=>[b.dataset.act,b.dataset.v??null]).filter((x,i,a)=>a.findIndex(y=>y[0]===x[0])===i).slice(0,25),SKIP);
 for(const [act,v] of acts){await page.evaluate(id=>{closeModal();ui.tab=id;ui.preview=null;render()},t);await page.waitForTimeout(150);
  const el=page.locator(v==null?`#app main [data-act="${act}"]`:`#app main [data-act="${act}"][data-v="${String(v).replace(/"/g,'\\"')}"]`).first();if(!(await el.isVisible().catch(()=>false)))continue;
  await el.evaluate(b=>b.scrollIntoView({block:'center'})).catch(()=>{});
  const e0=errs.length;await el.click({timeout:2500}).catch(e=>add(`${t} › ${act}`,['non premibile: '+(e.message.match(/<[^>]+> (from <[^>]+> subtree )?intercepts/)||[e.message.split('\n')[0]])[0].slice(0,90)]));await page.waitForTimeout(700);
  if(errs.length>e0)add(`${t} › ${act}`,errs.slice(e0).map(x=>'JS: '+x.slice(0,120)));
  const r=await page.evaluate(CHECK);const mod=r.filter(x=>!/\(muted < card\)/.test(x));if(mod.length)add(`${t} › ${act}`,mod);
  const txt=await page.evaluate(()=>(document.getElementById('modal').innerText||'')+' '+document.querySelector('#app main').innerText);const m=txt.match(/Qualcosa non è partito|undefined|NaN|\[object Object\]/);if(m)add(`${t} › ${act}`,['testo strano: '+txt.slice(Math.max(0,m.index-30),m.index+30).replace(/\s+/g,' ')]);
  const w2=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2?document.documentElement.scrollWidth:0);if(w2)add(`${t} › ${act}`,['più larga dello schermo: '+w2+'px'])}}
const seen=new Set();console.log(`== ${role} ${scheme}`);for(const [k,v] of Object.entries(report)){const vv=[...new Set(v)].filter(x=>{const key=x.replace(/^[\d.]+ /,'');if(seen.has(key))return false;seen.add(key);return true});if(!vv.length)continue;console.log(k);vv.slice(0,8).forEach(x=>console.log('   '+x))}
await br.close();process.exit(0)