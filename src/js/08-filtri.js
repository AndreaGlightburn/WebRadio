/* ════════ filtri ════════ */
async function loadCountries() {
  try {
    const data = await api('countries', { hidebroken: 'true' }, { persist: 864e5 });
    const byCode = new Map();
    for (const c of Array.isArray(data) ? data : []) {
      const cc = str(c && c.iso_3166_1, 2).toUpperCase();
      if (!/^[A-Z]{2}$/.test(cc)) continue;
      const cur = byCode.get(cc) || { cc, n: 0, name: countryName(cc, str(c.name, 80)) };
      cur.n += Number(c.stationcount) || 0;
      byCode.set(cc, cur);
    }
    const all = [...byCode.values()].filter(c => c.n > 0).sort((a, b) => a.name.localeCompare(b.name, 'it'));
    const sel = $('#country');
    const opt = c => { const o = el('option', null, (flag(c.cc) + ' ' + c.name + ' (' + nf.format(c.n) + ')').trim()); o.value = c.cc; return o; };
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
    if (prefs.cc && byCode.has(prefs.cc)) sel.value = prefs.cc;
    for (const c of all) { countryCounts.set(c.cc, c.n); maxCount = Math.max(maxCount, c.n); }
    queueDraw();
  } catch (e) { /* senza elenco paesi resta "Tutto il mondo" */ }
}

