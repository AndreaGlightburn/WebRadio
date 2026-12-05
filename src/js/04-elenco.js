/* ════════ elenco ════════ */
const listEl = $('#list'), stateEl = $('#state');
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

function logoNode(st) {
  const box = el('span', 'logo');
  const letter = () => {
    box.replaceChildren();
    box.textContent = (st.name.match(/[\p{L}\p{N}]/u) || ['♪'])[0].toUpperCase();
    box.style.background = 'hsl(' + (hash(st.stationuuid || st.name) % 360) + ' 55% 62%)';
  };
  const src = safeUrl(st.favicon);
  if (/^https:/i.test(src)) {
    const img = new Image();
    img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.onerror = letter;
    img.src = src;
    box.append(img);
  } else letter();
  return box;
}

/* radio solo http (o appena fallita): qui non suona, ma spesso l'emittente ha podcast ascoltabili nell'app */
function addPodRow(li, st) {
  if (li.querySelector('.pod-row')) return;
  const row = el('div', 'pod-row');
  const pod = el('button', 'pod-link', '🎙 Podcast di questa radio');
  pod.type = 'button';
  pod.addEventListener('click', () => podcastsForStation(st));
  row.append(pod); li.classList.add('has-pod'); li.append(row);
}
function rowNode(st, source) {
  const li = el('li', 'st' + (current && current.stationuuid === st.stationuuid ? ' on' : ''));
  li.dataset.id = st.stationuuid;

  const main = el('button', 'st-main');
  main.type = 'button';
  const meta = el('span', 'meta');
  meta.append(el('span', 'nm', st.name));
  const where = [flag(st.countrycode), countryName(st.countrycode, st.country)].filter(Boolean).join(' ');
  const tags = st.tags.split(',').map(t => t.trim()).filter(Boolean).slice(0, 3).join(', ');
  meta.append(el('span', 'sub', [where, tags, st.dups ? (st.dups + 1) + ' flussi' : ''].filter(Boolean).join(' · ') || 'Origine sconosciuta'));
  main.append(logoNode(st), meta);
  main.addEventListener('click', () => play(st, source));

  // colonna tecnica: tocco → scheda della stazione
  const tech = el('button', 'tech st-info');
  tech.type = 'button';
  tech.setAttribute('aria-label', 'Dettagli di ' + st.name + (failsHere(st) ? ' (qui non è partita: serve VLC o il sito)' : ''));
  if (httpOnly(st)) tech.append(el('span', 'warn', 'HTTP'), document.createElement('br'));
  tech.append(el('span', 'ext-tag', '↗ VLC'), el('br', 'ext-br'));
  if (failsHere(st)) tech.classList.add('ext');
  tech.append(el('span', null, st.custom ? 'MIO' : st.hls ? 'HLS' : (st.codec || '').toUpperCase() || '—'));
  if (st.bitrate) { tech.append(document.createElement('br')); tech.append(el('span', null, st.bitrate + 'k')); }
  tech.append(el('span', 'more', 'ⓘ'));
  tech.addEventListener('click', () => openStation(st, source));

  const fav = el('button', 'fav');
  fav.type = 'button';
  fav.innerHTML = HEART;
  const sync = () => {
    const on = isFav(st.stationuuid);
    fav.setAttribute('aria-pressed', on);
    fav.setAttribute('aria-label', (on ? 'Togli dai preferiti: ' : 'Aggiungi ai preferiti: ') + st.name);
  };
  sync();
  fav.addEventListener('click', () => { toggleFav(st); sync(); if (view === 'favs') render(); });

  li.append(main, tech, fav);
  if (!st.custom && (httpOnly(st) || failsHere(st) || (extFail && extFail.id === st.stationuuid))) addPodRow(li, st);
  return li;
}

function setState(kind, msg, retry) {
  stateEl.replaceChildren();
  if (kind === 'loading') { stateEl.append(el('span', 'spin'), document.createTextNode('Ricerca in corso…')); }
  else if (kind === 'error') {
    stateEl.append(el('div', null, msg || 'Non riesco a raggiungere l\'archivio delle radio. Controlla la connessione.'));
    const b = el('button', 'btn small', 'Riprova'); b.type = 'button';
    b.addEventListener('click', retry || (() => loadPage(results.length === 0)));
    stateEl.append(b);
  } else if (kind === 'text') stateEl.textContent = msg;
}

function markCurrent() {
  document.querySelectorAll('#list .st, #homeView .st').forEach(li => li.classList.toggle('on', !!current && li.dataset.id === current.stationuuid));
}

