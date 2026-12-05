/* ════════ podcast ════════ */
/* Catalogo pubblico di Apple Podcasts, senza chiavi: ricerca dei programmi e ultime puntate con il link
   diretto all'audio (niente lettura dei feed RSS, spesso bloccati per il browser).
   Se il browser non può leggere la risposta (CORS), si usa la modalità «a script» (JSONP) che il catalogo supporta.
   Sul dispositivo: podFollow (programmi seguiti), podPos (posizione di ascolto per puntata). */
const ITUNES = 'https://itunes.apple.com/';
let podFollow = store.arr('podFollow').filter(s => s.id).slice(0, 200);
let podPos = store.obj('podPos');
let podQuery = '', podResults = [], podLoading = false, podError = false, podReq = 0;
let podShow = null, podEpisodes = [], podEpLoading = false, podEpError = false;
let pendingSeek = 0, lastPosSave = 0, lastStatusText = '';
const RATES = [1, 1.25, 1.5, 1.75, 2, 0.75];
const rateLabel = r => String(r).replace('.', ',') + '×';

let jsonpN = 0;
function jsonp(url) {
  return new Promise((resolve, reject) => {
    const cb = '__etereItunes' + (++jsonpN);
    const s = document.createElement('script');
    const cleanup = () => { clearTimeout(t); delete window[cb]; s.remove(); };
    const t = setTimeout(() => { cleanup(); reject(new Error('Tempo scaduto')); }, 10000);
    window[cb] = data => { cleanup(); resolve(data); };
    s.onerror = () => { cleanup(); reject(new Error('Catalogo non raggiungibile')); };
    s.src = url + '&callback=' + cb;
    document.head.append(s);
  });
}
async function itunes(path, params, ttl) {
  const url = ITUNES + path + '?' + new URLSearchParams(params).toString();
  const c = memCache.get(url);
  if (c && Date.now() - c.t < (ttl || 18e5)) return c.data;
  let data;
  try {
    const r = await fetchT(url, 8000);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    data = await r.json();
  } catch (e) { data = await jsonp(url); }
  memCache.set(url, { t: Date.now(), data });
  return data;
}
const slimShow = r => ({ id: String(r.collectionId || r.id || ''), name: str(r.collectionName || r.name, 200), author: str(r.artistName || r.author, 200),
  art: safeUrl(r.artworkUrl600 || r.artworkUrl100 || r.art || ''), genre: str(r.primaryGenreName || r.genre, 60), count: Number(r.trackCount || r.count) || 0 });
const slimEp = (r, show) => ({ id: String(r.trackId), title: str(r.trackName, 300), show: str(r.collectionName || (show && show.name), 200),
  showId: String(r.collectionId || (show && show.id) || ''), art: safeUrl(r.artworkUrl600 || r.artworkUrl160 || (show && show.art) || ''),
  url: safeUrl(r.episodeUrl || ''), date: str(r.releaseDate, 40), dur: Math.round((Number(r.trackTimeMillis) || 0) / 1000),
  desc: str(r.shortDescription || r.description, 500) });
const isFollowed = id => podFollow.some(s => s.id === id);
const fmtDate = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }); };

/* ── ricerca ─────────────────────────────── */
async function searchPodcasts(term) {
  podQuery = (term || '').trim(); podShow = null;
  const my = ++podReq;
  if (!podQuery) { podResults = []; podLoading = false; render(); return; }
  podLoading = true; podError = false; render();
  try {
    const data = await itunes('search', { media: 'podcast', entity: 'podcast', country: 'IT', limit: 40, term: podQuery });
    if (my !== podReq) return;
    const key = normName(podQuery);
    podResults = (data && Array.isArray(data.results) ? data.results : []).map(slimShow).filter(s => s.id && s.name);
    // prima i programmi pubblicati da chi si chiama come la ricerca (es. l'emittente)
    podResults.forEach(s => { s.match = key.length >= 3 && (normName(s.author).includes(key) || normName(s.name).includes(key)); });
    podResults.sort((a, b) => (b.match ? 1 : 0) - (a.match ? 1 : 0));
  } catch (e) { if (my === podReq) podError = true; }
  if (my === podReq) { podLoading = false; render(); }
}
function podcastsForStation(st) {
  const name = st.name.replace(/\(.*?\)/g, ' ').replace(/\s[-–|·].*$/, '').replace(/\b(fm|am|dab\+?)\b.*$/i, '')
    .replace(/\b\d{2,3}([.,]\d+)?\s*(mhz)?\b/gi, ' ').replace(/\s+/g, ' ').trim() || st.name;
  go('podcast');
  const q = $('#podQ'); if (q) q.value = name;
  searchPodcasts(name);
}

