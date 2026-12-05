# Etere — Handoff

- **Versione**: 1.8 (cache `webradio-1.8`). Ramo di lavoro `sviluppo`, pubblicazione su `main` (GitHub Pages, `/WebRadio/`) solo con «pubblica» di Andrea.
- **Architettura**: PWA a file unico. Sorgenti in `src/` (`index.html`, `css/app.css`, `js/NN-*.js` concatenati in ordine dentro una IIFE); `python3 tools/build.py` genera `index.html` (con `--check` verifica che sia aggiornato). `sw.js` network-first, cache prefisso `webradio-`. `vendor/hls.min.js` (hls.js 1.7.4) caricato solo per i flussi HLS.
- **Dati**: localStorage `etere.v1.*` — favs, recents, prefs, last, lastAt, folders, banks, podFollow, podPos, noPlay, stats, dxSeen, cache:*, lastResults. Nessuna migrazione richiesta finora.
- **Servizi esterni**: Radio Browser (mirror con richieste scaglionate), catalogo Apple Podcasts (fetch, riserva JSONP), nessun backend, nessun proxy.
- **Test**: `python3 tests/run_tests.py [filtro]` (Playwright + Chrome, tutto simulato). Per gli screenshot si può aggiungere un test temporaneo che salva in `/tmp`.
- **Decisioni**: niente proxy per i titoli dei brani; tentativo https sullo stesso host per i flussi http; segno «↗ VLC» solo locale; modalità TV accantonata.
- **Aperti**: test live e verifiche su telefono (vedi `docs/QA_REPORT.md`); Radio24 (HLS Akamai) non parte nell'app sul telefono — da indagare con i test live; proposte P2-06/P2-07/P3 (vedi `docs/TODO.md`).
