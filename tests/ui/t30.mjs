import {boot} from './h.mjs';
const [role,pubS]=process.argv.slice(2);const published=pubS==='1';{
  const {w,errs,text}=await boot({role,published});
  const ids=w.eval("navItems().filter(x=>x.show).map(x=>x.id)");const bad=[];
  for(const id of ids){if(process.env.V)console.error("->",id);try{w.eval(`ui.tab='${id}';ui.preview=null;render()`);await new Promise(r=>setTimeout(r,250));const t=text();if(/Qualcosa non è partito|undefined|NaN|\[object Object\]/.test(t))bad.push(id+':'+(t.match(/.{0,40}(Qualcosa non è partito|undefined|NaN|\[object Object\]).{0,40}/)||[''])[0])}catch(e){bad.push(id+':'+e.message)}}
  // finestre principali
  for(const act of ['profile','calendar']){try{w.eval(`A.${act}()`);await new Promise(r=>setTimeout(r,300));const t=w.document.getElementById('modal').textContent;if(/undefined|NaN/.test(t))bad.push(act+':'+t.match(/.{0,40}(undefined|NaN).{0,40}/)[0]);w.eval('closeModal()')}catch(e){bad.push(act+':'+e.message)}}
  console.log(role, published?'pubblicato':'bozza', ids.length+' voci', bad.length?bad:'OK', errs.length?errs:'');
}
process.exit(0)
