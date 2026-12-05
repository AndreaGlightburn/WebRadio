# Etere — TODO del piano di intervento

Riferimento: «ETERE — Piano di intervento e collaudo» (5/12/2026, baseline indicata 1.1). Versione effettiva all'avvio dell'audit: **1.7** (commit `ba350f1`). Stato dopo questo intervento: **1.7.1**.

| ID | Stato | Note / file / verifica |
|---|---|---|
| P0-01 Isolamento cache | ALREADY IMPLEMENTED (dalla 1.4) | `sw.js` cancella solo `webradio-*` e la vecchia `etere-v1.1` (certamente di Etere). Prefisso `webradio-` mantenuto: è univoco e cambiarlo farebbe riscaricare tutto. localStorage con prefisso `etere.v1.`, nessun `clear()`. Test `service_worker_cache_isolate_e_avvio_offline` (cache sentinella `intervia-3.1.0` ecc.). Manifest `start_url`/`scope` relativi `./`. |
| P0-02 Cache e offline | DONE | `sw.js`: solo 200 `basic`; fallback HTML solo per navigazioni; media/Range esclusi; errori non in cache. Test T18 nello stesso test SW. |
| P0-03 Aggiornamento e dati | DONE | Pagina unica: niente mix di versioni (hls.js è indipendente). Avviso «Aggiorna» se non si ascolta. `store` robusto (`01-utilita.js`, `03-stato.js`, `15-raccolte.js`, `18-podcast.js`, `99-avvio.js`). Test `dati_locali_rovinati_non_bloccano`. Aggiornamento A→B reale: da verificare sul telefono (il SW non tocca localStorage). |
| P0-04 Player | DONE | Già presenti token di sessione e gestione `NotAllowedError`; aggiunti timeout di collegamento (12 s) e scheda unica (BroadcastChannel). Test `cambi_rapidi_un_solo_stream`, `collegamento_appeso_passa_oltre`, `stop_durante_il_caricamento`, `una_sola_scheda_suona`. |
| P1-01 Riconnessione | ALREADY IMPLEMENTED (1.5) | Backoff 1–30 s ±30%, max 6, attesa della rete, stop rispettato. Test `riconnessione_dopo_interruzione`, `offline_attende_e_riprende`, `pausa_e_ripresa_manuale`. Wi-Fi ↔ mobile: manuale. |
| P1-02 Catalogo | ALREADY IMPLEMENTED (1.5) | Richieste parallele scaglionate tra i server, AbortController, cache. Test `server_lento_non_blocca`, `ricerche_superate_scartate`. |
| P1-03 Stream non funzionanti | DONE | Finestra VLC/browser/copia già presente; flussi di riserva dei doppioni (1.6.1); aggiunti segno «↗ VLC» locale e scorciatoia podcast. Decisione: il tentativo `https://` sullo stesso indirizzo resta (Chrome lo fa già da sé per l'audio); l'indirizzo http originale è quello mostrato. «Segnala» apre la radio su radio-browser.info (nessun invio automatico). |
| P1-04 Accessibilità | DONE (automatico) | Colori corretti; axe 0 violazioni. Test `accessibilita_axe`. Controllo manuale con lettore di schermo: da fare. |
| P1-05 Layout smartphone | DONE | Test `comandi_player_a_320px` (320–480 px), `larghezze_senza_scorrimento_orizzontale`. |
| P1-06 Media Session e timer | DONE (parziale) | Scadenza assoluta; test `timer_scaduto_in_background`. Schermata di blocco, Bluetooth, chiamate: manuali. |
| P1-07 Preferiti e backup | ALREADY IMPLEMENTED (1.6) | Limiti 2 MB/5000 voci, anteprima, testi via `textContent`, URL solo http(s). CSP: DEFERRED (la pagina unica richiede script inline e JSONP del catalogo podcast; vantaggio limitato). |
| P1-08 Prestazioni e mappa | ALREADY IMPLEMENTED | Mappa disegnata solo su richiesta, nessuna animazione continua, `prefers-reduced-motion`, modalità solo elenco (1.7), messaggio se il globo non è disponibile. Misure su telefono: manuali. |
| P2-01 Radio personalizzate | ALREADY IMPLEMENTED (1.6) | |
| P2-02 Metadati brano | DEFERRED | Senza backend non leggibili (ICY/CORS); c'è il suggerimento Shazam. |
| P2-03 Organizzazione preferiti | ALREADY IMPLEMENTED (1.6) | Cartelle e memorie. |
| P2-04 Modalità auto | ALREADY IMPLEMENTED (1.7) | Stile «Auto» della radio da tavolo. Nessuna compatibilità Android Auto dichiarata. |
| P2-05 Tema | ALREADY IMPLEMENTED (1.6) | |
| P2-06 Multilingua | TODO | Da proporre. |
| P2-07 Consumo dati | DONE (1.8) | `01-utilita.js` (mbHour), `14-scheda.js`, `17-player-grande.js`, `04-elenco.js` (kbpsLimit). Test `consumo_dati_e_tetto_bitrate`. |
| P3-01 DX | DONE (1.8) | `23-scoperta.js`. Test `scoperta_dx_non_ripete`. |
| P3-02 Speciali/Radioascolto | ALREADY IMPLEMENTED (1.7) | Sala radio a 8 categorie con catalogo fonti. |
| P3-03 Statistiche | DONE (1.8) | `22-statistiche.js`. Test `statistiche_locali`. |
| P3-03 Sveglia | DEFERRED | Non affidabile in una PWA a schermo spento o app chiusa: servirebbe un'app nativa. |
| Modalità TV | DEFERRED | Accantonata su richiesta. |
