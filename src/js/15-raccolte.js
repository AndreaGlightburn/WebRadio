/* ════════ raccolte: cartelle, memorie, stream personali (F04, F02, F03) ════════ */
/* Dati sul dispositivo (chiavi etere.v1.*):
   folders  [{ id, name, ids: [stationuuid] }]   — una radio può stare in più cartelle
   banks    { A: [6 posti], B: […], C: […] }       — ogni posto: stazione (slim) o null
   Gli stream personali sono preferiti con custom:1 e id «mio-…» ricavato dall'indirizzo. */
const BANK_KEYS = ['A', 'B', 'C'], BANK_SLOTS = 6;
let folders = store.arr('folders').filter(f => f.id && f.name).map(f => ({ id: str(f.id, 40), name: str(f.name, 60), ids: (Array.isArray(f.ids) ? f.ids : []).map(x => str(x, 64)) }));
let banks = normBanks(store.get('banks', null));
let bankSel = 'A', bankEdit = false;

function normBanks(b) {
  const out = {};
  for (const k of BANK_KEYS) {
    const arr = b && Array.isArray(b[k]) ? b[k] : [];
    out[k] = Array.from({ length: BANK_SLOTS }, (_, i) => arr[i] && arr[i].stationuuid ? slim(arr[i]) : null);
  }
  return out;
}
const saveFolders = () => store.set('folders', folders);
const saveBanks = () => store.set('banks', banks);
const favFolder = () => folders.find(f => f.id === prefs.favFolder) || null;
function favsShown() {
  const f = favFolder();
  return f ? favs.filter(s => f.ids.includes(s.stationuuid)) : favs;
}

/* finestra di testo/conferma al posto di prompt() e confirm() */
function ask(title, opts) {
  opts = opts || {};
  return new Promise(resolve => {
    const d = $('#dlgAsk');
    $('#askT').textContent = title;
    $('#askMsg').textContent = opts.msg || ''; $('#askMsg').hidden = !opts.msg;
    const input = opts.input !== false && opts.value !== undefined;
    $('#askFld').hidden = !input; $('#askLbl').textContent = opts.label || '';
    $('#askIn').value = opts.value || '';
    $('#askYes').textContent = opts.ok || 'OK';
    const done = v => { $('#askYes').onclick = $('#askNo').onclick = null; d.removeEventListener('close', onClose); closeDialog(d); resolve(v); };
    const onClose = () => resolve(null);
    d.addEventListener('close', onClose, { once: true });
    $('#askYes').onclick = () => done(input ? $('#askIn').value.trim() || null : true);
    $('#askNo').onclick = () => done(null);
    openDialog(d);
    if (input) setTimeout(() => $('#askIn').focus(), 50);
  });
}

/* ── memorie ─────────────────────────────── */
function renderFavTop() {
  const top = $('#favTop');
  const box = el('div', 'banks' + (bankEdit ? ' editing' : ''));
  const head = el('div', 'banks-head');
  head.append(el('b', null, bankEdit ? 'Memorie · tocca per svuotare' : 'Memorie'));
  const tabs = el('div', 'bank-tabs');
  for (const k of BANK_KEYS) {
    const b = el('button', null, k); b.type = 'button';
    b.setAttribute('aria-pressed', String(k === bankSel));
    b.setAttribute('aria-label', 'Banco ' + k);
    b.onclick = () => { bankSel = k; render(); };
    tabs.append(b);
  }
  const edit = el('button', 'btn small', bankEdit ? 'Fine' : 'Modifica'); edit.type = 'button';
  edit.style.height = '30px';
  edit.onclick = () => { bankEdit = !bankEdit; render(); };
  head.append(tabs, edit);
  const grid = el('div', 'slots');
  banks[bankSel].forEach((s, i) => {
    const b = el('button', 'slot' + (s ? '' : ' empty') + (s && current && current.stationuuid === s.stationuuid ? ' on' : ''));
    b.type = 'button';
    b.append(el('small', null, bankSel + (i + 1)), el('span', null, s ? s.name : (current ? '+ salva qui' : 'vuoto')));
    b.setAttribute('aria-label', 'Memoria ' + bankSel + (i + 1) + ': ' + (s ? s.name : 'vuota'));
    b.onclick = () => {
      if (s && bankEdit) { banks[bankSel][i] = null; saveBanks(); render(); return; }
      if (s) return play(s, banks[bankSel].filter(Boolean));
      if (!current) return toast('Avvia una radio, poi toccami per salvarla qui.');
      storeInBank(current, bankSel, i);
    };
    grid.append(b);
  });
  box.append(head, grid);

  const chips = el('div', 'folders');
  const mk = (label, id) => {
    const c = el('button', 'chip', label); c.type = 'button';
    c.setAttribute('aria-pressed', String((prefs.favFolder || '') === id));
    c.onclick = () => { prefs.favFolder = id; savePrefs(); render(); };
    return c;
  };
  chips.append(mk('Tutti (' + favs.length + ')', ''));
  for (const f of folders) chips.append(mk(f.name + ' (' + f.ids.filter(isFav).length + ')', f.id));
  const add = el('button', 'chip', '+ Cartella'); add.type = 'button';
  add.onclick = async () => {
    const name = await ask('Nuova cartella', { label: 'Nome', value: '', ok: 'Crea' });
    if (!name) return;
    const f = { id: 'f' + Date.now().toString(36), name: name.slice(0, 60), ids: [] };
    folders.push(f); saveFolders(); prefs.favFolder = f.id; savePrefs(); render();
  };
  chips.append(add);
  const parts = [box, chips];
  const f = favFolder();
  if (f) {
    const tools = el('div', 'folder-tools');
    const ren = el('button', 'btn small', 'Rinomina'); ren.type = 'button';
    ren.onclick = async () => { const n = await ask('Rinomina cartella', { label: 'Nome', value: f.name, ok: 'Salva' }); if (n) { f.name = n.slice(0, 60); saveFolders(); render(); } };
    const del = el('button', 'btn small', 'Elimina cartella'); del.type = 'button';
    del.onclick = async () => {
      const yes = await ask('Eliminare «' + f.name + '»?', { msg: 'Le radio restano nei preferiti: si toglie solo la cartella.', input: false, ok: 'Elimina' });
      if (!yes) return;
      folders = folders.filter(x => x !== f); saveFolders(); prefs.favFolder = ''; savePrefs(); render();
    };
    tools.append(ren, del);
    parts.push(tools);
  }
  top.replaceChildren(...parts);
}
function storeInBank(st, k, i) {
  banks[k][i] = slim(st); saveBanks();
  toast(st.name + ' salvata in ' + k + (i + 1) + '.');
  render();
}

