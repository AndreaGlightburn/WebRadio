/* ════════ avvio ════════ */
const last = store.get('last', null);
if (last && last.stationuuid) {
  current = slim(last); queue = favs.length ? favs : recents;
  showPlayer(current); document.title = 'Etere — le webradio del mondo';
  setStatus('paused', 'Ultima ascoltata · ' + stationLine(current));
}
buildCats();
view = viewFromHash() || 'explore';
try { history.replaceState({ view }, '', location.hash ? location.href : location.href.split('#')[0] + '#' + VIEW_HASH[view]); } catch (e) { /* ok */ }
render();
loadTags();
loadCountries();
loadStats();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* senza cache offline */ });
}
