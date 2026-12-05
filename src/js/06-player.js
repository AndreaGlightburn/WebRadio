/* ════════ riproduzione ════════ */
const audio = new Audio();
audio.preload = 'none';
audio.volume = Math.min(1, Math.max(0, Number(prefs.vol) || 1));
let hls = null, hlsLoader = null, playToken = 0, tryList = [], tryIdx = 0, wantPlaying = false;
let mode = 'live', curEp = null;   // 'live' = diretta radio, 'pod' = puntata di podcast (vedi 18-podcast.js)
/* Sessione d'ascolto (T03/T06): una per ogni avvio di una radio.
   played: l'audio è partito almeno una volta → da lì in poi le interruzioni si gestiscono con la riconnessione;
   counted: ascolto già registrato (recenti + clic all'archivio) — una volta sola, al primo audio reale. */
let sess = null, retryTimer = null, watchdog = null, connectTimer = null, waitingOnline = false, lastReset = 0;
const RETRY_MS = [1000, 2000, 4000, 8000, 16000, 30000];   // attese tra i tentativi (con variazione casuale ±30%)
const STALL_MS = 15000;                                    // audio fermo senza errori per questo tempo → riconnessione
const CONNECT_MS = 12000;                                  // un indirizzo che non dà audio entro questo tempo → si passa al successivo
const PLAY_ICON = '<path d="M8 5v14l11-7z"/>', PAUSE_ICON = '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>';

/* hls.js è servito dallo stesso sito (vendor/), caricato solo al primo flusso HLS; il CDN resta come riserva */
function loadScript(src) {
  return new Promise(resolve => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => resolve(true); s.onerror = () => { s.remove(); resolve(false); };
    document.head.append(s);
  });
}
function loadHls() {
  if (window.Hls) return Promise.resolve(window.Hls);
  if (!hlsLoader) {
    hlsLoader = (async () => {
      if (!(await loadScript('vendor/hls.min.js'))) await loadScript('https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js');
      if (!window.Hls) hlsLoader = null;
      return window.Hls || null;
    })();
  }
  return hlsLoader;
}
function killHls() { if (hls) { try { hls.destroy(); } catch (e) { /* già chiuso */ } hls = null; } }