/* ── programma ───────────────────────────── */
async function openShow(show, push) {
  podShow = show; podEpisodes = []; podEpLoading = true; podEpError = false;
  if (view !== 'podcast') go('podcast');
  if (push !== false) { try { history.pushState({ view: 'podcast', pod: show.id }, '', '#podcast'); } catch (e) { /* ok */ } }
  window.scrollTo(0, 0);
  render();
  try {
    const data = await itunes('lookup', { id: show.id, media: 'podcast', entity: 'podcastEpisode', limit: 100, country: 'IT' }, 6e5);
    if (!podShow || podShow.id !== show.id) return;
    const rows = data && Array.isArray(data.results) ? data.results : [];
    const head = rows.find(r => r.wrapperType === 'track' && r.kind === 'podcast');
    if (head) Object.assign(podShow, slimShow(head));
    podEpisodes = rows.filter(r => r.wrapperType === 'podcastEpisode' || r.kind === 'podcast-episode').map(r => slimEp(r, podShow)).filter(e => e.id);
  } catch (e) { if (podShow && podShow.id === show.id) podEpError = true; }
  if (podShow && podShow.id === show.id) { podEpLoading = false; render(); }
}
function openShowById(id) {
  const s = podFollow.find(x => x.id === id) || (curEp && curEp.showId === id ? { id, name: curEp.show, author: '', art: curEp.art } : { id, name: '', author: '', art: '' });
  openShow(Object.assign({}, s));
}
function toggleFollow(show) {
  if (isFollowed(show.id)) podFollow = podFollow.filter(s => s.id !== show.id);
  else podFollow.unshift({ id: show.id, name: show.name, author: show.author, art: show.art, genre: show.genre });
  store.set('podFollow', podFollow);
  render();
}

