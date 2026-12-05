/* ════════ scheda stazione (F06, F07) ════════ */
let sheetSt = null, sheetSrc = null;
const shareLink = st => location.origin + location.pathname + '#radio-' + st.stationuuid;

function openStation(st, source) {
  sheetSt = st; sheetSrc = source || null;
  const logo = $('#stLogo'); logo.replaceChildren(logoNode(st));
  $('#stName').textContent = st.name;
  const place = [st.state, countryName(st.countrycode, st.country)].filter(Boolean).join(', ');
  $('#stPlace').textContent = (flag(st.countrycode) + ' ' + (place || 'Origine sconosciuta')).trim();
  const tech = [st.hls ? 'HLS' : (st.codec || '').toUpperCase(), st.bitrate ? st.bitrate + ' kbps (≈ ' + mbHour(st.bitrate) + ' MB/ora)' : '',
    st.language ? 'lingua: ' + st.language : '', httpOnly(st) ? 'solo http' : '',
    st.dups ? (st.dups + 1) + ' copie nell\'archivio, unite: ' + (st.alts.length ? st.alts.length + ' flussi di riserva' : 'stesso flusso') : ''].filter(Boolean);
  $('#stTech').textContent = tech.join(' · ') || 'Formato non indicato';
  $('#stTags').replaceChildren(...st.tags.split(',').map(t => t.trim()).filter(Boolean).slice(0, 10).map(t => el('span', null, t)));
  syncSheetFav();
  $('#stMap').hidden = !(hasGeo(st) || st.countrycode);
  const home = safeUrl(st.homepage);
  $('#stHome').hidden = !home; if (home) $('#stHome').href = home;
  const custom = !!st.custom;
  $('#stShare').hidden = custom;   // uno stream personale esiste solo su questo telefono
  $('#stReport').hidden = custom;
  if (!custom) $('#stReport').href = 'https://www.radio-browser.info/search?page=1&order=clickcount&reverse=true&hidebroken=false&name=' + encodeURIComponent(st.name);
  $('#stLink').hidden = true;
  $('#stExtra').replaceChildren(...sheetExtras(st));   // cartelle, memorie, modifica (aggiunti più avanti)
  openDialog($('#dlgStation'));
}
function syncSheetFav() {
  if (!sheetSt) return;
  const on = isFav(sheetSt.stationuuid);
  $('#stFav').textContent = on ? '♥ Nei preferiti' : '♡ Aggiungi ai preferiti';
  $('#stFav').setAttribute('aria-pressed', String(on));
}
/* parti della scheda fornite da altre sezioni (cartelle, memorie, stream personali) */
const sheetExtraBuilders = [];
function sheetExtras(st) { return sheetExtraBuilders.flatMap(fn => fn(st) || []); }

async function shareStation(st) {
  const url = shareLink(st);
  const data = { title: st.name + ' — Etere', text: 'Ascolta ' + st.name + ' su Etere', url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch (e) { if (isAbort(e)) return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copiato.'); }
  catch (e) { toast('Tieni premuto il link per copiarlo.'); }
  $('#stLink').textContent = url; $('#stLink').hidden = false;
}

/* apertura da link …#radio-<id>: si recupera la stazione dall'archivio e si mostra la scheda */
async function openFromLink() {
  const m = location.hash.match(/^#radio-([0-9a-f-]{36})$/i);
  if (!m) return false;
  try { history.replaceState({ view }, '', '#' + VIEW_HASH[view]); } catch (e) { /* ok */ }
  try {
    const data = await api('stations/byuuid', { uuids: m[1] });
    const st = cleanList(data)[0];
    if (st) openStation(st, [st]); else toast('Questa radio non è più nell\'archivio.');
  } catch (e) { toast('Non riesco a recuperare la radio del link: riprova più tardi.'); }
  return true;
}

$('#stPlay').addEventListener('click', () => { const st = sheetSt; closeDialog($('#dlgStation')); play(st, sheetSrc || [st]); });
$('#stFav').addEventListener('click', () => { toggleFav(sheetSt); syncSheetFav(); render(); });
$('#stMap').addEventListener('click', () => { const st = sheetSt; closeDialog($('#dlgStation')); showOnMap(st); });
$('#stShare').addEventListener('click', () => shareStation(sheetSt));
$('#stClose').addEventListener('click', () => closeDialog($('#dlgStation')));