function render() {
  const titles = { home: 'Home', explore: 'Radio', map: 'Radio della zona', special: 'Sala radio', podcast: 'Podcast', favs: 'Preferiti', recent: 'Ascoltate di recente' };
  let title = titles[view];
  if (view === 'favs' && favs.length) title += ' · ' + favs.length;
  if (view === 'map' && mapPoints.length) title += ' · ' + mapPoints.length;
  if (view === 'special' && specialCat) title = specialCat.name + (specialResults.length ? ' · ' + specialResults.length : '');
  $('#viewTitle').textContent = title;
  $('#exploreTools').hidden = view !== 'explore';
  $('#mapView').hidden = view !== 'map';
  $('#specialView').hidden = view !== 'special';
  $('#extLinks').hidden = view !== 'special';
  $('#favTools').hidden = view !== 'favs';
  $('#favTop').hidden = view !== 'favs';
  $('#podView').hidden = view !== 'podcast';
  $('#homeView').hidden = view !== 'home';
  document.body.dataset.view = view;
  $('#viewTitle').parentElement.hidden = view === 'podcast' || view === 'home';
  $('#btnClearRecent').hidden = !(view === 'recent' && recents.length);
  $('#statsBox').hidden = view !== 'recent';
  if (view === 'recent') renderStats();
  document.querySelectorAll('.tab').forEach(t => {
    if (t.dataset.view === (view === 'recent' ? 'home' : view)) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  });
  if (view === 'explore') {
    listEl.replaceChildren(...results.map(s => rowNode(s, results)));
    if (!results.length && !loading) loadPage(true);
    else if (loading) setState('loading');
    else if (done) setState('text', results.length ? 'Fine dell\'elenco.' : 'Nessuna radio trovata con questi filtri.');
    else setState();
    return;
  }
  if (view === 'map') {
    initMap(); sizeMap();
    listEl.replaceChildren(...mapPoints.map(s => rowNode(s, mapPoints)));
    if (!mapReady) setState('text', '');
    else if (mapLoading) setState('loading');
    else if (mapError) setState('error', null, () => searchNear(pick.lon, pick.lat, pick.km));
    else setState('text', !pick ? '' : (mapPoints.length ? ''
      : 'Nessuna radio con posizione in quest\'area. Allontana lo zoom e tocca di nuovo per cercare in un raggio più ampio.'));
    return;
  }
  if (view === 'home') {
    listEl.replaceChildren(); setState('text', '');
    renderHome();
    return;
  }
  if (view === 'podcast') {
    listEl.replaceChildren(); setState('text', '');
    renderPodcast();
    return;
  }
  if (view === 'special') {
    listEl.replaceChildren(...specialResults.map(s => rowNode(s, specialResults)));
    renderSources();
    if (!specialCat) setState('text', 'Scegli una categoria per vedere audio e fonti.');
    else if (specialLoading) setState('loading');
    else if (specialError) setState('error', null, () => openCat(specialCat, true));
    else setState('text', specialResults.length ? '' : 'Al momento nessuna radio attiva in questa categoria.');
    return;
  }
  const data = view === 'favs' ? favsShown() : recents;
  if (view === 'favs') renderFavTop();
  listEl.replaceChildren(...data.map(s => rowNode(s, data)));
  setState('text', data.length ? '' : (view === 'favs'
    ? (favFolder() ? 'Questa cartella è vuota: aggiungi le radio dalla loro scheda (ⓘ).' : 'Ancora nessun preferito: tocca il cuore accanto a una radio per ritrovarla qui.')
    : 'Le radio che ascolti compariranno qui.'));
}

function searchParams(off) {
  const p = { limit: PAGE, offset: off, hidebroken: 'true', order: prefs.order,
    reverse: prefs.order === 'name' ? 'false' : 'true' };
  if (query) p.name = query;
  if (prefs.cc && !widened) p.countrycode = prefs.cc;
  if (prefs.tag && !widened) p.tag = prefs.tag;
  if (prefs.lang && !widened) p.language = prefs.lang;   // il campo può elencare più lingue: corrispondenza parziale
  if (prefs.region && prefs.cc && !widened) { p.state = prefs.region; p.stateExact = 'true'; }
  if (prefs.httpsOnly) p.is_https = 'true';
  const max = kbpsLimit(); if (max) p.bitrateMax = max;
  return p;
}
/* tetto di bitrate scelto in ⓘ; «solo su rete mobile» usa navigator.connection.type dove esiste */
function kbpsLimit() {
  const max = Number(prefs.maxKbps) || 0;
  if (!max) return 0;
  if (!prefs.kbpsMobile) return max;
  const c = navigator.connection;
  if (!c || !c.type) return max;          // tipo di rete non disponibile: si applica sempre
  return c.type === 'cellular' ? max : 0;
}

