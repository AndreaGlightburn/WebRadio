/* ════════ mappamondo ════════ */
const GEO = window.G || null;
const WORLD = /*@WORLD@*/null;
const countryCounts = new Map();
let maxCount = 0;
let countryFeats = [], borderMesh = null, grat = null, proj = null, mapReady = false, drawQueued = false;
let rot = [-12, -40], zoom = 1, cw = 0, ch = 0, dpr = 1, cssC = {};
let mapRaw = [], mapGenre = '', clusters = [], mapPoints = [], pick = null, pickCountry = null, focus = null, mapLoading = false, mapError = false, mapReq = 0, tween = 0, mapCtl = null;
const canvas = $('#globe');
const ctx = canvas.getContext('2d');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function initMap() {
  if (mapReady) return;
  if (!GEO || !WORLD || !ctx) {
    const box = canvas.parentElement;
    box.replaceChildren(el('div', 'nomap', 'Il mappamondo non è disponibile su questo browser.'));
    return;
  }
  countryFeats = GEO.feature(WORLD, WORLD.objects.countries).features;
  borderMesh = GEO.mesh(WORLD, WORLD.objects.countries, (a, b) => a !== b);
  grat = GEO.geoGraticule10();
  proj = GEO.geoOrthographic().clipAngle(90).precision(0.6);
  mapReady = true;
}
function readColors() {
  const cs = getComputedStyle(document.documentElement);
  for (const k of ['bg', 'bg2', 'panel', 'line', 'ink', 'dim', 'faint', 'amber']) cssC[k] = cs.getPropertyValue('--' + k).trim();
}
function sizeMap() {
  if (!mapReady || view !== 'map') return;
  const w = canvas.parentElement.clientWidth;
  if (!w) return;
  cw = w; ch = Math.round(Math.min(w, Math.max(260, window.innerHeight * 0.5)));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  canvas.style.height = ch + 'px';
  readColors();
  queueDraw();
}
function queueDraw() {
  if (drawQueued || !mapReady || view !== 'map') return;
  drawQueued = true;
  requestAnimationFrame(drawMap);
}
const radiusPx = () => (Math.min(cw, ch) / 2 - 8) * zoom;
const centerLL = () => [-rot[0], -rot[1]];
const isVisible = (lon, lat) => GEO.geoDistance([lon, lat], centerLL()) < Math.PI / 2 - 0.015;
function setProj() { proj.translate([cw / 2, ch / 2]).scale(radiusPx()).rotate([rot[0], rot[1], 0]); }

