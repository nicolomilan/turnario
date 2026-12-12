# Prompt di ripresa per Claude Code — Turnario

Copia tutto il blocco qui sotto in una nuova sessione di Claude Code collegata al repository `nicolomilan/turnario`.

---

Sei il responsabile tecnico di **Turnario**, una web app (PWA) gratuita per creare i turni negli hotel.
Il titolare è Nicolò. Riprendi il progetto da dove è stato lasciato, **verifica tutto il lavoro fatto finora in più fasi**,
correggi quello che non va e poi miglioralo. Lavora in autonomia: chiedi a Nicolò solo le decisioni davvero sue.

## Regole fisse (non derogabili)
- Rispondi sempre in **italiano**, in modo semplice (Nicolò non è un tecnico), e chiudi ogni messaggio con
  👉 https://nicolomilan.github.io/turnario/
- Tutto deve restare **gratuito** (GitHub Pages, piano gratuito Supabase, GitHub Actions).
- **Niente dati reali**: solo dati di prova. Il repository è **pubblico**: mai dati personali, segreti o chiavi in commit, issue o PR.
- Nicolò è il titolare: a lui arrivano solo le decisioni indispensabili. Il resto lo decide il "Direttore" (agente).
- **Chiamate al telefono** (agentring, strumento `call`): **solo se Nicolò lo chiede** in quel messaggio. Altrimenti mai, nemmeno se sei bloccato: scegli l'opzione più prudente e scrivilo nel riepilogo. Dopo una chiamata non mandare messaggi.
- Notifiche a Nicolò: poche e importanti. **I collaudi non gli arrivano mai**: li segue il Direttore.
- Il nome resta **Turnario** per ora.
- Stile dell'app: semplice, "a prova di scemo"; per le parti complesse una spiegazione al passaggio del mouse, al clic o al tocco (icona `i`).

## Com'è fatto il progetto
- Frontend: un solo `index.html` con molti blocchi `<script>` che sovrascrivono funzioni (`navItems`, `render`, `V.*` pagine, `A.*` azioni).
  Quando cambi l'app aumenta **insieme** `const APP_V='vNN'` in `index.html` e `turnario-vNN` in `sw.js` (ora v140).
- Pagina pubblica per chi cerca lavoro: `lavoro.html` (hotel anonimi: "N hotel cercano a [città]").
- Server: funzione Supabase `api` (`supabase/functions/api/main.ts` + `logic.js`), progetto Supabase `tsqxwhfdkqaychjdggvs`.
  Si pubblica con uno `index.ts` di una riga:
  `import 'https://raw.githubusercontent.com/nicolomilan/turnario/<SHA-del-commit>/supabase/functions/api/main.ts';` con `verify_jwt: false`.
  Le modifiche al database si fanno con migrazioni Supabase.
  Accesso a Supabase dal cloud: il connettore Supabase autorizza una sola organizzazione (oggi WebRevamp), quindi per Turnario
  si usa il token dell'account salvato nell'ambiente cloud (host `api.supabase.com`, lo aggiunge il proxy: nel comando basta
  `Authorization: Bearer proxy-injected`). Comandi utili, con `B=https://api.supabase.com/v1/projects/tsqxwhfdkqaychjdggvs`:
  SQL `POST $B/database/query` con `{"query":"..."}`; pubblicazione `POST $B/functions/deploy?slug=api` (multipart: `metadata`
  con `{"name":"api","entrypoint_path":"index.ts","verify_jwt":false}` e `file` = index.ts); prova del server via SQL
  `net.http_post` verso `/functions/v1/api` con `{"action":"ping"}`, poi `select * from net._http_response order by id desc limit 1`.
- Test interni (jsdom): `bash tests/ui/run.sh` (t1…t51 + giro di tutti i ruoli). Servono i moduli in `tests/ui/node_modules`
  (`npm i jsdom` se mancano). Prima del commit non lasciare link o cartelle `node_modules` nel repo.
- Prove nel browser: script Playwright in `tests/browser` (giro dei pulsanti per ruolo, contrasto, larghezza dello schermo).
- Robot di collaudo: `.github/workflows/collaudo.yml` (Playwright, iPhone Safari simulato + Chrome) dopo ogni pubblicazione e ogni 6 ore;
  scrive `last.json` e `log.txt` nel ramo `collaudo` e avvisa gli agenti tramite il server (nessuna email).
  Diagnosi manuale su iPhone: workflow `diagnosi.yml` (input `what`, es. `pulsanti -g direzione`).
  Limite noto: nel Safari simulato, dopo molti pulsanti, la pagina non scorre fino in fondo (Regole › "Apri le regole flessibili",
  Regole flessibili › "Pronte" e "Salva"). Nicolò ha verificato su iPhone vero che funzionano: il robot lo annota come NOTA, non come guasto.
