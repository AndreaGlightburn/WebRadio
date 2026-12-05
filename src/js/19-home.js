/* ════════ home ════════ */
/* Ricerca globale, sei scorciatoie (brief §04), ripresa dell'ascolto, ultime ascoltate, preferiti e radio suggerite. */
let suggested = [], suggestedFor = null;
const SHORTCUTS = [
  ['📻', 'Radio', () => go('explore')], ['🌍', 'Mondo', () => go('map')], ['📡', 'Sala radio', () => go('special')],
  ['♥', 'Preferiti', () => go('favs')], ['🕘', 'Cronologia', () => go('recent')], ['🎲', 'Scoperta', () => openDx()]
];
function homeCountry() {
  if (prefs.cc) return prefs.cc;
  const m = (navigator.language || '').match(/-([A-Z]{2})$/i);
  return m ? m[1].toUpperCase() : 'IT';
}
async function loadSuggested() {
  const cc = homeCountry();
  if (suggestedFor === cc) return;
  suggestedFor = cc;
  try {
    const p = { countrycode: cc, hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: 16 };
    if (prefs.httpsOnly) p.is_https = 'true';
    if (kbpsLimit()) p.bitrateMax = kbpsLimit();
    const data = await api('stations/search', p, { persist: 6 * 36e5 });
    suggested = cleanList(Array.isArray(data) ? data : []).filter(s => !isFav(s.stationuuid)).slice(0, 8);
  } catch (e) { suggested = []; suggestedFor = null; }
  if (view === 'home') renderHome();
}
async function discover() {
  try {
    const p = { hidebroken: 'true', order: 'random', limit: 5 };
    if (prefs.httpsOnly) p.is_https = 'true';
    const data = await api('stations/search', p, { ttl: 1 });
    const list = cleanList(Array.isArray(data) ? data : []);
    if (list[0]) { play(list[0], list); toast('Scoperta: ' + list[0].name + (list[0].country ? ' · ' + countryName(list[0].countrycode, list[0].country) : '')); }
    else toast('Nessuna radio trovata, riprova.');
  } catch (e) { toast('Archivio non raggiungibile, riprova tra poco.'); }
}
function homeSection(title, more, items) {
  const head = el('div', 'home-sec');
  head.append(el('h2', null, title));
  if (more) { const b = el('button', null, more[0]); b.type = 'button'; b.onclick = more[1]; head.append(b); }
  const ul = el('ul', 'list'); ul.append(...items);
  return [head, ul];
}
function renderHome() {
  const box = $('#homeView');
  const parts = [];
  const form = el('form', 'search');
  const field = el('label', 'field');
  field.innerHTML = '<span class="sr">Cerca radio, città, paese</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const input = el('input'); input.id = 'homeQ'; input.type = 'search'; input.placeholder = 'Cerca radio, città, paese…'; input.setAttribute('enterkeyhint', 'search'); input.autocomplete = 'off';
  field.append(input); form.append(field);
  form.addEventListener('submit', e => { e.preventDefault(); homeSearch(input.value); });
  parts.push(form);

  const grid = el('div', 'home-grid');
  for (const [icon, label, fn] of SHORTCUTS) { const b = el('button'); b.type = 'button'; b.append(el('span', null, icon), document.createTextNode(label)); b.onclick = fn; grid.append(b); }
  parts.push(grid);
  const desk = el('button', 'btn small home-desk', '🕰 Radio da tavolo'); desk.type = 'button'; desk.onclick = openDesk;
  parts.push(desk);

  // riprendi: puntata a metà o ultima radio, se non si sta già ascoltando
  if (audio.paused) {
    const ep = Object.values(podPos).filter(p => p && p.ep && !p.done && p.t > 20).sort((a, b) => b.at - a.at)[0];
    const st = current;
    const pick = ep && (!st || ep.at > (store.get('lastAt', 0) || 0)) ? 'ep' : st ? 'st' : null;
    if (pick) {
      const b = el('button', 'home-resume'); b.type = 'button';
      const t = el('span');
      if (pick === 'ep') { t.append(el('b', null, '▶ Riprendi: ' + ep.ep.title), el('small', null, ep.ep.show + ' · da ' + fmtTime(ep.t))); b.onclick = () => playEpisode(ep.ep); }
      else { t.append(el('b', null, '▶ Riprendi: ' + st.name), el('small', null, stationLine(st))); b.onclick = () => play(st, queue && queue.length ? queue : [st]); }
      b.append(pick === 'st' ? logoNode(st) : imgOrLogo(ep.ep.art, ep.ep.show), t);
      parts.push(b);
    }
  }
  if (recents.length) parts.push(...homeSection('Ultime ascoltate', ['Cronologia →', () => go('recent')], recents.slice(0, 4).map(s => rowNode(s, recents))));
  if (favs.length) parts.push(...homeSection('Preferiti', ['Tutti →', () => go('favs')], favs.slice(0, 4).map(s => rowNode(s, favs))));
  const cc = homeCountry();
  if (suggested.length) parts.push(...homeSection('Suggerite · ' + (flag(cc) + ' ' + countryName(cc, cc)).trim(), ['Altre →', () => { prefs.cc = cc; savePrefs(); $('#country').value = cc; loadRegions(); go('explore'); loadPage(true); }], suggested.map(s => rowNode(s, suggested))));
  else parts.push(el('p', 'note', suggestedFor ? 'Caricamento delle radio suggerite…' : ''));
  box.replaceChildren(...parts);
  loadSuggested();
}
function homeSearch(text) {
  text = (text || '').trim();
  go('explore');
  $('#q').value = text; query = text;
  loadPage(true);
  if (!text) $('#q').focus();
}
