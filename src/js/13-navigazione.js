/* ════════ navigazione e tema ════════ */
/* Ogni sezione ha un indirizzo (#home, #esplora, #mappa, #sala-radio, #podcast, #preferiti, #recenti; #speciali resta valido):
   si può aprire direttamente e il tasto Indietro torna alla sezione precedente. */
const VIEW_HASH = { home: 'home', explore: 'esplora', map: 'mappa', special: 'sala-radio', podcast: 'podcast', favs: 'preferiti', recent: 'recenti' };
const HASH_VIEW = Object.assign(Object.fromEntries(Object.entries(VIEW_HASH).map(([v, h]) => [h, v])), { speciali: 'special' });

function go(v, opts) {
  opts = opts || {};
  if (!VIEW_HASH[v]) return;
  const changed = v !== view;
  view = v;
  if (opts.push !== false && changed) {
    try { history.pushState({ view: v }, '', '#' + VIEW_HASH[v]); } catch (e) { /* cronologia non disponibile */ }
  }
  if (changed) window.scrollTo(0, 0);
  render();
}
function viewFromHash() { return HASH_VIEW[location.hash.slice(1)] || null; }

window.addEventListener('popstate', () => {
  if (skipPop > 0) { if (--skipPop === 0) { const w = popWaiters; popWaiters = []; w.forEach(f => f()); } return; }
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  if (open) { closeDialog(open, true); return; }
  if (view === 'podcast' && podShow && !(history.state && history.state.pod)) { podShow = null; render(); return; }
  const v = viewFromHash() || 'home';
  if (v !== view) go(v, { push: false });
});

function applyTheme(t) {
  const root = document.documentElement;
  if (!t || t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#16120e';
  readColors(); queueDraw();
}
document.querySelectorAll('#themeSeg input').forEach(r => {
  r.checked = r.value === (prefs.theme || 'auto');
  r.addEventListener('change', () => { prefs.theme = r.value; savePrefs(); applyTheme(r.value); });
});
applyTheme(prefs.theme || 'auto');

