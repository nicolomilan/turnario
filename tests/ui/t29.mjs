import {boot} from './h.mjs';
const o=(k,v)=>console.log(k,v);
let {w,errs,click,calls,text}=await boot({role:'manager',published:false});
w.eval("ui.tab='turni';render()");await new Promise(r=>setTimeout(r,200));
await click('publish');await new Promise(r=>setTimeout(r,200));o('checks',w.document.getElementById('modal').textContent.includes('2 turni sotto il minimo')&&!!w.document.querySelector('[data-act=pubgo]'));
await click('pubgo');await new Promise(r=>setTimeout(r,200));o('pub',JSON.stringify(calls.filter(c=>c.action==='publish_month').at(-1)));
w.eval("ui.tab='staff';render()");await new Promise(r=>setTimeout(r,100));w.eval("A.editemp('m1')");o('codebtn',!!w.document.querySelector('[data-act=codenew]'));await click('codenew','m1');await new Promise(r=>setTimeout(r,4500));o('code modal',w.document.getElementById('modal').textContent.includes('ABCD-EFGH-JKLM'));
w.eval("closeModal();ui.tab='staff';render()");await new Promise(r=>setTimeout(r,100));o('noemail',!!w.document.getElementById('n-noemail'));
w.document.getElementById('n-name').value='Mario Senza';w.document.getElementById('n-noemail').checked=true;await click('addemp');await new Promise(r=>setTimeout(r,200));o('addnoemail',JSON.stringify(calls.filter(c=>c.action==='add_member').at(-1)));
await click('profile');await new Promise(r=>setTimeout(r,200));o('sessions',w.document.getElementById('ses-list').textContent);
w.eval("closeModal();ui.tab='guida';render()");let t=text();o('guida',t.includes('Domande frequenti'));await click('tourstart');o('tour',w.document.getElementById('modal').textContent.includes('1 di 5'));
o('errs',errs);
({w,errs,click,calls,text}=await boot({role:'emp'}));
w.eval("D=null;ui.view='login';render()");
o('errs2',errs);process.exit(0)
