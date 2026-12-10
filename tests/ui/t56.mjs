// Preferenze a sezioni: il dipendente sceglie le percentuali; il responsabile decide quanto contano e dà le sue indicazioni (vincono)
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
// dipendente
{const {w,click,errs}=await boot({role:'emp'});const D=w.document;const sent=[];
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='my_prefs')return{prefs:[],rules:[],profile:{mix:{M:60,P:40},off_block:2,single_off:'no'},active:true};if(a==='save_my_profile'){window.__sv=p;return{ok:true}}return _a0(a,p)}`);
 w.eval("ui.tab='prefs';render()");await wait(250);
 const t=D.getElementById('app').textContent;
 ok('sezione "Quali turni preferisci" con le barre',/Quali turni preferisci/.test(t)&&D.querySelectorAll('[data-pfmix]').length>=2);
 ok('percentuali calcolate (60% / 40%)',/60%/.test(t)&&/40%/.test(t));
 ok('sezione giorni liberi',/Giorni liberi/.test(t)&&/giorno libero da solo/i.test(t));
 ok('spiega che decide il responsabile',/Il responsabile decide quanto tenerne conto/.test(t));
 ok('resta il testo libero',/Altro, con parole tue/.test(t)&&!!D.getElementById('pref-text'));
 const r=D.querySelector('[data-pfmix="me|M"]');r.value='10';r.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(30);
 ok('la percentuale si aggiorna dal vivo',D.querySelector('[data-pfp="me|M"]').textContent==='71%',D.querySelector('[data-pfp="me|M"]').textContent);
 await click('pfsaveme');await wait(150);const sv=w.eval('window.__sv');
 ok('salva miscela e riposi',sv&&sv.mix.M===100&&sv.mix.P===40&&sv.off_block===2&&sv.single_off==='no',JSON.stringify(sv));
 ok('nessun errore (dipendente)',!errs.length,errs.join(' | '));}
// responsabile
{const {w,click,errs}=await boot({role:'fom'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='team_personal')return{notes:[],rules:[],prefs:[],profiles:[{member_id:'m3',side:'emp',mix:{N:100}},{member_id:'m3',side:'mgr',mix:{N:20,M:80},strength:80}],controls:[{member_id:'m2',enabled:true,weight:60}],prefDef:{on:true,weight:50}};if(a==='save_pref_control'||a==='save_mgr_profile'){(window.__c=window.__c||[]).push([a,p]);return{ok:true}}return _a0(a,p)}`);
 w.eval("ui.tab='perso';render()");await wait(300);const t=D.getElementById('app').textContent;
 ok('card "Preferenze dei dipendenti" con attiva/spegni per tutti',/Preferenze dei dipendenti/.test(t)&&/Attiva per tutti/.test(t)&&/Vince sempre la direzione/.test(t));
 ok('riassunto: chiede Notte 100%',/Chiede: .*100%/.test(t),t.slice(0,0));
 ok('avviso di scontro con le indicazioni',/vanno contro le sue: vincono le tue/.test(t));
 ok('persona con percentuale su misura (60%)',/contano 60%/.test(t));
 await click('pfopen','m3');await wait(100);const M=D.getElementById('modal').textContent;
 ok('scheda: cosa chiede, quanto tenerne conto, tue indicazioni',/Cosa chiede/.test(M)&&/Quanto tenerne conto/.test(M)&&/Le tue indicazioni/.test(M)&&/Quanto rispettarle/.test(M));
 ok('avviso "Vincono le tue" nella scheda',/Vincono le tue/.test(M));
 await click('pfset','mgr:m3|mode|on');await wait(50);
 ok('su misura: compare la percentuale',!!D.querySelector('[data-pfw="mgr:m3|weight"]'));
 await click('pfsave','m3');await wait(150);const c=w.eval('window.__c');
 ok('salva controllo e indicazioni',c&&c[0][0]==='save_pref_control'&&c[0][1].enabled===true&&c[1][0]==='save_mgr_profile'&&c[1][1].strength===80,JSON.stringify(c));
 w.eval("window.__c=[]");await click('pfteam','off');await wait(150);const c2=w.eval('window.__c');
 ok('spegni per tutti: manda tutto il team',c2[0]&&c2[0][1].enabled===false&&c2[0][1].member_ids.length>=3,JSON.stringify(c2));
 // versioni: riassunto preferenze
 w.eval(`ui.preview={dept:D.departments[0].id,month:ui.month,draft:'x',variants:[{key:'bal',label:'Equilibrato',hint:'',metrics:{uncovered:0,isolated:0,comfortMisses:0,nightsSpread:0,weekendSpread:0,holidaySpread:0,changes:0,exceptions:0},rows:[],prefs:[{id:'m2',emp:45,mgr:null,clash:false},{id:'m3',emp:30,mgr:90,clash:true}]}],key:'bal',from:0};versionsSheet()`);await wait(80);
 const V=D.getElementById('modal').textContent;w.eval('closeModal()');
 ok('versioni: preferenze rispettate in media e scontri',/rispettate in media al 38%/.test(V)&&/vincono le tue indicazioni/.test(V),V.slice(0,400));
 ok('nessun errore (responsabile)',!errs.length,errs.join(' | '));}
{const {w,errs}=await boot({role:'manager'});const D=w.document;w.eval("ui.tab='regole';render()");await wait(200);
 ok('Regole: preferenze per tutti',/Preferenze dei dipendenti/.test(D.getElementById('app').textContent)&&!!D.querySelector('[data-act=pfdef]'));
 ok('nessun errore (direzione)',!errs.length,errs.join(' | '));}
console.log(bad?`PREFERENZE: ${bad} PROBLEMI`:'PREFERENZE: TUTTO OK');process.exit(bad?1:0);
