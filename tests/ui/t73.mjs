// Santo Patrono: festivo in più dalle Regole (server e app)
import {boot} from './h.mjs';
import {holidaysOfMonth,italianHolidays} from '../../supabase/functions/api/logic.js';
const ok=(c,m)=>{if(!c){console.log('KO',m);process.exit(1)}};
ok(italianHolidays(2026,'06-24')['06-24']==='Santo Patrono','server: patrono');
ok(!italianHolidays(2026)['06-24'],'server: senza patrono');
ok(italianHolidays(2026,'12-25')['12-25']==='Natale','server: non sovrascrive Natale');
ok(!italianHolidays(2026,'x')['x'],'server: valore non valido');
ok(JSON.stringify(holidaysOfMonth('2026-06','06-24'))==='[1,23]','server: mese '+JSON.stringify(holidaysOfMonth('2026-06','06-24')));
const {w,errs}=await boot({role:'manager'});
ok(!w.eval("holidayName('2026-06-24')"),'app: senza patrono');
w.eval("D.business.rules.patron='06-24'");
ok(w.eval("holidayName('2026-06-24')")==='Santo Patrono','app: patrono');
w.eval("ui.tab='regole';render()");
const el=w.document.getElementById('r-patron');ok(el&&el.value.endsWith('-06-24'),'app: campo nelle Regole');
console.log('t73 OK',errs.length?errs:'');process.exit(0)
