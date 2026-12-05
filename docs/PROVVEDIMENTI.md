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

## Come funziona nell'app
- **Dove**: menu › Direzione › *Registro provvedimenti* (solo ruolo direzione). Lo sviluppatore con "Vedi come" NON vi accede se l'accesso alle note riservate è spento.
- **Scheda di un episodio**: persona, data e ora del fatto, categoria (ritardo, assenza ingiustificata, errore operativo, danno, comportamento, sicurezza, altro), titolo, descrizione dettagliata, **costo stimato in €**, **prove** (foto, PDF, documenti; si possono **incollare** immagini e testo), testimoni.
- **Prove**: ogni file viene salvato in uno spazio privato, con **impronta SHA-256** e ora di caricamento: chi la verifica può dimostrare che il file non è stato cambiato. Le foto vengono ridotte per stare nel piano gratuito.
- **Stati**: *Bozza* (modificabile o eliminabile) → *Contestato* (non si modifica più; si possono aggiungere prove, segnate "aggiunte dopo") → *Giustificazioni ricevute* → *Chiuso* con esito (archiviato, rimprovero verbale, richiamo scritto, multa, sospensione, licenziamento).
- **Contestazione**: la direzione rivede il testo della lettera (preparato dall'app con i fatti, la data e i 5 giorni), la invia; il dipendente riceve notifica e una pagina *Comunicazioni della direzione* dove la legge, vede le prove condivise, tocca **"Ho letto"** (ricevuta con data, ora e dispositivo) e scrive le **giustificazioni** o chiede di essere **ascoltato**.
- **Storico immutabile**: ogni passaggio (creazione, prove, invio, apertura, ricevuta, risposta, esito) viene registrato con data e autore e non si cancella.
- **Fascicolo**: stampa o PDF per persona con tutti gli episodi, i costi, le prove (elenco con impronte) e lo storico; lettera di contestazione stampabile con firma per ricevuta.
- **Costi**: totale per persona e per periodo, per valutare il danno.
- **Conservazione**: episodi chiusi più vecchi di 2 anni vengono segnalati come "non più utilizzabili per la recidiva"; la cancellazione resta una scelta della direzione.

## Comandi tecnici (per gli agenti)
- Tabelle: `incidents`, `incident_files`, `incident_events` (RLS attiva, nessuna policy: si passa solo dalla funzione `api`). Spazio file privato: bucket `incidents`.
- Azioni `api` direzione: `inc_list`, `inc_save`, `inc_delete` (solo bozze), `inc_upload_url`, `inc_file_done`, `inc_file_url`, `inc_contest`, `inc_close`, `inc_note`.
- Azioni `api` dipendente: `inc_mine`, `inc_open`, `inc_ack`, `inc_reply`, `inc_file_url` (solo file condivisi di una contestazione propria).
- Test: `tests/ui/t40.mjs`.
- Regole: mai dati veri nel repository; mai cancellare `incident_events`; ogni modifica a questa funzione è "non banale" (serve il Direttore).
