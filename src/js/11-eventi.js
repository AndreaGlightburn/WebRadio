/* ════════ eventi ════════ */
let qTimer;
$('#q').addEventListener('input', e => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { query = e.target.value.trim(); loadPage(true); }, 350);
});
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('#country').addEventListener('change', e => { prefs.cc = e.target.value; prefs.region = ''; savePrefs(); loadRegions(); loadPage(true); });
$('#lang').addEventListener('change', e => { prefs.lang = e.target.value; savePrefs(); loadPage(true); });
$('#region').addEventListener('change', e => { prefs.region = e.target.value; savePrefs(); loadPage(true); });
$('#order').value = prefs.order;
if (!$('#order').value) { prefs.order = 'clickcount'; $('#order').value = 'clickcount'; }
$('#order').addEventListener('change', e => { prefs.order = e.target.value; savePrefs(); loadPage(true); });
$('#btnRandom').addEventListener('click', randomStation);

document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => go(t.dataset.view)));
$('#btnExport').addEventListener('click', exportFavs);
$('#btnM3u').addEventListener('click', exportM3u);
$('#btnImport').addEventListener('click', () => $('#fileImport').click());
$('#fileImport').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) importFavs(f); e.target.value = ''; });
$('#impOk').addEventListener('click', confirmImport);
$('#impCancel').addEventListener('click', () => { pendingImport = null; closeDialog($('#dlgImport')); });
$('#btnShareList').addEventListener('click', openShareList);

/* stato della rete (T07) */
function showNet() { $('#netbar').hidden = navigator.onLine !== false; }
window.addEventListener('offline', showNet);
window.addEventListener('online', () => {
  showNet();
  toast('Connessione tornata.');
  if (view === 'explore' && !results.length) loadPage(true);
});
showNet();
$('#btnClearRecent').addEventListener('click', () => { recents = []; store.set('recents', recents); render(); });

$('#pToggle').addEventListener('click', toggle);
$('#pPrev').addEventListener('click', () => step(-1));
$('#pNext').addEventListener('click', () => step(1));
$('#vol').value = audio.volume;
$('#vol').addEventListener('input', e => { audio.volume = Number(e.target.value); prefs.vol = audio.volume; savePrefs(); });

$('#btnInfo').addEventListener('click', () => openDialog($('#dlgInfo')));
$('#dlgInfoClose').addEventListener('click', () => closeDialog($('#dlgInfo')));
$('#optKbps').value = String(Number(prefs.maxKbps) || 0);
$('#optKbpsMobile').checked = !!prefs.kbpsMobile;
$('#optKbps').addEventListener('change', e => { prefs.maxKbps = Number(e.target.value) || 0; savePrefs(); specialCache.clear(); suggestedFor = null; loadPage(true); });
$('#optKbpsMobile').addEventListener('change', e => { prefs.kbpsMobile = e.target.checked; savePrefs(); specialCache.clear(); suggestedFor = null; loadPage(true); });
$('#optHttps').checked = !!prefs.httpsOnly;
$('#optHttps').addEventListener('change', e => { prefs.httpsOnly = e.target.checked; savePrefs(); loadPage(true); });

for (const m of [15, 30, 60, 90]) {
  const b = el('button', 'btn small', m + ' min'); b.type = 'button';
  b.addEventListener('click', () => { setSleep(m); closeDialog($('#dlgSleep')); toast('La radio si spegnerà tra ' + m + ' minuti.'); });
  $('#sleepOpts').append(b);
}
$('#pSleep').addEventListener('click', () => { sleepText(); openDialog($('#dlgSleep')); });
$('#pSong').addEventListener('click', () => {
  // istruzioni della piattaforma in uso per prime
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const a = $('#songAndroid'), i = $('#songIos');
  if (ios) a.before(i); else i.before(a);
  openDialog($('#dlgSong'));
});
$('#dlgSongClose').addEventListener('click', () => closeDialog($('#dlgSong')));
$('#dlgHttpClose').addEventListener('click', () => closeDialog($('#dlgHttp')));
$('#httpCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#httpUrl').textContent); toast('Indirizzo copiato.'); }
  catch (e) { toast('Copia non riuscita: tieni premuto l\'indirizzo per copiarlo.'); }
});
$('#spCountry').addEventListener('change', e => {
  prefs.spCc = e.target.value; savePrefs();
  document.querySelectorAll('#cats .cn').forEach(n => { n.textContent = ''; });
  if (specialCat) openCat(specialCat);
});
$('#sleepOff').addEventListener('click', () => { setSleep(0); closeDialog($('#dlgSleep')); });
$('#dlgSleepClose').addEventListener('click', () => closeDialog($('#dlgSleep')));
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('click', e => { if (e.target === d) closeDialog(d); });
  d.addEventListener('cancel', e => { e.preventDefault(); closeDialog(d); });   // tasto Esc
});

if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => {
    if (entries.some(en => en.isIntersecting) && view === 'explore' && results.length && !loading && !done) loadPage(false);
  }, { rootMargin: '600px' }).observe($('#sentinel'));
}
window.addEventListener('resize', () => {
  sizeMap();
  const p = $('#player'); if (!p.hidden) document.documentElement.style.setProperty('--player-h', p.offsetHeight + 'px');
});
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && current && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName) && !document.querySelector('dialog[open]')) {
    e.preventDefault(); toggle();
  }
});