function candidates(st) {
  const out = [];
  for (const raw of [st.url_resolved, st.url, ...(st.alts || [])]) {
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
  updateFull();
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
  if (mode === 'pod') leavePodcast();
  mode = 'live'; curEp = null;
  current = st;
  if (source) queue = source;
  store.set('last', st); store.set('lastAt', Date.now());
  showPlayer(st);
  markCurrent();
  queueDraw();
  extFail = null;
  clearTimers();
  sess = { played: false, counted: false, retries: 0, lastTime: 0, lastProgress: Date.now() };
  tryList = candidates(st); tryIdx = 0;
  wantPlaying = true;
  attempt(++playToken);
}

/* primo audio reale della sessione: solo ora l'ascolto entra nei recenti e si segnala all'archivio (T06) */
function countListen() {
  if (!sess || sess.counted || !current) return;
  sess.counted = true;
  addRecent(current);
  if (view === 'recent') render();
  if (!current.custom) api('url/' + encodeURIComponent(current.stationuuid)).catch(() => {});   // classifiche di popolarità (non per gli stream personali)
}

function clearTimers() {
  clearTimeout(retryTimer); retryTimer = null;
  clearTimeout(connectTimer); connectTimer = null;
  clearInterval(watchdog); watchdog = null;
  waitingOnline = false;
}
function resetAudio() {
  lastReset = Date.now();
  killHls();
  audio.removeAttribute('src');
  try { audio.load(); } catch (e) { /* nulla da scaricare */ }
}

/* l'audio si è interrotto dopo essere partito: nuovi tentativi con attese crescenti (T03) */
function connectionLost() {
  if (!wantPlaying || !current || !sess) return;
  if (!sess.played) return nextCandidate(playToken);   // ancora in fase di primo collegamento
  clearTimers();
  resetAudio();
  playToken++;
  if (navigator.onLine === false) {
    waitingOnline = true;
    return setStatus('loading', 'Connessione assente: riprendo appena torna la rete');
  }
  if (sess.retries >= RETRY_MS.length) {
    wantPlaying = false;
    return setStatus('error', 'Connessione persa. Tocca ▶ per riprovare');
  }
  const wait = Math.round(RETRY_MS[sess.retries++] * (0.7 + Math.random() * 0.6));
  setStatus('loading', 'Riconnessione tra ' + Math.max(1, Math.round(wait / 1000)) + ' s (tentativo ' + sess.retries + ' di ' + RETRY_MS.length + ')');
  const token = playToken;
  retryTimer = setTimeout(() => reconnectNow(token), wait);
}
function reconnectNow(token) {
  if (!wantPlaying || !current || (token != null && token !== playToken)) return;
  clearTimers();
  tryList = candidates(current); tryIdx = 0;
  setStatus('loading', 'Riconnessione…');
  attempt(++playToken);
}

/* sorveglianza: audio che dichiara di suonare ma non avanza */
function startWatchdog() {
  clearInterval(watchdog);
  sess.lastTime = audio.currentTime; sess.lastProgress = Date.now();
  watchdog = setInterval(() => {
    if (!wantPlaying || !sess || audio.paused) return;
    if (audio.currentTime > sess.lastTime + 0.2) { sess.lastTime = audio.currentTime; sess.lastProgress = Date.now(); return; }
    if (Date.now() - sess.lastProgress > STALL_MS) connectionLost();
  }, 3000);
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
  clearTimeout(connectTimer);
  connectTimer = setTimeout(() => {
    if (token !== playToken || !wantPlaying || !sess || !audio.paused && audio.currentTime > 0) return;
    lastReset = Date.now(); audio.pause(); resetAudio();
    if (sess.played) connectionLost(); else nextCandidate(token);
  }, CONNECT_MS);
  try {
    if (isHls && !audio.canPlayType('application/vnd.apple.mpegurl')) {
      const Hls = await loadHls();
      if (token !== playToken) return;
      if (!Hls || !Hls.isSupported()) return failed(token, 'Questo browser non riproduce i flussi HLS.');
      hls = new Hls({ enableWorker: true });
      hls.on(Hls.Events.ERROR, (evt, data) => { if (data && data.fatal && token === playToken) connectionLost(); });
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
  if (!msg && sess && sess.played) return connectionLost();   // era partita: si ritenta, senza finestra
  wantPlaying = false;
  clearTimers();
  resetAudio();
  // radio raggiungibile solo in http: niente da fare dentro l'app, si offre l'ascolto esterno
  const plain = current && [current.url_resolved, current.url].map(safeUrl).find(u => /^http:/i.test(u));
  const insecure = location.protocol === 'https:' && !!plain;
  setStatus('error', msg || (insecure ? 'Solo http: tocca qui per ascoltarla fuori dall\'app' : 'Radio non raggiungibile in questo momento'));
  if (!msg && current) {
    const url = plain || [current.url, current.url_resolved].map(safeUrl).find(Boolean);
    if (url) {
      extFail = { id: current.stationuuid, url, insecure };
      setNoPlay(current, true);
      document.querySelectorAll('.st[data-id="' + CSS.escape(current.stationuuid) + '"]').forEach(li => addPodRow(li, current));
      if (!insecure) setStatus('error', 'Non parte qui: tocca il nome per aprirla in VLC o nel browser');
      showHttpDialog(current, url, insecure);
    }
  }
}
let httpSt = null;   // radio della finestra «non parte»: serve al pulsante dei podcast
function showHttpDialog(st, url, insecure) {
  $('#dlgHttpT').textContent = insecure ? 'Radio con collegamento non protetto' : 'Questa radio non parte nell\'app';
  $('#httpWhy').textContent = insecure
    ? ' trasmette solo in http. I browser bloccano questo tipo di audio dentro le app web sicure come questa, quindi qui non può suonare.'
    : ' non è partita: il server non risponde al browser o usa un formato che il browser non legge. Spesso un lettore esterno la riproduce lo stesso.';
  $('#httpName').textContent = st.name;
  httpSt = st;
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
  clearTimers();
  lastReset = Date.now();
  audio.pause();
  resetAudio();
  if (current) setStatus('paused', 'In pausa · ' + stationLine(current));
}
function toggle() {
  if (mode === 'pod') return podToggle();
  if (!current) return;
  if (wantPlaying) stop(); else play(current);     // alla ripresa ci si ricollega alla diretta
}
function step(dir) {
  if (mode === 'pod') return podSkip(dir < 0 ? -15 : 30);
  if (!current || !queue.length) return;
  const i = queue.findIndex(s => s.stationuuid === current.stationuuid);
  const next = queue[(i + dir + queue.length) % queue.length];
  if (next) play(next);
}

audio.addEventListener('playing', () => {
  if (mode === 'pod') return podEvent('playing');
  if (!current || !wantPlaying || !sess) return;
  sess.played = true; sess.retries = 0;
  setNoPlay(current, false);
  clearTimeout(retryTimer); retryTimer = null; clearTimeout(connectTimer); connectTimer = null; waitingOnline = false;
  setStatus('playing', 'In onda · ' + stationLine(current));
  countListen();
  startWatchdog();
});
audio.addEventListener('waiting', () => { if (mode === 'pod') return podEvent('waiting'); if (wantPlaying && sess && sess.played) setStatus('loading', 'Buffer in corso…'); });
audio.addEventListener('error', () => {
  if (mode === 'pod') return podEvent('error');
  if (!wantPlaying || hls || Date.now() - lastReset < 300) return;
  if (sess && sess.played) connectionLost(); else nextCandidate(playToken);
});
audio.addEventListener('pause', () => {
  if (mode === 'pod') return podEvent('pause');
  // pausa decisa dal sistema (cuffie scollegate, chiamata): si rispetta, niente riconnessione
  if (Date.now() - lastReset < 500 || audio.ended || !wantPlaying || !current) return;
  wantPlaying = false; clearTimers();
  setStatus('paused', 'In pausa · ' + stationLine(current));
});
audio.addEventListener('ended', () => { if (mode === 'pod') return podEvent('ended'); if (wantPlaying) connectionLost(); });   // una diretta non dovrebbe finire
window.addEventListener('offline', () => {
  if (wantPlaying && sess && sess.played) setStatus('loading', 'Connessione assente: la radio riprende appena torna la rete');
});
window.addEventListener('online', () => {
  if (wantPlaying && current && (waitingOnline || retryTimer)) { if (sess) sess.retries = 0; reconnectNow(null); }
});

if ('mediaSession' in navigator) {
  const set = (name, fn) => { try { navigator.mediaSession.setActionHandler(name, fn); } catch (e) { /* azione non supportata */ } };
  set('play', () => { if (mode === 'pod') return podToggle(true); if (current && !wantPlaying) play(current); });
  set('pause', () => { if (mode === 'pod') return podToggle(false); stop(); });
  set('stop', () => { if (mode === 'pod') return podToggle(false); stop(); });
  set('previoustrack', () => step(-1));
  set('nexttrack', () => step(1));
  set('seekbackward', d => { if (mode === 'pod') podSkip(-((d && d.seekOffset) || 15)); });
  set('seekforward', d => { if (mode === 'pod') podSkip((d && d.seekOffset) || 30); });
  set('seekto', d => { if (mode === 'pod' && d && isFinite(d.seekTime)) audio.currentTime = d.seekTime; });
}

