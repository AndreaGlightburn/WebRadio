/* ════════ avvio ════════ */
const last = store.get('last', null);
if (last && last.stationuuid) {
  current = slim(last); queue = favs.length ? favs : recents;
  showPlayer(current); document.title = 'Etere — le webradio del mondo';
  setStatus('paused', 'Ultima ascoltata · ' + stationLine(current));
}
buildCats();
view = viewFromHash() || 'explore';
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
  navigator.serviceWorker.register('sw.js').catch(() => { /* senza cache offline */ });
}
