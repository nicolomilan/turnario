# Design · sito di presentazione (sito.html)

Riferimento scelto dal titolare: livello di cura di Apple, struttura classica dei siti software.

## Colori
- Chiaro: fondo #ffffff, tessere #f5f5f7, testo #1d1d1f, secondario #6e6e73, linee #d2d2d7.
- Scuro (dal 18/12/2026, scelta del titolare: "non triste"): fondo blu notte #05060b, tessere #0f111a / #151826, testo #f5f5f7, secondario #a1a1aa, linee #2e3242. Niente nero pieno.
- Accento: blu del logo #0A66C2 (pulsanti, tessera "occupazione", bordo del piano Completo). Link su scuro #6CB4FF.
- Sfumatura del marchio (`--grad`) per i dettagli che devono brillare (titolo d'apertura, numeri, barre, bordi luminosi): chiaro #D97706 → #E11D48 → #7C3AED → #2563EB; scuro, più luminosa, #FBBF24 → #FB7185 → #C084FC → #60A5FA. Mai sul testo lungo.
- Colori dei turni presi dai reparti dell'app (mattina ambra, pomeriggio blu, notte viola).

## App (index.html), stesso stile dal 18/12/2026 (v149)
- Accento #0A66C2 (testo blu #0A5DB0; su scuro #1A73D9, testo #6CB4FF). Fondo chiaro #EEF1F6 con luci colorate sfumate dietro (blu, ambra, viola, rosa); scuro #070912 blu notte con le stesse luci più ampie.
- La sfumatura del marchio va su barra di caricamento, cifre grandi, titolo della pagina di accesso e anello della scheda attiva nella barra in basso; un pallino colorato per ogni gruppo del menu.
- Con "riduci animazioni" tutto fermo; con i colori forzati del sistema si torna ai colori pieni.

## Caratteri
Caratteri di sistema (SF su iPhone e Mac). Titoli 700 con interlinea stretta e tracking negativo (-0.03/-0.035em); testo 17px.

## Forme e ritmo
- Tessere con angoli 28px, pulsanti a pillola, nessuna ombra tranne sotto i telefoni.
- Sezioni alternate: bianco, grigio #f5f5f7, una sezione scura a tutta pagina (nera nel tema chiaro; nel tema scuro blu notte #0a0b14 con luci viola e rosa).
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
