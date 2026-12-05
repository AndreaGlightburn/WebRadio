/* ════════ radio speciali ════════ */
/* Sala radio: otto categorie (brief §06). Per ognuna: audio riproducibile nell'app (stream di Radio Browser
   cercati per etichetta/nome) e fonti esterne del catalogo SOURCES, che si aprono sul sito del fornitore. */
const SPECIALS = [
  { id: 'atc', code: 'AIR', icon: '✈️', name: 'Aeronautica', desc: 'Torri di controllo e comunicazioni aeronautiche pubblicate',
    tags: ['atc', 'air traffic control', 'air traffic', 'aviation', 'airport', 'airband', 'aircraft'] },
  { id: 'marine', code: 'MARINE', icon: '⚓', name: 'Mare', desc: 'Comunicazioni marittime e avvisi ai naviganti',
    tags: ['marine', 'maritime', 'marine vhf', 'coast guard', 'shipping'] },
  { id: 'ham', code: 'HAM', icon: '📻', name: 'Radioamatori', desc: 'Ripetitori, reti e attività radioamatoriali',
    tags: ['ham radio', 'amateur radio', 'hamradio', 'ham', 'radioamateur', 'radioamatori', 'repeater'] },
  { id: 'scanner', code: 'SCANNER', icon: '🚨', name: 'Scanner', desc: 'Trasmissioni pubbliche autorizzate di soccorso (soprattutto USA)',
    tags: ['police', 'scanner', 'police scanner', 'fire', 'fire department', 'emergency', 'public safety', 'ems', 'sheriff'] },
  { id: 'weather', code: 'METEO', icon: '🌦️', name: 'Meteo', desc: 'Bollettini meteorologici, come NOAA Weather Radio',
    tags: ['weather', 'noaa', 'weather radio', 'noaa weather radio', 'meteo'] },
  { id: 'sdr', code: 'SDR', icon: '🎛️', name: 'Ricevitori SDR', desc: 'Ricevitori remoti: scegli tu frequenza e modo',
    tags: ['sdr', 'websdr', 'kiwisdr'] },
  { id: 'sw', code: 'SHORTWAVE', icon: '🌐', name: 'Onde corte', desc: 'Ascolto internazionale e stazioni utility',
    tags: ['shortwave', 'kurzwelle', 'onde corte', 'short wave', 'utility', 'numbers station', 'dx'] },
  { id: 'traffic', code: 'TRAFFIC', icon: '🚗', name: 'Viabilità', desc: 'Informazioni pubbliche sul traffico stradale',
    tags: ['traffic', 'traffic news', 'isoradio', 'verkehr', 'traffic information', 'traffico', 'viabilità', 'infomobilità'],
    names: ['isoradio', 'traffico', 'viabilità', 'traffic', 'verkehr', 'trafic'] }
];
/* Catalogo fonti esterne (modello del brief, campi essenziali). type: receiver = ricevitore interattivo,
   info = sito informativo. Non sono stream: si aprono sempre sul sito ufficiale, nessuna integrazione. */
