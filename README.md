# Turnario

Turni mensili automatici per hotel e ristoranti, con scambi tra colleghi ("vince il primo che accetta").

## Struttura
- `index.html`: il sito (un solo file), pubblicato con GitHub Pages. È già collegato al progetto Supabase `turnario`.
- `supabase/functions/api/`: funzione server (Edge Function `api`) con tutta la logica:
  - `logic.js`: generazione turni, ricerca scambi, controllo regole (riposo minimo, giorni di fila)
  - `permessi.js`: permessi di poche ore, cioè come cambia il turno e quante ore si scalano
  - `index.ts`: login/registrazione, personale, richieste, accettazione atomica, notifiche ed email

## Pubblicazione
Il sito è pubblicato con GitHub Pages dal branch `main`: https://nicolomilan.github.io/turnario/
La funzione `calendar` fornisce a ogni dipendente un calendario in abbonamento (iPhone e Google Calendar).

## Email (Resend)
Le notifiche in app funzionano già. Per mandare anche le email:
1. Su Resend aggiungi e verifica un dominio (es. `tuohotel.it`).
2. In Supabase → Edge Functions → Secrets imposta:
   - `RESEND_API_KEY` = la chiave Resend
   - `EMAIL_FROM` = `Turnario <turni@tuohotel.it>`
   - `APP_URL` = l'indirizzo del sito pubblicato

## Sicurezza
- Il browser può solo **leggere** i dati della propria attività (RLS). Tutte le modifiche passano dalla funzione `api`, che controlla ruolo e regole.
- Gli account del personale li crea il responsabile, con password temporanea da cambiare al primo accesso.

## Permessi di poche ore
- Un permesso con gli orari (`leaves.time_from`, `time_to`) non è mai un giorno intero. Lo decide solo chi prepara i turni del reparto (o la direzione).
- Turni già pubblicati: se approvato, la casella prende l'orario accorciato (`assignments.custom_*`, due pezzi se la persona esce e rientra) oppure diventa riposo. In `leaves.cut` resta com'era prima: annullando il permesso il turno torna intero, anche se la casella è stata spostata.
- Turni da generare: prima si cerca un turno che non tocca quelle ore, se non c'è si accorcia. Nella scheda "Prima di calcolare" si può scegliere il giorno libero (`permit_mode`).
- Le ore scalate sono solo quelle in cui la persona avrebbe lavorato. Con il giorno libero non se ne scala nessuna.

## Limiti attuali
- Una richiesta di libero deve stare dentro un singolo mese (max 14 giorni).

## Sviluppo con verifica visiva
Claude Code vede il sito con Playwright MCP: WebKit come iPhone 15 e Chrome da computer (`.mcp.json`, file in `.claude/mcp/`). Anteprima locale: `node .claude/mcp/anteprima.mjs` → http://127.0.0.1:4321/?anteprima. Controllo rapido di tutte le pagine con screenshot: `node .claude/mcp/controlla.mjs`. Il metodo di lavoro (screenshot prima e dopo, console, ciclo di correzione) è in `CLAUDE.md`.