/* ── parti della scheda stazione ──────────── */
sheetExtraBuilders.push(st => {
  const out = [];
  // cartelle
  const row = el('div', 'ex-row');
  row.append(el('b', null, 'Cartelle'));
  if (!folders.length) row.append(el('span', 'note', 'Crea una cartella dalla sezione Preferiti.'));
  for (const f of folders) {
    const c = el('button', 'chip small', f.name); c.type = 'button';
    const sync = () => c.setAttribute('aria-pressed', String(f.ids.includes(st.stationuuid)));
    sync();
    c.onclick = () => {
      const i = f.ids.indexOf(st.stationuuid);
      if (i >= 0) f.ids.splice(i, 1);
      else { f.ids.push(st.stationuuid); if (!isFav(st.stationuuid)) { toggleFav(st); syncSheetFav(); } }
      saveFolders(); sync(); render();
    };
    row.append(c);
  }
  out.push(row);
  // memorie
  const mem = el('div', 'ex-row');
  mem.append(el('b', null, 'Salva in memoria'));
  const sel = el('select'); sel.setAttribute('aria-label', 'Posto in memoria');
  for (const k of BANK_KEYS) banks[k].forEach((s, i) => {
    const o = el('option', null, k + (i + 1) + (s ? ' · ' + s.name : ' · vuoto')); o.value = k + i; sel.append(o);
  });
  const firstFree = BANK_KEYS.flatMap(k => banks[k].map((s, i) => !s ? k + i : null)).find(Boolean);
  if (firstFree) sel.value = firstFree;
  sel.className = 'btn small';
  const save = el('button', 'btn small', 'Salva'); save.type = 'button';
  save.onclick = () => { storeInBank(st, sel.value[0], Number(sel.value.slice(1))); closeDialog($('#dlgStation')); };
  mem.append(sel, save);
  out.push(mem);
  // stream personale: modifica ed elimina
  if (st.custom) {
    const cu = el('div', 'ex-row');
    cu.append(el('b', null, 'Stream personale'));
    const ed = el('button', 'btn small', 'Modifica'); ed.type = 'button';
    ed.onclick = () => { closeDialog($('#dlgStation')); openCustom(st); };
    const del = el('button', 'btn small', 'Elimina'); del.type = 'button';
    del.onclick = async () => {
      closeDialog($('#dlgStation'));
      const yes = await ask('Eliminare «' + st.name + '»?', { msg: 'Lo stream personale viene tolto dai preferiti, dalle cartelle e dalle memorie.', input: false, ok: 'Elimina' });
      if (yes) removeStationEverywhere(st.stationuuid);
    };
    cu.append(ed, del);
    out.push(cu);
  }
  return out;
});
function removeStationEverywhere(id) {
  favs = favs.filter(s => s.stationuuid !== id); store.set('favs', favs);
  folders.forEach(f => { f.ids = f.ids.filter(x => x !== id); }); saveFolders();
  for (const k of BANK_KEYS) banks[k] = banks[k].map(s => s && s.stationuuid === id ? null : s); saveBanks();
  render();
}

