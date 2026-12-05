# Revisione completa di Turnario — dicembre 2026

Quattro revisori (agenti di sola lettura) hanno controllato tutto il progetto per area. Qui l'elenco completo; ✅ = già fatto, 🛠 = assegnato all'Officina (schede GitHub con etichetta `revisione`).

## Fatto subito
- ✅ Menu più corto: Richieste e Ferie in "Da gestire" (chi fa i turni) o "Richieste" (dipendente); Report ed export sotto "Direzione"; Regole flessibili dentro la pagina Regole.
- ✅ Sicurezza: solo il robot di collaudo (account di prova, accesso con password) può segnalare o chiudere il collaudo; `dev_bootstrap` spento.
- ✅ Limiti di legge nelle regole flessibili: mai meno di 8 ore tra due turni, mai più di 8 giorni di fila.
- ✅ Testi: assistente e guida aggiornati ("I miei turni"), calendario (promemoria a scelta), saldo ore ("compresi i turni già pianificati"), descrizione "riposi di fila" dalle regole.
- ✅ Comunicazioni della direzione: "Carico…" invece di "Nessuna comunicazione", conferma prima di inviare le giustificazioni, testo non perso.
- ✅ Pulsante "?" dell'assistente in basso a destra (non copre più i giorni).

## Turni e generatore (🛠 #revisione-turni)
1. Regole flessibili: tetto mensile di eccezioni per persona invece del sorteggio per candidato.
2. Riposo settimanale controllato settimana per settimana, non solo sul mese.
3. Turni notturni che iniziano a mezzanotte (campo "notturno" sul codice turno).
4. Weekend a cavallo di due mesi contati per weekend libero ed equità.
5. Santo Patrono configurabile tra i festivi.
6. Scheda versioni: dettaglio per team quando si generano più team insieme.
7. Modifica cella: menu con i codici invece dei tocchi in sequenza; avviso al dipendente se il mese è pubblicato.
8. "Riporta in bozza": avviso al team.
9. Controlli prima di pubblicare: elenco cliccabile e "pubblica comunque".
10. Una sola scheda della cella (modifica, blocco, orario) invece di tre modalità.
11. Regole: pagina divisa in schede (Codici turno, Vincoli e priorità, Squadra, Stagioni); scala di priorità e regole flessibili in una sola schermata; conferma prima di eliminare un turno.
12. Pianificazione a settimane/quindicine e controllo delle ore settimanali da contratto (grande).

## Dipendente (🛠 #revisione-dipendente)
1. Calendario: allarme "la sera prima" in formato standard (UTC) e ferie/riposi come eventi.
2. "Perché questi turni?": regole lette dalle impostazioni dell'hotel.
3. "I miei turni" in schede (Mese / Disponibilità / Bacheca / Ore); azioni del giorno in un pannello.
4. "La mia settimana" e "Prossimo turno" indipendenti dal mese visualizzato.
5. Disponibilità: il telefono mostra quello che ha salvato il server; griglia bloccata a turni pubblicati; contatori "2/4 nel mese, 1/3 questa settimana"; scadenza con il mese scritto.
6. Testi: scambio senza "serve l'ok" se l'approvazione è spenta; ferie con giorni contati e saldo prima dell'invio; bacheca con nome e orario del turno.
7. Notifiche lette solo quando viste e collegate alla richiesta.
8. Accesso con QR su iPhone: guida "Aggiungi alla Home" e codice conservato.
9. Inglese completo (anche assistente e date).
10. Annunci: pallino "non letto" nel menu.

## Direzione e report (🛠 #revisione-direzione)
1. Un solo costo orario per Report direzione e Costi.
2. Saldo ore: ferie per contratto a 5 giorni, mesi vuoti, ora di Roma.
3. Consuntivo con le timbrature (pianificato / timbrato / differenza), straordinari settimanali, ore notturne e festivi lavorati.
4. Conservazione timbrature: cancellazione automatica secondo i mesi impostati (GDPR).
5. Export paghe: ferie solo nei giorni lavorativi; tipi di assenza (ROL, ex festività, infortunio, maternità, L.104); colonne notturno/festivo/straordinario; "chiudi il mese" con copia congelata.
6. Stampa con intestazione aziendale e firma; CSV dai dati e non dal testo della pagina.
7. Contratti: data di fine; ex festività separate dal ROL; ROL secondo le dimensioni dell'azienda.
8. Rimozione di una persona: chiudere codici di accesso e richieste aperte; codici con scadenza.
9. Dipendente: scaricare i propri dati (art. 15 GDPR); documenti di lavoro con scadenze (idoneità, HACCP, sicurezza).
10. Registro provvedimenti: codice disciplinare nell'app, promemoria di immediatezza, archiviazione programmata delle prove.

## Tecnica, sicurezza e affidabilità (🛠 #revisione-tecnica)
1. Unificare le catene di override (navItems, render, V.turni…) e dividere index.html e main.ts per area.
2. Caricare la mappa solo quando serve; fissare la versione di supabase-js; service worker "prima la copia salvata".
3. `limit()` deve bloccare se il contatore non risponde (login, iscrizione).
4. Codici di accesso con scadenza e tentativi limitati; cancellazione hotel reversibile e registrata.
5. Migrazioni e regole di sicurezza del database nel repository, con test dei permessi per azione e ruolo.
6. `api()` con tempo massimo, nuovi tentativi e messaggio "sei offline"; protezione dal doppio invio.
7. `t31` e le prove nel browser dentro `run.sh`; test interni anche su GitHub a ogni modifica.
8. Robot di collaudo su un hotel di prova isolato e con i percorsi principali (cambio, pubblicazione, ferie).
9. Sentinella limitata lato app; dati personali tolti dai messaggi d'errore e cancellati dopo 90 giorni.
10. CORS limitato al dominio del sito.
