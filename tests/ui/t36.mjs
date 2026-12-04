// Assistente: domande tipiche per ruolo → la prima risposta deve essere quella giusta
import {boot} from './h.mjs';
const CASES={
 manager:[['Come creo dei turni?','Come genero i turni del mese?'],['come faccio i turni di gennaio','Come genero i turni del mese?'],['pubblicare il mese','Come pubblico i turni?'],
  ['aggiungere un nuovo dipendente','Come aggiungo una persona?'],['quanto costa il personale','Come vedo i costi del personale?'],['file per le buste paga','Come esporto per il consulente del lavoro?'],
  ['stampare i turni come prima','Posso esportare i turni come li facevamo prima?'],['mettere la pausa di 30 minuti','Come imposto le pause dei turni?'],['ore di riposo tra due turni','Come cambio le regole di riposo?'],
  ['caricare le timbrature','Come carico le timbrature?'],['segnalare un errore','Come segnalo un problema?'],['ho dimenticato la password','Ho dimenticato la password'],
  ['corso antincendio','Come inserisco un corso?'],['mandare un messaggio a tutti','Come mando un annuncio al team?'],['cambiare un turno a mano','Come cambio un singolo turno?']],
 fom:[['Come creo dei turni?','Come genero i turni del mese?'],['approvare le ferie','Come approvo ferie e richieste?'],['chi sostituisce me quando sono in ferie','Come delego i turni a un collega?'],
  ['orario del tirocinante','Come imposto l\'orario di un tirocinante?'],['vedere tutti i reparti nella settimana','Come vedo la settimana di tutti i team?']],
 emp:[['come chiedo un giorno libero','Come chiedo un giorno libero?'],['voglio andare in vacanza','Come chiedo le ferie o un permesso?'],['turni sul calendario iphone','Come metto i turni nel calendario del telefono?'],
  ['quanti non posso a settimana','Quanti "non posso" posso dare a settimana?'],['perché faccio sempre le notti','Perché ho questi turni?'],['scambiare un turno con un collega',['Come chiedo un giorno libero?','Come scambio un turno con la bacheca?']],
  ['non mi arrivano le notifiche','Le notifiche non arrivano'],['ho perso il telefono','Ho perso il telefono'],['cambiare lingua in inglese','Come cambio lingua?'],['Come creo dei turni?',null]]};
let bad=0,tot=0;
for(const [role,cs] of Object.entries(CASES)){const {w}=await boot({role});
 for(const [q,exp] of cs){tot++;const r=w.eval(`askKB(${JSON.stringify(q)}).map(e=>e[0])`);const ok=exp===null?!r.some(t=>/genero/.test(t)):Array.isArray(exp)?exp.includes(r[0]):r[0]===exp;if(!ok){bad++;console.log(`  ✗ [${role}] «${q}» → ${JSON.stringify(r)} (atteso ${exp})`)}}}
console.log(bad?`ASSISTENTE: ${bad}/${tot} RISPOSTE SBAGLIATE`:`ASSISTENTE: ${tot}/${tot} OK`);process.exit(bad?1:0)
