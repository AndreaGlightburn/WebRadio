/* ════════ mappa: tastiera, cerca paese, genere, solo elenco ════════ */
canvas.tabIndex = 0;
canvas.setAttribute('aria-label', 'Mappamondo. Frecce per ruotare, più e meno per lo zoom, Invio per cercare le radio al centro');
canvas.addEventListener('keydown', e => {
  const k = 12 / zoom;
  const c = centerLL();
  if (e.key === 'ArrowLeft') rot = [rot[0] + k, rot[1]];
  else if (e.key === 'ArrowRight') rot = [rot[0] - k, rot[1]];
  else if (e.key === 'ArrowUp') rot = [rot[0], clamp(rot[1] - k, -89, 89)];
  else if (e.key === 'ArrowDown') rot = [rot[0], clamp(rot[1] + k, -89, 89)];
  else if (e.key === '+' || e.key === '=') zoom = clamp(zoom * 1.4, .8, 16);
  else if (e.key === '-' || e.key === '_') zoom = clamp(zoom / 1.4, .8, 16);
  else if (e.key === 'Enter' || e.key === ' ') searchNear(c[0], c[1], clamp(Math.round(900 / zoom / 5) * 5, 25, 1500));
  else return;
  e.preventDefault(); tween++; $('#globeHint').style.opacity = '0'; queueDraw();
});
function findCountry(text) {
  const t = normName(text);
  if (!t) return null;
  const list = [...$('#country').options].filter(o => o.value);
  return list.find(o => normName(o.dataset.name || o.textContent) === t || normName(o.dataset.en || '') === t || o.value.toLowerCase() === t)
    || list.find(o => normName(o.dataset.name || o.textContent).startsWith(t)) || null;
}
function goCountry(cc) {
  initMap();
  const f = countryFeats.find(x => x.properties.a === cc);
  if (!f) return toast('Paese senza forma sul mappamondo: apro l\'elenco.');
  const ll = GEO.geoCentroid(f);
  const b = GEO.geoBounds(f);
  const span = Math.max(4, Math.min(120, Math.abs(b[1][0] - b[0][0]) % 360, Math.abs(b[1][1] - b[0][1]) * 1.4));
  const km = clamp(Math.round(span * 111 / 2 / 5) * 5, 60, 1500);
  flyTo(ll[0], ll[1], clamp(60 / span, 1, 12));
  searchNear(ll[0], ll[1], km);
}
function fillMapCountries() {
  const dl = $('#mapCountries');
  if (!dl || dl.childElementCount) return;
  dl.append(...[...$('#country').options].filter(o => o.value).map(o => { const x = document.createElement('option'); x.value = o.dataset.name || o.textContent; return x; }));
}
$('#mapFind').addEventListener('focus', fillMapCountries);
$('#mapFindForm').addEventListener('submit', e => {
  e.preventDefault();
  const o = findCountry($('#mapFind').value.replace(/\s*\(\d[\d.]*\)$/, ''));
  if (!o) return toast('Paese non trovato.');
  $('#mapFind').value = ''; $('#mapFind').blur();
  goCountry(o.value);
});
$('#mapGenre').append(...GENRES.map(g => { const o = document.createElement('option'); o.value = g[0]; o.textContent = g[1]; return o; }));
$('#mapGenre').addEventListener('change', e => { mapGenre = e.target.value; applyMapGenre(); render(); queueDraw(); });
function applyMapListMode() {
  const on = !!prefs.mapList;
  $('.globe-box').hidden = on;
  $('#mapList').setAttribute('aria-pressed', String(on));
  $('#mapList').textContent = on ? '🌍 Mostra globo' : '☰ Solo elenco';
  $('#mapNear2').hidden = !on;
  if (!on && view === 'map') { sizeMap(); queueDraw(); }
}
$('#mapList').addEventListener('click', () => { prefs.mapList = !prefs.mapList; savePrefs(); applyMapListMode(); });
$('#mapNear2').addEventListener('click', () => $('#gNear').click());
applyMapListMode();
/* lettura dello stato del globo, usata dalle verifiche automatiche */
window.etereMap = { state: (z) => { if (z) zoom = z; setProj(); return { rot: rot.slice(), zoom, clusters: clusterPoints().length }; } };
