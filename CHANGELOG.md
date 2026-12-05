# Changelog

## 1.8.1 — 2026-12-05 · radio da tavolo
- Memorie dalla radio da tavolo: tocco su una memoria vuota = salva la radio in ascolto («+ Memorizza»); pressione lunga su una piena = la sostituisce. Riga di aiuto sotto le memorie.
- «☀» mostra «ON» quando lo schermo è tenuto acceso.
- Cache `webradio-1.8.1`. 50/50 test.

## 1.8 — 2026-12-05 · P2/P3: consumo dati, Scoperta DX, statistiche
- **Consumo dati (P2-07)**: stima «≈ MB/ora» (kbps × 0,45, MB decimali, senza overhead di rete) nella scheda della radio e nel player grande; nessuna stima se il bitrate non è indicato. In ⓘ «bitrate massimo» (64/96/128 kbps), sempre o solo su rete mobile (dove il browser la riconosce): vale per Radio, Mondo, Sala radio, Suggerite e Scoperta.
- **Scoperta DX (P3-01)**: «Scoperta» in Home apre un pannello: ambito Mondo / Continente / Paese / Lingua / Genere; per mondo e continente si estrae prima il paese; niente ripetizioni (ultime 300 scoperte e le ascoltate di recente); «Escludi i paesi che ho già ascoltato»; salva nei preferiti, mostra sul mappamondo, «Un'altra».
- **Statistiche locali (P3-03)**: in Cronologia tempo di ascolto totale, radio e paesi più ascoltati, passaporto dei paesi ascoltati; conteggio a passi di 15 s solo mentre la diretta suona; solo sul dispositivo, «Cancella statistiche».
- **«↗ VLC»** solo dopo un fallimento reale nell'app: molte radio «solo http» partono lo stesso (es. Rai Radio 1).
- 3 test nuovi, 50/50 superati (audit axe esteso a Cronologia e Scoperta). Correzione generale: l'attributo `hidden` ora nasconde sempre (alcuni campi restavano visibili).
- Nuove chiavi: `stats`, `dxSeen`; preferenze `maxKbps`, `kbpsMobile`, `dxScope`, `dxValue`, `dxExclude`. Cache `webradio-1.8`. Rollback: commit `905c8be` (1.7.1).

## 1.7.1 — 2026-12-05 · Correzioni P0/P1 (piano «Etere_TODO_Claude»)
- **Service worker**: in cache solo risposte 200 complete; nessuna pagina HTML restituita al posto di immagini, script o dati; audio e richieste parziali (Range) mai in cache; la pagina dell'app è salvata solo per le navigazioni sull'app stessa. Le cache delle altre app sullo stesso dominio restano intatte (verificato con cache sentinella).
- **Aggiornamenti**: la nuova versione si attiva senza interrompere l'ascolto; se non stai ascoltando compare «Aggiorna».
- **Dati locali**: JSON rovinato o di tipo sbagliato non blocca più l'avvio; il testo originale resta in `<chiave>.illeggibile`. Con memoria piena si libera la cache dell'archivio e, se non basta, compare un avviso.
- **Player**: tempo massimo di 12 s per ogni indirizzo che non dà audio (prima poteva restare su «Sintonia in corso» per sempre); con più schede aperte suona solo l'ultima avviata.
- **Timer**: scadenza assoluta controllata anche al ritorno in primo piano.
- **Mini player sotto 420 px**: precedente e successiva restano sempre (prima sparivano); «Che brano è?» e timer sono nel player grande. Tasti da 44 px.
- **Contrasto WCAG AA** nei temi chiaro, scuro e notte: testi secondari e ambra del tema chiaro. Audit axe-core 4.14: 0 violazioni su 6 sezioni + player grande + scheda.
- **Radio che non partono**: nell'elenco il segno «↗ VLC» (radio solo http o già fallite qui; ricordato 14 giorni su questo dispositivo, tolto appena la radio suona) e «🎙 Podcast di questa radio»; lo stesso pulsante nella finestra «Questa radio non parte».
- 9 test nuovi, 47/47 superati. Cache `webradio-1.7.1`. Nuove chiavi: `noPlay`. Rollback: commit `ba350f1` (1.7).

## 1.7 — 2026-12-05 · Fase 2b (esperienza)