/* ── stream personali ─────────────────────── */
const customId = url => 'mio-' + hash(url.trim().toLowerCase()).toString(36);
function makeCustom(name, url, tags) {
  url = url.trim();
  return slim({ stationuuid: customId(url), name: name || url.replace(/^https?:\/\//, '').slice(0, 60), url, url_resolved: url,
    tags: tags || '', custom: 1, hls: /\.m3u8(\?|$)/i.test(url) ? 1 : 0, codec: /\.aac(\?|$)/i.test(url) ? 'AAC' : /\.mp3(\?|$)/i.test(url) ? 'MP3' : '' });
}
let editingCustom = null, testAudio = null;
function openCustom(st) {
  editingCustom = st || null;
  $('#dlgCustomT').textContent = st ? 'Modifica stream' : 'Stream personale';
  $('#cuName').value = st ? st.name : ''; $('#cuUrl').value = st ? st.url : ''; $('#cuTags').value = st ? st.tags : '';
  $('#cuMsg').textContent = '';
  openDialog($('#dlgCustom'));
}
function stopTest() { if (testAudio) { try { testAudio.pause(); testAudio.removeAttribute('src'); testAudio.load(); } catch (e) { /* ok */ } testAudio = null; } }
function testCustom() {
  const url = safeUrl($('#cuUrl').value.trim());
  if (!url) { $('#cuMsg').textContent = 'Inserisci un indirizzo che inizi con https:// (o http://).'; return; }
  if (location.protocol === 'https:' && /^http:/i.test(url)) { $('#cuMsg').textContent = 'Indirizzo http: qui non può suonare, ma puoi salvarlo e aprirlo in VLC dalla scheda.'; return; }
  if (/\.m3u8(\?|$)/i.test(url)) { $('#cuMsg').textContent = 'Flusso HLS: la prova avviene quando lo ascolti dopo averlo salvato.'; return; }
  stopTest();
  $('#cuMsg').textContent = 'Prova in corso…';
  testAudio = new Audio();
  const t = setTimeout(() => { if (testAudio) { $('#cuMsg').textContent = 'Nessuna risposta in 10 secondi: controlla l\'indirizzo.'; stopTest(); } }, 10000);
  testAudio.addEventListener('playing', () => { clearTimeout(t); $('#cuMsg').textContent = '✓ Funziona.'; setTimeout(stopTest, 2500); });
  testAudio.addEventListener('error', () => { clearTimeout(t); $('#cuMsg').textContent = 'Non parte nel browser: puoi salvarlo lo stesso e aprirlo in VLC dalla scheda.'; stopTest(); });
  testAudio.src = url;
  testAudio.play().catch(() => { /* gestito dagli eventi */ });
}
function saveCustom() {
  const url = safeUrl($('#cuUrl').value.trim());
  if (!url) { $('#cuMsg').textContent = 'Inserisci un indirizzo che inizi con https:// (o http://).'; return; }
  const st = makeCustom($('#cuName').value.trim(), url, $('#cuTags').value.trim());
  if (editingCustom && editingCustom.stationuuid !== st.stationuuid) removeStationEverywhere(editingCustom.stationuuid);
  const i = favs.findIndex(s => s.stationuuid === st.stationuuid);
  if (i >= 0) favs[i] = st; else favs.unshift(st);
  store.set('favs', favs);
  stopTest(); closeDialog($('#dlgCustom'));
  toast(editingCustom ? 'Stream aggiornato.' : 'Stream aggiunto ai preferiti.');
  editingCustom = null;
  render();
}
$('#btnAddStream').addEventListener('click', () => openCustom(null));
$('#cuTest').addEventListener('click', testCustom);
$('#cuSave').addEventListener('click', saveCustom);
$('#cuCancel').addEventListener('click', () => { stopTest(); closeDialog($('#dlgCustom')); });
$('#dlgCustom').addEventListener('close', stopTest);

/* ── import di playlist M3U / PLS (F03) ───── */
function parsePlaylistText(text, fileName) {
  if (/#EXT-X-(TARGETDURATION|MEDIA-SEQUENCE|STREAM-INF)/i.test(text))
    return { error: 'È un flusso HLS, non un elenco di radio: aggiungilo con «+ Stream».' };
  const out = [];
  if (/^\s*\[playlist\]/i.test(text)) {
    const files = {}, titles = {};
    for (const line of text.split(/\r?\n/)) {
      let m = line.match(/^\s*File(\d+)\s*=\s*(.+)$/i); if (m) files[m[1]] = m[2].trim();
      m = line.match(/^\s*Title(\d+)\s*=\s*(.+)$/i); if (m) titles[m[1]] = m[2].trim();
    }
    for (const k of Object.keys(files)) out.push({ name: titles[k] || '', url: files[k] });
  } else {
    let title = '';
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (/^#EXTINF/i.test(line)) { title = line.replace(/^#EXTINF[^,]*,/i, '').trim(); continue; }
      if (line.startsWith('#')) continue;
      out.push({ name: title, url: line }); title = '';
    }
  }
  const stations = out.filter(e => safeUrl(e.url)).map(e => makeCustom(e.name, e.url, ''));
  if (!stations.length) return { error: 'Nel file non ho trovato indirizzi di stream.' };
  return { stations, bad: out.length - stations.length };
}
