// v153 (correzioni del Vigilante): ferie in attesa in "Richieste" e un solo conteggio, "chiedi a un collega" che segue Dal/Al,
// turni di prova dell'hotel nuovo un team alla volta, persona senza email, gestionale per la direzione e per chi prepara i turni, ferie dell'anno prossimo, testi e inglese
import {boot} from './h.mjs';
// "oggi" nella finestra parte sempre dal 19/12/2026 (giorno in cui è stato scritto il test): i giorni futuri del mese di prova,
// i mesi dei turni di prova (dicembre e gennaio) e le ferie dell'anno prossimo non dipendono dal giorno in cui gira.
const NOW='2026-12-19T10:00:00';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const change=(w,id,v)=>{const el=w.document.getElementById(id);el.value=String(v);el.dispatchEvent(new w.Event('change',{bubbles:true}))};

// 1) responsabile di team: ferie in attesa dentro "Da gestire", contate nel numero in basso e in Home (senza le notifiche)
{const {w,click,errs,calls}=await boot({role:'fom',published:true,now:NOW});const D=w.document;await wait(300);
  const ov=calls.filter(c=>c.action==='leaves_overview').map(c=>c.year);
  ok('chi approva: ferie in attesa di quest\'anno e del prossimo',new Set(ov).size===2,JSON.stringify(ov));
  w.eval("ui.tab='richieste';render()");await wait(150);
  const t=D.querySelector('#app main').textContent;
  ok('Richieste → "Ferie e permessi da approvare" con la richiesta',/Ferie e permessi da approvare/.test(t)&&/Persona 3/.test(t),t.slice(0,300));
  ok('ci sono "Approva" e "No"',!!D.querySelector('#app [data-act="lvok"][data-v="l2"]')&&!!D.querySelector('#app [data-act="lvno"][data-v="l2"]'));
  const cr=D.querySelector('#app main .crumb');ok('il sopratitolo non ripete "Da gestire"',!cr||!/Da gestire/i.test(cr.textContent),cr&&cr.textContent);
  const n=w.eval('reqQueue().n');ok('numero su "Richieste" = conteggio unico (ferie comprese)',n===w.eval('badge()')&&n>=1,'n='+n);
  w.eval("D.notifs=[{id:'x',text:'prova',read:false,created_at:new Date().toISOString()},{id:'y',text:'prova 2',read:false,created_at:new Date().toISOString()}];render()");
  ok('le notifiche non lette non entrano nel numero',w.eval('badge()')===n,String(w.eval('badge()')));
  const nb=(D.querySelector('nav.bottom [data-v="richieste"] .badge')||{}).textContent;ok('pulsante "Richieste" in basso con lo stesso numero',nb===String(n),nb);
  const bell=(D.querySelector('.bell .badge')||{}).textContent;ok('la campanella ha il suo numero (2 non lette)',bell==='2',bell);
  w.eval("ui.tab='dashboard';render()");await wait(100);
  const tile=[...D.querySelectorAll('#app .tile')].find(x=>/Richieste in coda/.test(x.textContent));
  ok('tessera Home con lo stesso numero',!!tile&&tile.querySelector('.big').textContent===String(n),tile&&tile.textContent);
  w.eval("ui.tab='richieste';render()");await wait(100);const before=calls.filter(c=>c.action==='leaves_overview').length;
  await click('lvok','l2');await wait(400);
  ok('"Approva" da Richieste manda decide_leave',calls.some(c=>c.action==='decide_leave'&&c.id==='l2'&&c.approve===true));
  ok('dopo la decisione l\'elenco si ricarica',calls.filter(c=>c.action==='leaves_overview').length>before);
  // Ferie: richieste in attesa di un altro anno → avviso e pulsante per aprirlo (il finto server qui risponde per anno)
  w.eval("const _o=api;api=async(a,p)=>{const r=await _o(a,p);if(a!=='leaves_overview')return r;return p.year===2026?{...r,year:2026,pending:[],mine:[]}:{...r,year:p.year}};lvpStale();lvpLoad()");await wait(200);
  w.eval("ui.tab='ferie';ui.lvYear=2026;ui.lv=null;render()");await wait(300);
  const ft=D.querySelector('#app main').textContent;
  ok('Ferie 2026 dice che ci sono richieste in attesa nel 2027',/in attesa anche nel 2027/.test(ft)&&!!D.querySelector('#app [data-act="lvyear"][data-v="2027"]'),ft.slice(0,200));
  ok('nessun errore (responsabile di team)',!errs.length,errs.join(' | '));
}

