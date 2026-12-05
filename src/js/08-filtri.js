/* ════════ filtri ════════ */
async function loadCountries() {
  try {
    const data = await api('countries', { hidebroken: 'true' }, { persist: 864e5 });
    const byCode = new Map();
    for (const c of Array.isArray(data) ? data : []) {
      const cc = str(c && c.iso_3166_1, 2).toUpperCase();
      if (!/^[A-Z]{2}$/.test(cc)) continue;
      const cur = byCode.get(cc) || { cc, n: 0, name: countryName(cc, str(c.name, 80)), en: str(c.name, 80) };
      cur.n += Number(c.stationcount) || 0;
      byCode.set(cc, cur);
    }
    const all = [...byCode.values()].filter(c => c.n > 0).sort((a, b) => a.name.localeCompare(b.name, 'it'));
    const sel = $('#country');
    const opt = c => { const o = el('option', null, (flag(c.cc) + ' ' + c.name + ' (' + nf.format(c.n) + ')').trim()); o.value = c.cc; o.dataset.name = c.name; o.dataset.en = c.en; return o; };
    const home = ((navigator.language || '').split('-')[1] || 'IT').toUpperCase();
    const mine = byCode.get(home);
    const frag = document.createDocumentFragment();
    if (mine && mine.n > 0) frag.append(opt(mine));
    for (const c of all) if (c !== mine) frag.append(opt(c));
    sel.append(frag);
    // stesso elenco per il filtro paese delle Speciali
    const sp = $('#spCountry');
    for (const o of sel.querySelectorAll('option[value]:not([value=""])')) sp.append(o.cloneNode(true));
    if (prefs.spCc && byCode.has(prefs.spCc)) sp.value = prefs.spCc;
    for (const c of all) countryEn.set(c.cc, c.en);
    if (prefs.cc && byCode.has(prefs.cc)) { sel.value = prefs.cc; loadRegions(); }
    for (const c of all) { countryCounts.set(c.cc, c.n); maxCount = Math.max(maxCount, c.n); }
    queueDraw();
  } catch (e) { /* senza elenco paesi resta "Tutto il mondo" */ }
}


/* ── lingua e regione (F01) ───────────────── */
const countryEn = new Map();   // codice → nome inglese usato dall'archivio
const LANG_IT = { italian: 'italiano', english: 'inglese', spanish: 'spagnolo', french: 'francese', german: 'tedesco',
  portuguese: 'portoghese', russian: 'russo', arabic: 'arabo', chinese: 'cinese', japanese: 'giapponese', greek: 'greco',
  dutch: 'olandese', polish: 'polacco', turkish: 'turco', romanian: 'rumeno', hungarian: 'ungherese', czech: 'ceco',
  swedish: 'svedese', norwegian: 'norvegese', danish: 'danese', finnish: 'finlandese', ukrainian: 'ucraino',
  croatian: 'croato', serbian: 'serbo', slovenian: 'sloveno', albanian: 'albanese', hindi: 'hindi', persian: 'persiano',
  hebrew: 'ebraico', korean: 'coreano', catalan: 'catalano', sardinian: 'sardo', friulian: 'friulano', neapolitan: 'napoletano',
  latin: 'latino', esperanto: 'esperanto', bulgarian: 'bulgaro', slovak: 'slovacco', lithuanian: 'lituano', latvian: 'lettone' };
const langLabel = n => { const it = LANG_IT[n.toLowerCase()]; return it ? it.charAt(0).toUpperCase() + it.slice(1) : n.charAt(0).toUpperCase() + n.slice(1); };

async function loadLanguages() {
  try {
    const data = await api('languages', { order: 'stationcount', reverse: 'true', hidebroken: 'true', limit: 150 }, { persist: 864e5 });
    const list = (Array.isArray(data) ? data : [])
      .map(l => ({ name: str(l && l.name, 60).trim().toLowerCase(), n: Number(l && l.stationcount) || 0 }))
      .filter(l => l.name && l.n >= 5)
      .sort((a, b) => langLabel(a.name).localeCompare(langLabel(b.name), 'it'));
    const sel = $('#lang');
    const it = list.find(l => l.name === 'italian');
    const opt = l => { const o = el('option', null, langLabel(l.name) + ' (' + nf.format(l.n) + ')'); o.value = l.name; return o; };
    if (it) sel.append(opt(it));
    for (const l of list) if (l !== it) sel.append(opt(l));
    if (prefs.lang) {
      if (![...sel.options].some(o => o.value === prefs.lang)) sel.append(opt({ name: prefs.lang, n: 0 }));
      sel.value = prefs.lang;
    }
  } catch (e) { /* senza elenco lingue resta «Tutte le lingue» */ }
}

/* regioni del paese scelto: prima la richiesta per paese, in mancanza l'elenco completo filtrato */
let regionReq = 0;
async function loadRegions() {
  const sel = $('#region');
  const my = ++regionReq;
  sel.replaceChildren(el('option', null, 'Tutte le regioni')); sel.firstChild.value = '';
  sel.disabled = true;
  const en = countryEn.get(prefs.cc);
  if (!prefs.cc || !en) return;
  const params = { order: 'stationcount', reverse: 'true', hidebroken: 'true' };
  let data = null;
  try { data = await api('states/' + encodeURIComponent(en) + '/', params, { persist: 864e5 }); }
  catch (e) {
    try { data = await api('states', params, { persist: 864e5 }); } catch (e2) { data = null; }
  }
  if (my !== regionReq) return;
  const list = (Array.isArray(data) ? data : [])
    .filter(s => s && s.name && (!s.country || str(s.country, 80) === en))
    .map(s => ({ name: str(s.name, 80).trim(), n: Number(s.stationcount) || 0 }))
    .filter(s => s.name && s.n > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'it'));
  for (const s of list.slice(0, 300)) {
    const o = el('option', null, s.name + ' (' + nf.format(s.n) + ')'); o.value = s.name; sel.append(o);
  }
  sel.disabled = list.length === 0;
  if (prefs.region && list.some(s => s.name === prefs.region)) sel.value = prefs.region;
  else if (prefs.region) { prefs.region = ''; savePrefs(); }
}
