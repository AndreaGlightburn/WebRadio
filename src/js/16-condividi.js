/* ════════ preferiti via link o QR ════════ */
/* Il link porta solo gli id delle radio dell'archivio, compressi: 16 byte per radio in base64url.
   La parte dopo # non arriva a nessun server. Il QR si genera solo fino a QR_MAX radio, oltre diventa illeggibile. */
const QR_MAX = 40;
function uuidsToCode(ids) {
  let bin = '';
  for (const id of ids) {
    const hex = id.replace(/-/g, '');
    if (!/^[0-9a-f]{32}$/i.test(hex)) continue;
    for (let i = 0; i < 32; i += 2) bin += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function codeToUuids(code) {
  let bin;
  try { bin = atob(code.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { return []; }
  const out = [];
  for (let i = 0; i + 16 <= bin.length && out.length < IMPORT_MAX_ITEMS; i += 16) {
    let hex = '';
    for (let j = i; j < i + 16; j++) hex += bin.charCodeAt(j).toString(16).padStart(2, '0');
    out.push(hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20));
  }
  return out;
}
function openShareList() {
  const shown = favsShown();
  const ids = shown.filter(s => !s.custom && /^[0-9a-f-]{36}$/i.test(s.stationuuid)).map(s => s.stationuuid);
  const skipped = shown.length - ids.length;
  if (!ids.length) return toast('Nessuna radio dell\'archivio da condividere in questo elenco.');
  const link = location.origin + location.pathname + '#importa=' + uuidsToCode(ids);
  const f = favFolder();
  $('#shInfo').textContent = nf.format(ids.length) + ' radio' + (f ? ' della cartella «' + f.name + '»' : '') +
    (skipped ? ' (' + nf.format(skipped) + ' stream personali esclusi)' : '') +
    '. Inquadra il codice con l\'altro telefono, oppure manda il link.';
  $('#shLink').textContent = link;
  const box = $('#shQr'); box.replaceChildren();
  if (ids.length <= QR_MAX && window.QR) {
    try {
      const qr = window.QR(0, 'L'); qr.addData(link); qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (e) { box.append(el('p', 'note', 'Codice QR non disponibile: usa il link.')); }
  } else box.append(el('p', 'note', 'Più di ' + QR_MAX + ' radio: il codice QR sarebbe illeggibile, usa il link (o condividi una cartella).'));
  $('#shSend').hidden = !navigator.share;
  openDialog($('#dlgShare'));
}
$('#shCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#shLink').textContent); toast('Link copiato.'); }
  catch (e) { toast('Tieni premuto il link per copiarlo.'); }
});
$('#shSend').addEventListener('click', async () => {
  try { await navigator.share({ title: 'Preferiti di Etere', url: $('#shLink').textContent }); } catch (e) { /* annullato */ }
});
$('#shClose').addEventListener('click', () => closeDialog($('#dlgShare')));

/* apertura di un link …#importa=… : anteprima e conferma, come per un file */
async function importFromLink() {
  const m = location.hash.match(/^#importa=([A-Za-z0-9_-]+)$/);
  if (!m) return false;
  try { history.replaceState({ view: 'favs' }, '', '#preferiti'); } catch (e) { /* ok */ }
  view = 'favs'; render();
  const ids = codeToUuids(m[1]);
  if (!ids.length) { toast('Il link dei preferiti non è valido.'); return true; }
  toast('Recupero ' + nf.format(ids.length) + ' radio dall\'archivio…');
  try {
    const found = [];
    for (let i = 0; i < ids.length; i += 100) {
      const part = await api('stations/byuuid', { uuids: ids.slice(i, i + 100).join(',') });
      if (Array.isArray(part)) found.push(...part);
    }
    const res = summarizeImport(found);
    res.bad += Math.max(0, ids.length - found.length);
    res.total = ids.length;
    showImportPreview(res, 'Nel link');
  } catch (e) { toast('Non riesco a recuperare le radio del link: riprova più tardi.'); }
  return true;
}


/* ── condividere l'app (finestra ⓘ) ───────── */
const APP_URL = 'https://andreaglightburn.github.io/WebRadio/';
function appLink() { return /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : APP_URL; }
function fillAppShare() {
  const url = appLink();
  $('#appLink').textContent = url;
  const box = $('#appQr');
  if (!box.firstChild && window.QR) {
    try { const qr = window.QR(0, 'M'); qr.addData(url); qr.make(); box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    catch (e) { /* senza QR resta il link */ }
  }
}
$('#btnInfo').addEventListener('click', fillAppShare);
$('#appShare').addEventListener('click', async () => {
  const url = appLink();
  if (navigator.share) { try { await navigator.share({ title: 'Etere — le webradio del mondo', text: 'Ascolta le webradio di tutto il mondo con Etere', url }); return; } catch (e) { if (isAbort(e)) return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copiato.'); } catch (e) { toast('Tieni premuto il link per copiarlo.'); }
});
$('#appCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(appLink()); toast('Link copiato.'); } catch (e) { toast('Tieni premuto il link per copiarlo.'); }
});
