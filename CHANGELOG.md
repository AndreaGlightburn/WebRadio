# Changelog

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
