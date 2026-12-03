/* ════════ radio speciali ════════ */
const SPECIALS = [
  { id: 'atc', icon: '✈️', name: 'Traffico aereo', desc: 'Torri di controllo e frequenze aeronautiche',
    tags: ['atc', 'air traffic control', 'air traffic', 'aviation', 'airport', 'airband', 'aircraft'] },
  { id: 'scanner', icon: '🚨', name: 'Scanner soccorso', desc: 'Polizia, vigili del fuoco, emergenze (soprattutto USA)',
    tags: ['police', 'scanner', 'police scanner', 'fire', 'fire department', 'emergency', 'public safety', 'ems', 'sheriff'] },
  { id: 'weather', icon: '🌦️', name: 'Meteo', desc: 'Radio e bollettini meteo, come NOAA Weather Radio',
    tags: ['weather', 'noaa', 'weather radio', 'noaa weather radio', 'meteo'] },
  { id: 'marine', icon: '⚓', name: 'Mare', desc: 'Comunicazioni marittime e avvisi ai naviganti',
    tags: ['marine', 'maritime', 'marine vhf', 'coast guard', 'shipping'] },
  { id: 'ham', icon: '📻', name: 'Radioamatori', desc: 'Ripetitori, reti e collegamenti radioamatoriali',
    tags: ['ham radio', 'amateur radio', 'hamradio', 'ham', 'radioamateur', 'radioamatori', 'repeater'] },
  { id: 'sw', icon: '🌐', name: 'Onde corte e SDR', desc: 'Ritrasmissioni da ricevitori e SDR',
    tags: ['shortwave', 'sdr', 'kurzwelle', 'onde corte', 'utility', 'numbers station'] },
  { id: 'traffic', icon: '🚗', name: 'Viabilità', desc: 'Notiziari sul traffico stradale',
    tags: ['traffic', 'traffic news', 'isoradio', 'verkehr', 'traffic information', 'traffico', 'viabilità', 'infomobilità'],
    names: ['isoradio', 'traffico', 'viabilità', 'traffic', 'verkehr', 'trafic'] }
];
let specialCat = null, specialResults = [], specialLoading = false, specialError = false, specialReq = 0;
const specialCache = new Map();

/* esegue le funzioni asincrone con al massimo n in parallelo; risultati come Promise.allSettled */
async function pool(jobs, n) {
  const out = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      try { out[i] = { status: 'fulfilled', value: await jobs[i]() }; }
      catch (e) { out[i] = { status: 'rejected', reason: e }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, worker));
  return out;
}
function buildCats() {
  const box = $('#cats');
  for (const c of SPECIALS) {
    const b = el('button', 'cat'); b.type = 'button'; b.dataset.id = c.id;
    b.setAttribute('aria-pressed', 'false');
    b.append(el('span', 'ci', c.icon), el('b', null, c.name), el('small', null, c.desc), el('span', 'cn', ''));
    b.addEventListener('click', () => openCat(c));
    box.append(b);
  }
}
function setCatCount(c, n) {
  const b = $('#cats').querySelector('[data-id="' + c.id + '"] .cn');
  if (b) b.textContent = n == null ? '' : (n ? nf.format(n) + ' radio' : 'nessuna attiva');
}
async function openCat(c, force) {
  specialCat = c;
  $('#cats').querySelectorAll('.cat').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === c.id)));
  const spCc = prefs.spCc || '';
  const key = c.id + ':' + spCc + (prefs.httpsOnly ? ':s' : '');
  if (!force && specialCache.has(key)) {
    specialResults = specialCache.get(key); specialLoading = false; specialError = false;
    render(); return;
  }
  const my = ++specialReq;
  specialResults = []; specialLoading = true; specialError = false;
  render();
  const base = { hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: 120 };
  if (prefs.httpsOnly) base.is_https = 'true';
  if (spCc) base.countrycode = spCc;
  const jobs = c.tags.map(tag => () => api('stations/search', Object.assign({ tag, tagExact: 'true' }, base), { ttl: 6e5 }))
    .concat((c.names || []).map(name => () => api('stations/search', Object.assign({ name }, base), { ttl: 6e5 })));
  const parts = await pool(jobs, 2);   // al massimo 2 richieste alla volta verso l'archivio
  if (my !== specialReq) return;
  specialLoading = false;
  if (parts.every(r => r.status === 'rejected')) { specialError = true; render(); return; }
  const all = cleanList(parts.filter(r => r.status === 'fulfilled').flatMap(r => Array.isArray(r.value) ? r.value : []));
  all.sort((a, b) => b.clickcount - a.clickcount);
  specialCache.set(key, all);
  specialResults = all;
  setCatCount(c, all.length);
  render();
  const head = $('#viewTitle');
  if (head.getBoundingClientRect().top > window.innerHeight * 0.6) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function chipNode(tag, label) {
  const b = el('button', 'chip', label); b.type = 'button'; b.dataset.tag = tag;
  b.setAttribute('aria-pressed', String(prefs.tag === tag));
  b.addEventListener('click', () => {
    prefs.tag = tag; savePrefs();
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.tag === prefs.tag)));
    loadPage(true);
  });
  return b;
}
async function loadTags() {
  const box = $('#chips');
  box.append(chipNode('', 'Tutti i generi'));
  let names = ['pop', 'rock', 'news', 'jazz', 'classical', 'dance', 'talk', '80s', 'electronic', 'country', 'hits', 'oldies'];
  try {
    const data = await api('tags', { order: 'stationcount', reverse: 'true', limit: 40, hidebroken: 'true' }, { persist: 864e5 });
    const got = (Array.isArray(data) ? data : []).map(t => str(t && t.name, 40).trim()).filter(n => n.length > 1);
    if (got.length) names = got;
  } catch (e) { /* resta l'elenco di base */ }
  if (prefs.tag && !names.includes(prefs.tag)) names.unshift(prefs.tag);
  box.append(...names.map(n => chipNode(n, n)));
}
async function loadStats() {
  try {
    const s = await api('stats', null, { persist: 36e5 });
    const n = Number(s && s.stations) || 0;
    if (n) {
      $('#count').textContent = nf.format(n) + ' stazioni';
      $('#infoStats').textContent = 'In archivio ci sono ' + nf.format(n) + ' radio di ' + nf.format(Number(s.countries) || 0)
        + ' paesi. Preferiti e ascolti recenti restano salvati solo su questo dispositivo.';
    }
  } catch (e) { /* il contatore è facoltativo */ }
}

async function randomStation() {
  const b = $('#btnRandom'); b.disabled = true;
  try {
    const p = searchParams(0); p.limit = 1; p.order = 'random'; delete p.reverse; delete p.name;
    const data = await api('stations/search', p);
    const s = Array.isArray(data) && data[0] ? slim(data[0]) : null;
    if (s && s.stationuuid) play(s, [s]); else toast('Nessuna radio trovata con questi filtri.');
  } catch (e) { toast('Archivio non raggiungibile, riprova tra poco.'); }
  b.disabled = false;
}