function drawMap() {
  drawQueued = false;
  if (!cw) return;
  setProj();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const path = GEO.geoPath(proj, ctx);
  const sphere = { type: 'Sphere' };

  ctx.beginPath(); path(sphere); ctx.fillStyle = cssC.bg2; ctx.fill();
  ctx.beginPath(); path(grat); ctx.strokeStyle = cssC.line; ctx.globalAlpha = .55; ctx.lineWidth = .5; ctx.stroke(); ctx.globalAlpha = 1;

  const lmax = Math.log1p(maxCount || 1);
  for (const f of countryFeats) {
    ctx.beginPath(); path(f);
    ctx.fillStyle = cssC.panel; ctx.fill();
    const n = countryCounts.get(f.properties.a) || 0;
    if (n) { ctx.globalAlpha = .08 + .6 * (Math.log1p(n) / lmax); ctx.fillStyle = cssC.amber; ctx.fill(); ctx.globalAlpha = 1; }
  }
  ctx.beginPath(); path(borderMesh); ctx.strokeStyle = cssC.line; ctx.lineWidth = .6; ctx.stroke();
  if (pickCountry) { ctx.beginPath(); path(pickCountry); ctx.strokeStyle = cssC.amber; ctx.lineWidth = 1.6; ctx.stroke(); }
  if (pick) {
    ctx.beginPath(); path(GEO.geoCircle().center([pick.lon, pick.lat]).radius(pick.km / 111.2)());
    ctx.setLineDash([4, 4]); ctx.strokeStyle = cssC.ink; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.beginPath(); path(sphere); ctx.strokeStyle = cssC.faint; ctx.lineWidth = 1; ctx.stroke();

  const r = zoom > 5 ? 5 : zoom > 2 ? 4 : 3.2;
  clusters = clusterPoints();
  ctx.lineWidth = 1.2; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '600 11px system-ui,sans-serif';
  for (const c of clusters) {
    ctx.fillStyle = cssC.amber; ctx.strokeStyle = cssC.bg;
    if (c.items.length === 1) { ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); continue; }
    const cr = Math.min(18, 8 + Math.sqrt(c.items.length) * 1.6);
    ctx.beginPath(); ctx.arc(c.x, c.y, cr, 0, Math.PI * 2); ctx.globalAlpha = .9; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    ctx.fillStyle = cssC.bg; ctx.fillText(c.items.length > 99 ? '99+' : String(c.items.length), c.x, c.y + .5);
  }
  if (current && hasGeo(current) && isVisible(current.geo_long, current.geo_lat)) {
    const p = proj([current.geo_long, current.geo_lat]);
    ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, Math.PI * 2); ctx.strokeStyle = cssC.amber; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, Math.PI * 2); ctx.fillStyle = cssC.ink; ctx.fill();
  } else if (focus && focus.approx && current && focus.id === current.stationuuid && isVisible(focus.lon, focus.lat)) {
    // solo il paese è noto: anello tratteggiato al centro del paese
    const p = proj([focus.lon, focus.lat]);
    ctx.beginPath(); ctx.arc(p[0], p[1], 14, 0, Math.PI * 2);
    ctx.setLineDash([3, 3]); ctx.strokeStyle = cssC.amber; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
  }
}

function flyTo(lon, lat, z) {
  const from = rot.slice(), fz = zoom, tz = z || zoom;
  const dl = ((-lon - from[0]) % 360 + 540) % 360 - 180;
  const to = [from[0] + dl, clamp(-lat, -89, 89)];
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const my = ++tween, t0 = performance.now(), dur = reduce ? 0 : 750;
  const stepF = now => {
    if (my !== tween) return;
    const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    rot = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
    zoom = fz * Math.pow(tz / fz, e);
    drawQueued = false; drawMap();
    if (k < 1) requestAnimationFrame(stepF);
  };
  requestAnimationFrame(stepF);
}

function mapInfoText(parts) {
  const box = $('#mapInfo');
  box.replaceChildren();
  for (const p of parts) box.append(typeof p === 'string' ? document.createTextNode(p) : p);
}

async function searchNear(lon, lat, km) {
  pick = { lon, lat, km };
  pickCountry = countryFeats.find(f => GEO.geoContains(f, [lon, lat])) || null;
  const cc = pickCountry ? pickCountry.properties.a : '';
  const place = cc ? (flag(cc) + ' ' + countryName(cc)).trim() : 'Mare aperto';
  const btn = $('#mapCountry');
  btn.hidden = !(cc && countryCounts.get(cc));
  if (cc) { btn.textContent = 'Tutte le radio: ' + countryName(cc); btn.dataset.cc = cc; }
  const my = ++mapReq;
  if (mapCtl) mapCtl.abort();
  mapCtl = new AbortController();
  mapLoading = true; mapError = false; mapPoints = []; mapRaw = [];
  mapInfoText([el('b', null, place), ' · ricerca entro ' + nf.format(km) + ' km…']);
  render();
  const p = { geo_lat: lat.toFixed(4), geo_long: lon.toFixed(4), geo_distance: Math.round(km * 1000),
    has_geo_info: 'true', hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: 200 };
  if (prefs.httpsOnly) p.is_https = 'true';
  if (kbpsLimit()) p.bitrateMax = kbpsLimit();
  try {
    const data = await api('stations/search', p, { signal: mapCtl.signal, ttl: 300000 });
    if (my !== mapReq) return;
    mapRaw = cleanList(data).filter(hasGeo);
    applyMapGenre();
    const n = mapRaw.length;
    mapInfoText([el('b', null, place), ' · ' + (n ? nf.format(n) + (n === 200 ? '+' : '') + ' radio' : 'nessuna radio') + ' entro ' + nf.format(km) + ' km']);
  } catch (e) {
    if (my !== mapReq) return;
    mapError = true;
    mapInfoText([el('b', null, place)]);
  }
  mapLoading = false;
  if (view === 'map') { render(); queueDraw(); }
}

