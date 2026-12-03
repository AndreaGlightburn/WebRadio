/* ════════ stato ════════ */
const PAGE = 60;
const prefs = Object.assign({ cc: '', tag: '', order: 'clickcount', vol: 1,
  httpsOnly: location.protocol === 'https:' }, store.get('prefs', {}));
let favs = store.get('favs', []).map(slim);
let recents = store.get('recents', []).map(slim);
let view = 'explore';
let query = '';
let results = [], seen = new Set(), offset = 0, done = false, loading = false, reqId = 0;
let current = null, queue = [];
let widened = false;   // ricerca per nome allargata a tutto il mondo
let extFail = null;   // radio appena fallita: { id, url, insecure } per proporre un lettore esterno

const savePrefs = () => store.set('prefs', prefs);
const isFav = id => favs.some(f => f.stationuuid === id);