// 1b) direzione in un hotel con i capi reparto: decide tutto anche lei, e la vecchia scelta "ogni capo il suo reparto" non conta più
// Value: protects=la direzione vede e decide le ferie di tutti anche dove c'è un capo, e "Approva tutte" non decide i permessi di poche ore, dove serve una scelta;
//   fails_when=un reparto con il capo torna chiuso alla direzione, o "Approva tutte" prende anche un permesso a ore; why_new=le altre prove non hanno capi reparto; seam=finto server; no_claim=il server vero è in t81 e t98
{const {w,click,errs,calls}=await boot({role:'manager',published:true,now:NOW});const D=w.document;await wait(300);
  // la scelta di prima può essere ancora scritta nelle regole dell'hotel: non cambia più niente
  w.eval(`D.business.rules={...D.business.rules,dirEditsAll:false};D.departments[0].scheduler_id='m2';window.__ore=false;
   window.__ko=false;const _o=api;api=async(a,p)=>{if(a!=='leaves_overview')return _o(a,p);window.__n=(window.__n||0)+1;if(window.__ko)throw new Error('rete');
    const P=(id,member_id)=>({id,member_id,kind:'ferie',status:'pending',date_from:'2026-12-28',date_to:'2026-12-29',days:2,name:'Persona '+member_id,left:9,afterYearEnd:9,unit:'giorni',created_at:'2026-12-18T10:00:00Z'});
    return{year:p.year,canDecide:true,mine:[],people:[{id:'m2',name:'Persona m2',department_id:'d1'},{id:'m3',name:'Persona m3',department_id:'d1'}],pending:p.year===2026?[P('capo','m2'),P('altro','m3'),...(window.__ore?[{...P('ore','m3'),kind:'permesso',date_from:'2026-12-22',date_to:'2026-12-22',time_from:'07:00',time_to:'09:00',back:true,days:0,hours:2,unit:'ore',permit:{made:true,hours:2,shifts:[{day:'2026-12-22',on:'2026-12-22',code:'M',name:'Mattina',before:'07:00–15:00',after:'09:00–15:00'}],noBack:null}}]:[])]:[]}};
   ui.lvp=null;ui.tab='richieste';render();lvpLoad()`);await wait(200);
  const txt=()=>D.querySelector('#app main').textContent.replace(/\s+/g,' ');
  ok('la direzione vede e può decidere sia la richiesta del capo reparto sia quella del suo team',!!D.querySelector('#app [data-act="lvok"][data-v="capo"]')&&!!D.querySelector('#app [data-act="lvok"][data-v="altro"]')&&w.eval('reqQueue().lv.length')===2,txt().slice(0,300));
  // la stessa regola nella pagina Ferie e permessi, e in "Approva tutte" che raccoglie i suoi pulsanti
  const ferie=async()=>{w.eval("ui.lv=null;ui.lvYear=2026;ui.tab='ferie';render()");await wait(200);return{si:[...D.querySelectorAll('#app [data-act="lvok"]')].map(b=>b.dataset.v).join(),no:[...D.querySelectorAll('#app [data-act="lvno"]')].map(b=>b.dataset.v).join(),tutte:/Approva tutte/.test(txt()),chi:(txt().match(/La decide il capo reparto\./g)||[]).length}};
  {const f=await ferie();ok('Ferie e permessi: pulsanti su tutte e due, con "Approva tutte"',f.si==='capo,altro'&&f.no==='capo,altro'&&f.tutte&&f.chi===0,f)}
  // un permesso di poche ore si decide aprendolo (turno più corto o giorno libero?): non ha "Approva" a un tocco e "Approva tutte" lo lascia stare
  w.eval("window.__ore=true;lvpStale();lvpLoad()");await wait(200);
  {const f=await ferie();ok('un permesso di poche ore si apre per scegliere, non si approva con un tocco',f.si==='capo,altro'&&!!D.querySelector('#app [data-act="permok"][data-v="ore"]'),[f,txt().slice(0,400)]);
   const prima=calls.length;await click('bulk','lvok');await click('mok');await wait(400);
   const dec=calls.slice(prima).filter(c=>c.action==='decide_leave').map(c=>c.id);ok('"Approva tutte" decide le due ferie e non il permesso di poche ore',dec.join()==='capo,altro',dec)}
  w.eval("window.__ore=false;closeModal();lvpStale();lvpLoad();ui.tab='richieste';render()");await wait(200);
  ok('in Da gestire il conto è lo stesso',w.eval('reqQueue().lv.length')===2,w.eval('JSON.stringify(ui.lvp)'));
  // lettura non riuscita: si dice, non "Niente da gestire"
  w.eval("window.__ko=true;ui.lvp=null;render();lvpLoad()");await wait(200);
  ok('errore di caricamento: si dice e c\'è "Riprova", niente "Niente da gestire"',/Non riesco a caricare le ferie in attesa\. Riprova/.test(txt())&&!/Niente da gestire/.test(txt()),txt().slice(0,300));
  w.eval("D.offers=[{id:'o1',to_member:D.me.id,status:'pending',day:todayStr(),created_at:new Date().toISOString()}];ui.tab='dashboard';render()");await wait(80);
  ok('… e la tessera in Home dice "non caricate", non "0 ferie e permessi da approvare"',/Ferie in attesa: non caricate/.test(txt())&&!/0 ferie e permessi da approvare/.test(txt()),txt().slice(0,400));w.eval('D.offers=[]');
  w.eval("window.__ko=false;ui.tab='richieste';render()");await click('lvpretry');await wait(200);
  ok('"Riprova" le carica',w.eval('reqQueue().lv.length')===2&&!/Non riesco a caricare/.test(txt()),txt().slice(0,300));
  ok('nessun errore (direzione, hotel con i capi reparto)',!errs.length,errs.join(' | '));
}