const SOURCES = [
  { id: 'liveatc', cat: 'atc', type: 'info', name: 'LiveATC.net', provider: 'LiveATC', url: 'https://www.liveatc.net/',
    desc: 'Torri di controllo e centri radar di tutto il mondo', terms: 'Ascolto solo sul loro sito o app: i termini non consentono l\'uso in altre app.' },
  { id: 'marinetraffic', cat: 'marine', type: 'info', name: 'MarineTraffic', provider: 'MarineTraffic', url: 'https://www.marinetraffic.com/',
    desc: 'Posizione delle navi in tempo reale (AIS), senza audio', terms: 'Servizio gratuito con funzioni a pagamento.' },
  { id: 'repeaterbook', cat: 'ham', type: 'info', name: 'RepeaterBook', provider: 'RepeaterBook', url: 'https://www.repeaterbook.com/',
    desc: 'Elenco mondiale dei ponti radioamatoriali', terms: 'Consultazione gratuita.' },
  { id: 'broadcastify', cat: 'scanner', type: 'info', name: 'Broadcastify', provider: 'Broadcastify', url: 'https://www.broadcastify.com/listen/',
    desc: 'Migliaia di scanner USA: polizia, pompieri, soccorso', terms: 'Ascolto solo sul loro sito o app: i termini non consentono l\'uso in altre app.' },
  { id: 'openmhz', cat: 'scanner', type: 'info', name: 'OpenMHz', provider: 'OpenMHz', url: 'https://openmhz.com/',
    desc: 'Chiamate dei sistemi radio trunked USA, anche in riascolto', terms: 'Ascolto sul loro sito.' },
  { id: 'nwr', cat: 'weather', type: 'info', name: 'NOAA Weather Radio', provider: 'NOAA / National Weather Service', url: 'https://www.weather.gov/nwr/',
    desc: 'Rete ufficiale dei bollettini meteo USA: frequenze e trasmettitori', terms: 'Servizio pubblico.' },
  { id: 'kiwisdr', cat: 'sdr', type: 'receiver', name: 'Mappa KiwiSDR', provider: 'rx.linkfanel.net', url: 'https://rx.linkfanel.net/',
    desc: 'Ricevitori pubblici 0–30 MHz sparsi per il mondo', terms: 'Ogni ricevitore è di un privato: rispetta i limiti di tempo indicati.' },
  { id: 'websdr', cat: 'sdr', type: 'receiver', name: 'WebSDR.org', provider: 'websdr.org', url: 'http://websdr.org/',
    desc: 'Elenco dei ricevitori WebSDR via browser', terms: 'Alcuni ricevitori usano solo HTTP.' },
  { id: 'receiverbook', cat: 'sdr', type: 'receiver', name: 'Receiverbook', provider: 'receiverbook.de', url: 'https://www.receiverbook.de/',
    desc: 'Catalogo di ricevitori OpenWebRX con mappa', terms: 'Consultazione gratuita.' },
  { id: 'twente', cat: 'sw', type: 'receiver', name: 'WebSDR di Twente', provider: 'Università di Twente', url: 'http://websdr.ewi.utwente.nl:8901/',
    desc: 'Il ricevitore web più noto per le onde corte (0–29 MHz)', terms: 'Solo HTTP: si apre nel browser.' },
  { id: 'shortwaveinfo', cat: 'sw', type: 'info', name: 'Short-wave.info', provider: 'short-wave.info', url: 'https://www.short-wave.info/',
    desc: 'Palinsesti delle emittenti in onde corte, per ora e frequenza', terms: 'Consultazione gratuita.' },
  { id: 'cciss', cat: 'traffic', type: 'info', name: 'CCISS Viaggiare informati', provider: 'Ministero delle infrastrutture', url: 'https://www.cciss.it/',
    desc: 'Situazione del traffico in Italia in tempo reale', terms: 'Servizio pubblico.' }
];
const SOURCE_TYPE = { receiver: ['🎛', 'Ricevitore interattivo'], info: ['ℹ', 'Sito informativo'] };
function sourceNode(s) {
  const a = el('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
  const cat = SPECIALS.find(c => c.id === s.cat);
  const txt = el('span');
  txt.append(el('b', null, s.name), el('small', null, s.desc),
    el('small', 'src-meta', SOURCE_TYPE[s.type][0] + ' ' + SOURCE_TYPE[s.type][1] + ' · ' + s.provider + (/^http:/.test(s.url) ? ' · solo HTTP' : '') + ' · ' + s.terms));
  a.append(el('span', 'ci', cat ? cat.icon : '↗'), txt, el('i', null, '↗'));
  a.setAttribute('aria-label', s.name + ', ' + SOURCE_TYPE[s.type][1].toLowerCase() + ', si apre sul sito di ' + s.provider);
  return a;
}
function renderSources() {
  const box = $('#extLinks');
  const list = specialCat ? SOURCES.filter(s => s.cat === specialCat.id) : SOURCES;
  if (!list.length) { box.replaceChildren(el('h2', null, 'Fonti esterne'), el('p', 'note', 'Nessuna fonte esterna in catalogo per questa categoria.')); return; }
  box.replaceChildren(el('h2', null, specialCat ? 'Fonti esterne · ' + specialCat.name : 'Tutte le fonti esterne'), ...list.map(sourceNode));
}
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
    b.append(el('span', 'ci', c.icon), el('b', null, c.name), el('small', null, c.desc), el('span', 'cn', c.code));
    b.addEventListener('click', () => openCat(c));
    box.append(b);
  }
}
function setCatCount(c, n) {
  const b = $('#cats').querySelector('[data-id="' + c.id + '"] .cn');
  if (b) b.textContent = c.code + (n == null ? '' : ' · ' + (n ? '▶ ' + nf.format(n) + ' audio' : 'nessun audio attivo'));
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
  if (kbpsLimit()) base.bitrateMax = kbpsLimit();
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

/* Generi: elenco scelto (le etichette più usate dell'archivio sono spesso paesi o parole generiche
   come «usa» o «music»), con nomi in italiano. */
const GENRES = [['pop', 'Pop'], ['rock', 'Rock'], ['news', 'Notizie'], ['talk', 'Parlato'], ['hits', 'Successi'], ['dance', 'Dance'],
  ['jazz', 'Jazz'], ['classical', 'Classica'], ['electronic', 'Elettronica'], ['oldies', 'Oldies'], ['60s', 'Anni 60'], ['70s', 'Anni 70'],
  ['80s', 'Anni 80'], ['90s', 'Anni 90'], ['italian music', 'Musica italiana'], ['sports', 'Sport'], ['christian', 'Religiose'],
  ['country', 'Country'], ['latin', 'Latina'], ['reggae', 'Reggae'], ['blues', 'Blues'], ['soul', 'Soul'], ['hip hop', 'Hip hop'],
  ['metal', 'Metal'], ['folk', 'Folk'], ['chillout', 'Chillout'], ['ambient', 'Ambient'], ['lounge', 'Lounge'], ['kids', 'Bambini']];
const genreLabel = t => (GENRES.find(g => g[0] === t) || [t, t])[1];
function chipNode(tag, label) {
  const b = el('button', 'chip', label); b.type = 'button'; b.dataset.tag = tag;
  b.setAttribute('aria-pressed', String((prefs.tag || '') === tag));
  b.addEventListener('click', () => setGenre(tag));
  return b;
}
function setGenre(tag) {
  prefs.tag = tag; savePrefs();
  $('#chips').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.tag === prefs.tag)));
  showSelectedGenre();
  loadPage(true);
}
/* il genere scelto deve sempre vedersi: si porta in vista nella fila scorrevole */
function showSelectedGenre() {
  const c = $('#chips').querySelector('.chip[aria-pressed="true"]');
  if (c) c.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function loadTags() {
  const box = $('#chips');
  box.append(chipNode('', 'Tutti i generi'));
  const list = GENRES.slice();
  if (prefs.tag && !list.some(g => g[0] === prefs.tag)) list.unshift([prefs.tag, prefs.tag]);
  box.append(...list.map(g => chipNode(g[0], g[1])));
  setTimeout(showSelectedGenre, 0);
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

