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
/* Backup completo (schema 2): preferiti (anche stream personali), cartelle, memorie, recenti.
   Le impostazioni dell'app non sono incluse. Un file della 1.5 (schema 1) si importa lo stesso. */
function exportFavs() {
  if (!favs.length && !folders.length && !BANK_KEYS.some(k => banks[k].some(Boolean))) return toast('Non c\'è ancora nulla da salvare.');
  const day = new Date().toISOString().slice(0, 10);
  download('etere-backup-' + day + '.json', 'application/json', JSON.stringify({
    app: 'etere', version: EXPORT_VERSION, exported: new Date().toISOString(),
    stations: favs, folders, banks, recents }, null, 2));
}
function exportM3u() {
  if (!favs.length) return toast('Non ci sono preferiti da esportare.');
  const lines = ['#EXTM3U'];
  for (const f of favs) { lines.push('#EXTINF:-1,' + f.name.replace(/[\r\n]+/g, ' ')); lines.push(safeUrl(f.url_resolved) || safeUrl(f.url)); }
  download('etere-preferiti.m3u', 'audio/x-mpegurl', lines.join('\n') + '\n');
}
/* Import (T05): file al massimo 2 MB e 5.000 voci, schema riconosciuto, anteprima prima di unire.
   Formati accettati: { app:"etere", version:1, stations:[…] } (export di Etere) oppure un elenco semplice […]. */
const IMPORT_MAX_BYTES = 2 * 1024 * 1024, IMPORT_MAX_ITEMS = 5000, EXPORT_VERSION = 2;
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
  const res = summarizeImport(arr);
  // parti del backup completo (schema 2)
  if (!Array.isArray(data)) {
    res.folders = (Array.isArray(data.folders) ? data.folders : []).slice(0, 200)
      .filter(f => f && typeof f === 'object' && f.name)
      .map(f => ({ name: str(f.name, 60), ids: (Array.isArray(f.ids) ? f.ids : []).slice(0, IMPORT_MAX_ITEMS).map(x => str(x, 64)) }));
    res.banks = data.banks && typeof data.banks === 'object' ? normBanks(data.banks) : null;
    res.recents = (Array.isArray(data.recents) ? data.recents : []).slice(0, 30).filter(r => r && typeof r === 'object').map(slim).filter(r => r.stationuuid);
  }
  return res;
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
  showImportPreview(res, 'Nel file');
}
/* anteprima comune a file, playlist e link condivisi: nulla cambia prima di «Importa» */
function showImportPreview(res, where) {
  pendingImport = res;
  const nFolders = (res.folders || []).length;
  const nBank = res.banks ? BANK_KEYS.reduce((n, k) => n + res.banks[k].filter((s, i) => s && !banks[k][i]).length, 0) : 0;
  const nothing = !res.fresh.length && !nFolders && !nBank;
  $('#impSummary').textContent = nothing
    ? where + ' ci sono ' + nf.format(res.total) + ' voci, ma niente di nuovo da aggiungere.'
    : where + ' ci sono ' + nf.format(res.total) + ' voci. Verranno aggiunte ' + nf.format(res.fresh.length) + ' radio ai preferiti.';
  const list = $('#impList');
  list.replaceChildren(...res.fresh.slice(0, 8).map(s => el('li', null, s.name)));
  if (res.fresh.length > 8) list.append(el('li', null, '… e altre ' + nf.format(res.fresh.length - 8)));
  if (res.dup) list.append(el('li', null, nf.format(res.dup) + ' già presenti: saltate'));
  if (res.bad) list.append(el('li', null, nf.format(res.bad) + ' non valide: scartate'));
  if (nFolders) list.append(el('li', null, nf.format(nFolders) + ' cartelle: unite a quelle con lo stesso nome'));
  if (nBank) list.append(el('li', null, nf.format(nBank) + ' memorie: solo nei posti ora vuoti'));
  $('#impOk').hidden = nothing;
  openDialog($('#dlgImport'));
}
function confirmImport() {
  const res = pendingImport;
  pendingImport = null;
  closeDialog($('#dlgImport'));
  if (!res) return;
  favs.push(...res.fresh);
  store.set('favs', favs);
  for (const f of res.folders || []) {
    const ex = folders.find(x => x.name.toLowerCase() === f.name.toLowerCase());
    if (ex) { for (const id of f.ids) if (!ex.ids.includes(id)) ex.ids.push(id); }
    else folders.push({ id: 'f' + Date.now().toString(36) + folders.length, name: f.name, ids: f.ids.slice() });
  }
  if (res.folders) saveFolders();
  if (res.banks) { for (const k of BANK_KEYS) banks[k] = banks[k].map((s, i) => s || res.banks[k][i]); saveBanks(); }
  if (res.recents && res.recents.length) {
    const ids = new Set(recents.map(r => r.stationuuid));
    recents = recents.concat(res.recents.filter(r => !ids.has(r.stationuuid))).slice(0, 30);
    store.set('recents', recents);
  }
  toast('Importate ' + nf.format(res.fresh.length) + ' radio.');
  render();
}

