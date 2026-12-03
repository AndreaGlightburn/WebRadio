/* ════════ preferiti e recenti ════════ */
function toggleFav(st) {
  const i = favs.findIndex(f => f.stationuuid === st.stationuuid);
  if (i >= 0) favs.splice(i, 1); else favs.unshift(slim(st));
  store.set('favs', favs);
}
function addRecent(st) {
  recents = [slim(st)].concat(recents.filter(r => r.stationuuid !== st.stationuuid)).slice(0, 30);
  store.set('recents', recents);
}
function download(name, mime, text) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function exportFavs() {
  if (!favs.length) return toast('Non ci sono preferiti da esportare.');
  download('etere-preferiti.json', 'application/json', JSON.stringify({ app: 'etere', version: 1, stations: favs }, null, 2));
}
function exportM3u() {
  if (!favs.length) return toast('Non ci sono preferiti da esportare.');
  const lines = ['#EXTM3U'];
  for (const f of favs) { lines.push('#EXTINF:-1,' + f.name.replace(/[\r\n]+/g, ' ')); lines.push(safeUrl(f.url_resolved) || safeUrl(f.url)); }
  download('etere-preferiti.m3u', 'audio/x-mpegurl', lines.join('\n') + '\n');
}
async function importFavs(file) {
  try {
    const data = JSON.parse(await file.text());
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.stations) ? data.stations : null);
    if (!arr) throw new Error('formato');
    let added = 0;
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const s = slim(raw);
      if (!s.stationuuid || !(safeUrl(s.url_resolved) || safeUrl(s.url)) || isFav(s.stationuuid)) continue;
      favs.push(s); added++;
    }
    store.set('favs', favs);
    toast(added ? 'Importate ' + added + ' radio.' : 'Nessuna radio nuova nel file.');
    render();
  } catch (e) { toast('Il file non è un elenco di preferiti valido.'); }
}

