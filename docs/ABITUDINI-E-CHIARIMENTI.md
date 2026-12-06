# Abitudini sulle richieste e richiesta di chiarimenti

## Abitudini sulle richieste (Report direzione)
Per ogni persona, ultimi 3/6/12 mesi: richieste di cambio o giorno libero, quante fatte **dopo la pubblicazione**,
richieste dei colleghi ricevute e accettate (% di aiuto), ferie, permessi, "non posso" e richieste a orario,
risposte alle domande di accorciare una richiesta, **episodi e giorni di malattia (solo il numero)**.

Segnali automatici (spunti per parlarne, non giudizi): cambia spesso dopo la pubblicazione · non accetta mai / accetta
raramente le richieste dei colleghi · chiede ma non ricambia · spesso non risponde. **La malattia non è mai un segnale.**

Regole di privacy seguite (GDPR art. 5: minimizzazione, limitazione della conservazione; Garante: i motivi delle
assenze non si diffondono):
- solo numeri, mai il motivo di un'assenza; visibili solo alla direzione (`needDirection`);
- ogni dipendente vede i propri numeri nel profilo ("I miei numeri") — trasparenza;
- finestra massima 12 mesi; nessuna decisione automatica;
- all'hotel: informativa ai dipendenti; se usa i dati per valutare le persone, sentire il consulente su una DPIA (art. 35).

## Richiesta di chiarimenti (Registro provvedimenti)
Prima (o al posto) della contestazione, la direzione chiede "la sua versione". La persona può scegliere i motivi
(non conoscevo la procedura, nessuno mi aveva avvisato, mancavano informazioni o strumenti, troppo lavoro,
istruzioni poco chiare, è andata diversamente) e scrivere. Se indica un problema di informazioni/procedure,
la scheda lo evidenzia: prima di contestare conviene verificarlo.

Promemoria mostrato a entrambi: **non è una contestazione disciplinare** (art. 7 Statuto dei lavoratori), non fa
partire i 5 giorni per le difese e non è una sanzione. La contestazione resta quella scritta, notificata con un metodo
valido. Tutto (richiesta, lettura, risposta) finisce nei movimenti immutabili della scheda.

API: `people_habits`, `my_habits`, `inc_ask`, `inc_ask_seen`, `inc_ask_reply`. Test: `tests/ui/t44.mjs`.

## Verifica del 6 dicembre 2026 (v59)
- Abitudini: il server ora legge tutte le righe (prima si fermava a 1000 per tabella: negli hotel grandi i numeri sarebbero stati più bassi del vero) e conta i giorni di malattia dalle date (le assenze segnalate al momento hanno `days = 0`, quindi risultavano sempre 0 giorni). Calcolo spostato in `logic.js` (`habitsRows`) e provato in `tests/ui/t45.mjs`.
- Conservazione: i riepiloghi considerano al massimo 12 mesi anche se si chiede di più.
- Informativa ai dipendenti (art. 13 GDPR) pronta nell'app: Report direzione › "Informativa ai dipendenti" e finestra delle abitudini (copia o stampa). Non è una consulenza legale; ricorda la DPIA (art. 35) e l'art. 4 dello Statuto per usi valutativi.
- La scheda delle abitudini NON viene aggiunta da sola al report mensile (riguarda dati delle persone: deve essere una scelta della direzione). C'è il tasto "Aggiungi al report".
- "I miei numeri" del dipendente mostra gli stessi numeri della direzione (ferie in giorni, permessi in ore, malattie solo come numero, richieste in ritardo).
- Collaudo: nuova prova del server (`e2e/tests/server.spec.js`, solo letture) per `people_habits`, `my_habits`, `inc_mine`, `inc_ask*`.
