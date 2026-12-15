# Turnario · istruzioni per Claude Code

Rispondi in italiano semplice: il titolare scrive dal telefono. Le regole dell'azienda di agenti (privacy, database, versioni, test, pubblicazione) sono in `AGENTI.md` e valgono sempre: leggilo prima di lavorare.

## Vedere il sito (Playwright MCP)
Il progetto ha due browser collegati come strumenti MCP (`.mcp.json`, file in `.claude/mcp/`):
- `playwright`: **WebKit (Safari) come iPhone 15**, 393×659, touch, italiano, ora di Roma. È il browser principale: Turnario si usa soprattutto dal telefono.
- `playwright-chrome`: **Chrome da computer**, 1280×800, per il confronto.

Entrambi: screenshot (`browser_take_screenshot`), struttura della pagina (`browser_snapshot`), clic e moduli, console (`browser_console_messages`), richieste di rete (`browser_network_requests`), JavaScript nella pagina (`browser_evaluate`, `browser_run_code_unsafe` per `page.reload()`), verifiche (`browser_verify_*`), coordinate (vision). Il service worker è bloccato, così si vede sempre il codice appena modificato. Gli screenshot vanno in `.claude/mcp/out/` (escluso da git).

Alla prima apertura del progetto Claude Code chiede di approvare i due server: vanno approvati (con `/mcp` si controlla lo stato). Se gli strumenti `mcp__playwright__*` non ci sono, usa il controllo di riserva qui sotto: fa le stesse verifiche via Bash.

## Anteprima
- Avvia il server in background e lascialo acceso: `node .claude/mcp/anteprima.mjs` → http://127.0.0.1:4321/ (solo in locale, niente cache).
- `index.html` reindirizza a `sito.html` chi arriva la prima volta. Per aprire l'app usa **http://127.0.0.1:4321/?anteprima** (qualsiasi parametro evita il reindirizzamento).
- Il server Supabase accetta richieste da localhost. **Non accedere con account veri e non creare dati**: il database è quello di produzione. Per provare l'app da dentro usa i test interni (`tests/ui/`), che simulano il server.
- Controllo di riserva senza MCP: `node .claude/mcp/controlla.mjs [pagine...] [--attesa ms] [--ridotte] [--full] [--tag nome]` (`--ridotte` = con "riduci animazioni") apre ogni pagina su iPhone (WebKit) e su computer (Chrome), salva gli screenshot e stampa errori di console, richieste fallite, pagine che escono dallo schermo e immagini rotte. Gli screenshot si guardano con lo strumento Read.

## Ciclo obbligatorio per ogni modifica che si vede (HTML, CSS, JS)
1. Apri la pagina interessata su iPhone (WebKit) e fai lo screenshot **prima**.
2. Guarda davvero lo screenshot (con Read o con l'immagine restituita dallo strumento), non solo il DOM.
3. Leggi console e, se serve, richieste di rete. Ispeziona il DOM e gli stili calcolati (`getComputedStyle`) dell'elemento sbagliato.
4. Trova la causa vera (quale regola, quale file, quale riga). Niente CSS a caso.
5. Modifica il codice.
6. Ricarica (`page.reload()` o di nuovo `browser_navigate`) e aspetta il caricamento.
7. Fai lo screenshot **dopo** e confrontalo con il prima e con il risultato atteso.
8. Prova la funzione toccata (clic, moduli, scorrimento) e ricontrolla la console: zero errori nuovi.
9. Ripeti su Chrome computer (o su `browser_resize` 1280×800) se la modifica tocca anche il computer.
10. Se non è giusto, ricomincia dal punto 3. Dopo 5 giri senza risultato fermati, rianalizza la causa e spiega il blocco.

11. **Procedura extra, sempre, dopo i controlli qui sopra** (decisione del titolare, 15/12/2026), per le modifiche al sito di presentazione che si vedono sul telefono:
    - pubblica con il riquadro di misura attivo solo con `?misura` (in `sito.html`, variabile `MIS`: scrive a schermo, a ogni fotogramma, posizione della sezione, scorrimento, `visualViewport`, `innerHeight`, `clientHeight` e i valori nel momento dell'aggancio);
    - chiedi al titolare un video registrato sull'iPhone vero aprendo `sito.html?misura`;
    - analizza il video fotogramma per fotogramma (movimento misurato e numeri del riquadro), non con pochi screenshot.
    - Il riquadro resta nel codice per i controlli successivi; chi apre il sito senza `?misura` non lo vede.

Non dire mai "risolto" se non hai visto lo screenshot dopo la modifica e la console pulita. Nel messaggio finale indica cosa hai verificato e su quale browser.

Prima del commit valgono comunque le regole di `AGENTI.md` (test interni `sh tests/ui/run.sh`, versione in `sw.js` e `APP_V` per le modifiche all'app).

## Limiti noti dell'ambiente
- WebKit di Playwright su Linux **non disegna `backdrop-filter`** (sfocatura dei pannelli "vetro"): il colore semitrasparente c'è, la sfocatura no, e il testo sotto si legge. Su iPhone vero funziona. Prima di "correggerlo", confronta con Chrome: se lì è sfocato, non è un difetto del sito.
- Chrome in Playwright MCP non risulta come browser automatico (`navigator.webdriver` falso): su `/` viene mandato a `sito.html`. Usa `?anteprima`.
- `status.html` interroga il calendario con un codice finto: il 404 in console è voluto.
- Nel cloud il browser esce in rete tramite il proxy dell'ambiente (`.claude/mcp/avvia.mjs` lo passa da solo). Servono tra gli indirizzi consentiti dell'ambiente: `cdn.jsdelivr.net`, `unpkg.com`, `tsqxwhfdkqaychjdggvs.supabase.co`, `nicolomilan.github.io`; per installare WebKit anche `cdn.playwright.dev` e `playwright.download.prss.microsoft.com`.
- WebKit si installa al primo avvio del server MCP se manca (`npx playwright install --with-deps webkit`), cosa che può richiedere un paio di minuti. Lo script di avvio dell'ambiente cloud lo fa in anticipo.