/* punti vicini sullo schermo (entro 22 px) diventano un gruppo con il numero di radio */
function clusterPoints() {
  const out = [], cell = 22;
  const grid = new Map();
  for (const s of mapPoints) {
    if (!isVisible(s.geo_long, s.geo_lat)) continue;
    const p = proj([s.geo_long, s.geo_lat]);
    const key = Math.round(p[0] / cell) + ':' + Math.round(p[1] / cell);
    let c = grid.get(key);
    if (!c) { c = { x: p[0], y: p[1], items: [] }; grid.set(key, c); out.push(c); }
    c.items.push(s);
  }
  for (const c of out) if (c.items.length > 1) {
    c.x = c.items.reduce((a, s) => a + proj([s.geo_long, s.geo_lat])[0], 0) / c.items.length;
    c.y = c.items.reduce((a, s) => a + proj([s.geo_long, s.geo_lat])[1], 0) / c.items.length;
  }
  return out;
}
function applyMapGenre() {
  const g = mapGenre;
  mapPoints = g ? mapRaw.filter(s => s.tags.toLowerCase().split(',').some(t => t.trim() === g || t.trim().includes(g))) : mapRaw.slice();
}
function mapTap(x, y) {
  setProj();
  clusters = clusterPoints();
  let best = null, bd = 18 * 18;
  for (const c of clusters) {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  if (best && best.items.length === 1) return play(best.items[0], mapPoints);
  if (best) {
    // gruppo: si avvicina; se già molto vicino, l'elenco sotto mostra prima queste radio
    const lon = best.items.reduce((a, s) => a + s.geo_long, 0) / best.items.length, lat = best.items.reduce((a, s) => a + s.geo_lat, 0) / best.items.length;
    if (zoom < 15) return flyTo(lon, lat, clamp(zoom * 2.2, .8, 16));
    mapPoints = best.items.concat(mapPoints.filter(s => !best.items.includes(s))); render(); return;
  }
  if (Math.hypot(x - cw / 2, y - ch / 2) > radiusPx()) return;
  const ll = proj.invert([x, y]);
  if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return;
  searchNear(ll[0], ll[1], clamp(Math.round(900 / zoom / 5) * 5, 25, 1500));
}

(function mapGestures() {
  const ptrs = new Map();
  let g = null;
  const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const startSingle = p => { g = { x0: p.x, y0: p.y, t: performance.now(), moved: 0, rot: rot.slice() }; };
  canvas.addEventListener('pointerdown', e => {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* cattura non disponibile */ }
    tween++;
    $('#globeHint').style.opacity = '0';
    ptrs.set(e.pointerId, pos(e));
    if (ptrs.size === 1) startSingle(pos(e));
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; g = { pinch: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom }; }
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId) || !g) return;
    const p = pos(e);
    ptrs.set(e.pointerId, p);
    if (g.pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      zoom = clamp(g.zoom * Math.hypot(a.x - b.x, a.y - b.y) / g.pinch, .8, 16);
    } else if (!g.pinch) {
      const dx = p.x - g.x0, dy = p.y - g.y0;
      g.moved = Math.max(g.moved, Math.hypot(dx, dy));
      const k = 90 / (Math.min(cw, ch) / 2 * zoom);
      rot = [g.rot[0] + dx * k, clamp(g.rot[1] - dy * k, -89, 89)];
    }
    queueDraw();
  });
  const end = e => {
    if (!ptrs.has(e.pointerId)) return;
    const p = pos(e);
    ptrs.delete(e.pointerId);
    if (e.type === 'pointerup' && g && !g.pinch && g.moved < 8 && performance.now() - g.t < 700 && !ptrs.size) mapTap(p.x, p.y);
    if (!ptrs.size) g = null;
    else if (ptrs.size === 1) { startSingle([...ptrs.values()][0]); g.t = 0; g.moved = 99; }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); tween++;
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0015), .8, 16);
    queueDraw();
  }, { passive: false });
})();