**Navigazione**
- Nuova barra: **Home · Radio · Mondo · Sala radio · Podcast · Preferiti**. L'app si apre sulla Home. I Recenti diventano «Cronologia» (dalla Home, indirizzo `#recenti`). `#speciali` porta ancora alla Sala radio (`#sala-radio`).
- **Home**: ricerca «Cerca radio, città, paese…», sei scorciatoie (Radio, Mondo, Sala radio, Preferiti, Cronologia, Scoperta = radio a caso nel mondo), «Riprendi» (ultima radio o puntata a metà), ultime ascoltate, preferiti, radio suggerite del tuo paese, «Radio da tavolo».

**Player**
- Toccando il nome nel mini player si apre il **player grande**: logo, stato, volume, azioni (mappamondo, Che brano è?, Podcast della radio, timer, radio da tavolo). Per le puntate: barra di avanzamento, −15 s / +30 s, velocità 0,75–2×.
- **hls.js** servito dal repository (`vendor/hls.min.js`); la CDN resta solo di riserva.

**Podcast** (catalogo pubblico Apple, nessuna chiave)
- Ricerca, scheda del programma con le ultime 100 puntate, «Segui», «Continua ad ascoltare» con barra di avanzamento, puntate ascoltate segnate.
- La posizione si salva ogni 5 s e alla chiusura; riprende da dove eri (se oltre 20 s). Velocità ricordata. Comandi da schermata di blocco con avanzamento.
- «🎙 Podcast» nella scheda di ogni radio e nel player grande: cerca i programmi dell'emittente (in cima quelli pubblicati da lei, segnati «editore»).

**Sala radio** (ex Speciali)
- 8 categorie del brief: AIR, MARINE, HAM, SCANNER, METEO, SDR, SHORTWAVE, TRAFFIC (Onde corte e SDR ora separate).
- Ogni categoria distingue **▶ audio nell'app** (Radio Browser) da **🎛 ricevitori interattivi** e **ℹ siti informativi**; per le fonti esterne: fornitore, tipo, termini, «solo HTTP» se serve. Si aprono sempre sul sito ufficiale. 12 fonti in catalogo.

**Mondo**
- «Vai a un paese»: il globo vola sul paese e cerca le radio. Punti vicini raggruppati con il numero (tocco = avvicina). Filtro genere sulle radio della zona.
- Tastiera: frecce per ruotare, + / − zoom, Invio cerca al centro.
- «☰ Solo elenco» (ricordato): nasconde il globo per i dispositivi lenti, con «📍 Vicino a me».

**Radio da tavolo**
- Schermo intero con orologio, nome grande, stato, scala con ago, volume e le 6 memorie del banco scelto. Stili **Tavolo**, **Comodino** (ambra attenuata, solo orologio e radio), **Auto** (tasti enormi). Orizzontale supportato.
- «☀ Schermo acceso» solo se lo chiedi (Screen Wake Lock), rilasciato all'uscita.
- Tasti 1–6 per le memorie, frecce ← → per precedente/successiva, tasti multimediali.

**Tablet e desktop** (da 900 px): mappa ed elenco affiancati, Sala radio con le fonti a lato, elenchi su due colonne.

- 7 test nuovi, 38/38 superati. Cache `webradio-1.7`. Nessuna chiave dati cambiata; nuove: `podFollow`, `podPos`, `lastAt`. Rollback: commit `cf34518` (1.6.1).

## 1.6.1 — 2026-12-05 · correzioni da segnalazioni
- **Radio doppie unite**: la stessa radio inserita più volte nell'archivio (stesso nome a meno di maiuscole, accenti e punteggiatura nello stesso paese, oppure stesso indirizzo di stream) diventa una sola riga, quella più ascoltata, con scritto «N flussi». Gli indirizzi delle copie diventano flussi di riserva: se il primo non parte, il player prova gli altri. Le varianti con nome diverso (es. «… - Lazio») restano separate.
- **Filtro lingua**: corrispondenza parziale, perché il campo lingua può elencarne più d'una (es. «amharic,english»).
- **Elenco vuoto spiegato**: se non trova nulla con «solo HTTPS» attivo, controlla se esistono radio solo http e offre «Mostra anche le radio http»; altrimenti elenca i filtri attivi (paese, regione, lingua, genere) e offre di togliere genere, lingua e regione.
- **Generi**: elenco scelto con nomi in italiano (Notizie, Classica, Anni 80, Musica italiana…) al posto delle etichette più usate dell'archivio, che erano spesso paesi («usa», «united states») o parole generiche («music»). Il genere scelto viene portato in vista nella fila.
- **Condividi l'app** nella finestra ⓘ: link https://andreaglightburn.github.io/WebRadio/, codice QR, «Condividi» (condivisione del telefono) e «Copia link».
- 4 test nuovi, 31/31 superati. Cache `webradio-1.6.1`. Rollback: commit `9886b8b` (1.6).

