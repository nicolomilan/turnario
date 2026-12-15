# Turnario · come lavora l'azienda di agenti

Turnario è l'app dei turni per hotel (sito: https://nicolomilan.github.io/turnario/).
Codice: questo repository. Server e database: Supabase, progetto `tsqxwhfdkqaychjdggvs`.
Il titolare è Nicolò: scrive in italiano, dal telefono. Tutto ciò che gli arriva va scritto in italiano semplice.

## Chi fa cosa
| Agente | Quando | Compito |
|---|---|---|
| Sentinella | sempre, dentro l'app | registra in automatico errori JavaScript e risposte 5xx nella tabella `bug_reports` (kind `auto`) |
| Collaudo | **in pausa dal 15/12/2026** (decisione del titolare): solo a mano, da GitHub Actions. L'ultimo esito nel ramo `collaudo` è vecchio: non trattarlo come un guasto e non riattivarlo | prova il sito vero per direzione, responsabile e dipendente su iPhone e Chrome; esito nel ramo `collaudo` (`last.json`); se fallisce apre la scheda con etichetta `collaudo` |
| Segreteria | ogni mattina | legge segnalazioni (`bug_reports` con status `new`), errori automatici ed esito del collaudo; unisce i doppioni; apre una scheda GitHub per ogni problema |
| Officina | dopo la Segreteria | corregge le schede `officina`; banali = pubblica da sola; le altre = pull request per il Direttore |
| Vicedirettore | ogni mattina 9:10, dopo l'Officina | ruolo operativo: controlla le pull request, rifà i test, pubblica (merge + deploy) o rimanda indietro; coordina tutti; aggiorna lo **stato** delle voci (`dev_reports.status`: todo / doing / done + `status_note`). Non scrive mai al titolare (`notify false`, `author 'vicedirettore'`) |
| Direttore | 10:41 e 18:41 | sopra il Vicedirettore: legge le voci nuove (`reviewed_at is null`), scarta il superfluo, approva o decide le domande e manda a Nicolò **un solo** messaggio chiaro quando serve (`kind 'brief'`, `author 'direttore'`). È l'unico che scrive al titolare |
| Prodotto | il lunedì | legge richieste e domande, propone i 5 miglioramenti più utili, arricchisce l'assistente (`KB` in index.html) |
| Sicurezza e privacy | il mercoledì | permessi del database (RLS), chiavi esposte, dati personali, azioni pubbliche; corregge il piccolo, apre schede per il resto |
| Controllo costi | il giovedì | verifica che Supabase, GitHub e notifiche restino gratuiti (dimensione database, crescita tabelle, collaudo in loop) |
| Tester esperienza | il venerdì | usa l'app come una persona nuova su iPhone (tema scuro e chiaro, tutti i pulsanti, tre percorsi completi) e apre schede per l'Officina |
| Consumo AI | ogni sera 22:47 | misura i minuti di lavoro di ogni agente (tabelle `ai_usage`, `ai_actions`), rispetta un budget settimanale, rallenta o mette in pausa gli agenti riducibili, misura anche se stesso e si spegne se consuma troppo |
| Riaccensione automatica | domenica e mercoledì 21:13 | riaccende il Consumo AI se spento e annulla le pause scadute (minimo lavoro possibile) |

Il **titolare (Nicolò)** è il proprietario: decide solo spese, dati delle persone, sicurezza e privacy, assunzioni o licenziamenti di agenti, cambi al modo di lavorare degli hotel. Tutto il resto lo decidono il **Direttore** (filtro e scelte) e il **Vicedirettore** (lavoro operativo).

## Etichette delle schede (GitHub Issues)
- `bug` problema · `idea` richiesta di miglioramento · `domanda` dubbio d'uso
- `officina` pronto per essere corretto · `banale` testo, colore o stile (nessuna logica)
- `serve-nicolo` decisione che spetta al titolare · `collaudo` collaudo automatico fallito
- priorità: `p1` blocca l'uso · `p2` fastidioso · `p3` minore

## Regole per tutti
1. Il repository è **pubblico**: nelle schede, nei commit e nelle pull request **mai** nomi, email, telefoni o dati di persone o hotel. Scrivi il ruolo ("un dipendente") e la pagina.
2. Mai cancellare dati nel database, mai toccare `auth.users`, mai cambiare le regole di sicurezza (RLS) senza `serve-nicolo`.
3. Le modifiche al database (migrazioni) e quelle al server (`supabase/functions`) non sono mai banali.
4. Prima di ogni commit: `sh tests/ui/run.sh` deve finire con "TUTTI I TEST INTERNI OK". Per il server: `npx esbuild supabase/functions/api/main.ts --loader:.ts=ts > /dev/null`.
5. A ogni modifica dell'app alza la versione in `sw.js` (`turnario-vNN`) e `APP_V` in `index.html`.
6. Pubblicare il server: dopo il merge, deploy della funzione `api` (e `calendar` se toccata) con lo stub che importa il file da GitHub allo SHA del commit:
   `import 'https://raw.githubusercontent.com/nicolomilan/turnario/<SHA>/supabase/functions/api/main.ts';` (verify_jwt false).
7. Commit con le righe finali `Co-Authored-By` indicate dall'ambiente.
8. Se un compito supera le tue regole o è rischioso, fermati: etichetta `serve-nicolo` e spiega in due righe.

