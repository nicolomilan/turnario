# Registro provvedimenti — prompt e informazioni per costruirlo e mantenerlo

> Da incollare a un agente (Officina, Direttore) quando si deve modificare o estendere questa funzione.
> Non è una consulenza legale: le regole sotto riassumono la prassi italiana. Per un licenziamento serve sempre un consulente del lavoro o un avvocato.

## Obiettivo
Un archivio riservato alla **direzione** in cui registrare gli errori e le mancanze di un dipendente con **prove** (foto, documenti, screenshot, testo incollato), **data** e **costo per l'azienda**, e da cui inviare al dipendente una **contestazione** con **ricevuta di lettura** e spazio per le sue **giustificazioni**. Lo scopo è avere un fascicolo ordinato, completo e difficile da contestare.

## Regole di legge da rispettare (Italia — riassunto, non consulenza)
1. **Art. 7 Statuto dei lavoratori (L. 300/1970)**: ogni provvedimento disciplinare (salvo il rimprovero verbale) richiede una **contestazione scritta, specifica e tempestiva** dei fatti; il dipendente può presentare **giustificazioni**, anche a voce e con l'assistenza di un sindacalista, entro **5 giorni** dalla contestazione; il provvedimento non può essere preso prima che siano passati i 5 giorni.
2. **Immediatezza**: la contestazione va fatta appena l'azienda conosce i fatti; ritardi lunghi indeboliscono il provvedimento.
3. **Specificità**: data, ora, luogo, cosa è successo, chi era presente, quale regola è stata violata. Niente accuse generiche.
4. **Codice disciplinare** del CCNL applicato affisso in luogo accessibile (o pubblicato nell'app).
5. **Recidiva**: le sanzioni più vecchie di **2 anni** non si possono più considerare.
6. **Consegna**: la ricevuta nell'app è una **prova di supporto**. Per un licenziamento la contestazione va consegnata anche **a mano con firma per ricevuta**, **PEC** o **raccomandata A/R**: l'app prepara la lettera da stampare con lo spazio per la firma.
7. **Privacy (GDPR e art. 4 Statuto)**: solo dati pertinenti; niente controlli occulti o a distanza non autorizzati; foto e documenti devono riguardare i fatti; accesso solo alla direzione; il dipendente ha diritto di accedere ai propri dati; conservazione limitata (vedi sotto).

## Come si notifica (metodi validi)
La legge chiede la **forma scritta** e una **data certa di ricezione**, da cui partono i 5 giorni. Metodi usati nella pratica:
- **Consegna a mano** con data e **firma per ricevuta** del dipendente sulla copia.
- **Rifiuto di firmare o di ricevere**: la lettera viene letta al dipendente davanti a **due testimoni** che firmano un verbale; il rifiuto non impedisce che la comunicazione si consideri ricevuta. Spesso si aggiunge anche una raccomandata.
- **Raccomandata A/R**: vale la data dell'avviso di ricevimento. Se il dipendente non la ritira, si considera conosciuta a **compiuta giacenza** (salvo prova contraria del lavoratore).
- **PEC**: se il dipendente ha una casella PEC; valgono le ricevute di accettazione e di consegna.
- Email normale, WhatsApp o avviso nell'app **non bastano da soli**.

L'**avviso nell'app** serve solo come **avviso di notificazione**: chiede al dipendente di confermare di aver ricevuto la contestazione con il metodo formale ("Confermo di averla ricevuta" / "Non l'ho ricevuta"). È una prova in più, non la notifica.

## Come funziona nell'app
- **Dove**: menu › Direzione › *Registro provvedimenti* (solo ruolo direzione), nei piani **Completo** e **Senza limiti**. In Gratis e Turni la voce ha il lucchetto e il server risponde 402; quello che è già inserito resta salvato, e chi ha ricevuto una contestazione può sempre leggerla e rispondere. Lo sviluppatore con "Vedi come" non vi accede se l'accesso alle note riservate è spento.
- **Registrare è libero**: si registra ogni episodio (persona, data e ora, categoria, titolo, descrizione, testimoni, prove anche incollate) con i **costi**: quanto è costato davvero, quanto sarebbe potuto costare e una nota su come è andata (es. ospiti partiti senza pagare, rintracciati, hanno pagato dopo una settimana: è costato 0 €, poteva costare il conto intero). I costi sono nell'angolo in alto a destra della scheda. Registrare non avvisa nessuno e non obbliga a contestare.
- **Niente si cancella**: un episodio sbagliato si **annulla** con il motivo (resta visibile, il costo esce dal totale) e si può **riaprire**. Le correzioni sono sempre possibili, ma ogni campo cambiato resta registrato con il valore prima e dopo; dopo la notifica la modifica è segnata "dopo la notifica".
- **Movimenti** (come l'estratto conto di una banca): tutti i passaggi dal più recente, raggruppati per giorno, con la variazione del costo (+/−) e il **costo totale dopo ogni movimento**, anche per una sola persona. Toccando un movimento si apre l'episodio.
- **Prove**: spazio privato, **impronta SHA-256**, ora di caricamento; le foto grandi vengono ridotte. Le prove della notifica (copia firmata, avviso di ricevimento, ricevute PEC, verbale dei testimoni) si allegano a parte. Ogni consultazione di un file da parte della direzione resta nei movimenti.
- **Contestazione**: 1) prepara la lettera (modificabile, ogni versione resta); 2) stampala e consegnala con un metodo valido; 3) **registra la notifica** (metodo, data di ricezione, riferimento, prova): da qui i 5 giorni; 4) se vuoi, **avviso nell'app** con richiesta di conferma; 5) giustificazioni del dipendente; 6) **esito** (bloccato oltre il rimprovero verbale senza notifica o prima dei 5 giorni).
- **Fascicolo** stampabile per persona con episodi, costi, documenti con impronte, lettere, notifiche, conferme, giustificazioni e tutti i movimenti.
- **Storico protetto**: la tabella dei movimenti rifiuta modifiche e cancellazioni anche a livello di database.
- **Conservazione**: episodi più vecchi di 2 anni sono segnati "oltre 2 anni" (non valgono per la recidiva).

## Comandi tecnici (per gli agenti)
- Tabelle: `incidents`, `incident_files`, `incident_events` (RLS attiva, nessuna policy: si passa solo dalla funzione `api`). Spazio file privato: bucket `incidents`.
- Azioni `api` direzione: `inc_list`, `inc_ledger` (movimenti), `inc_save` (con differenze campo per campo), `inc_void`, `inc_reopen`, `inc_note`, `inc_upload_url`, `inc_file_done` (`kind` prova o notifica), `inc_file_url`, `inc_letter`, `inc_notice` (notifica formale), `inc_alert` (avviso nell'app), `inc_close`. `inc_delete` è disattivata.
- Azioni `api` dipendente: `inc_mine` (solo episodi con avviso), `inc_open`, `inc_ack` (`received` true/false), `inc_reply`, `inc_file_url` (solo prove condivise).
- Test: `tests/ui/t40.mjs`.
- Regole: mai dati veri nel repository; mai cancellare `incident_events`; ogni modifica a questa funzione è "non banale" (serve il Direttore).