// 2) dipendente: nessuna chiamata in più; "chiedi a un collega" segue subito Dal/Al; ferie dell'anno prossimo; settimana con il mese; inglese
{const {w,click,errs,calls}=await boot({role:'emp',published:true,now:NOW});const D=w.document;await wait(300);
  ok('chi non approva: nessuna chiamata per le ferie in attesa all\'avvio',!calls.some(c=>c.action==='leaves_overview'));
  const days=w.eval("(()=>{const s=seqOf(D.me.id),t=todayStr();return [...s.keys()].filter(d=>dateOf(d)>=t).map(d=>[d,s[d]])})()");
  const work=days.filter(x=>x[1]!=='R').map(x=>x[0]),rest=days.filter(x=>x[1]==='R').map(x=>x[0]);
  ok('ci sono giorni di lavoro e di riposo futuri',work.length>=2&&rest.length>=1,JSON.stringify(days));
  w.eval("ui.tab='richiedi';ui.draft=null;render()");await wait(100);
  const d2=work[work.length-1];change(w,'f-from',d2);await wait(80);
  const box=()=>D.getElementById('dirbox');
  ok('cambiando "Dal" il riquadro parla del giorno scelto',box()&&box().textContent.includes(w.eval(`fmt(${d2})`))&&w.eval('ui.draft.to')===d2,box()&&box().textContent.slice(0,160));
  const opts=[...D.querySelectorAll('#f-dir option')],busy=opts.filter(o=>/lavora quel giorno/.test(o.textContent));
  ok('chi lavora quel giorno non si può scegliere',busy.length>0&&busy.every(o=>o.disabled),busy.map(o=>o.textContent+':'+o.disabled).join(', '));
  const btn=()=>D.querySelector('#dirbox [data-act="direct"]');
  ok('pulsante attivo se c\'è un collega libero',opts.some(o=>!o.disabled)?!btn().disabled:btn().disabled);
  // Dal diverso da Al: messaggio chiaro e pulsante spento
  change(w,'f-from',work[0]);await wait(60);change(w,'f-to',d2);await wait(80);
  ok('"Dal" e "Al" diversi: messaggio fisso e pulsante spento',/un giorno alla volta: scegli lo stesso giorno/.test(box().textContent)&&btn().disabled,box().textContent.slice(0,200));
  // giorno di riposo: pulsante spento con il motivo
  change(w,'f-from',rest[0]);await wait(60);change(w,'f-to',rest[0]);await wait(80);
  ok('giorno di riposo: "Quel giorno sei già a riposo" e pulsante spento',/sei già a riposo/.test(box().textContent)&&btn().disabled,box().textContent.slice(0,200));
  D.getElementById('f-note').value='visita';change(w,'f-from',work[0]);await wait(80);
  ok('il motivo scritto resta dopo il cambio di giorno',D.getElementById('f-note').value==='visita',D.getElementById('f-note').value);
  // ferie: dopo l'invio si apre l'anno della richiesta (il finto server risponde con l'anno chiesto, come quello vero)
  w.eval("const _o=api;api=async(a,p)=>{const r=await _o(a,p);return a==='leaves_overview'?{...r,year:p.year}:r}");
  w.eval("ui.tab='ferie';ui.lvYear=2026;ui.lv=null;render()");await wait(250);
  D.getElementById('lv-from').value='2027-02-16';D.getElementById('lv-to').value='2027-02-17';await click('lvsend');await wait(300);
  ok('dopo "Invia" la pagina va sul 2027',calls.some(c=>c.action==='request_leave'&&c.from==='2027-02-16')&&w.eval('ui.lvYear')===2027,String(w.eval('ui.lvYear')));
  // anno non ancora cominciato: niente "ferie oggi" negativo, si vede "a fine anno"
  w.eval("ui.lvYear=2027;ui.lv={year:2027,canDecide:false,people:[{id:D.me.id,name:'Persona 1',entitled:26,carried:0,accrued:0,used:3,pending:2,left:-3,leftYearEnd:23,rolLeft:-8,contract:{kind:'full',weekly_hours:40,days_per_week:5},payslip:null}],pending:[],mine:[]};render()");await wait(80);
  const fy=D.querySelector('#app main .bal');
  ok('2027: si vede "a fine anno" 23 e non "ferie oggi" −3',fy&&/23a fine anno/.test(fy.textContent)&&!/ferie oggi/.test(fy.textContent)&&!/-3/.test(fy.textContent),fy&&fy.textContent);
  // settimana con il mese
  w.eval("ui.tab='mese';render()");await wait(80);
  const wk=[...D.querySelectorAll('#app .wk')].map(x=>x.textContent);
  ok('"Settimana del 7 dic" (con il mese)',wk.length&&wk.every(x=>/^Settimana (del |dell')\d{1,2} dic$/.test(x)),wk.join(' | '));
  // inglese: frasi rimaste
  w.eval("D.me.lang='en'");await w.eval("caricaLingua('en')");
  const tr=s=>w.eval(`(()=>{const d=document.createElement('div');d.textContent=${JSON.stringify(s)};traduci(d);return d.textContent})()`);
  const cases=[['Sono pubblicati i turni di dicembre 2026.','The December 2026 shifts are published.'],['Settimana del 7 dic','Week of 7 Dec'],["Settimana dell'8 dic",'Week of 8 Dec'],
    ['Turni pubblicati, cambi, richieste e annunci ti arrivano subito.','Published shifts, swaps, requests and announcements reach you right away.'],['Attiva le notifiche','Turn on notifications'],
    ['Full time 40h/5gg · maturate 26 di 26 gg, usate 0','Full time 40h/5d · accrued 26 of 26 days, used 0'],['ferie oggi','leave today'],['Da solo/a in questo turno','Alone on this shift'],
    ['0/4 "non posso" nel mese, massimo 3 a settimana · 0 preferenze. Il responsabile le vede quando crea i turni. I turni escono entro il 25.','0/4 "I can\'t" days this month, at most 3 a week · 0 preferences. Your manager sees them when creating the shifts. Shifts are published by day 25.'],
    ['Le vedete solo tu e Persona 2','Only you and Persona 2 can see them'],['Tu: ciao','You: ciao'],['Persona 2 · in ferie','Persona 2 · on leave'],['✅ Turni ufficiali pubblicati','✅ Official shifts published'],
    ['Nessuna modifica dopo la pubblicazione.','No changes after publication.'],['Quel giorno sei già a riposo: scegli un giorno in cui lavori.',"You're already off that day: choose a day you work."],
    ['Vuoi mostrare la bozza di dicembre 2026 ai dipendenti di Front Office?','Show the December 2026 draft to the Front Office staff?']];
  const wrong=cases.filter(([a,b])=>tr(a)!==b).map(([a,b])=>`${a} → ${tr(a)} (atteso: ${b})`);
  ok('inglese: frasi rimaste tradotte',!wrong.length,wrong.join(' || '));
  w.eval("D.me.lang='it'");
  ok('nessun errore (dipendente)',!errs.length,errs.join(' | '));
}

// 3) direzione: bozza (testo nuovo), persona senza email, piano Gratis, gestionale; sviluppatore: turni di prova un team alla volta
{const {w,click,errs,calls}=await boot({role:'manager',published:false,now:NOW});const D=w.document;await wait(300);
  w.eval("ui.tab='turni';render()");await wait(100);w.eval('A.drask()');await wait(50);
  const M=D.getElementById('modal');
  ok('bozza: "Vuoi mostrare la bozza di dicembre 2026 ai dipendenti di Front Office?"',/Vuoi mostrare la bozza di dicembre 2026 ai dipendenti di Front Office\?/.test(M.textContent)&&/La vedranno con la scritta Bozza\./.test(M.textContent),M.textContent.slice(0,200));
  ok('pulsanti "Mostra la bozza" e "Non ora"',/Mostra la bozza/.test((M.querySelector('[data-act="mok"]')||{}).textContent||'')&&[...M.querySelectorAll('[data-act="mclose"]')].some(b=>b.textContent==='Non ora'));
  await click('mok');await wait(200);ok('"Mostra la bozza" fa la stessa cosa di prima (share_draft)',calls.some(c=>c.action==='share_draft'&&c.on===true));
  // persona senza email, casella non spuntata: messaggio chiaro (prima niente)
  w.eval("closeModal();ui.tab='staff';render()");await wait(100);
  D.getElementById('n-name').value='Prova Senza';D.getElementById('n-email').value='';const n0=calls.filter(c=>c.action==='add_member').length;
  await click('addemp');await wait(150);
  ok('senza email e senza spunta: "Scrivi l\'email oppure spunta "Senza email""',/oppure spunta "Senza email"/.test(D.getElementById('toast').textContent)&&calls.filter(c=>c.action==='add_member').length===n0,D.getElementById('toast').textContent);
  w.eval('ui.dev=true');await click('addemp');await wait(250);
  ok('sviluppatore senza email: persona di prova con messaggio',calls.filter(c=>c.action==='add_member').length===n0+1&&/Persona di prova aggiunta/.test(D.getElementById('toast').textContent),D.getElementById('toast').textContent);
  w.eval('ui.dev=false');
  // piano Gratis: conteggio persone in Personale
  w.eval("D.business.plan='free';ui.tab='staff';render()");await wait(80);
  ok('Gratis: "8 di 10 persone · piano Gratis"',/8 di 10 persone · piano Gratis/.test((D.querySelector('#app .planbar')||{}).textContent||''),(D.querySelector('#app .planbar')||{}).textContent);
  w.eval("for(let i=0;i<4;i++)D.members.push({id:'x'+i,name:'Extra '+i,active:true,role:'employee',department_id:null});render()");await wait(50);
  ok('oltre 10 (hotel dello sviluppatore): "12 persone · oltre le 10 del piano Gratis"',/12 persone · oltre le 10 del piano Gratis/.test((D.querySelector('#app .planbar')||{}).textContent||''),(D.querySelector('#app .planbar')||{}).textContent);
  w.eval("D.members=D.members.filter(m=>!/^x\\d$/.test(m.id));D.business.plan=null;render()");
  // gestionale: se il salvataggio non riesce il menu torna com'era
  w.eval("const _s0=api;api=async(a,p)=>{if(a==='save_pms')throw new Error('Solo il responsabile può farlo.');return _s0(a,p)};document.body.insertAdjacentHTML('beforeend','<select id=\"oc-pms\"><option>OPERA</option><option value=\"\" selected>Altro / non so</option></select>')");
  change(w,'oc-pms','OPERA');await wait(250);
  ok('gestionale: salvataggio non riuscito → il menu torna su "Altro / non so"',D.getElementById('oc-pms').value==='',D.getElementById('oc-pms').value);
  D.getElementById('oc-pms').remove();
  // run2: anche con un errore l'elenco si aggiorna
  w.eval("window.__la=0;const _l0=loadAll;loadAll=async function(){window.__la++;return _l0.apply(this,arguments)}");
  await w.eval("run2(async()=>{throw new Error('546')})");await wait(100);
  ok('run2: dopo un errore ricarica comunque',w.eval('window.__la')>=1,String(w.eval('window.__la')));
  // aggiunta rapida: hotel creato senza turni, poi turni di prova dall'app un team e un mese alla volta
  w.eval("ui.dev=true;ui.asMember=null;const _a1=api;api=async(a,p)=>{if(a==='dev_create_hotel'){window.__dch=p;return{ok:true,business_id:'b1',shifts:null}}return _a1(a,p)}");
  w.eval("addHotelSheet('Hotel Nuovo',45.1,12.3,'')");await wait(50);
  const c0=calls.length;await click('addhotelok');await wait(1500);
  const after=calls.slice(c0).filter(c=>/^(generate|apply_plan)$/.test(c.action)).map(c=>c.action+':'+(c.month||c.draft_id)+':'+(c.department_id||'')+':'+c.as_member);
  ok('dev_create_hotel con demoShifts:false (i turni non li fa più il server)',w.eval('JSON.stringify(window.__dch||{})').includes('"demoShifts":false'),w.eval('JSON.stringify(window.__dch||{})'));
  ok('turni di prova: genera e applica un team e un mese alla volta, come direzione',after.length===4&&after[0].startsWith('generate:2026-12:d1:boss')&&after[1].startsWith('apply_plan:dr1')&&after[2].startsWith('generate:2027-01:d1:boss')&&after[3].startsWith('apply_plan:dr1'),after.join(' | '));
  ok('avviso con il risultato ("2 pronti")',/Turni di prova: 2 pronti/.test(D.getElementById('toast').textContent),D.getElementById('toast').textContent);
  // installazione guidata con "Genera già i turni di prova": stessa cosa (il server non li genera più dentro l'installazione)
  w.eval("closeModal();wzConfig=()=>({name:'Hotel Guidato',departments:[],people:[],departmentsOrg:{}});ui.wz={i:0,ans:{},ai:null,seed:{demoShifts:true}};document.body.insertAdjacentHTML('beforeend','<div id=\"wz\"></div>');const _a2=api;api=async(a,p)=>{if(a==='dev_setup_apply'){window.__dsa=p;return{ok:true,business_id:'b1',credentials:[]}}return _a2(a,p)}");
  const c1=calls.length;await w.eval('A.wzinstall()');await wait(1500);
  const after2=calls.slice(c1).filter(c=>/^(generate|apply_plan)$/.test(c.action)).map(c=>c.action+':'+(c.month||c.draft_id)+':'+c.as_member);
  ok('installazione guidata: dev_setup_apply con demoShifts:false',w.eval('JSON.stringify((window.__dsa||{}).config||{})').includes('"demoShifts":false'));
  ok('installazione guidata: poi i turni di prova dall\'app (2 mesi)',after2.length===4&&after2[0].startsWith('generate:2026-12')&&after2[3].startsWith('apply_plan:dr1'),after2.join(' | '));
  ok('installazione guidata: il risultato si legge nella finestra',/Turni di prova: 2 pronti/.test((D.getElementById('dm-prog')||{}).textContent||''),(D.getElementById('dm-prog')||{}).textContent);
  ok('nessun errore (direzione)',!errs.length,errs.join(' | '));
}
// 4) responsabile di team (decisione di Nicolò, 19/12): il gestionale lo cambia anche lui, con save_pms (non con save_settings)
{const {w,errs,calls}=await boot({role:'fom',published:true,now:NOW});const D=w.document;await wait(200);
  D.body.insertAdjacentHTML('beforeend','<select id="oc-pms"><option>OPERA</option><option value="" selected>Altro / non so</option></select>');
  change(w,'oc-pms','OPERA');await wait(250);
  const sp=calls.filter(c=>c.action==='save_pms');
  ok('responsabile di team: salva il gestionale con save_pms',sp.length===1&&sp[0].pms==='OPERA'&&!calls.some(c=>c.action==='save_settings'),JSON.stringify(sp));
  ok('responsabile di team: il menu resta su OPERA',D.getElementById('oc-pms').value==='OPERA',D.getElementById('oc-pms').value);
  ok('nessun errore',!errs.length,errs.join(' | '));
}
// 5) dipendente: il gestionale non si cambia e non parte nessun salvataggio
{const {w,errs,calls}=await boot({role:'emp',published:true,now:NOW});const D=w.document;await wait(200);
  D.body.insertAdjacentHTML('beforeend','<select id="oc-pms"><option>OPERA</option><option value="" selected>Altro / non so</option></select>');
  change(w,'oc-pms','OPERA');await wait(150);
  ok('dipendente: il menu torna com\'era e nessun salvataggio',D.getElementById('oc-pms').value===''&&!calls.some(c=>c.action==='save_pms'||c.action==='save_settings'),D.getElementById('oc-pms').value);
  ok('nessun errore (dipendente)',!errs.length,errs.join(' | '));
}
console.log(bad?`V153: ${bad} PROBLEMI`:'V153: TUTTO OK');process.exit(bad?1:0);
