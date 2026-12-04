# Turnario · come lavora l'azienda di agenti

Turnario è l'app dei turni per hotel (sito: https://nicolomilan.github.io/turnario/).
Codice: questo repository. Server e database: Supabase, progetto `tsqxwhfdkqaychjdggvs`.
Il titolare è Nicolò: scrive in italiano, dal telefono. Tutto ciò che gli arriva va scritto in italiano semplice.

## Chi fa cosa
| Agente | Quando | Compito |
|---|---|---|
| Sentinella | sempre, dentro l'app | registra in automatico errori JavaScript e risposte 5xx nella tabella `bug_reports` (kind `auto`) |
| Collaudo | a ogni pubblicazione e ogni 6 ore (GitHub Actions) | prova il sito vero per direzione, responsabile e dipendente su iPhone e Chrome; esito nel ramo `collaudo` (`last.json`); se fallisce apre la scheda con etichetta `collaudo` |
| Segreteria | ogni mattina | legge segnalazioni (`bug_reports` con status `new`), errori automatici ed esito del collaudo; unisce i doppioni; apre una scheda GitHub per ogni problema |
| Officina | dopo la Segreteria | corregge le schede `officina`; banali = pubblica da sola; le altre = pull request per il Direttore |
| Direttore | dopo l'Officina | controlla le pull request, rifà i test, pubblica (merge + deploy) o rimanda indietro; coordina tutti |
| Prodotto | il lunedì | legge richieste e domande, propone i 5 miglioramenti più utili, arricchisce l'assistente (`KB` in index.html) |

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

## Report e allarmi al titolare (tabella `dev_reports`)
- Ogni riga inserita in `dev_reports` arriva come **notifica sul telefono** del titolare (il database chiama l'azione `dev_notify`). Si leggono nell'app: menu › Report del Direttore.
- **Direttore, ogni mattina** (dopo il suo lavoro), inserisce UN report con `execute_sql`:
  `insert into dev_reports(kind,title,body) values ('daily','<titolo breve>','<testo>');`
  - titolo: max 60 caratteri, dice subito com'è andata (es. "Tutto ok · 2 correzioni pubblicate" oppure "1 problema serio da guardare").
  - testo, in italiano semplice, righe brevi: ✅ cosa è stato sistemato e pubblicato · 🤖 esito del collaudo · 💬 segnalazioni nuove (senza nomi) · 🟡 cosa aspetta una decisione di Nicolò (`serve-nicolo`) · ➡️ cosa si fa domani.
  - Se non è successo niente, una riga sola: "Nessuna novità, collaudo verde."
- **Prodotto, il lunedì**: un report `kind 'weekly'` con le 5 proposte della settimana.
- **Allarmi automatici** (`kind 'alarm'`, max 12 l'ora): errore nuovo dell'app (Sentinella), segnalazione di un utente, collaudo fallito. Gli agenti NON inseriscono allarmi a mano, salvo un problema `p1` (blocca l'uso) che va segnalato subito.
- Mai nomi, email o dati di persone nei report (il titolo arriva sulla schermata bloccata del telefono).
