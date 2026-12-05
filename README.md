# Etere — le webradio del mondo

PWA in un singolo file per ascoltare le webradio di tutto il mondo, di Pony10 (IZ2OII).

**Apri l'app:** https://andreaglightburn.github.io/WebRadio/

- Ricerca per nome, paese, genere e popolarità
- Mappamondo: paesi colorati per numero di radio, tocca un punto per le radio della zona
- Radio speciali: traffico aereo, scanner, meteo, mare, radioamatori, onde corte, viabilità
- Preferiti con cartelle, memorie A/B/C, stream personali, backup completo e condivisione via link/QR
- Scheda stazione, filtri per lingua e regione, tema chiaro/scuro/notte
- Timer di spegnimento, comandi da schermata di blocco, riconnessione automatica

Dati delle stazioni: [Radio Browser](https://www.radio-browser.info/) (archivio libero della comunità).
Mappa: Natural Earth via `world-atlas`; librerie `d3-geo` e `topojson-client` (ISC) e `qrcode-generator` (MIT), incluse nel file.

## Modificare l'app

I sorgenti sono in `src/`:

- `src/index.html` — struttura della pagina
- `src/css/app.css` — stile
- `src/js/01-utilita.js` … `12-avvio.js` — codice, in ordine di caricamento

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
