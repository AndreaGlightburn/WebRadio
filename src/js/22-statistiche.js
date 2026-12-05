/* ════════ statistiche locali di ascolto (P3-03) ════════ */
/* Solo su questo dispositivo, nessun invio: tempo per radio e per paese, contato a passi di 15 s
   mentre la diretta suona davvero. Visibili in Cronologia, cancellabili. */
const STAT_STEP = 15;
let stats = store.obj('stats');
if (!stats.st || typeof stats.st !== 'object') stats = { since: Date.now(), st: {}, cc: {} };
if (!stats.cc || typeof stats.cc !== 'object') stats.cc = {};
setInterval(() => {
  if (mode !== 'live' || !current) return;
  if (!$('#player').classList.contains('playing') || audio.paused) return;
  const id = current.stationuuid;
  const s = stats.st[id] || (stats.st[id] = { n: '', cc: '', s: 0 });
  s.n = str(current.name, 120); s.cc = current.countrycode || ''; s.s += STAT_STEP; s.last = Date.now();
  if (s.cc) stats.cc[s.cc] = (stats.cc[s.cc] || 0) + STAT_STEP;
  const ids = Object.keys(stats.st);
  if (ids.length > 500) ids.sort((a, b) => stats.st[a].s - stats.st[b].s).slice(0, ids.length - 500).forEach(k => delete stats.st[k]);
  store.set('stats', stats);
  if (view === 'recent' && !document.hidden) renderStats();
}, STAT_STEP * 1000);
function fmtDur(sec) {
  const h = Math.floor(sec / 3600), m = Math.round(sec % 3600 / 60);
  return h ? h + ' h ' + (m ? m + ' min' : '') : Math.max(1, m) + ' min';
}
function heardCountries() {
  return new Set([...Object.keys(stats.cc), ...recents.map(r => r.countrycode).filter(Boolean)]);
}
function renderStats() {
  const box = $('#statsBox');
  const st = Object.entries(stats.st).filter(([, s]) => s.s >= 60).sort((a, b) => b[1].s - a[1].s);
  const total = Object.values(stats.st).reduce((a, s) => a + s.s, 0);
  if (!total) { box.replaceChildren(el('p', 'note', 'Le statistiche di ascolto compariranno qui. Restano solo su questo dispositivo.')); return; }
  const ccs = Object.entries(stats.cc).sort((a, b) => b[1] - a[1]);
  const head = el('div', 'stats-head');
  head.append(el('b', null, fmtDur(total)), el('span', null, ' di ascolto · ' + ccs.length + (ccs.length === 1 ? ' paese' : ' paesi') + ' · dal ' + new Date(stats.since || Date.now()).toLocaleDateString('it-IT')));
  const grid = el('div', 'stats-grid');
  const col = (title, rows) => { const c = el('div'); c.append(el('h3', null, title)); const ol = el('ol'); ol.append(...rows); c.append(ol); return c; };
  grid.append(
    col('Radio più ascoltate', st.slice(0, 5).map(([, s]) => { const li = el('li'); li.append(el('span', null, (flag(s.cc) + ' ' + s.n).trim()), el('i', null, fmtDur(s.s))); return li; })),
    col('Paesi', ccs.slice(0, 5).map(([cc, sec]) => { const li = el('li'); li.append(el('span', null, (flag(cc) + ' ' + countryName(cc)).trim()), el('i', null, fmtDur(sec))); return li; })));
  const pass = el('p', 'stats-pass');
  pass.title = 'Paesi ascoltati';
  pass.textContent = ccs.map(([cc]) => flag(cc) || cc).join(' ');
  const clear = el('button', 'btn small', 'Cancella statistiche'); clear.type = 'button';
  clear.onclick = async () => {
    const ok = await ask('Cancellare le statistiche di ascolto?', { msg: 'Tempi e paesi ascoltati vengono azzerati. Preferiti e cronologia restano.', input: false, ok: 'Cancella' });
    if (!ok) return;
    stats = { since: Date.now(), st: {}, cc: {} }; store.set('stats', stats); renderStats();
  };
  box.replaceChildren(head, grid, el('p', 'pod-sec', 'Passaporto · paesi ascoltati'), pass, clear);
}
