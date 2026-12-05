/* ════════ stato ════════ */
const PAGE = 60;
const prefs = Object.assign({ cc: '', tag: '', order: 'clickcount', vol: 1,
  httpsOnly: location.protocol === 'https:' }, store.obj('prefs'));
let favs = store.arr('favs').map(slim).filter(s => s.stationuuid);
let recents = store.arr('recents').map(slim).filter(s => s.stationuuid);
let view = 'explore';
let query = '';
let results = [], seen = new Set(), offset = 0, done = false, loading = false, reqId = 0;
let current = null, queue = [];
let widened = false;   // ricerca per nome allargata a tutto il mondo
/* Radio che qui non sono partite (serve VLC o il sito): segno solo su questo dispositivo, valido 14 giorni,
   tolto appena la radio suona nell'app. Non è un giudizio dell'archivio: al tocco si riprova sempre. */
const NOPLAY_DAYS = 14;
let noPlay = store.obj('noPlay');
for (const k of Object.keys(noPlay)) if (!(Date.now() - noPlay[k] < NOPLAY_DAYS * 864e5)) delete noPlay[k];
const failsHere = st => !!(st && noPlay[st.stationuuid]);
function setNoPlay(st, on) {
  if (!st || st.custom || !!noPlay[st.stationuuid] === on) return;
  if (on) noPlay[st.stationuuid] = Date.now(); else delete noPlay[st.stationuuid];
  store.set('noPlay', noPlay);
  document.querySelectorAll('.st[data-id="' + CSS.escape(st.stationuuid) + '"] .tech').forEach(t => t.classList.toggle('ext', on));
}
let extFail = null;   // radio appena fallita: { id, url, insecure } per proporre un lettore esterno

const savePrefs = () => store.set('prefs', prefs);
const isFav = id => favs.some(f => f.stationuuid === id);

