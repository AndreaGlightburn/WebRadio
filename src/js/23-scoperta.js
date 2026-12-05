/* ════════ Scoperta DX (P3-01) ════════ */
/* Una radio a caso dentro l'ambito scelto (mondo, continente, paese, lingua, genere).
   Per mondo e continente si estrae prima il paese, così escono anche i paesi con poche radio (spirito DX).
   Non ripropone le radio già uscite (ultime 300) né le ascoltate di recente; può escludere i paesi già ascoltati. */
const CONTINENTS = {
  EU: ['Europa', 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK'],
  AS: ['Asia', 'AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE'],
  AF: ['Africa', 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW'],
  NA: ['Nord e Centro America', 'AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI'],
  SA: ['Sud America', 'AR BO BR CL CO EC FK GF GY PE PY SR UY VE'],
  OC: ['Oceania', 'AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS']
};
let dxSeen = store.get('dxSeen', []);
if (!Array.isArray(dxSeen)) dxSeen = [];
let dxResult = null, dxBusy = false;
function openDx() {
  const d = $('#dlgDx');
  const scope = prefs.dxScope || 'world';
  d.querySelectorAll('#dxScope input').forEach(r => { r.checked = r.value === scope; });
  $('#dxExclude').checked = !!prefs.dxExclude;
  fillDxValue();
  showDxResult();
  openDialog(d);
}
function fillDxValue() {
  const scope = prefs.dxScope || 'world';
  const sel = $('#dxValue');
  $('#dxValueFld').hidden = scope === 'world';
  let opts = [];
  if (scope === 'continent') opts = Object.entries(CONTINENTS).map(([k, v]) => [k, v[0]]);
  else if (scope === 'country') opts = [...$('#country').options].filter(o => o.value).map(o => [o.value, o.textContent]);
  else if (scope === 'lang') opts = [...$('#lang').options].filter(o => o.value).map(o => [o.value, o.textContent]);
  else if (scope === 'genre') opts = GENRES.map(g => [g[0], g[1]]);
  $('#dxValueLbl').textContent = { continent: 'Continente', country: 'Paese', lang: 'Lingua', genre: 'Genere' }[scope] || '';
  sel.replaceChildren(...opts.map(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; }));
  const want = (prefs.dxValue || {})[scope];
  if (want && opts.some(o => o[0] === want)) sel.value = want;
  $('#dxExcludeRow').hidden = scope === 'country';
}
function dxCountryPool(codes) {
  const heard = prefs.dxExclude ? heardCountries() : new Set();
  let pool = (codes || [...countryCounts.keys()]).filter(cc => (countryCounts.get(cc) || 0) > 0 && !heard.has(cc));
  if (!pool.length && countryCounts.size === 0) pool = (codes || ['IT', 'FR', 'DE', 'ES', 'GB', 'US', 'BR', 'JP']).filter(cc => !heard.has(cc));
  return pool;
}
async function dxTune() {
  if (dxBusy) return;
  dxBusy = true; $('#dxGo').disabled = true; $('#dxGo').textContent = 'Cerco…';
  const scope = prefs.dxScope || 'world', val = $('#dxValue').value;
  const avoid = new Set([...dxSeen, ...recents.map(r => r.stationuuid)]);
  let found = null, list = [];
  try {
    for (let tries = 0; tries < 4 && !found; tries++) {
      const p = { hidebroken: 'true', order: 'random', limit: 30 };
      if (prefs.httpsOnly) p.is_https = 'true';
      if (kbpsLimit()) p.bitrateMax = kbpsLimit();
      if (scope === 'country') p.countrycode = val;
      else if (scope === 'lang') p.language = val;
      else if (scope === 'genre') { p.tag = val; p.tagExact = 'true'; }
      else {
        const pool = dxCountryPool(scope === 'continent' ? CONTINENTS[val][1].split(' ') : null);
        if (!pool.length) { toast('Hai già ascoltato tutti i paesi di questo ambito: togli l\'esclusione.'); break; }
        p.countrycode = pool[Math.floor(Math.random() * pool.length)];
      }
      if (prefs.dxExclude && (scope === 'lang' || scope === 'genre')) p.limit = 60;
      const data = await api('stations/search', p, { ttl: 1 });
      list = cleanList(Array.isArray(data) ? data : []);
      const heard = prefs.dxExclude && scope !== 'country' ? heardCountries() : new Set();
      found = list.find(s => !avoid.has(s.stationuuid) && !heard.has(s.countrycode)) || null;
    }
  } catch (e) { toast('Archivio non raggiungibile, riprova tra poco.'); }
  dxBusy = false; $('#dxGo').disabled = false; $('#dxGo').textContent = dxResult ? '🎲 Un\'altra' : '🎲 Sintonizza';
  if (!found) { if (!list.length) toast('Nessuna radio nuova in questo ambito: prova ad allargarlo.'); return; }
  dxSeen = [found.stationuuid].concat(dxSeen.filter(x => x !== found.stationuuid)).slice(0, 300);
  store.set('dxSeen', dxSeen);
  dxResult = found;
  play(found, list.filter(s => !avoid.has(s.stationuuid)));
  showDxResult();
  $('#dxGo').textContent = '🎲 Un\'altra';
}
function showDxResult() {
  const box = $('#dxResult');
  if (!dxResult) { box.replaceChildren(); box.hidden = true; return; }
  box.hidden = false;
  const s = dxResult;
  const info = el('div', 'dx-info');
  info.append(el('b', null, s.name), el('span', null, [(flag(s.countrycode) + ' ' + countryName(s.countrycode, s.country)).trim(), s.state, s.language ? langLabel(s.language.split(',')[0]) : ''].filter(Boolean).join(' · ')));
  const fav = el('button', 'btn small', isFav(s.stationuuid) ? '♥ Nei preferiti' : '♡ Salva'); fav.type = 'button';
  fav.onclick = () => { if (!isFav(s.stationuuid)) toggleFav(s); fav.textContent = '♥ Nei preferiti'; };
  const map = el('button', 'btn small', '📍 Sul mappamondo'); map.type = 'button';
  map.onclick = () => { closeDialog($('#dlgDx')); afterBack(() => showOnMap(s)); };
  const row = el('div', 'row'); row.append(fav, map);
  box.replaceChildren(logoNode(s), info, row);
}
$('#dxScope').addEventListener('change', e => { prefs.dxScope = e.target.value; savePrefs(); fillDxValue(); });
$('#dxValue').addEventListener('change', e => { prefs.dxValue = Object.assign({}, prefs.dxValue, { [prefs.dxScope || 'world']: e.target.value }); savePrefs(); });
$('#dxExclude').addEventListener('change', e => { prefs.dxExclude = e.target.checked; savePrefs(); });
$('#dxGo').addEventListener('click', dxTune);
$('#dxClose').addEventListener('click', () => closeDialog($('#dlgDx')));
