# Design · sito di presentazione (sito.html)

Riferimento scelto dal titolare: livello di cura di Apple, struttura classica dei siti software.

## Colori
- Chiaro (dal 19/12/2026, proposta C del titolare): fondo #ffffff, tessere #f5f5f7, testo #1d1d1f, secondario #6e6e73, linee #d2d2d7. Tinta unita con un alone blu leggerissimo in cima; luci e sfumature solo nei blu dell'app, niente ambra, rosa o viola.
- Scuro (dal 19/12/2026, B · Nero): fondo #000000, tessere #121214 / #18191C, testo #F2F3F5, secondario #9EA3AB, linee #2A2C31. Luci e sfumature solo in blu (#0A66C2, #1A73D9, #3D8BEB, #6CB4FF), anche la pillola delle novità.
- Accento: blu del logo #0A66C2 (pulsanti, tessera "occupazione", bordo del piano Completo). Link su scuro #6CB4FF.
- Sfumatura del marchio (`--grad`) per i dettagli che devono brillare (titolo d'apertura, numeri, barre, bordi luminosi), solo nei blu: chiaro #004F9E → #0A66C2 → #3D8BEB; scuro, più luminosa, #B9DAFF → #6CB4FF → #1A73D9. Mai sul testo lungo.
- Colori dei turni (dal 24/12/2026, com'erano fino alla v153): ogni turno ha la sua tinta piena con la sigla bianca, e i turni sono la sola cosa colorata dell'app e del sito. Di partenza: mattina #D97706, pomeriggio #2563EB, notte #4C1D95 (sul sito #5B3FD1), colazione e centrale #0F9F6E, sera #BE123C, giornata #0E7490. Il colore è salvato per ogni turno dell'hotel (`shift_types.color`); nello stesso reparto due turni non hanno mai la stessa tinta (`coloraTurni` in `index.html`). Tutto il resto resta nero, grigio e blu. Rosso solo per avvisi, festivi e "non posso".

## App (index.html), stesso stile dal 19/12/2026 (v153)
- Accento #0A66C2 (testo blu #0A5DB0; su scuro #1A73D9, testo #6CB4FF). Fondo chiaro #F2F2F7 in tinta unita con un alone blu leggerissimo in cima (niente luci colorate); scuro nero #000000 con tessere #121214, solo blu. Pagina di accesso nel tema scuro: per ora restano le luci calde di prima.
- La sfumatura del marchio (solo blu, come nel sito) va su barra di caricamento, cifre grandi, titolo della pagina di accesso e anello della scheda attiva nella barra in basso; un pallino colorato per ogni gruppo del menu.
- Con "riduci animazioni" tutto fermo; con i colori forzati del sistema si torna ai colori pieni.

## Caratteri
Caratteri di sistema (SF su iPhone e Mac). Titoli 700 con interlinea stretta e tracking negativo (-0.03/-0.035em); testo 17px.

## Forme e ritmo
- Tessere con angoli 28px, pulsanti a pillola, nessuna ombra tranne sotto i telefoni.
- Sezioni alternate: bianco, grigio #f5f5f7, una sezione scura a tutta pagina (nera in tinta unita nel tema chiaro; nera con un alone blu nel tema scuro).
- Spazio verticale delle sezioni 88–140px; titoli centrati di due righe brevi.

## Movimento
Apertura che sale e si mette a fuoco; caselle dei turni che cadono in sequenza; selettore del reparto con la pillola che scivola; sezioni che salgono a scaglioni allo scorrere; telefoni con leggero effetto profondità (dove il browser lo supporta); prezzi che contano fino alla cifra; domande che si aprono morbide; barra blu di lettura in alto; fascia di controllo che passa sulla griglia prima dei turni; caselle che si ingrandiscono al passaggio con nome e orario; nomi delle tre versioni che scorrono; linee dei passi che si disegnano; titolo finale parola per parola; telefoni che si inclinano seguendo il mouse. Tutto spento con "riduci animazioni".

## Componenti
Controllo a segmenti per il reparto, griglia dei turni vera (logic.js), tessere a mosaico di larghezze diverse, due piani prezzo, domande con <details>.

## Scorrimento guidato (v98)
- Apertura: il testo sfuma e sale mentre si scende; la griglia parte inclinata in prospettiva e si raddrizza.
- Calendario: sul telefono scorre da solo verso destra mentre si scende; si può comunque trascinare a mano (il tocco ha la precedenza per 0,7 s).
- "Come funziona" (computer): sezione fissata per tre schermate; a sinistra i passi con la barra che si riempie, a destra una scena per passo (file che entrano nella griglia, tre versioni a ventaglio, schermata bloccata con notifiche).
- Testo della direzione che si accende parola per parola; bagliore blu dietro il telefono.
- Luce che segue il mouse sulle tessere, gestionali in scorrimento continuo (sempre attivo, anche con "riduci movimento" ma più lento; trascinabili a mano in entrambe le direzioni, si fermano al tocco), bordo vivo rotante sul piano Completo, pulsanti magnetici.
