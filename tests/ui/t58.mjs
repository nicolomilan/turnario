// Installazione guidata per ogni attività: bar, ristorante, negozio con modelli di turni pronti; camere e PMS solo negli hotel
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,click,errs}=await boot({role:'manager'});const D=w.document,T=()=>D.getElementById('wz').textContent,step=()=>w.eval("wzSteps()[ui.wz.i].id");
const goto=async id=>{for(let i=0;i<40&&step()!==id;i++)await click('wznext')};
w.eval("wzOpen()");await wait(50);
ok('prima domanda: che attività è',step()==='biz'&&/Bar o caffetteria/.test(T())&&/Negozio/.test(T()));
await click('wzpick','bar');await click('wznext');
ok('nome senza camere',step()==='name'&&!D.getElementById('wz-rooms')&&/Nome dell.attività/.test(T()));
D.getElementById('wz-name').value='Caffè Centrale';await click('wznext');
ok('niente "tipo di struttura": subito i reparti',step()==='depts'&&/Banco e caffetteria/.test(T())&&!/Ricevimento/.test(T()));
await click('wznext');
ok('orari: modello pronto consigliato già scelto',step()==='sh_caf'&&/Modelli pronti/.test(T())&&/Colazioni 07:30–11:30/.test(T())&&/Aperitivo 17:30–21:30/.test(T()),T().slice(0,300));
await click('wzpre','1');ok('cambio modello: due turni',/Pomeriggio 14:00–21:30/.test(T())&&!/Aperitivo 17:30/.test(T()));
await click('wzpre','');ok('scelgo io: compaiono ore e inizio',/Ore di lavoro e pausa/.test(T()));
await click('wzpre','0');await click('wznext');
ok('persone per turno: colazioni 1 in settimana e 3 nel weekend',D.getElementById('wz-n1').value==='1'&&D.getElementById('wz-w1').value==='3');
const S=w.eval("wzSteps().map(s=>s.id).join(',')");ok('niente PMS',!/pms/.test(S),S);
await goto('contract');ok('contratto consigliato: Pubblici esercizi',/Pubblici esercizi/.test(D.querySelector('#wz .opt.on').textContent));
await goto('report');ok('report senza camere',!/camera occupata/.test(T()));
const C=w.eval("JSON.stringify(wzConfig())"),c=JSON.parse(C);
ok('configurazione: tipo bar, nessuna camera, 4 turni',c.kind==='bar'&&!c.totalRooms&&c.departments[0].shifts.length===4&&c.contract.days_per_week===6,C.slice(0,300));
// negozio
w.eval("wzOpen()");await click('wzpick','shop');await click('wznext');D.getElementById('wz-name').value='Moda';await click('wznext');await click('wznext');
ok('negozio: vendita con due turni',/Vendita e cassa: che orari/.test(T())&&/Mattina 09:00–15:00/.test(T()));
await goto('contract');ok('negozio: contratto Commercio',/Commercio/.test(D.querySelector('#wz .opt.on').textContent));
// Value: protects=chi dirige entra con il ruolo della direzione; fails_when=nell'elenco c'è "Direttrice" e l'installazione non la riconosce; why_new=si riconosceva solo "Direttore"; seam=wzPeople + wzGuessOrg; no_claim=altri titoli scritti a mano
const chi=l=>w.eval(`(()=>{const d=[{key:'dir',name:'Direzione'},{key:'fo',name:'Ricevimento'}],P=wzPeople(${JSON.stringify(l+'\nAndrea, Ricevimento, Front Office manager')},d);return JSON.stringify({m:P.filter(p=>p.manager).map(p=>p.name),o:wzGuessOrg(P,d)})})()`);
for(const [r,m,v] of [['Laura, Direzione, Direttrice',['Laura'],undefined],['Marco, Direzione, Direttore',['Marco'],undefined],['Elena, Direzione, Vice direttrice',[],'p0']]){const x=JSON.parse(chi(r));ok(`"${r.split(', ')[2]}" riconosciuto`,JSON.stringify(x.m)===JSON.stringify(m)&&x.o.vice===v&&(v||x.o.director==='p0'),JSON.stringify(x))}
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`INSTALLAZIONE PER OGNI ATTIVITÀ: ${bad} PROBLEMI`:'INSTALLAZIONE PER OGNI ATTIVITÀ: TUTTO OK');process.exit(bad?1:0);
