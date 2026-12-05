/* ════════ utilità ════════ */
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const NS = 'etere.v1.';
/* Archivio locale. Un dato illeggibile (JSON rovinato) non blocca l'app: si usa il valore predefinito e
   il testo originale viene messo da parte in «<chiave>.illeggibile», così non va perso alla prima scrittura.
   arr/obj garantiscono anche il tipo (un elenco resta un elenco). set restituisce false se lo spazio è pieno. */
let storeFull = false;
const store = {
  get(k, d) {
    let v = null;
    try { v = localStorage.getItem(NS + k); } catch (e) { return d; }   // storage negato (es. navigazione privata rigida)
    if (v == null) return d;
    try { return JSON.parse(v); } catch (e) {
      try { if (localStorage.getItem(NS + k + '.illeggibile') == null) localStorage.setItem(NS + k + '.illeggibile', v); } catch (e2) { /* niente spazio */ }
      return d;
    }
  },
  arr(k) { const v = store.get(k, []); return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []; },
  obj(k) { const v = store.get(k, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; },
  set(k, v) {
    try { localStorage.setItem(NS + k, JSON.stringify(v)); storeFull = false; return true; }
    catch (e) {
      // spazio pieno: si libera la cache dei dati dell'archivio radio (si riscarica) e si riprova una volta
      try { Object.keys(localStorage).filter(x => x.startsWith(NS + 'cache:')).forEach(x => localStorage.removeItem(x)); localStorage.setItem(NS + k, JSON.stringify(v)); return true; }
      catch (e2) {
        if (!storeFull && typeof toast === 'function') setTimeout(() => toast('Memoria del browser piena: le ultime modifiche potrebbero non essere salvate.'), 0);
        storeFull = true; return false;
      }
    }
  }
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
/* consumo indicativo: kbps × 0,45 = MB (decimali) all'ora, senza l'overhead della rete; bitrate ignoto → nessuna stima */
const mbHour = kbps => kbps > 0 ? (kbps * 0.45 < 10 ? (kbps * 0.45).toFixed(1).replace('.', ',') : String(Math.round(kbps * 0.45))) : '';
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
    alts: Array.isArray(s.alts) ? s.alts.map(safeUrl).filter(Boolean).slice(0, 6) : [], dups: Math.min(99, Number(s.dups) || 0),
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
/* Doppioni: nell'archivio la stessa radio è spesso inserita più volte da utenti diversi
   (stesso nome a meno di maiuscole/accenti/punteggiatura, stesso paese, o stesso indirizzo dello stream).
   Si tiene la più ascoltata e gli indirizzi delle altre diventano flussi di riserva. */
const normName = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const normUrl = u => { try { const x = new URL(u); return (x.host + x.pathname).toLowerCase().replace(/\/+$/, '').replace(/^www\./, ''); } catch (e) { return ''; } };
function dupKeys(s) {
  const keys = [];
  const n = normName(s.name);
  if (n.length >= 3) keys.push('n:' + (s.countrycode || '') + ':' + n);
  for (const u of [s.url_resolved, s.url]) { const k = normUrl(u); if (k) keys.push('u:' + k); }
  return keys;
}
function mergeDup(keep, s) {
  for (const u of [s.url_resolved, s.url, ...s.alts].map(safeUrl)) {
    if (u && u !== safeUrl(keep.url_resolved) && u !== safeUrl(keep.url) && !keep.alts.includes(u) && keep.alts.length < 6) keep.alts.push(u);
  }
  keep.dups = Math.min(99, keep.dups + 1 + s.dups);
  if (!keep.favicon && s.favicon) keep.favicon = s.favicon;
  if (!hasGeo(keep) && hasGeo(s)) { keep.geo_lat = s.geo_lat; keep.geo_long = s.geo_long; }
  if (!keep.homepage && s.homepage) keep.homepage = s.homepage;
}
function cleanList(arr, seenSet, groups) {
  const seenIds = seenSet || new Set(), out = [];
  groups = groups || new Map();   // chiave doppione → stazione tenuta (condivisa tra le pagine di una ricerca)
  for (const raw of Array.isArray(arr) ? arr : []) {
    if (!raw || typeof raw !== 'object') continue;
    const s = slim(raw);
    if (!s.stationuuid || seenIds.has(s.stationuuid) || !(safeUrl(s.url_resolved) || safeUrl(s.url)) || !allowed(s)) continue;
    seenIds.add(s.stationuuid);
    const keys = s.custom ? [] : dupKeys(s);
    const keep = keys.map(k => groups.get(k)).find(Boolean);
    if (keep) { mergeDup(keep, s); keys.forEach(k => { if (!groups.has(k)) groups.set(k, keep); }); continue; }
    keys.forEach(k => groups.set(k, s));
    out.push(s);
  }
  return out;
}

let toastTimer;
function toast(msg, action) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  if (action) { const b = el('button', 'toast-act', action[0]); b.type = 'button'; b.onclick = () => { t.classList.remove('show'); action[1](); }; t.append(' ', b); }
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), action ? 12000 : 3800);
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
let popWaiters = [];
/* Esegue fn dopo che i passi «indietro» del codice sono stati fatti: serve quando, chiusa una finestra,
   si apre subito un'altra sezione (altrimenti l'indietro arriverebbe dopo e annullerebbe la navigazione). */
function afterBack(fn) { if (skipPop > 0) popWaiters.push(fn); else fn(); }

