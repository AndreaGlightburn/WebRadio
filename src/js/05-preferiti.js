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
  download('etere-preferiti.json', 'application/json', JSON.stringify({ app: 'etere', version: EXPORT_VERSION, exported: new Date().toISOString(), stations: favs }, null, 2));
}
function exportM3u() {
  if (!favs.length) return toast('Non ci sono preferiti da esportare.');
  const lines = ['#EXTM3U'];
  for (const f of favs) { lines.push('#EXTINF:-1,' + f.name.replace(/[\r\n]+/g, ' ')); lines.push(safeUrl(f.url_resolved) || safeUrl(f.url)); }
  download('etere-preferiti.m3u', 'audio/x-mpegurl', lines.join('\n') + '\n');
}
/* Import (T05): file al massimo 2 MB e 5.000 voci, schema riconosciuto, anteprima prima di unire.
   Formati accettati: { app:"etere", version:1, stations:[…] } (export di Etere) oppure un elenco semplice […]. */
const IMPORT_MAX_BYTES = 2 * 1024 * 1024, IMPORT_MAX_ITEMS = 5000, EXPORT_VERSION = 1;
let pendingImport = null;
function parseImport(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { error: 'Il file non è in formato JSON.' }; }
  let arr = null;
  if (Array.isArray(data)) arr = data;
  else if (data && typeof data === 'object' && Array.isArray(data.stations)) {
    if (data.app && data.app !== 'etere') return { error: 'Il file non è un export di Etere.' };
    if (Number(data.version) > EXPORT_VERSION) return { error: 'Il file viene da una versione più recente di Etere: aggiorna l\'app e riprova.' };
    arr = data.stations;
  }
  if (!arr) return { error: 'Nel file non c\'è un elenco di radio.' };
  if (arr.length > IMPORT_MAX_ITEMS) return { error: 'Il file contiene ' + nf.format(arr.length) + ' voci: il massimo è ' + nf.format(IMPORT_MAX_ITEMS) + '.' };
  return summarizeImport(arr);
}
function summarizeImport(arr) {
  const fresh = [], seenIds = new Set();
  let dup = 0, bad = 0;
  for (const raw of arr) {
    if (!raw || typeof raw !== 'object') { bad++; continue; }
    const s = slim(raw);
    if (!s.stationuuid || !(safeUrl(s.url_resolved) || safeUrl(s.url))) { bad++; continue; }
    if (isFav(s.stationuuid) || seenIds.has(s.stationuuid)) { dup++; continue; }
    seenIds.add(s.stationuuid); fresh.push(s);
  }
  return { fresh, dup, bad, total: arr.length };
}
async function importFavs(file) {
  if (file.size > IMPORT_MAX_BYTES) return toast('File troppo grande: il massimo è 2 MB.');
  let res;
  try {
    const text = await file.text();
    // playlist M3U / PLS (F03): le voci diventano stream personali
    if (/\.(m3u8?|pls)$/i.test(file.name) || /^\s*(#EXTM3U|\[playlist\])/i.test(text)) {
      const pl = parsePlaylistText(text);
      if (pl.error) res = pl;
      else if (pl.stations.length > IMPORT_MAX_ITEMS) res = { error: 'La playlist ha troppe voci: il massimo è ' + nf.format(IMPORT_MAX_ITEMS) + '.' };
      else { res = summarizeImport(pl.stations); res.bad += pl.bad; res.total += pl.bad; }
    } else res = parseImport(text);
  } catch (e) { res = { error: 'Impossibile leggere il file.' }; }
  if (res.error) return toast(res.error);
  pendingImport = res.fresh;
  $('#impSummary').textContent = res.fresh.length
    ? 'Nel file ci sono ' + nf.format(res.total) + ' voci. Verranno aggiunte ' + nf.format(res.fresh.length) + ' radio ai preferiti.'
    : 'Nel file ci sono ' + nf.format(res.total) + ' voci, ma nessuna radio nuova da aggiungere.';
  const list = $('#impList');
  list.replaceChildren(...res.fresh.slice(0, 8).map(s => el('li', null, s.name)));
  if (res.fresh.length > 8) list.append(el('li', null, '… e altre ' + nf.format(res.fresh.length - 8)));
  if (res.dup) list.append(el('li', null, nf.format(res.dup) + ' già presenti: saltate'));
  if (res.bad) list.append(el('li', null, nf.format(res.bad) + ' non valide: scartate'));
  $('#impOk').hidden = !res.fresh.length;
  openDialog($('#dlgImport'));
}
function confirmImport() {
  if (!pendingImport || !pendingImport.length) return closeDialog($('#dlgImport'));
  favs.push(...pendingImport);
  store.set('favs', favs);
  toast('Importate ' + nf.format(pendingImport.length) + ' radio.');
  pendingImport = null;
  closeDialog($('#dlgImport'));
  render();
}

