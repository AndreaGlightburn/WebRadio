/* ════════ API Radio Browser ════════ */
/* Richieste all'archivio (T02):
   - un tempo massimo complessivo (BUDGET_MS) invece di 10 s per ogni server;
   - se il primo server non risponde entro HEDGE_MS si interroga in parallelo il successivo,
     e vince la prima risposta valida (le altre vengono annullate);
   - una richiesta superata (es. nuova ricerca) si annulla con opts.signal;
   - cache in memoria (opts.ttl) e cache su dispositivo per dati che cambiano poco (opts.persist). */
const FALLBACK_HOSTS = ['de1.api.radio-browser.info', 'de2.api.radio-browser.info', 'fi1.api.radio-browser.info',
  'nl1.api.radio-browser.info', 'at1.api.radio-browser.info', 'all.api.radio-browser.info'];
const BUDGET_MS = 8000, HEDGE_MS = 1500, MAX_PARALLEL_HOSTS = 3;
let hosts = null, hostsPromise = null;
const memCache = new Map();   // chiave → { t, data }

function fetchT(url, ms, signal) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  const stop = () => ctl.abort();
  if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener('abort', stop, { once: true }); }
  return fetch(url, { signal: ctl.signal, headers: { 'Accept': 'application/json' } })
    .finally(() => { clearTimeout(timer); if (signal) signal.removeEventListener('abort', stop); });
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const abortError = () => { const e = new Error('Richiesta annullata'); e.name = 'AbortError'; return e; };
const isAbort = e => e && e.name === 'AbortError';

function ensureHosts() {
  if (hosts) return Promise.resolve(hosts);
  if (!hostsPromise) {
    hostsPromise = fetchT('https://all.api.radio-browser.info/json/servers', 3000)
      .then(r => r.ok ? r.json() : [])
      .then(list => {
        const names = [...new Set((Array.isArray(list) ? list : []).map(x => str(x && x.name, 80))
          .filter(n => /^[a-z0-9.-]+\.radio-browser\.info$/i.test(n)))];
        hosts = shuffle(names).concat(FALLBACK_HOSTS.filter(h => !names.includes(h)));
        return hosts;
      })
      .catch(() => { hosts = shuffle(FALLBACK_HOSTS.slice(0, 5)).concat(FALLBACK_HOSTS.slice(5)); return hosts; });
  }
  return hostsPromise;
}

/* interroga i server con partenze scaglionate; risolve con la prima risposta valida */
function raceHosts(shared, path, qs, signal) {
  const list = shared.slice();   // copia: l'ordine condiviso può cambiare mentre la corsa è in atto
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) return reject(abortError());
    const ctls = [];
    let next = 0, pending = 0, done = false, lastErr = new Error('Nessun server disponibile'), hedge = null;
    const finish = (fn, v) => {
      if (done) return;
      done = true; clearTimeout(hedge); clearTimeout(budget);
      ctls.forEach(c => c.abort());
      if (signal) signal.removeEventListener('abort', onAbort);
      fn(v);
    };
    const onAbort = () => finish(reject, abortError());
    const budget = setTimeout(() => finish(reject, new Error('Tempo scaduto')), BUDGET_MS);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    const launch = () => {
      if (done || next >= list.length || ctls.length >= MAX_PARALLEL_HOSTS + 2) return false;
      const host = list[next++], ctl = new AbortController();
      ctls.push(ctl); pending++;
      fetchT('https://' + host + '/json/' + path + qs, BUDGET_MS, ctl.signal)
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(data => {
          const i = shared.indexOf(host);
          if (i > 0) shared.unshift(shared.splice(i, 1)[0]);   // il server che risponde passa in testa
          finish(resolve, data);
        })
        .catch(e => {
          pending--;
          if (done) return;
          if (!isAbort(e)) lastErr = e;
          // errore immediato: si passa subito al server successivo; se non ce ne sono altri e nessuno è in attesa, si chiude
          if (!launch() && !pending) finish(reject, lastErr);
        });
      // se questo non risponde in fretta, parte in parallelo anche il successivo
      clearTimeout(hedge);
      if (ctls.length < MAX_PARALLEL_HOSTS) hedge = setTimeout(launch, HEDGE_MS);
      return true;
    };
    launch();
  });
}

async function api(path, params, opts) {
  opts = opts || {};
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  const key = path + qs;
  if (opts.ttl) {
    const c = memCache.get(key);
    if (c && Date.now() - c.t < opts.ttl) return c.data;
  }
  if (opts.persist) {
    const c = store.get('cache:' + key, null);
    if (c && Date.now() - c.t < opts.persist) return c.data;
  }
  const list = await ensureHosts();
  const data = await raceHosts(list, path, qs, opts.signal);
  if (opts.ttl) {
    memCache.set(key, { t: Date.now(), data });
    if (memCache.size > 80) memCache.delete(memCache.keys().next().value);
  }
  if (opts.persist) store.set('cache:' + key, { t: Date.now(), data });
  return data;
}

