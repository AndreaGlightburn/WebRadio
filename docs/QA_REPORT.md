# Etere 1.7.1 — Report di collaudo

## Test automatici (simulati)
- Ambiente: Linux, Google Chrome for Testing 153, Playwright 1.63 (Python), server locale HTTPS su 127.0.0.1 e HTTP su localhost.
- Archivio Radio Browser, catalogo podcast e stream **simulati** (`tests/fixtures/tono.mp3`): nessuna richiesta esce su internet.
- Comando: `python3 tests/run_tests.py` — risultato **47 superati, 0 falliti, 0 saltati** (5/12/2026).
- Audit accessibilità: axe-core 4.14.1 (`tests/vendor/axe.min.js`), regole WCAG 2.0/2.1/2.2 A e AA, temi chiaro/scuro/notte: 0 violazioni. Non equivale a una certificazione WCAG.

| Test | Esito | Durata |
|---|---|---|
| avvio_senza_errori | OK | 1.0s |
| ricerca_allargata_al_mondo | OK | 2.1s |
| ultima_riga_sopra_il_player | OK | 2.2s |
| larghezze_senza_scorrimento_orizzontale | OK | 9.9s |
| player_stazione_che_suona | OK | 1.0s |
| player_stazione_muta_propone_lettore_esterno | OK | 1.0s |
| radio_solo_http_segnalata | OK | 1.0s |
| mappa_mostra_la_radio | OK | 3.0s |
| speciali_paese_e_concorrenza | OK | 3.8s |
| server_lento_non_blocca | OK | 4.4s |
| ricerche_superate_scartate | OK | 2.8s |
| paesi_e_generi_in_cache | OK | 1.5s |
| ascolto_registrato_solo_se_suona | OK | 1.0s |
| riconnessione_dopo_interruzione | OK | 6.1s |
| offline_attende_e_riprende | OK | 6.2s |
| pausa_e_ripresa_manuale | OK | 4.6s |
| cambi_rapidi_un_solo_stream | OK | 3.0s |
| collegamento_appeso_passa_oltre | OK | 13.0s |
| stop_durante_il_caricamento | OK | 15.1s |
| dati_locali_rovinati_non_bloccano | OK | 1.5s |
| una_sola_scheda_suona | OK | 2.6s |
| timer_scaduto_in_background | OK | 1.8s |
| comandi_player_a_320px | OK | 7.8s |
| accessibilita_axe | OK | 21.4s |
| podcast_dalle_radio_che_non_partono | OK | 1.1s |
| import_con_anteprima | OK | 2.0s |
| import_rifiuta_file_non_validi | OK | 4.7s |
| offline_avviso_e_ultimi_risultati | OK | 4.2s |
| service_worker_cache_isolate_e_avvio_offline | OK | 4.4s |
| tema_e_tasto_indietro | OK | 4.8s |
| scheda_stazione_e_link_diretto | OK | 1.9s |
| link_diretto_apre_la_scheda | OK | 1.6s |
| memorie_e_cartelle | OK | 4.4s |
| stream_personale_e_playlist | OK | 3.6s |
| filtri_lingua_e_regione | OK | 3.1s |
| backup_completo_e_link_preferiti | OK | 6.9s |
| doppioni_uniti | OK | 0.9s |
| filtro_vuoto_per_https_spiegato | OK | 2.5s |
| filtri_nascosti_mostrati_e_azzerabili | OK | 1.6s |
| condividi_app_da_info | OK | 1.4s |
| home_scorciatoie_ricerca_e_suggerite | OK | 2.1s |
| sala_radio_fonti_per_categoria | OK | 1.5s |
| mappa_tastiera_paese_genere_elenco | OK | 3.3s |
| layout_largo_mappa_affiancata | OK | 0.9s |
| radio_da_tavolo | OK | 2.6s |
| podcast_ricerca_puntata_e_player | OK | 2.0s |
| podcast_dalla_scheda_radio | OK | 1.1s |

## Test live (7.2) — BLOCKED
Dall'ambiente di sviluppo la rete esterna non è raggiungibile (richiesta a `de1.api.radio-browser.info` rifiutata), quindi nessuna emittente reale è stata provata. Nessun test simulato è dichiarato equivalente.

## Verifiche manuali da fare sul Galaxy S24+ (Chrome)
1. Aggiornamento: aprire l'app già installata → alla riapertura deve risultare 1.7.1 (ⓘ in fondo); preferiti, memorie, cartelle e impostazioni presenti.
2. 20 radio di paesi e formati diversi (MP3, AAC, HLS; anche Radio24, che oggi non parte): annotare se parte, in quanti secondi, eventuale messaggio.
3. Schermo spento 30 minuti in ascolto; comandi dalla schermata di blocco e dalle cuffie Bluetooth; chiamata in arrivo durante l'ascolto.
4. Passaggio Wi-Fi ↔ rete mobile durante l'ascolto: deve riconnettersi da sola.
5. Timer 15 min con schermo spento: alla scadenza la radio deve fermarsi (al più tardi alla riaccensione dello schermo).
6. Podcast: ricerca, una puntata, ripresa dopo chiusura dell'app.
7. Radio da tavolo con «Schermo acceso».
