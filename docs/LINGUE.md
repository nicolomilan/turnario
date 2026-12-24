# Le lingue dell'app

L'app parla dieci lingue: italiano, inglese, tedesco, francese, spagnolo, portoghese, olandese, polacco, greco e croato.
Si lavora **solo in italiano**: pagine, avvisi ed email si scrivono in italiano, e un traduttore li cambia subito prima che si vedano.

## Dove stanno le cose

| Cosa | File |
| --- | --- |
| Dizionari dell'app, uno per lingua | `lingue/<sigla>.json` |
| Dizionario degli avvisi (notifiche, email, push) | `supabase/functions/api/lingue.js` |
| Traduttore della pagina | `index.html`, tra `/* traduttore: inizio */` e `/* traduttore: fine */` |
| Traduttore del server (lo stesso codice) | `supabase/functions/api/trad.js` |
| Per cercare e aggiungere frasi | `strumenti/lingue.mjs` |
| Controlli | `tests/ui/t82.mjs` (avvisi), `t84.mjs` (nomi), `t87.mjs` (pagine e dizionari) |

La pagina scarica solo il dizionario della lingua scelta, una volta sola. Se non arriva, resta tutta in italiano: mai metà e metà.
Con `?lang=de` in fondo all'indirizzo si guarda l'app in una lingua senza cambiare il profilo.

## Aggiungere un testo nuovo

1. Scrivi la frase in italiano nella pagina o nel server, come sempre.
2. Prepara un file con la frase e le nove traduzioni, una riga vuota tra una frase e l'altra:

   ```
   {0} turni da confermare
   en={0} {0:shift|shifts} to confirm
   de={0} {0:Schicht|Schichten} zu bestätigen
   …
   ```

   Se la frase la manda il server (notifica, email, push) metti `server ` davanti: `server Turno preso da {0}.`
3. `node strumenti/lingue.mjs aggiungi file.txt`
4. `sh tests/ui/run.sh`: t87 dice se in una pagina è rimasto dell'italiano.

Per vedere come viene un testo in tutte le lingue: `node strumenti/lingue.mjs cerca "3 turni da confermare"`.

## Come si scrive una frase

- `{0}`, `{1}`: nomi, date e numeri. Le date si traducono da sole, i nomi restano come sono.
- `{0:Tag|Tage}`: singolare e plurale secondo il numero `{0}`. In polacco e croato le forme sono tre (1, 2–4, 5 e più).
- Una frase con parole in grassetto è fatta di pezzi: ogni pezzo tra un segno HTML e l'altro si aggiunge per conto suo.
  `{-1:…}` e `{+1:…}` sono il plurale del numero scritto nel pezzo prima o in quello dopo.
- Una parola corta che cambia significato secondo il posto ("di", "ore") sta in `c`: testo prima, testo dopo, traduzione.

## Regole

- **Non si traducono**: nomi di persone, reparti e hotel, e tutto quello che scrivono le persone (messaggi, note, annunci, titoli).
  Nella pagina questi testi stanno in un elemento con `data-notr`.
- **Una parola dell'app uguale a un nome** (Natale, Domenica, Eventi) scritta da sola va presa con `TR('Natale')`: altrimenti, se una persona si
  chiama così, resta in italiano.
- **Testi con valore legale** (provvedimenti, accordo privacy): sotto la traduzione c'è sempre il testo italiano, l'unico che vale (`LEGGE`).
  La lettera di contestazione e il fascicolo restano in italiano per chiunque li prepari (`inIt`).
- **Restano in italiano**: pagine dello sviluppatore e del Direttore, installazione completa di un hotel, file per il consulente.
- **Date**: una data scritta con `toLocaleDateString(loc(), …)` va dentro `dl(…)`, così il traduttore non la tocca due volte
  ("mar" in polacco è marzo, non martedì).
- **Tono**: tedesco "du", francese "vous", spagnolo "tú", portoghese europeo "você", olandese "je", polacco, greco e croato informali,
  inglese britannico. I nomi dei piani sono gli stessi del sito.
- Chi si iscrive da solo con il piano Gratis trova il questionario nella sua lingua, e reparti e turni nascono con nomi in quella lingua.
  I codici dei turni sono sempre lettere latine: il server non accetta altro.
- Aggiungere una lingua: `LINGUE` e `LOCI` in `index.html`, `LINGUE_OK` e `APRI` in `main.ts`, il controllo sulla colonna `members.lang` nel
  database, `lingue/<sigla>.json` e il dizionario del server.
