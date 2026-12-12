# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Direzione e responsabili di reparto** di hotel e ristoranti italiani (reception, piani, sala, cucina): oggi fanno i turni del mese su Excel o su carta, di sera o tra un check-in e l'altro.
- **Personale** (anche stagionale, part time, a chiamata): guarda i turni sul telefono, chiede ferie e cambi.
- Sul sito di presentazione hotel e ristoranti contano allo stesso modo.

## Product Purpose
Turnario genera da solo i turni del mese rispettando riposi, contratti, ferie e richieste del personale. La direzione sceglie tra tre versioni, le ritocca e le pubblica: ognuno le trova sul telefono. Successo = il mese pubblicato in pochi minuti, senza telefonate per i cambi.

## Positioning
Pensato per come lavora un hotel: personale calcolato dall'occupazione presa dal gestionale (PMS: OPERA, Protel e altri), ogni reparto con le sue regole, timbrature confrontate con i turni, foglio presenze per il consulente del lavoro, portale lavoro per assumere stagionali.

## Operating Context
Browser su computer e telefono, niente da installare (PWA). Import del planning attuale da Excel, PDF o foto. Cambi tra colleghi proposti solo a chi può coprire. Funziona anche senza rete per la lettura.

## Capabilities and Constraints
- Demo pubblica senza registrazione: `demo.html` (fino a 4 persone per reparto).
- Richiesta di preventivo: `preventivo.js` (azione `lead`).
- Prezzi confermati dal titolare (10/12/2026), canone mensile per struttura: **Gratis** 0 € fino a 10 dipendenti in tutto, al massimo 2 reparti da 6 persone e 2 persone in direzione senza reparto (deciso il 12/12/2026), solo turni, con pubblicità poco invasive; **Turni 109 €/mese** e **Completo 169 €/mese** (Completo = Turni + portale lavoro) fino a 15 dipendenti; **Senza limiti 199 €/mese** = Completo con dipendenti illimitati. Sconto del 50% sui piani a pagamento "disponibile ora" (nessuna scadenza decisa: non inventarla). Attivazione e oltre i 15 dipendenti: a preventivo. Nell'app: colonna businesses.plan (free|turni|completo|illimitato, vuoto = nessun limite); chi si iscrive da solo parte da free; Gratis = max 10 persone attive (planRoom) e un annuncio della casa in fondo alla pagina, nascondibile per un giorno, senza circuiti esterni né cookie di terzi; lo sviluppatore cambia il piano dal pannello. Installazione (12/12/2026): 300 € una tantum per i piani a pagamento, ora scontata a 195 €; il Gratis si installa da solo con il questionario rapido.
- Preferenze a sezioni (v117): il dipendente indica quanto vorrebbe fare di ogni turno (percentuali) e come preferisce i giorni liberi (quanti di fila, giorno libero da solo sì/no); il responsabile decide se e quanto contano (per tutti in Regole, `rules.empPrefs`; persona per persona in Personalizza, tabella `pref_control`) e può dare indicazioni sue (`pref_profiles` side mgr), che vincono sempre. Sono preferenze, non garanzie: sul sito non promettere che vengano sempre rispettate.
- Sito di presentazione in 10 lingue (it, en UK/US, de, fr, es, pt, nl, pl, el, hr): traduzioni in `sito-i18n.js` (si scrive in italiano e si traduce a tappe: vedi `I18N_TODO()`), scelta salvata nel browser e in `?lang=`. L'app è solo in italiano e inglese: non dire il contrario.
- Sito statico su GitHub Pages, tutto deve restare gratuito. Repo pubblico: niente dati personali.
- Dati su server in Europa; di ogni persona servono solo nome (senza cognome) ed email.

## Brand Commitments
- Posizionamento: per hotel, ristoranti e ogni attività a turni (non solo hotel); le funzioni da hotel (occupazione dal PMS) si presentano come "negli hotel…".
- Nome: Turnario. Lingua: italiano semplice, frasi corte, nessun gergo tecnico.
- Logo: cronometro con foglio di calendario su fondo blu LinkedIn #0A66C2 (`icons/logo.svg`). Il logo non si cambia.

## Evidence on Hand
- Schermate reali con nomi di prova: `sito/img/` (planning Front Office di dicembre, I miei turni, Chiedi un giorno libero, In turno oggi), in versione chiara e scura.
- Nessun cliente, recensione, numero di utenti o statistica da citare: non inventarli.

## Product Principles
1. Mostrare il prodotto vero, non promesse: la griglia dei turni e la demo valgono più di ogni frase.
2. Una sola azione principale: provare la demo.
3. Parlare come un collega di reparto, non come un software gestionale.
4. Rispetto per chi lavora: riposi, disconnessione, privacy della chat.

## Accessibility & Inclusion
Leggibile da chi ha poca dimestichezza col computer; deve funzionare bene sul telefono; rispettare "riduci animazioni"; contrasti AA.
