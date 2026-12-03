/* ════════ riproduzione ════════ */
const audio = new Audio();
audio.preload = 'none';
audio.volume = Math.min(1, Math.max(0, Number(prefs.vol) || 1));
let hls = null, hlsLoader = null, playToken = 0, tryList = [], tryIdx = 0, wantPlaying = false;
const PLAY_ICON = '<path d="M8 5v14l11-7z"/>', PAUSE_ICON = '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>';

function loadHls() {
  if (window.Hls) return Promise.resolve(window.Hls);
  if (!hlsLoader) {
    hlsLoader = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
      s.onload = () => resolve(window.Hls || null);
      s.onerror = () => { hlsLoader = null; resolve(null); };
      document.head.append(s);
    });
  }
  return hlsLoader;
}
function killHls() { if (hls) { try { hls.destroy(); } catch (e) { /* già chiuso */ } hls = null; } }

function candidates(st) {
  const out = [];
  for (const raw of [st.url_resolved, st.url]) {
    let u = safeUrl(raw);
    if (!u) continue;
    // su pagina HTTPS un flusso HTTP verrebbe bloccato: si tenta la variante sicura
    if (location.protocol === 'https:' && /^http:/i.test(u)) u = 'https:' + u.slice(5);
    if (!out.includes(u)) out.push(u);
  }
  return out;
}

function setStatus(kind, text) {
  const p = $('#player');
  p.classList.toggle('playing', kind === 'playing');
  const s = $('#pStatus');
  s.textContent = text; s.classList.toggle('err', kind === 'error');
  const active = kind === 'playing' || kind === 'loading';
  $('#pIcon').innerHTML = active ? PAUSE_ICON : PLAY_ICON;
  $('#pToggle').setAttribute('aria-label', active ? 'Pausa' : 'Riproduci');
  if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = active ? 'playing' : 'paused'; } catch (e) { /* non supportato */ } }
}
function stationLine(st) {
  return [countryName(st.countrycode, st.country), st.hls ? 'HLS' : (st.codec || '').toUpperCase(), st.bitrate ? st.bitrate + ' kbps' : '']
    .filter(Boolean).join(' · ');
}

function showPlayer(st) {
  const p = $('#player');
  p.hidden = false;
  $('#pName').textContent = st.name;
  document.documentElement.style.setProperty('--player-h', p.offsetHeight + 'px');
  $('#needle').style.left = (6 + (hash(st.stationuuid) % 8800) / 100) + '%';
  $('#dialLabel').textContent = st.name;
  document.title = st.name + ' — Etere';
  if ('mediaSession' in navigator && window.MediaMetadata) {
    try {
      const art = /^https:/i.test(safeUrl(st.favicon)) ? [{ src: st.favicon }] : [];
      navigator.mediaSession.metadata = new MediaMetadata({ title: st.name, artist: stationLine(st) || 'Webradio', album: 'Etere', artwork: art });
    } catch (e) { /* metadati facoltativi */ }
  }
}

function play(st, source) {
  current = st;
  if (source) queue = source;
  store.set('last', st);
  showPlayer(st);
  markCurrent();
  queueDraw();
  addRecent(st);
  if (view === 'recent') render();
  extFail = null;
  tryList = candidates(st); tryIdx = 0;
  wantPlaying = true;
  attempt(++playToken);
  // segnala l'ascolto all'archivio: serve alle classifiche di popolarità
  api('url/' + encodeURIComponent(st.stationuuid)).catch(() => {});
}