## 1.6 — 2026-12-05 · Fase 2a (dati e gestione)

**Navigazione e tema**
- Ogni sezione ha un indirizzo (`#esplora`, `#mappa`, `#speciali`, `#preferiti`, `#recenti`). Il tasto Indietro chiude la finestra aperta, poi torna alla sezione precedente invece di uscire.
- Tema scelto in ⓘ: Automatico, Chiaro, Scuro, Notte (rosso scuro, per l'uso al buio). Applicato prima del disegno della pagina.

**Scheda stazione (F06, F07)** — si apre toccando la colonna a destra di ogni radio (formato, bitrate, ⓘ)
- Luogo, formato, lingua, generi; Ascolta, Preferito, Sul mappamondo, Sito, Condividi (condivisione del telefono o copia del link `#radio-<id>`), Segnala un problema (ricerca della radio su radio-browser.info).
- Il link `#radio-<id>` apre la scheda della radio.

**Raccolte (F04, F02, F03)**
- Memorie: 3 banchi (A, B, C) da 6 posti in Preferiti; tocco su un posto vuoto salva la radio in ascolto, «Modifica» per svuotare. Dalla scheda: «Salva in memoria».
- Cartelle: create in Preferiti, una radio può stare in più cartelle (dalla scheda); rinomina ed elimina.
- Stream personali: «+ Stream» con nome, indirizzo, generi e pulsante «Prova»; modifica ed eliminazione dalla scheda. Non vengono segnalati all'archivio.
- Import di playlist `.m3u` / `.pls` con anteprima; un flusso HLS `.m3u8` viene riconosciuto e rifiutato con spiegazione.

**Backup e condivisione**
- «Backup» salva un file con schema 2: preferiti (anche stream personali), cartelle, memorie, recenti. Il ripristino unisce le cartelle con lo stesso nome e riempie solo le memorie vuote; i file della 1.5 (schema 1) si importano ancora. Le chiavi dati sul telefono non cambiano: nessuna migrazione necessaria.
- «Condividi» crea un link `#importa=…` (16 byte per radio) e un codice QR fino a 40 radio; aprendolo si vede l'anteprima e si conferma. Gli stream personali viaggiano solo con il Backup.

**Filtri (F01)**
- Lingua (nomi in italiano, Italiano in cima) e Regione del paese scelto, dai dati di Radio Browser. La città non esiste nell'archivio: per la zona c'è il mappamondo.

**Test automatici** — `python3 tests/run_tests.py`:

```
OK   avvio_senza_errori                              0.9s  
OK   ricerca_allargata_al_mondo                      2.1s  
OK   ultima_riga_sopra_il_player                     2.2s  
OK   larghezze_senza_scorrimento_orizzontale         7.6s  
OK   player_stazione_che_suona                       0.9s  
OK   player_stazione_muta_propone_lettore_esterno    0.9s  
OK   radio_solo_http_segnalata                       0.9s  
OK   mappa_mostra_la_radio                           2.7s  
OK   speciali_paese_e_concorrenza                    3.7s  
OK   server_lento_non_blocca                         4.3s  
OK   ricerche_superate_scartate                      2.7s  
OK   paesi_e_generi_in_cache                         1.5s  
OK   ascolto_registrato_solo_se_suona                1.0s  
OK   riconnessione_dopo_interruzione                 6.3s  
OK   offline_attende_e_riprende                      5.8s  
OK   pausa_e_ripresa_manuale                         4.5s  
OK   import_con_anteprima                            2.0s  
OK   import_rifiuta_file_non_validi                  4.7s  
OK   offline_avviso_e_ultimi_risultati               4.3s  
OK   service_worker_cache_isolate_e_avvio_offline    4.2s  
OK   tema_e_tasto_indietro                           4.7s  
OK   scheda_stazione_e_link_diretto                  1.9s  
OK   link_diretto_apre_la_scheda                     1.5s  
OK   memorie_e_cartelle                              4.4s  
OK   stream_personale_e_playlist                     3.6s  
OK   filtri_lingua_e_regione                         3.1s  
OK   backup_completo_e_link_preferiti                7.0s  
27/27 superati
```

Non eseguiti (da fare sul telefono): condivisione nativa, lettura del QR con un altro telefono, elenco reale di lingue e regioni (le regioni usano l'endpoint `states/<paese>/` con un ripiego sull'elenco completo: da verificare con l'archivio vero).

**Peso** `index.html`: 288 KB (1.5: 228 KB; +21 KB libreria QR). Cache `webradio-1.6`.
**Rollback:** commit `c31b007` (1.5).

## 1.5 — 2026-12-03 · Fase 1 (stabilità)

**Codice in moduli (T04)**
- `src/index.html` (struttura), `src/css/app.css`, `src/js/01-utilita.js` … `12-avvio.js`. `python3 tools/build.py` ricompone l'unico `index.html` per GitHub Pages; `--check` verifica che sia aggiornato. La prima ricomposizione era identica al byte alla 1.4.1.

**Richieste all'archivio (T02)**
- Tempo massimo 8 s per richiesta; se un server non risponde entro 1,5 s parte in parallelo il successivo, vince il primo che risponde.
- Le ricerche superate (digitazione, cambio filtri, mappa) vengono annullate.
- Cache: ricerche 2 min in memoria, Speciali 10 min, paesi e generi 24 h sul dispositivo, statistiche 1 h.

**Player (T03, T06)**
- Dopo che una radio è partita, un'interruzione non apre più la finestra «lettore esterno»: il player si ricollega da solo, fino a 6 tentativi con attese crescenti (1–30 s, variazione ±30%), poi «Connessione persa».
- Senza rete aspetta e riprende da solo quando la connessione torna.
- Audio fermo per 15 s senza errori → riconnessione.
- La pausa decisa dal sistema (cuffie, chiamata) viene rispettata.
- Recenti e segnalazione d'ascolto all'archivio solo al primo audio reale, una volta per sessione.

**Import (T05)**
- File al massimo 2 MB e 5.000 voci; riconosce l'export di Etere (`app`, `version`) e gli elenchi semplici; rifiuta file di versioni più recenti o di altre app.
- Anteprima con radio nuove, già presenti e non valide; i preferiti cambiano solo dopo «Importa». L'export ora contiene anche la data.

**Offline (T07)**
- Barra «Sei offline» sotto il titolo, avviso «Connessione tornata».
- Senza rete la scheda Esplora mostra gli ultimi risultati salvati.

**Test automatici** — `python3 tests/run_tests.py` (Chrome headless, archivio e stream simulati, pagina in https):

```
OK   avvio_senza_errori                              0.9s  
OK   ricerca_allargata_al_mondo                      2.1s  
OK   ultima_riga_sopra_il_player                     2.1s  
OK   larghezze_senza_scorrimento_orizzontale         7.4s  
OK   player_stazione_che_suona                       1.0s  
OK   player_stazione_muta_propone_lettore_esterno    0.9s  
OK   radio_solo_http_segnalata                       0.9s  
OK   mappa_mostra_la_radio                           2.7s  
OK   speciali_paese_e_concorrenza                    3.9s  
OK   server_lento_non_blocca                         4.3s  
OK   ricerche_superate_scartate                      2.7s  
OK   paesi_e_generi_in_cache                         1.5s  
OK   ascolto_registrato_solo_se_suona                0.9s  
OK   riconnessione_dopo_interruzione                 5.8s  
OK   offline_attende_e_riprende                      6.3s  
OK   pausa_e_ripresa_manuale                         4.5s  
OK   import_con_anteprima                            1.9s  
OK   import_rifiuta_file_non_validi                  4.5s  
OK   offline_avviso_e_ultimi_risultati               4.2s  
OK   service_worker_cache_isolate_e_avvio_offline    4.2s  
20/20 superati
```

Non eseguiti (da fare sul telefono): ascolto reale prolungato, schermata di blocco e cuffie, interruzioni di rete vere, app installata. La sorveglianza dello stream fermo (15 s) è verificata solo nel codice, non con un test.

**Peso** `index.html`: 228 KB (1.4.1: 216 KB). Cache `webradio-1.5`.
**Rollback:** commit `bd3ad31` (1.4.1).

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
