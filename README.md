# Etere — le webradio del mondo

PWA in un singolo file per ascoltare le webradio di tutto il mondo, di Pony10 (IZ2OII).

**Apri l'app:** https://andreaglightburn.github.io/WebRadio/

- Ricerca per nome, paese, genere e popolarità
- Mappamondo: paesi colorati per numero di radio, tocca un punto per le radio della zona
- Radio speciali: traffico aereo, scanner, meteo, mare, radioamatori, onde corte, viabilità
- Preferiti e recenti (con esportazione JSON/M3U), timer di spegnimento, comandi da schermata di blocco

Dati delle stazioni: [Radio Browser](https://www.radio-browser.info/) (archivio libero della comunità).
Mappa: Natural Earth via `world-atlas`; librerie `d3-geo` e `topojson-client` (ISC), incluse nel file.

## Modificare l'app

Il sorgente è `src/index.src.html`. Dopo le modifiche rigenera `index.html`:

```
python3 tools/build.py src/index.src.html tools/geo.min.js tools/world.json index.html
```