async function resolvePlaylist(url) {
  try {
    const r = await fetchT(url, 6000);
    if (!r.ok) return [];
    const txt = (await r.text()).slice(0, 20000);
    return [...txt.matchAll(/https?:\/\/[^\s"'<>]+/g)].map(m => m[0]).filter(u => !/\.(pls|m3u)(\?|$)/i.test(u)).slice(0, 4);
  } catch (e) { return []; }   // spesso il server non lo permette al browser (CORS)
}
async function attempt(token) {
  killHls();
  const url = tryList[tryIdx];
  if (!url) return failed(token);
  setStatus('loading', 'Sintonia in corso…');
  if (/\.(pls|m3u)(\?|$)/i.test(url)) {
    // file playlist: il lettore audio non lo legge, si estraggono gli indirizzi dello stream
    const inner = await resolvePlaylist(url);
    if (token !== playToken) return;
    const add = inner.map(u => location.protocol === 'https:' && /^http:/i.test(u) ? 'https:' + u.slice(5) : u).filter(u => !tryList.includes(u));
    tryList.splice(tryIdx + 1, 0, ...add);
    return nextCandidate(token);
  }
  const isHls = current.hls || /\.m3u8(\?|$)/i.test(url);
  try {
    if (isHls && !audio.canPlayType('application/vnd.apple.mpegurl')) {
      const Hls = await loadHls();
      if (token !== playToken) return;
      if (!Hls || !Hls.isSupported()) return failed(token, 'Questo browser non riproduce i flussi HLS.');
      hls = new Hls({ enableWorker: true });
      hls.on(Hls.Events.ERROR, (evt, data) => { if (data && data.fatal && token === playToken) nextCandidate(token); });
      hls.loadSource(url);
      hls.attachMedia(audio);
    } else {
      audio.src = url;
    }
    await audio.play();
  } catch (e) {
    if (token !== playToken) return;
    if (e && e.name === 'AbortError') return;             // sostituita da un'altra richiesta
    if (e && e.name === 'NotAllowedError') { wantPlaying = false; return setStatus('paused', 'Tocca ▶ per avviare l\'ascolto'); }
    nextCandidate(token);
  }
}
function nextCandidate(token) {
  if (token !== playToken) return;
  tryIdx++;
  if (tryIdx < tryList.length) attempt(token); else failed(token);
}
function failed(token, msg) {
  if (token !== playToken) return;
  wantPlaying = false;
  killHls();
  audio.removeAttribute('src'); try { audio.load(); } catch (e) { /* nulla da scaricare */ }
  // radio raggiungibile solo in http: niente da fare dentro l'app, si offre l'ascolto esterno
  const plain = current && [current.url_resolved, current.url].map(safeUrl).find(u => /^http:/i.test(u));
  const insecure = location.protocol === 'https:' && !!plain;
  setStatus('error', msg || (insecure ? 'Solo http: tocca qui per ascoltarla fuori dall\'app' : 'Radio non raggiungibile in questo momento'));
  if (!msg && current) {
    const url = plain || [current.url, current.url_resolved].map(safeUrl).find(Boolean);
    if (url) {
      extFail = { id: current.stationuuid, url, insecure };
      if (!insecure) setStatus('error', 'Non parte qui: tocca il nome per aprirla in VLC o nel browser');
      showHttpDialog(current, url, insecure);
    }
  }
}
function showHttpDialog(st, url, insecure) {
  $('#dlgHttpT').textContent = insecure ? 'Radio con collegamento non protetto' : 'Questa radio non parte nell\'app';
  $('#httpWhy').textContent = insecure
    ? ' trasmette solo in http. I browser bloccano questo tipo di audio dentro le app web sicure come questa, quindi qui non può suonare.'
    : ' non è partita: il server non risponde al browser o usa un formato che il browser non legge. Spesso un lettore esterno la riproduce lo stesso.';
  $('#httpName').textContent = st.name;
  $('#httpUrl').textContent = url;
  $('#httpOpen').href = url;
  const android = /Android/i.test(navigator.userAgent);
  const vlc = $('#httpVlc');
  vlc.hidden = !android;
  if (android) {
    const m = url.match(/^(https?):\/\/(.*)$/i);
    vlc.href = 'intent://' + m[2] + '#Intent;scheme=' + m[1].toLowerCase() + ';package=org.videolan.vlc;type=audio/*;end';
  }
  openDialog($('#dlgHttp'));
}
function stop() {
  wantPlaying = false; playToken++;
  killHls();
  audio.pause(); audio.removeAttribute('src'); try { audio.load(); } catch (e) { /* nulla da scaricare */ }
  if (current) setStatus('paused', 'In pausa · ' + stationLine(current));
}
function toggle() {
  if (!current) return;
  if (wantPlaying) stop(); else play(current);     // alla ripresa ci si ricollega alla diretta
}
function step(dir) {
  if (!current || !queue.length) return;
  const i = queue.findIndex(s => s.stationuuid === current.stationuuid);
  const next = queue[(i + dir + queue.length) % queue.length];
  if (next) play(next);
}

audio.addEventListener('playing', () => { if (current && wantPlaying) setStatus('playing', 'In onda · ' + stationLine(current)); });
audio.addEventListener('waiting', () => { if (wantPlaying) setStatus('loading', 'Buffer in corso…'); });
audio.addEventListener('error', () => { if (wantPlaying && !hls) nextCandidate(playToken); });
audio.addEventListener('pause', () => { if (wantPlaying && current && !audio.ended) { /* pausa dal sistema (cuffie, chiamata) */ wantPlaying = false; setStatus('paused', 'In pausa · ' + stationLine(current)); } });
audio.addEventListener('ended', () => { if (wantPlaying) attempt(playToken); });

if ('mediaSession' in navigator) {
  const set = (name, fn) => { try { navigator.mediaSession.setActionHandler(name, fn); } catch (e) { /* azione non supportata */ } };
  set('play', () => { if (current && !wantPlaying) play(current); });
  set('pause', stop);
  set('stop', stop);
  set('previoustrack', () => step(-1));
  set('nexttrack', () => step(1));
}

