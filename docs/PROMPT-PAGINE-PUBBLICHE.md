# Prompt: pagine pubbliche di Turnario (sito, demo e ogni pagina nuova)

Usalo così com'è quando si crea o si rifà una pagina pubblica (`sito.html`, `demo.html`, `lavoro.html`, `privacy.html`, `status.html` e future).

---

Rifai la pagina `<NOME>.html` di Turnario perché sembri **la stessa cosa del sito di presentazione** (`sito.html`). Chi passa da una pagina all'altra non deve accorgersi di aver cambiato pagina.

**Stile (prendilo da `sito.html`, non inventarlo)**
- Colori e variabili del blocco `:root` / `[data-theme=dark]` di `sito.html`: bianco/nero, grigi Apple, blu `#0A66C2` per i pulsanti principali. Niente bordeaux, niente colori vecchi.
- Font di sistema (`--sys`), titoli grandi e stretti (`.big`, `.h2`, `.sub`). Niente caratteri con le grazie.
- Pulsanti a pillola (`.btn .btn-blue`), link «›» (`.more`), selettori a segmenti con il cursore che scorre (`.seg` + `.thumb`).
- Stessa barra in alto (logo, link alle sezioni del sito, lingua con bandiera, modalità notte, Accedi, Inizia) e stesso piè di pagina.
- Griglia dei turni identica a quella in cima al sito (`.board`, `table.g`, colori dei turni uguali).
- Icone solo SVG, mai emoji.
- Modalità notte salvata in `turnario-tema`, come nel sito.

**Lingue**
- Carica `sito-i18n.js` e chiama `translatePage()`.
- Lingue del sito: si lavora **solo in italiano** e si traduce **a tappe** (prima di mostrare il sito all'estero, quando una parte è approvata, al massimo ogni 1-2 settimane). Le frasi nuove vanno in fondo a `K` in `sito-i18n.js`, senza toccare le traduzioni: finché non sono tradotte restano in italiano solo loro. `I18N_TODO()` elenca quelle da tradurre; alla tappa si aggiungono in fondo a tutte e 9 le lingue, nello stesso ordine, e `I18N_CHECK()` deve dare numeri uguali.
- I testi creati da JavaScript passano da `T('…')`.

**Contenuti**
- Posizionamento: «per hotel, ristoranti e ogni attività a turni». Le funzioni solo da hotel si scrivono «negli hotel…».
- Niente promesse che l'app non mantiene (es. «rispetta sempre le preferenze»: sono preferenze, decide il responsabile).
- Il piano Gratis esiste: il pulsante principale è «Inizia gratis» (`./#crea`); «Chiedi un preventivo» è secondario (`data-preventivo`).
- Un solo pulsante fisso «Contattaci per un preventivo», che compare dopo che si è provato o scorso, per non coprire i contenuti.

**Controlli prima di pubblicare**
- Screenshot a 1440 px e a 390 px, chiaro e scuro, e in una lingua diversa dall'italiano: niente testo tagliato, niente elementi che escono dallo schermo, nessun errore in console.
- Movimento ridotto rispettato (`prefers-reduced-motion`).
