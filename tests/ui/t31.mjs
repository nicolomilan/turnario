import {boot} from './h.mjs';
const o=(k,v)=>console.log(k,v);
const {w,errs,click,calls}=await boot({role:'manager'});
const W=w.document,txt=()=>W.getElementById('wz').textContent,step=()=>w.eval("wzSteps()[ui.wz.i].id");
w.eval("wzOpen({name:'Hotel Prova'})");
await click('wzclose');o('close confirm',txt().includes("Chiudere l'installazione?"));await click('wzstay');o('stay',!txt().includes("Chiudere l'installazione?"));
await click('wznext');await click('wznext');o('step',step());await click('wznext');o('step',step());
// reparti: togli fo, aggiungi sala, scrivi Bububibi
await click('wzpick','sala');W.getElementById('wz-o').value='Bububibi';W.getElementById('wz-o').dispatchEvent(new w.Event('input',{bubbles:true}));o('preview',W.getElementById('wz-dprev').textContent);
await click('wznext');o('step',step(),txt().slice(0,140));
await click('wzpick','del');await click('wznext');o('after del',step(), w.eval("wzDepts().map(d=>d.name).join(',')"));
// scorri fino alla sala
for(let k=0;k<12&&!/^roles_|^sh_sala/.test(step());k++)await click('wznext');
o('roles step',step(),txt().includes('Camerieri e cucina insieme'));
await click('wznext');o('shifts step',step());
await click('wzdur','8+30');await click('wzst','0|06:45');o('end 06:45',txt().includes('06:45 → 15:15'));o('preview turni',W.querySelector('.wzprev').textContent);
W.getElementById('wz').scrollTop=500;await click('wzsp','10:00|14:00|18:00|22:00');o('scroll kept',W.getElementById('wz').scrollTop);
await click('wznext');o('needs',step(),txt().includes('Cucina'));
W.getElementById('wz-c0').value='3';await click('wznext');
o('roles in config',JSON.stringify(w.eval("wzConfig().departments.find(d=>d.key==='sala').shifts[0]")).slice(0,260));
// testo libero con pausa
o('wzTimes',JSON.stringify(w.eval("wzTimes('6:45-15:15 pausa 30, 22:45-7:15 pausa 1 ora')")));
for(let k=0;k<20&&step()!=='expiry';k++)await click('wznext');o('expiry opts',txt().includes('In base a quanto manca al turno'));
w.eval("ui.wz.i=wzSteps().findIndex(s=>s.id==='sum');wzRender()");o('rules',JSON.stringify(w.eval("wzConfig().rules")));o('dir',JSON.stringify(w.eval("wzConfig().direction")));
await click('wzclose');await click('wzquit');o('closed',!W.getElementById('wz'));
o('errs',errs);process.exit(0)