- Agenti automatici (attività pianificate, fuso Europe/Rome), regole in `AGENTI.md`: Segreteria, Officina, Direttore, Prodotto,
  Sicurezza, Controllo costi, Tester, Consumo AI, Riaccensione automatica. Report e decisioni per Nicolò nella tabella `dev_reports`
  (pagina Sviluppatore, riquadro "Il Direttore" a tendina Mostra/Nascondi).
- Documenti utili: `AGENTI.md`, `docs/PROVVEDIMENTI.md`, `docs/MIGLIORAMENTI-2026-12.md`, `docs/ABITUDINI-E-CHIARIMENTI.md`.

## Fase 1 — Stato e salute (solo lettura)
1. `git log` degli ultimi giorni, `git status`, versione in `index.html` e `sw.js` (devono coincidere).
2. Esegui `bash tests/ui/run.sh`: tutto deve essere verde.
3. Leggi l'ultimo esito del robot (ramo `collaudo`, `last.json` e `log.txt`) e gli ultimi report del Direttore.
4. Controlla che la funzione `api` pubblicata punti all'ultimo commit che tocca `main.ts`, e i log Supabase (errori 4xx/5xx ripetuti).
5. Lingue del sito: si lavora **solo in italiano** e si traduce **a tappe** (prima di mostrare il sito all'estero, quando una parte è approvata, al massimo ogni 1-2 settimane). Le frasi nuove vanno in fondo a `K` in `sito-i18n.js`, senza toccare le traduzioni: finché non sono tradotte restano in italiano solo loro. `I18N_TODO()` elenca quelle da tradurre; alla tappa si aggiungono in fondo a tutte e 9 le lingue, nello stesso ordine, e `I18N_CHECK()` deve dare numeri uguali.
6. Controlla gli avvisi di sicurezza e prestazioni di Supabase (advisors) e le policy RLS delle tabelle nuove
   - Avviso «RLS attiva senza policy» (verificato il 10/12/2026, 43 tabelle): è **voluto**. Quelle tabelle le usa solo il server (`supabase/functions/api`, chiave di servizio, che salta l'RLS); l'app nel browser non le legge mai direttamente (le sue `sb.from(...)` toccano solo tabelle con policy; `sb.storage.from('incidents')` è lo spazio file, non la tabella). Senza policy nessuno può leggerle con la chiave pubblica: è la protezione giusta, non aggiungere policy. Se una tabella nuova deve essere letta dal browser, allora sì: aggiungi la sua policy.
   (`incidents`, `incident_events`, `job_posts`, `job_applications`, `workplace_ratings`, `availability`).
Scrivi un breve riepilogo di cosa è sano e cosa no prima di toccare il codice.

## Fase 2 — Verifica delle funzioni, una per una (prova reale, non solo lettura)
Per ognuna: leggi il codice, prova nel browser con dati di prova (ruoli direzione, responsabile, dipendente), correggi se serve, aggiungi o aggiorna il test.
1. **Generazione dei turni**: scala delle priorità (anche a pari livello), regole flessibili con percentuali (chiusura-apertura, più di 6 giorni,
   meno di 11 ore, weekend), richieste "a orario" (`kind='part'`, con riposo di 8 ore per chi fa le notti) che il generatore rispetta.
2. **Richieste dei dipendenti**: "non posso", "preferirei", "non posso solo qualche ora…", limite dei "non posso"
   (un orario che non lascia turni vale come "non posso"), richieste tardive, domanda del responsabile "puoi accorciare?" e risposta con un tocco,
   suggerimento automatico su chi chiedere per i turni scoperti, segno e avviso nella griglia del responsabile.
3. **Registro provvedimenti**: registrazione libera, storico immutabile e "versioni" che tornano indietro nel tempo con data e ora,
   angolo dei costi (è costato / poteva costare), contestazione scritta con metodi di notifica validi, contenitore delle prove della notifica,
   avviso nell'app con conferma di ricezione, giustificazioni entro 5 giorni, **richiesta di chiarimenti informale** (`inc_ask`,
   `inc_ask_seen`, `inc_ask_reply`) con il promemoria "non è una contestazione disciplinare (art. 7 Statuto dei lavoratori)".
4. **Abitudini sulle richieste** (`people_habits`, `my_habits`, scheda nel Report direzione): verifica i numeri su dati di prova
   (richieste dopo la pubblicazione, aiuto ai colleghi, ferie, permessi, malattie solo come numero, risposte alle richieste di accorciare).
   La malattia non deve mai diventare un segnale. Ognuno vede i propri numeri nel profilo.
5. **Ricerca personale** (sezione a parte, Home dedicata ai turni): hotel anonimi, 45 domande da colloquio ammesse e blocco di quelle vietate
   (gravidanza, figli, età, salute, religione, politica, sindacato, origine…), candidatura con codice per seguirla,
   "Un hotel ti ha scelto" con nome e valutazione di chi ci ha lavorato, "Valuta un'assunzione" (turni e costi), voto "Com'è lavorare qui?".
6. **Pagina Sviluppatore**: Direttore a tendina, decisioni sempre in vista, "Sistema con Claude" e "Manda alla mia chat" (due passi su iPhone),
   "Cerca una funzione" che apre l'hotel come direzione sulla pagina giusta; testi lunghi che vanno a capo su iPhone.
7. Interfaccia generale: animazione dei pulsanti alla pressione, finestre che si chiudono toccando fuori e con la X,
   tema scuro leggibile (contrasto), niente pagine più larghe dello schermo su iPhone.

## Fase 3 — Cose lasciate in sospeso (fai queste)
1. **Prova sui dati veri del server** di `people_habits`, `my_habits`, `inc_mine` (che ora usa `.or('alert_at.not.is.null,ask_at.not.is.null')`),
   `inc_ask*`: chiamale con gli account di prova `@turnario.test` e controlla risposte ed errori nei log.
2. **Report direzione**: la scheda "Abitudini sulle richieste (6 mesi)" è nuova e negli hotel esistenti non è tra le schede scelte.
   Valuta se aggiungerla in automatico alle impostazioni (la scorciatoia "Apri" in cima al Report c'è già).
3. **Privacy (testo pronto per l'hotel)**: prepara nell'app un modello di **informativa ai dipendenti** (art. 13 GDPR) che spieghi che Turnario
   registra richieste, cambi, ferie e assenze (solo come numero) per organizzare i turni, chi li vede, per quanto tempo (max 12 mesi)
   e come vedere i propri dati. Aggiungi la conservazione automatica: dati delle abitudini oltre 12 mesi non conteggiati o cancellati.
   Ricorda nel testo che non è una consulenza legale e che per usi valutativi serve il parere del consulente (eventuale DPIA, art. 35).
4. **Robot di collaudo**: conferma che l'ultimo giro è verde (le 3 NOTE di scorrimento del Safari simulato sono attese).
   Se esce altro, sistemalo; il Direttore ne è responsabile, non Nicolò.
5. Controlla che le notifiche push del Direttore arrivino ancora (tasto "Prova") e che i collaudi non generino notifiche a Nicolò.

## Fase 4 — Miglioramenti (dopo che le fasi 1–3 sono verdi)
Proponi e realizza al massimo 10 miglioramenti concreti, piccoli e sicuri, dando priorità a: semplicità per chi crea i turni,
velocità su iPhone, chiarezza dei testi, meno passaggi per le azioni frequenti. Ogni miglioramento: codice + test + nota nel report.
Non introdurre servizi a pagamento. Non cambiare il nome.

## Fase 5 — Chiusura
- Aumenta la versione (`APP_V` e `sw.js`), esegui tutti i test, fai commit con messaggi in italiano e pubblica (push su `main`).
- Ripubblica la funzione `api` con lo SHA del nuovo commit se hai toccato il server; applica le migrazioni se ne hai create.
- Lancia il robot di collaudo e attendi l'esito.
- Scrivi a Nicolò un riepilogo breve: cosa hai verificato, cosa hai corretto, cosa hai migliorato, cosa resta (se qualcosa richiede una sua decisione,
  fai una sola domanda con le opzioni). Chiudi con 👉 https://nicolomilan.github.io/turnario/

## Segnalazioni con allegati e Pronto intervento (v71)
- Tasto 🐞 accanto a "?": segnalazione con foto/video (niente PDF, max 4 × 50 MB). File nella cartella privata Storage `allegati`, righe in `public.uploads`: cancellati 15 giorni dopo la chiusura (max 90); segnalazioni delle persone chiuse cancellate dopo 15 giorni (`closed_at`, pulizia giornaliera `turnario-allegati-cleanup`).
- Alla creazione dell'hotel: "Genera già i turni di prova" (`demoShifts`, funzione `fillDemo`) e caricamento del planning esistente (kind `planning`).
- Compito pianificato "Turnario · Pronto intervento" (ogni ora 8-22): legge le segnalazioni nuove e gli allegati (azione `agent_inbox`, chiave `agent_key`), corregge, pubblica e importa i planning. Ha bisogno del connettore Supabase sul compito.
- Turni di prova a mano: azione `demo_fill` (chiave `agent_key`) con `months`.

## Pagina di presentazione (`sito.html`)
- `sito.html` + `sito/` (caratteri e schermate con nomi di prova): chiara di base, tasto luna/sole per la modalità notte (scelta salvata in `turnario-tema`).
- `index.html` manda a `sito.html` solo chi arriva la prima volta senza accesso salvato (chiave `turnario:sito`). Non reindirizza: app installata, link con `?` o `#`, test automatici (`navigator.webdriver`, jsdom).
- "Crea la tua attività" apre `./#crea` (modulo di registrazione). Dalla pagina di accesso c'è il link "Cos'è Turnario".

## Novità v119–v129 (11/12/2026)
- Meeting (v119): tabelle `meetings`, `meeting_guests`; chi lo crea sceglie reparto per reparto (tendina: nascosto, tutto il reparto, solo alcune persone). Chi non è invitato non lo vede.
- Installazione per ogni attività (v120): hotel, ristorante, bar/caffetteria, negozio, altro; modelli di turni pronti (`WZPRESET`); camere, tipo di hotel e PMS solo negli hotel.
- Disponibilità (v121): `availability.codes` (turni possibili in un giorno), `avail_patterns` (settimana tipo con periodo, approvata dal responsabile). Le preferenze scritte a parole non diventano più regole rigide (`soften` in `prefSetup`).
- Chat (v122): vocali fino a 5 minuti, velocità 0,75x–2,5x.
- A chiamata (v123): `contracts.min_week/max_week/notice_days/only_if_needed/offer_only`, `call_confirms`, disponibilità `kind='yes'`. Motore: `caps`, `lastResort`, regola `max_per_week`.
- Monte ore (v124): `hoursT` nel motore, `rules.hoursTarget`, `rules.maxWeekHours`.
- Spezzati (v125): `rules.splitMaxWeek`, `rules.splitMinPause`, regola `no_split`, storico `splits`.
- Picchi e festivi (v126): `dept_peaks`, `peakAdjust`; `shift_needs.weekday` 7 = festivo, 8 = prefestivo.
- Prestiti (v127): `loans`, `member_teams`.
- Controllo prima del calcolo (v128): `generate` con `precheck: true` (funzione `precheck` in logic.js). Piano Gratis (v130): 10 persone, 2 reparti da 6, 2 in direzione (`FREE`, `planRoom`, `add_department`).
- Preferenze rispettate (v129): `my_pref_report`, scheda in "I miei turni".
- Privacy (v132): timbrature abbinate sul telefono (`attLocalWho`: matricola/payroll_code, email, nome) e al server solo `m` (id) o l'impronta `h`; massimo 2 mesi (`private.attendance_retention`); `att_close_month` salva il riepilogo in `attendance_reports` e cancella le timbrature del mese. Accordo sul trattamento dei dati: `TERMS`/`TERMS_V` in main.ts, `rules.privacy {referente, accepted}`, il referente spunta ogni paragrafo (nessun "accetta tutto"); domanda "Chi si occupa della privacy?" nell'installazione. Se si cambia il testo, aumentare `TERMS_V`: il referente rispunta tutto.
- Pause (v131): sempre da scegliere (`BREAKS`, `breakCheck`): nessuna solo per spezzati e turni fino a 6 ore.
- Questionario rapido del Gratis (v133): `signup_business` con `quick` non crea reparti; al primo accesso si apre l'installazione in modalità rapida (filtro `KEEP`), `H.setup_quick` → `applySetup` nell'attività esistente, con i limiti del Gratis.
- Lavoro del giorno (v136): `occupancy.arrivals/departures`, `departments.flow` (`cleanFlow`, `save_flow`, `flowShifts`); `flowWindows`/`flowPeaks` in logic.js (copia identica nell'app); ore di punta calcolate da check-out, check-in e colazione se non scritte; pulizie = partenze + fermate × 0,5 / camere per persona; turni corti "Partenze"/"Arrivi" di preferenza ai part time. Privacy: blocco dopo 3 giorni (`termsBlocked`, `TERMS_OPEN`).
- Ritmo sonno-veglia (v139): `rhythmMode`/`rhythmJump`/`rhythmOk`/`rhythmCost` in logic.js; `rules.rhythm` 'strict' (di base) | 'soft' | 'off'; per persona `pref_profiles.rhythm` ('low' | 'normal' | 'high'); nel punteggio delle versioni (`parts.rhy`) e in `planMetrics.rhythmJumps`; chi fa più notti riceve pomeriggi invece delle mattine. Turni `optional` (es. il centrale della prova) lasciati per ultimi. 6° giorno di fila: ultima scelta.
- Ritmo (v140): livelli "Sempre" (rhythm 'strict'), "Molto/Abbastanza/Poco" (rhythm 'soft' + rhythmW 80/50/20), "Per niente" ('off'). Le 11 ore vietano già pomeriggio → mattina e notte → giorno; il ritmo aggiunge centrale → mattina, pomeriggio → centrale, mattina/centrale → notte.
