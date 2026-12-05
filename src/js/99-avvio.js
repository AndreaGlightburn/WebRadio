/* ════════ avvio ════════ */
const last = store.get('last', null);
if (last && typeof last === 'object' && last.stationuuid) {
  current = slim(last); queue = favs.length ? favs : recents;
  showPlayer(current); document.title = 'Etere — le webradio del mondo';
  setStatus('paused', 'Ultima ascoltata · ' + stationLine(current));
}
buildCats();
view = viewFromHash() || 'home';
if (!/^#(radio-|importa=)/.test(location.hash)) {
  try { history.replaceState({ view }, '', location.href.split('#')[0] + '#' + VIEW_HASH[view]); } catch (e) { /* ok */ }
}
render();
loadTags();
loadCountries();
loadLanguages();
loadStats();
openFromLink();
importFromLink();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  /* Aggiornamento: il nuovo service worker si attiva subito ma la pagina aperta non viene ricaricata,
     così l'ascolto non si interrompe; si propone di ricaricare solo se non stai ascoltando. */
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;   // primo avvio: nessun aggiornamento
    if (wantPlaying || (mode === 'pod' && !audio.paused)) return;
    toast('È disponibile una nuova versione di Etere.', ['Aggiorna', () => location.reload()]);
  });
  navigator.serviceWorker.register('sw.js').catch(() => { /* senza cache offline */ });
}
/* Più schede aperte: suona una sola. Quando una scheda avvia l'audio, le altre si mettono in pausa. */
let playerChannel = null;
try {
  playerChannel = new BroadcastChannel('etere-player');
  playerChannel.onmessage = ev => {
    if (!ev.data || ev.data.type !== 'playing') return;
    if (mode === 'pod') { if (!audio.paused) audio.pause(); return; }
    if (wantPlaying) { stop(); if (current) setStatus('paused', 'In pausa: l\'ascolto è passato a un\'altra scheda'); }
  };
} catch (e) { /* browser senza BroadcastChannel */ }
audio.addEventListener('playing', () => { try { playerChannel && playerChannel.postMessage({ type: 'playing' }); } catch (e) { /* ok */ } });