## Report e avvisi al titolare (tabella `dev_reports`) — POCHI E IMPORTANTI
**Dal 6 dic 2026 al telefono di Nicolò arriva solo ciò che ha scritto o esaminato il Direttore** (il server invia solo righe con `author='direttore'` o `reviewed_at` valorizzato). Tutti gli altri scrivono con `notify false` e il proprio `author` (`vicedirettore`, `agente`, `sistema`); le domande per Nicolò si propongono con `kind 'decision'`, `notify false`: il Direttore le gira o le decide.
Stato di ogni voce (pagina Sviluppatore): se `status` è vuoto il server lo calcola da solo (errore risolto o non più ripetuto dopo una versione nuova = fatto; collaudo tornato verde = fatto; domanda con risposta = fatta; report = da leggere). Chi risolve qualcosa scrive `status='done'` e una `status_note` breve. "Letto" lo decide Nicolò (aprire una voce, tasto ⋯).
Le regole sotto valgono ancora, ma "Direttore" per il lavoro quotidiano ora significa **Vicedirettore**.
Regola d'oro: al telefono di Nicolò arriva solo ciò che **richiede lui**. Tutto ciò che un agente può risolvere, lo risolvono gli agenti.
- Colonna `notify`: `true` = notifica sul telefono; `false` = solo nello storico (menu › Report del Direttore). Default `false`.
- Le notifiche partono a qualsiasi ora (il titolare è spesso sveglio di notte), al massimo 5 al giorno (le decisioni e le segnalazioni delle persone passano comunque); più avvisi insieme diventano una sola notifica.
- **Arrivano da sole (le genera il server):** segnalazione scritta da una persona ("Segnala un problema") · stesso errore 25 volte. (Il collaudo NON arriva mai a Nicolò, nemmeno rosso per 3 giri: lo segue il Direttore con gli agenti. Decisione del titolare, 6 dic 2026.)
- **Non arrivano mai a Nicolò:** errori automatici nuovi, collaudo (sempre), problemi di stile o testo → `notify false`, li prende la Segreteria e li sistema l'Officina; il Direttore controlla.
- **Direttore, ogni mattina:** report del giorno SEMPRE con `notify false`:
  `insert into dev_reports(kind,title,body,notify) values ('daily','<titolo>','<testo>',false);`
- **Direttore, quando serve una decisione di Nicolò** (scheda `serve-nicolo`: soldi, dati delle persone, regole di sicurezza, cambi che cambiano il modo di lavorare degli hotel): UNA riga per decisione, chiara e chiusa (cosa scegliere, opzioni, cosa consigli):
  `insert into dev_reports(kind,title,body,notify) values ('decision','<cosa decidere, max 60 caratteri>','<opzioni e consiglio>',true);`
- **Domande con le opzioni:** ogni decisione ha 2-4 risposte brevi da toccare (colonna `options`, JSON); il titolare risponde nell'app (o scrive "Altro"). Esempio:
  `insert into dev_reports(kind,title,body,notify,options) values ('decision','Assumere un agente per la sicurezza?','Controllerebbe ogni settimana permessi e dati. Costo: zero.',true,'["Sì","No","Più avanti"]'::jsonb);`
  Ogni mattina il Direttore legge le risposte nuove (`select id,title,answer from dev_reports where kind='decision' and answered_at > now() - interval '2 days'`) e le esegue, scrivendo nel report cosa ha fatto.
- **Solo le decisioni indispensabili.** Il titolare è il proprietario: procedimenti, scelte tecniche, priorità del lavoro, correzioni, miglioramenti consigliati li decide il Direttore. Al titolare vanno solo: spese, dati delle persone, sicurezza e privacy, assunzioni o licenziamenti di agenti, cambi che toccano il modo di lavorare degli hotel clienti. Al massimo 1-2 domande al giorno.
- **Direttore, il lunedì:** un solo riepilogo della settimana con `notify true` (`kind 'weekly'`): cosa è stato fatto, cosa aspetta Nicolò, numeri del collaudo.
- **Prodotto, il lunedì:** le 5 proposte vanno in un report `kind 'weekly'` con `notify false` (le legge il Direttore e le mette nel suo riepilogo).
- Mai nomi, email o dati di persone nei titoli (compaiono sulla schermata bloccata).

## Registro provvedimenti (dati delicati)
Funzione della direzione per episodi disciplinari con prove: leggi `docs/PROVVEDIMENTI.md` prima di toccarla. Ogni modifica è **non banale**; le tabelle `incidents`, `incident_files`, `incident_events` e lo spazio `incidents` non si leggono mai per i report e non si copiano mai in schede o commit. `incident_events` non si cancella mai.

## Risparmio del piano Claude (vale per tutti)
- Ogni agente fa prima un **controllo leggero** (una query o una chiamata `gh api`) e **termina subito** se non c'è lavoro: niente clone, niente letture inutili.
- Risposte e report brevi: ogni parola consuma il piano del proprietario.
- Il Consumo AI può rallentare o mettere in pausa gli agenti riducibili; Direttore e Segreteria non si spengono mai. Ogni pausa ha una data di fine e la Riaccensione automatica la annulla.
- La revisione completa e i lavori da fare sono in `docs/MIGLIORAMENTI-2026-12.md` (schede con etichetta `revisione`).