$('#zIn').addEventListener('click', () => { const c = centerLL(); flyTo(c[0], c[1], clamp(zoom * 1.8, .8, 16)); });
$('#zOut').addEventListener('click', () => { const c = centerLL(); flyTo(c[0], c[1], clamp(zoom / 1.8, .8, 16)); });
/* porta il mappamondo sulla radio: posizione esatta se registrata, altrimenti il centro del suo paese */
function showOnMap(st) {
  if (!st) return toast('Nessuna radio in ascolto.');
  if (view !== 'map') go('map');
  if (!mapReady) return;
  const cc = st.countrycode;
  const feat = cc ? countryFeats.find(f => f.properties.a === cc) || null : null;
  let lon, lat, z, approx = false;
  if (hasGeo(st)) { lon = st.geo_long; lat = st.geo_lat; z = Math.max(zoom, 4); }
  else if (feat) {
    [lon, lat] = GEO.geoCentroid(feat);
    const b = GEO.geoBounds(feat);
    let w = b[1][0] - b[0][0]; if (w < 0) w += 360;
    z = clamp(110 / Math.max(w, b[1][1] - b[0][1], 1), 1, 8);
    approx = true;
  } else { toast('Per questa radio non è indicato da dove trasmette.'); return; }
  focus = { lon, lat, approx, id: st.stationuuid };
  pickCountry = feat; pick = null;
  const btn = $('#mapCountry');
  btn.hidden = !(cc && countryCounts.get(cc));
  if (cc) { btn.textContent = 'Tutte le radio: ' + countryName(cc); btn.dataset.cc = cc; }
  const place = (flag(cc) + ' ' + [st.state, countryName(cc, st.country)].filter(Boolean).join(', ')).trim();
  mapInfoText(['📍 ', el('b', null, st.name), ' · ' + place,
    approx ? ' — posizione indicativa: per questa radio è registrato solo il paese.' : '']);
  flyTo(lon, lat, z);
}
$('#gNow').addEventListener('click', () => showOnMap(current));
$('#pWhere').addEventListener('click', () => {
  if (mode === 'live' && extFail && current && extFail.id === current.stationuuid) showHttpDialog(current, extFail.url, extFail.insecure);
  else openFull();
});
$('#gNear').addEventListener('click', () => {
  if (!navigator.geolocation) return toast('Posizione non disponibile su questo dispositivo.');
  toast('Cerco la tua posizione…');
  navigator.geolocation.getCurrentPosition(p => {
    const lon = p.coords.longitude, lat = p.coords.latitude;
    flyTo(lon, lat, 5);
    searchNear(lon, lat, 150);
  }, () => toast('Posizione non concessa: tocca tu un punto del globo.'), { timeout: 12000, maximumAge: 600000 });
});
$('#mapCountry').addEventListener('click', e => {
  const cc = e.currentTarget.dataset.cc;
  if (!cc) return;
  prefs.cc = cc; savePrefs();
  $('#country').value = cc;
  if ($('#country').value !== cc) prefs.cc = '';
  go('explore');
  loadPage(true); render();
});
if (window.matchMedia) {
  try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { readColors(); queueDraw(); }); } catch (e) { /* vecchi browser */ }
}