let searchCtl = null, dupGroups = new Map();
/* elenco vuoto: si mostrano i filtri attivi (alcuni possono essere fuori vista) e si offre di toglierli */
function activeFilters() {
  const f = [];
  if (query) f.push('nome «' + query + '»');
  if (prefs.cc) f.push(countryName(prefs.cc));
  if (prefs.region && prefs.cc) f.push('regione ' + prefs.region);
  if (prefs.lang) f.push('lingua ' + langLabel(prefs.lang).toLowerCase());
  if (prefs.tag) f.push('genere ' + genreLabel(prefs.tag).toLowerCase());
  return f;
}
function emptyWithFilters() {
  const f = activeFilters();
  stateEl.replaceChildren(el('div', null, 'Nessuna radio trovata' + (f.length ? ' con: ' + f.join(' · ') + '.' : '.')));
  const extra = f.length - (prefs.cc ? 1 : 0) - (query ? 1 : 0);
  if (extra > 0) {
    const b = el('button', 'btn small', 'Togli genere, lingua e regione'); b.type = 'button';
    b.addEventListener('click', () => {
      prefs.tag = ''; prefs.lang = ''; prefs.region = ''; savePrefs();
      $('#lang').value = ''; $('#region').value = '';
      $('#chips').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.tag === '')));
      showSelectedGenre();
      loadPage(true);
    });
    stateEl.append(b);
  }
}
/* elenco vuoto con «solo HTTPS» attivo: spesso le radio ci sono ma trasmettono solo in http (i conteggi dei filtri le includono) */
async function explainEmpty(my) {
  setState('loading');
  let n = 0;
  try {
    const p = searchParams(0); delete p.is_https; p.limit = 60;
    n = cleanList(await api('stations/search', p, { ttl: 120000 })).length;
  } catch (e) { n = 0; }
  if (my !== reqId || view !== 'explore') return;
  if (!n) return emptyWithFilters();
  stateEl.replaceChildren(el('div', null, 'Nessuna radio con collegamento sicuro (https). Ce ne sono ' + (n >= 60 ? 'almeno 60' : nf.format(n)) +
    ' che trasmettono solo in http: qui non suonano, ma puoi aprirle in VLC dalla loro scheda.'));
  const b = el('button', 'btn small', 'Mostra anche le radio http'); b.type = 'button';
  b.addEventListener('click', () => {
    prefs.httpsOnly = false; savePrefs(); $('#optHttps').checked = false;
    toast('Ora vedi anche le radio solo http. Puoi cambiarlo in ⓘ.');
    loadPage(true);
  });
  stateEl.append(b);
}   // richiesta in corso: si annulla quando ne parte una nuova
async function loadPage(reset) {
  if (reset) {
    if (searchCtl) searchCtl.abort();
    reqId++; offset = 0; done = false; loading = false; results = []; seen = new Set(); dupGroups = new Map(); widened = false;
    if (view === 'explore') listEl.replaceChildren();
  }
  if (loading || done) return;
  loading = true;
  const my = reqId;
  if (view === 'explore') setState('loading');
  try {
    searchCtl = new AbortController();
    const data = await api('stations/search', searchParams(offset), { signal: searchCtl.signal, ttl: 120000 });
    if (my !== reqId) return;
    const batch = Array.isArray(data) ? data : [];
    offset += batch.length;
    if (batch.length < PAGE) done = true;
    const fresh = cleanList(batch, seen, dupGroups);
    if (!fresh.length && !results.length && offset === batch.length && query && !widened && (prefs.cc || prefs.tag || prefs.lang)) {
      // nessun risultato nel paese/genere scelto: si riprova in tutto il mondo
      widened = true; offset = 0; done = false; loading = false;
      toast('Nessun risultato con i filtri attivi: cerco «' + query + '» in tutto il mondo.');
      return loadPage(false);
    }
    results.push(...fresh);
    if (results.length === fresh.length && fresh.length) store.set('lastResults', fresh.slice(0, PAGE));   // per l'uso offline (T07)
    loading = false;
    if (view === 'explore') {
      listEl.append(...fresh.map(s => rowNode(s, results)));
      if (done && !results.length && prefs.httpsOnly) return explainEmpty(my);
      if (done && !results.length) return emptyWithFilters();
      if (done) setState('text', 'Fine dell\'elenco.');
      else setState();
    }
  } catch (e) {
    if (my !== reqId || isAbort(e)) return;
    loading = false;
    if (navigator.onLine === false && !results.length) {
      // offline: si mostrano gli ultimi risultati salvati, segnalandolo
      const saved = cleanList(store.get('lastResults', []));
      if (saved.length) {
        results = saved; seen = new Set(saved.map(s => s.stationuuid)); done = true;
        if (view === 'explore') { listEl.replaceChildren(...results.map(s => rowNode(s, results))); setState('text', 'Sei offline: questi sono gli ultimi risultati salvati.'); }
        return;
      }
    }
    if (view === 'explore') setState('error', navigator.onLine === false
      ? 'Sei offline: la ricerca riprenderà quando torna la connessione.' : null);
  }
}

