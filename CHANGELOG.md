# Changelog

## 1.4.1 — 2026-12-01
- La finestra «Apri in VLC / Apri nel browser / Copia indirizzo» ora compare per **ogni** radio che non parte, non solo per quelle dichiarate http (Radio24 aveva un indirizzo https che non rispondeva al browser). Testo diverso secondo la causa; toccando il nome nel player si riapre.
- Link VLC corretto anche per indirizzi https.
- Indirizzi `.pls`/`.m3u`: l'app prova a leggere la playlist e a riprodurre gli stream che contiene (quando il server lo consente al browser).
- Cache `webradio-1.4.1`.

**Test** automatici (pagina in https, archivio e playlist simulati): finestra aperta al fallimento, link VLC con schema giusto, test della 1.4 ripetuti senza regressioni. Non eseguiti: prova con Radio24 reale su telefono.

## 1.4 — 2026-12-01
- **Ricerca per nome**: se con il paese o il genere scelti non trova nulla, ripete da sola la ricerca in tutto il mondo e lo dice con un avviso (es. «Radio Radicale» cercata con il filtro Portogallo attivo).
- **Radio solo http** (es. Radio 24, server shoutcast2.radio24.it): nell'elenco hanno l'etichetta rossa HTTP; se non partono si apre una finestra con «Apri in VLC» (Android), «Apri nel browser» e «Copia indirizzo». Toccando il nome nel player la finestra si riapre. Dentro una pagina https il browser blocca l'audio http: non è risolvibile senza un servizio esterno.
- **Speciali**: filtro per paese, valido per tutte le categorie. Viabilità cerca anche per nome (isoradio, traffico, viabilità, traffic, verkehr, trafic) e per le etichette italiane traffico/viabilità/infomobilità. Al massimo 2 richieste alla volta verso l'archivio.
- Cache `webradio-1.4`.

**Test** automatici (Chrome headless, pagina servita in https, archivio simulato): ricerca allargata, etichetta HTTP, finestra con link VLC su Android, filtro paese nelle Speciali (14 richieste tutte con paese IT, massimo 2 in parallelo), nessun errore JavaScript. Non eseguiti: prove con l'archivio vero e su telefono.

## 1.3.1 — 2026-12-01
- Corretto: l'ultima radio di ogni elenco restava nascosta sotto player e barra in basso. La regola `.wrap` azzerava lo spazio in fondo previsto per `main`; ora la regola è `main.wrap`. Verificato in automatico (400×800, player aperto): ultima riga e messaggio «Fine dell'elenco» visibili sopra il player. Cache `webradio-1.3.1`.

## 1.3 — 2026-11-30

**Dove trasmette la radio**
- Nel player il nome della stazione (con l'icona 📍) è toccabile: apre il mappamondo centrato sulla radio, con il paese evidenziato e regione/paese scritti sotto il globo. Stesso comportamento per il pulsante 📍 della mappa.
- Se la radio ha la posizione registrata: indicatore sul punto esatto. Se è registrato solo il paese: anello tratteggiato al centro del paese e la dicitura «posizione indicativa».
- Pulsante «Tutte le radio: <paese>» per passare all'elenco di quel paese.
- Libreria mappa: aggiunti `geoCentroid` e `geoBounds`. Cache service worker `webradio-1.3`.

**Test**: automatici in Chrome headless con stazioni simulate (una con coordinate a Milano, una con solo il paese Brasile): mappa, testi e pulsante corretti, nessun errore JavaScript. Non eseguiti: prova su telefono.

**File modificati:** `src/index.src.html`, `index.html`, `tools/geo.min.js`, `sw.js`, `CHANGELOG.md`.

## 1.2 — 2026-11-30

**Correzione urgente T01 — service worker**
- `sw.js`: cache con prefisso esclusivo `webradio-` (`webradio-1.2`). All'attivazione elimina solo le proprie cache vecchie (`webradio-*` e la precedente `etere-v1.1`). Prima cancellava tutte le cache dell'origine `andreaglightburn.github.io`, comprese quelle delle altre app.
- Il service worker gestisce solo richieste dentro il proprio scope (`/WebRadio/`) e mette in cache solo risposte valide.

**Player**
- Nuovo pulsante "Che brano è?" con le istruzioni per riconoscere il brano con Pop-up Shazam (Android) o Riconoscimento musica (iPhone).
- Sotto i 420 px di larghezza i tasti precedente/successiva sono nascosti nel player (restano su schermata di blocco e cuffie).

**Test**
- Automatico, Chrome headless su localhost: QA01 superato — dopo l'aggiornamento restano le cache finte `intervia-v3` e `paroliere-cache`, la vecchia `etere-v1.1` viene rimossa, nasce `webradio-1.2`.
- Automatico: player e finestra a 360 e 412 px senza scorrimento orizzontale, nessun errore JavaScript.
- Non eseguiti: prova su telefono reale e app installata.

**File modificati:** `sw.js`, `src/index.src.html`, `index.html`, `CHANGELOG.md`.
**Rollback:** ripristinare su `main` il commit `e2b3c4b`.

## 1.1 — 2026-11-30
- Prima pubblicazione: ricerca, mappamondo, radio speciali, preferiti, recenti, timer, PWA.
