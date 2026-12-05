# Etere — le webradio del mondo

PWA in un singolo file per ascoltare le webradio di tutto il mondo, di Pony10 (IZ2OII).

**Apri l'app:** https://andreaglightburn.github.io/WebRadio/

- Home con ricerca, scorciatoie, ripresa dell'ascolto, ultime ascoltate e radio suggerite
- Ricerca per nome, paese, genere e popolarità
- Mondo: mappamondo con gruppi di punti, «vai a un paese», filtro genere, tastiera e modalità solo elenco
- Sala radio: 8 categorie (AIR, MARINE, HAM, SCANNER, METEO, SDR, SHORTWAVE, TRAFFIC) con audio nell'app e fonti esterne
- Podcast dal catalogo Apple: ricerca, programmi seguiti, ripresa e velocità; «Podcast di questa radio»
- Player grande espandibile e radio da tavolo (tavolo / comodino / auto) con orologio e memorie
- Preferiti con cartelle, memorie A/B/C, stream personali, backup completo e condivisione via link/QR
- Scheda stazione, filtri per lingua e regione, tema chiaro/scuro/notte
- Timer di spegnimento, comandi da schermata di blocco, riconnessione automatica

Dati delle stazioni: [Radio Browser](https://www.radio-browser.info/) (archivio libero della comunità).
Mappa: Natural Earth via `world-atlas`; librerie `d3-geo` e `topojson-client` (ISC) e `qrcode-generator` (MIT), incluse nel file. Podcast: catalogo pubblico di Apple Podcasts (iTunes Search API).

## Modificare l'app

I sorgenti sono in `src/`:

- `src/index.html` — struttura della pagina
- `src/css/app.css` — stile
- `src/js/01-utilita.js` … `99-avvio.js` — codice, in ordine di caricamento
- `vendor/hls.min.js` — hls.js 1.7.4 (Apache-2.0), caricato solo per i flussi HLS

Dopo le modifiche rigenera `index.html` (l'unico file pubblicato su GitHub Pages):

```
python3 tools/build.py
```

## Test

```
pip install playwright
python3 tests/run_tests.py          # tutti
python3 tests/run_tests.py player   # solo quelli che contengono "player"
```

I test aprono l'app in Chrome senza interfaccia, con l'archivio radio e gli stream simulati: nessuna richiesta esce su internet. Le modifiche sono descritte in `CHANGELOG.md`.