/* ── disegno della sezione ───────────────── */
function imgOrLogo(src, name, cls) {
  src = safeUrl(src);
  if (/^https:/i.test(src)) {
    const img = new Image(); img.className = cls || 'pod-art'; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.replaceWith(logoNode({ name: name || '♪', stationuuid: name || '', favicon: '' }));
    img.src = src; return img;
  }
  return logoNode({ name: name || '♪', stationuuid: name || '', favicon: '' });
}
function showRow(s) {
  const li = el('li', 'st');
  const b = el('button', 'st-main'); b.type = 'button';
  const meta = el('span', 'meta');
  const nm = el('span', 'nm', s.name);
  if (s.match) nm.append(el('span', 'pod-badge', 'editore'));
  meta.append(nm, el('span', 'sub', [s.author, s.genre, s.count ? s.count + ' puntate' : ''].filter(Boolean).join(' · ')));
  b.append(imgOrLogo(s.art, s.name), meta);
  b.addEventListener('click', () => openShow(s));
  li.append(b);
  return li;
}
function epRow(ep, list) {
  const pos = podPos[ep.id];
  const li = el('li', 'st' + (pos && pos.done ? ' done' : '') + (curEp && curEp.id === ep.id ? ' on' : ''));
  const b = el('button', 'st-main'); b.type = 'button';
  const meta = el('span', 'meta');
  meta.append(el('span', 'nm', ep.title));
  const left = pos && !pos.done && pos.d ? 'restano ' + fmtTime(pos.d - pos.t) : '';
  meta.append(el('span', 'sub', [fmtDate(ep.date), ep.dur ? fmtTime(ep.dur) : '', pos && pos.done ? '✓ ascoltata' : left, list === 'resume' ? ep.show : ''].filter(Boolean).join(' · ')));
  if (pos && !pos.done && pos.d) { const bar = el('span', 'ep-bar'); const i = el('i'); i.style.width = Math.min(100, pos.t / pos.d * 100) + '%'; bar.append(i); meta.append(bar); }
  b.append(imgOrLogo(ep.art, ep.show), meta);
  b.addEventListener('click', () => playEpisode(ep));
  li.append(b);
  return li;
}
function renderPodcast() {
  const box = $('#podView');
  const parts = [];
  if (podShow) {
    const back = el('button', 'btn small', '← Podcast'); back.type = 'button';
    back.onclick = () => { if (history.state && history.state.pod) history.back(); else { podShow = null; render(); } };
    const head = el('div', 'pod-head');
    const info = el('div');
    info.append(el('h2', null, podShow.name || 'Podcast'), el('p', null, [podShow.author, podShow.genre].filter(Boolean).join(' · ')));
    const fol = el('button', 'btn small' + (isFollowed(podShow.id) ? '' : ' primary'), isFollowed(podShow.id) ? '✓ Seguito' : '+ Segui');
    fol.type = 'button'; fol.style.marginTop = '8px'; fol.onclick = () => toggleFollow(podShow);
    info.append(fol);
    head.append(imgOrLogo(podShow.art, podShow.name, ''), info);
    parts.push(back, head);
    const ul = el('ul', 'list');
    if (podEpLoading) parts.push(stateNode('loading'));
    else if (podEpError) parts.push(stateNode('error', 'Non riesco a leggere le puntate dal catalogo.', () => openShow(podShow, false)));
    else if (!podEpisodes.length) parts.push(el('p', 'state', 'Nessuna puntata con audio disponibile.'));
    else { ul.append(...podEpisodes.map(ep => epRow(ep))); parts.push(el('p', 'pod-sec', 'Ultime ' + podEpisodes.length + ' puntate'), ul); }
    box.replaceChildren(...parts);
    return;
  }
  const form = el('form', 'search');
  const field = el('label', 'field');
  field.innerHTML = '<span class="sr">Cerca un podcast</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const input = el('input'); input.id = 'podQ'; input.type = 'search'; input.placeholder = 'Cerca un podcast o una radio…'; input.value = podQuery; input.setAttribute('enterkeyhint', 'search');
  field.append(input); form.append(field);
  let t;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => searchPodcasts(input.value), 450); });
  form.addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); searchPodcasts(input.value); input.blur(); });
  parts.push(form);
  if (podQuery) {
    if (podLoading) parts.push(stateNode('loading'));
    else if (podError) parts.push(stateNode('error', 'Non riesco a raggiungere il catalogo dei podcast.', () => searchPodcasts(podQuery)));
    else if (!podResults.length) parts.push(el('p', 'state', 'Nessun podcast trovato.'));
    else { const ul = el('ul', 'list'); ul.append(...podResults.map(showRow)); parts.push(ul); }
  } else {
    const resume = Object.values(podPos).filter(p => p && p.ep && !p.done && p.t > 20).sort((a, b) => b.at - a.at).slice(0, 6);
    if (resume.length) { const ul = el('ul', 'list'); ul.append(...resume.map(p => epRow(p.ep, 'resume'))); parts.push(el('p', 'pod-sec', 'Continua ad ascoltare'), ul); }
    if (podFollow.length) { const ul = el('ul', 'list'); ul.append(...podFollow.map(showRow)); parts.push(el('p', 'pod-sec', 'Programmi seguiti'), ul); }
    if (!resume.length && !podFollow.length) parts.push(el('p', 'state', 'Cerca un programma, oppure apri la scheda di una radio e tocca «🎙 Podcast» per trovare quelli dell\'emittente.'));
  }
  const keepFocus = document.activeElement && document.activeElement.id === 'podQ';
  box.replaceChildren(...parts);
  if (keepFocus) { const q = $('#podQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
function stateNode(kind, msg, retry) {
  const d = el('div', 'state');
  if (kind === 'loading') d.append(el('span', 'spin'), document.createTextNode('Ricerca in corso…'));
  else { d.append(el('div', null, msg)); const b = el('button', 'btn small', 'Riprova'); b.type = 'button'; b.onclick = retry; d.append(b); }
  return d;
}

/* ── ascolto delle puntate ───────────────── */
function showPlayerEp(ep) {
  const p = $('#player');
  p.hidden = false;
  $('#pName').textContent = ep.title;
  document.documentElement.style.setProperty('--player-h', p.offsetHeight + 'px');
  $('#dialLabel').textContent = ep.show + ' · podcast';
  document.title = ep.title + ' — Etere';
  if ('mediaSession' in navigator && window.MediaMetadata) {
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: ep.title, artist: ep.show, album: 'Podcast', artwork: /^https:/i.test(ep.art) ? [{ src: ep.art, sizes: '600x600' }] : [] }); }
    catch (e) { /* facoltativo */ }
  }
}
function playEpisode(ep) {
  if (!ep.url) return toast('Questa puntata non ha un file audio.');
  if (mode === 'live') { wantPlaying = false; playToken++; clearTimers(); } else savePodPos();
  lastReset = Date.now(); audio.pause(); resetAudio();
  mode = 'pod'; curEp = ep;
  let u = ep.url;
  if (location.protocol === 'https:' && /^http:/i.test(u)) u = 'https:' + u.slice(5);
  showPlayerEp(ep);
  const saved = podPos[ep.id];
  pendingSeek = saved && !saved.done && saved.t > 20 ? saved.t : 0;
  touchPos(ep, saved ? saved.t : 0, saved ? saved.d : ep.dur);
  audio.src = u;
  audio.playbackRate = prefs.rate || 1;
  setStatus('loading', pendingSeek ? 'Riprendo da ' + fmtTime(pendingSeek) + '…' : 'Caricamento della puntata…');
  audio.play().catch(e => { if (e && e.name === 'NotAllowedError') setStatus('paused', 'Tocca ▶ per ascoltare'); });
  if (view === 'podcast') render();
}
function leavePodcast() {
  savePodPos();
  lastReset = Date.now();
  audio.pause();
  curEp = null;
}
function podToggle(force) {
  if (!curEp) return;
  const wantPlay = force === undefined ? audio.paused : force;
  if (!wantPlay) { audio.pause(); return; }
  if (!audio.currentSrc) return playEpisode(curEp);
  audio.play().catch(() => { /* gestito dagli eventi */ });
}
function podSkip(sec) {
  if (!curEp) return;
  const dur = isFinite(audio.duration) ? audio.duration : Infinity;
  audio.currentTime = Math.max(0, Math.min(dur - 1, audio.currentTime + sec));
  updateFull();
}
function cycleRate() {
  const i = RATES.indexOf(prefs.rate || 1);
  prefs.rate = RATES[(i + 1) % RATES.length]; savePrefs();
  audio.playbackRate = prefs.rate;
  if (mode === 'pod') setStatus(audio.paused ? 'paused' : 'playing', podStatusText());
}
function podStatusText() {
  const d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (curEp && curEp.dur) || 0;
  return fmtTime(audio.currentTime) + (d ? ' / ' + fmtTime(d) : '') + ((prefs.rate || 1) !== 1 ? ' · ' + rateLabel(prefs.rate) : '');
}
function touchPos(ep, t, d) {
  podPos[ep.id] = Object.assign({}, podPos[ep.id], { t: t || 0, d: d || 0, at: Date.now(), ep });
  const keys = Object.keys(podPos);
  if (keys.length > 300) keys.sort((a, b) => podPos[a].at - podPos[b].at).slice(0, keys.length - 300).forEach(k => delete podPos[k]);
  store.set('podPos', podPos);
}
function savePodPos(done) {
  if (!curEp) return;
  const d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : curEp.dur;
  const t = audio.currentTime || (podPos[curEp.id] && podPos[curEp.id].t) || 0;
  touchPos(curEp, t, d);
  if (done || (d && t > d * 0.97)) { podPos[curEp.id].done = true; store.set('podPos', podPos); }
}
function podEvent(type) {
  if (!curEp) return;
  if (type === 'playing') setStatus('playing', podStatusText());
  else if (type === 'waiting') setStatus('loading', 'Caricamento… ' + fmtTime(audio.currentTime));
  else if (type === 'pause') { if (Date.now() - lastReset < 500 || audio.ended) return; savePodPos(); setStatus('paused', 'In pausa · ' + podStatusText()); }
  else if (type === 'ended') { savePodPos(true); setStatus('paused', 'Puntata finita'); if (view === 'podcast') render(); }
  else if (type === 'error') { if (Date.now() - lastReset < 300) return; setStatus('error', 'Questa puntata non si apre: il file non è raggiungibile dal browser.'); }
}
audio.addEventListener('loadedmetadata', () => {
  if (mode !== 'pod') return;
  audio.playbackRate = prefs.rate || 1;
  if (pendingSeek && isFinite(audio.duration) && pendingSeek < audio.duration - 5) audio.currentTime = pendingSeek;
  pendingSeek = 0;
});
audio.addEventListener('timeupdate', () => {
  if (mode !== 'pod' || !curEp) return;
  if (!audio.paused) {
    const txt = podStatusText();
    if (txt !== lastStatusText) { lastStatusText = txt; $('#pStatus').textContent = txt; }
  }
  updateFull();
  if (Date.now() - lastPosSave > 5000) { lastPosSave = Date.now(); savePodPos(); }
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && isFinite(audio.duration) && audio.duration > 0) {
    try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch (e) { /* facoltativo */ }
  }
});
window.addEventListener('pagehide', () => { if (mode === 'pod') savePodPos(); });
$('#httpPods').addEventListener('click', () => { const st = httpSt; closeDialog($('#dlgHttp')); if (st) afterBack(() => podcastsForStation(st)); });
$('#stPods').addEventListener('click', () => { const st = sheetSt; closeDialog($('#dlgStation')); afterBack(() => podcastsForStation(st)); });

