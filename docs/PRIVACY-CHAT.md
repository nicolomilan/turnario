# Chat aziendale e notifiche: analisi privacy (dicembre 2026)

> Analisi tecnica e di buon senso, **non è una consulenza legale**. Prima di vendere il servizio a un hotel
> conviene farla rileggere a un consulente privacy/del lavoro.

## In breve
Una chat di lavoro dentro Turnario **si può fare** ed è anzi più sicura di WhatsApp sul telefono personale
(numeri privati esposti ai colleghi, chat private e di lavoro mescolate, nessun controllo su quanto restano i messaggi).
Diventa un problema solo se il datore di lavoro può **leggere o controllare** le conversazioni dei dipendenti.
Quindi la regola è una sola: **la chat è uno strumento per lavorare, non per controllare.**

## I punti di legge che contano (Italia)
| Tema | Cosa dice in sostanza | Cosa facciamo |
|---|---|---|
| **Controllo a distanza** (art. 4 Statuto dei lavoratori, L. 300/1970 modificata nel 2015) | Strumenti da cui deriva anche la possibilità di controllare i lavoratori richiedono accordo sindacale o autorizzazione dell'Ispettorato, salvo gli strumenti usati per fare il lavoro; e i dati raccolti si possono usare solo con un'informativa adeguata. | La direzione **non ha nessuna funzione** per leggere, cercare o esportare i messaggi altrui. Niente conferme di lettura visibili, niente stato "online", niente statistiche su chi scrive quanto. Così la chat non è uno strumento di controllo. |
| **Segretezza della corrispondenza** (art. 15 Costituzione) e indicazioni del Garante su email e chat di lavoro | Il datore non può leggere in modo sistematico la corrispondenza dei dipendenti; servono regole chiare e conservazione breve. | Messaggi diretti leggibili solo dalle due persone. Le chat di team le leggono solo i membri del team. |
| **Indagini sulle opinioni** (art. 8 Statuto) | Vietato raccogliere opinioni politiche, sindacali, religiose dei lavoratori. | Nessuna analisi dei contenuti, nessuna ricerca per parole, nessuna "intelligenza artificiale" sui messaggi. |
| **GDPR: minimizzazione e conservazione** (artt. 5 e 25) | Solo i dati necessari, per il tempo necessario. | Solo testo (niente foto, allegati, posizione), massimo 1000 caratteri, i messaggi spariscono dopo 30/90/180 giorni (scelta dell'hotel, base 90). |
| **GDPR: informativa** (art. 13) | Chi usa il servizio deve sapere cosa succede ai dati. | Alla prima apertura la chat mostra un avviso breve; la pagina Privacy dell'app spiega la chat. |
| **Ruoli GDPR** (art. 28) | L'hotel è *titolare*, il fornitore di Turnario è *responsabile*: serve un accordo scritto (DPA). | Da preparare prima del primo hotel cliente (modello standard). Supabase (server a Francoforte, UE) è sub-responsabile. |
| **Dati sanitari** (art. 9) | Vanno protetti di più. | Avviso nella chat: "non usarla per dati sanitari o personali delicati". La malattia resta gestita solo come giorno di assenza. |
| **Riposo e disconnessione** | Rispetto dei riposi; la disconnessione è prevista per il lavoro agile (L. 81/2017) e consigliata in generale. | Ore di silenzio personali: di notte le notifiche (anche della chat) non suonano; restano nell'app. |

## Cosa resta tecnicamente possibile (trasparenza)
- I messaggi sono cifrati durante il viaggio (HTTPS) e sul disco del server, ma **non** "da un capo all'altro" come WhatsApp:
  chi gestisce il server potrebbe tecnicamente leggerli. Per questo: nessuna schermata per lo sviluppatore che li mostri,
  tabelle chiuse a tutti tranne il server, e accesso solo per manutenzione o su richiesta formale dell'hotel (es. autorità giudiziaria).
- "Segnala" su un messaggio: manda alla direzione **solo quel messaggio**, per molestie o abusi. È l'unico modo in cui la direzione vede un contenuto.

## Decisioni del titolare (8 dicembre 2026)
1. **Messaggi scaduti**: si cancellano davvero dal database (ogni notte), non solo nascosti.
2. **Messaggi cancellati da chi li ha scritti**: il testo viene cancellato subito anche dal database.
3. **Copie dei messaggi segnalati**: restano 12 mesi, poi si cancellano.
4. **Segnalazioni**: la direzione vede il nome di chi segnala.
Resta da preparare l'accordo DPA da far firmare agli hotel prima di usare la chat con dipendenti veri.
Pulizia notturna: `supabase/migrations/20261208150000_chat_conservazione.sql`.
