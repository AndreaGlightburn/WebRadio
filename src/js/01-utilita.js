/* ════════ utilità ════════ */
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const NS = 'etere.v1.';
const store = {
  get(k, d) { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* spazio pieno o storage negato */ } }
};
const nf = new Intl.NumberFormat('it-IT');
let regionNames = null;
try { regionNames = new Intl.DisplayNames(['it'], { type: 'region' }); } catch (e) { /* browser datato */ }

function countryName(cc, fallback) {
  cc = String(cc || '').toUpperCase();
  if (regionNames && /^[A-Z]{2}$/.test(cc)) { try { return regionNames.of(cc) || fallback || cc; } catch (e) { /* codice ignoto */ } }
  return fallback || cc || '';
}
function flag(cc) {
  cc = String(cc || '').toUpperCase();
  return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65) : '';
}
function safeUrl(u) {
  if (typeof u !== 'string') return '';
  u = u.trim();
  return /^https?:\/\//i.test(u) ? u : '';
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const str = (v, max) => String(v == null ? '' : v).slice(0, max || 300);

/* tiene solo i campi che servono: i dati arrivano da un archivio pubblico */
function slim(s) {
  return {
    stationuuid: str(s.stationuuid, 64), name: str(s.name, 160).trim() || 'Radio senza nome',
    url: str(s.url, 1000), url_resolved: str(s.url_resolved, 1000), homepage: str(s.homepage, 500),
    favicon: str(s.favicon, 500), tags: str(s.tags, 200), country: str(s.country, 80),
    countrycode: str(s.countrycode, 2).toUpperCase(), state: str(s.state, 80).trim(), language: str(s.language, 80).trim(), codec: str(s.codec, 12),
    bitrate: Number(s.bitrate) || 0, hls: Number(s.hls) ? 1 : 0,
    clickcount: Number(s.clickcount) || 0, custom: s.custom ? 1 : 0,
    geo_lat: geoNum(s.geo_lat, 90), geo_long: geoNum(s.geo_long, 180)
  };
}
function geoNum(v, lim) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= lim ? n : null;
}
/* su pagina https uno stream solo http non può suonare (mixed content) */
const httpOnly = s => location.protocol === 'https:' && !!(s.url || s.url_resolved) && !/^https:/i.test(s.url_resolved || '') && !/^https:/i.test(s.url || '');
const hasGeo = s => s && s.geo_lat != null && s.geo_long != null && !(s.geo_lat === 0 && s.geo_long === 0);

/* LiveATC e Broadcastify vietano l'uso dei loro stream in app di terzi: si escludono */
const BLOCKED = /(^|\.)(liveatc\.net|broadcastify\.com|radioreference\.com)$/i;
function allowed(s) {
  for (const u of [s.url, s.url_resolved]) {
    if (!u) continue;
    try { if (BLOCKED.test(new URL(u).hostname)) return false; } catch (e) { /* URL non valido */ }
  }
  return true;
}
/* da dati grezzi dell'archivio a elenco pulito, senza doppioni */
function cleanList(arr, seenSet) {
  const seenIds = seenSet || new Set(), out = [];
  for (const raw of Array.isArray(arr) ? arr : []) {
    if (!raw || typeof raw !== 'object') continue;
    const s = slim(raw);
    if (!s.stationuuid || seenIds.has(s.stationuuid) || !(safeUrl(s.url_resolved) || safeUrl(s.url)) || !allowed(s)) continue;
    seenIds.add(s.stationuuid); out.push(s);
  }
  return out;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3800);
}
/* finestre: ognuna aggiunge un passo alla cronologia, così il tasto Indietro la chiude invece di uscire */
function openDialog(d) {
  if (d.open) return;
  if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
  try { history.pushState({ dlg: d.id }, '', location.href); } catch (e) { /* cronologia non disponibile */ }
}
function closeDialog(d, fromHistory) {
  if (!d.open && !d.hasAttribute('open')) return;
  if (typeof d.close === 'function') d.close(); else d.removeAttribute('open');
  if (!fromHistory && history.state && history.state.dlg === d.id) { skipPop++; history.back(); }
}
let skipPop = 0;   // passi «indietro» fatti dal codice, da non trattare come navigazione

