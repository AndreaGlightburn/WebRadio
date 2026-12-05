"""Test automatici di Etere (WebRadio).

Apre index.html in Chrome senza interfaccia, servito in https da un server locale,
con l'archivio Radio Browser e gli stream audio simulati. Nessuna richiesta esce su internet.

Uso:   python3 tests/run_tests.py            (tutti i test)
       python3 tests/run_tests.py ricerca    (solo i test il cui nome contiene "ricerca")
Requisiti: pip install playwright; Chrome/Chromium; openssl per il certificato di prova.
Variabile CHROME: percorso dell'eseguibile (predefinito /usr/bin/google-chrome).
"""
import asyncio, http.server, json, os, ssl, subprocess, sys, tempfile, threading, time, traceback
import urllib.parse as up
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'out')
TONE = open(os.path.join(ROOT, 'tests', 'fixtures', 'tono.mp3'), 'rb').read()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PORT = 8943
BASE = f'https://127.0.0.1:{PORT}/'

# ───────────────────────── server https locale per i file dell'app
def start_server():
    d = tempfile.mkdtemp()
    key, crt = os.path.join(d, 'k.pem'), os.path.join(d, 'c.pem')
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt,
                    '-days', '1', '-subj', '/CN=127.0.0.1'], check=True, capture_output=True)
    handler = lambda *a, **k: http.server.SimpleHTTPRequestHandler(*a, directory=ROOT, **k)
    http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(crt, key)
    srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def start_plain_server():
    # http su localhost: contesto sicuro per il service worker anche senza certificato valido
    handler = lambda *a, **k: http.server.SimpleHTTPRequestHandler(*a, directory=ROOT, **k)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT + 1), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
PLAIN = f'http://localhost:{PORT + 1}/'

# ───────────────────────── dati simulati
def st(uid, name, **kw):
    s = {'stationuuid': uid, 'name': name, 'url': f'https://stream.test/{uid}.mp3', 'url_resolved': '',
         'countrycode': 'IT', 'country': 'Italy', 'tags': 'pop', 'codec': 'MP3', 'bitrate': 128, 'hls': 0,
         'clickcount': 10, 'favicon': ''}
    s.update(kw); return s

STATIONS = [st(f's{i}', f'Radio Prova {i}', clickcount=100 - i) for i in range(40)]
GOOD = st('ok1', 'Radio Che Suona', url='https://stream.test/ok1.mp3', geo_lat=45.46, geo_long=9.19, state='Lombardia')
BAD = st('ko1', 'Radio Muta', url='https://stream.test/ko1.mp3')
HTTP_ONLY = st('h1', 'Radio Solo Http', url='http://plain.test/h1', url_resolved='http://plain.test/h1')
COUNTRIES = [{'iso_3166_1': 'IT', 'name': 'Italy', 'stationcount': 1500},
             {'iso_3166_1': 'PT', 'name': 'Portugal', 'stationcount': 500},
             {'iso_3166_1': 'US', 'name': 'USA', 'stationcount': 6000}]

class Api:
    """Archivio simulato: ogni test può cambiare il comportamento."""
    def __init__(self):
        self.calls = []            # (host, path, query)
        self.active = 0; self.peak = 0
        self.slow_hosts = set()    # host che non rispondono (attesa lunga)
        self.search = lambda q: STATIONS
        self.stream_ok = {'ok1'}   # stream che rispondono con audio
        self.stream_hang = set()   # stream che non rispondono mai (collegamento appeso)
        self.stream_hits = []
        self.offline = False       # simula l'assenza di rete anche per le risposte simulate

    async def route(self, route):
        u = up.urlparse(route.request.url)
        if u.netloc in (f'127.0.0.1:{PORT}', f'localhost:{PORT + 1}'):
            if self.offline and u.netloc.startswith('localhost'): return await route.abort('internetdisconnected')
            return await route.continue_()
        if self.offline:
            return await route.abort('internetdisconnected')
        if u.netloc.endswith('radio-browser.info'):
            q = dict(up.parse_qsl(u.query))
            self.calls.append((u.netloc, u.path, q))
            if u.netloc in self.slow_hosts:
                await asyncio.sleep(30)
                return await route.abort()
            self.active += 1; self.peak = max(self.peak, self.active)
            await asyncio.sleep(0.05)
            self.active -= 1
            p = u.path
            if p.endswith('/servers'): body = [{'name': 'de1.api.radio-browser.info'}, {'name': 'de2.api.radio-browser.info'}]
            elif p.endswith('/countries'): body = COUNTRIES
            elif p.endswith('/tags'): body = [{'name': 'pop'}, {'name': 'rock'}, {'name': 'news'}]
            elif p.endswith('/stats'): body = {'stations': 52000, 'countries': 230}
            elif p.endswith('/languages'): body = [{'name': 'italian', 'stationcount': 900}, {'name': 'english', 'stationcount': 9000}, {'name': 'friulian', 'stationcount': 12}]
            elif '/states/Italy' in p: body = [{'name': 'Lombardia', 'country': 'Italy', 'stationcount': 120}, {'name': 'Lazio', 'country': 'Italy', 'stationcount': 90}]
            elif '/states' in p: body = []
            elif p.endswith('/stations/search'): body = self.search(q)
            elif p.endswith('/stations/byuuid'): body = [x for x in [GOOD, BAD, HTTP_ONLY] + STATIONS if x['stationuuid'] in q.get('uuids', '').split(',')]
            elif '/url/' in p: body = {'ok': True}
            else: body = {}
            return await route.fulfill(status=200, content_type='application/json',
                                       headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
        if u.netloc == 'itunes.apple.com':
            q = dict(up.parse_qsl(u.query)); self.calls.append((u.netloc, u.path, q))
            if u.path == '/search':
                body = {'results': [{'collectionId': 111, 'collectionName': 'Il programma di prova', 'artistName': 'Radio Che Suona',
                                     'artworkUrl600': '', 'primaryGenreName': 'Notizie', 'trackCount': 2},
                                    {'collectionId': 222, 'collectionName': 'Altro podcast', 'artistName': 'Qualcuno', 'trackCount': 5}]}
            else:
                body = {'results': [{'wrapperType': 'track', 'kind': 'podcast', 'collectionId': 111, 'collectionName': 'Il programma di prova', 'artistName': 'Radio Che Suona'},
                                    {'wrapperType': 'podcastEpisode', 'kind': 'podcast-episode', 'trackId': 9001, 'trackName': 'Puntata uno', 'collectionId': 111,
                                     'collectionName': 'Il programma di prova', 'episodeUrl': 'https://stream.test/ok1.mp3', 'releaseDate': '2026-11-30T08:00:00Z', 'trackTimeMillis': 3600000},
                                    {'wrapperType': 'podcastEpisode', 'kind': 'podcast-episode', 'trackId': 9002, 'trackName': 'Puntata senza audio', 'collectionId': 111,
                                     'collectionName': 'Il programma di prova', 'episodeUrl': 'https://stream.test/ko.mp3', 'releaseDate': '2026-11-20T08:00:00Z', 'trackTimeMillis': 1800000}]}
            return await route.fulfill(status=200, content_type='application/json',
                                       headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
        if u.netloc == 'stream.test':
            uid = u.path.strip('/').split('.')[0]
            self.stream_hits.append(uid)
            if uid in self.stream_hang:
                await asyncio.sleep(40); return await route.abort()
            if uid in self.stream_ok:
                return await route.fulfill(status=200, content_type='audio/mpeg', body=TONE,
                                           headers={'Access-Control-Allow-Origin': '*'})
            return await route.abort('connectionrefused')
        return await route.abort()

# ───────────────────────── infrastruttura dei test
TESTS = []
def test(fn): TESTS.append(fn); return fn

class Ctx:
    def __init__(self, browser, api): self.browser, self.api = browser, api

async def open_app(browser, api, width=400, height=820, prefs=None, android=True, storage=None, hash='esplora'):
    ua = ('Mozilla/5.0 (Linux; Android 14; SM-S926B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36'
          if android else None)
    ctx = await browser.new_context(ignore_https_errors=True, viewport={'width': width, 'height': height},
                                    user_agent=ua, service_workers='block')
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.route('**/*', api.route)
    init = {}
    if prefs is not None: init['etere.v1.prefs'] = json.dumps(prefs)
    for k, v in (storage or {}).items(): init[k] = json.dumps(v)
    if init:
        await page.add_init_script('for (const [k,v] of Object.entries(%s)) localStorage.setItem(k,v);' % json.dumps(init))
    await page.goto(BASE + 'index.html' + ('#' + hash if hash else ''))
    await page.wait_for_timeout(600)
    return ctx, page, errors

def ok(cond, msg):
    if not cond: raise AssertionError(msg)

# ───────────────────────── test
@test
async def avvio_senza_errori(b, api):
    ctx, pg, err = await open_app(b, api)
    n = await pg.locator('#list li').count()
    ok(n == 40, f'attese 40 radio in elenco, trovate {n}')
    ok('52.000' in await pg.locator('#count').inner_text(), 'contatore stazioni non mostrato')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def ricerca_allargata_al_mondo(b, api):
    api.search = lambda q: [] if q.get('countrycode') == 'PT' else ([st('rr', 'Radio Radicale')] if 'radicale' in q.get('name', '').lower() else STATIONS)
    ctx, pg, err = await open_app(b, api, prefs={'cc': 'PT', 'httpsOnly': True})
    await pg.fill('#q', 'radicale'); await pg.wait_for_timeout(1200)
    names = await pg.locator('#list .nm').all_inner_texts()
    ok(names == ['Radio Radicale'], f'risultati: {names}')
    ok('tutto il mondo' in await pg.locator('#toast').inner_text(), 'avviso di ricerca allargata assente')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def ultima_riga_sopra_il_player(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:19] if not q.get('offset') or q.get('offset') == '0' else []
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click(); await pg.wait_for_timeout(800)
    await pg.evaluate('window.scrollTo(0, document.body.scrollHeight)'); await pg.wait_for_timeout(400)
    r = await pg.evaluate("""(() => { const li=[...document.querySelectorAll('#list li')].pop().getBoundingClientRect();
        const p=document.getElementById('player').getBoundingClientRect(); return [li.bottom, p.top]; })()""")
    ok(r[0] <= r[1], f'ultima riga (bottom {r[0]}) coperta dal player (top {r[1]})')
    await ctx.close()

@test
async def larghezze_senza_scorrimento_orizzontale(b, api):
    for w in (320, 360, 768, 1280):
        ctx, pg, err = await open_app(b, api, width=w)
        for tab in ('home', 'explore', 'map', 'special', 'podcast', 'favs'):
            await pg.click(f'.tab[data-view="{tab}"]'); await pg.wait_for_timeout(200)
            over = await pg.evaluate('document.documentElement.scrollWidth - innerWidth')
            ok(over <= 0, f'{w}px, sezione {tab}: {over}px di scorrimento orizzontale')
        ok(not err, f'{w}px errori: {err}')
        await ctx.close()

@test
async def player_stazione_che_suona(b, api):
    api.search = lambda q: [GOOD, BAD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    rec = await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.recents')||'[]').map(s=>s.stationuuid)")
    ok(rec[:1] == ['ok1'], f'recenti: {rec}')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def player_stazione_muta_propone_lettore_esterno(b, api):
    api.search = lambda q: [BAD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_selector('#dlgHttp[open]', timeout=30000)
    href = await pg.locator('#httpVlc').get_attribute('href')
    ok(href.startswith('intent://stream.test/ko1.mp3#Intent;scheme=https;package=org.videolan.vlc'), f'link VLC: {href}')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def radio_solo_http_segnalata(b, api):
    api.search = lambda q: [HTTP_ONLY] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api, prefs={'httpsOnly': False})
    tech = (await pg.locator('#list .tech').first.inner_text()).replace('\n', ' ')
    ok(tech.startswith('HTTP'), f'etichetta: {tech}')
    await pg.locator('.st-main').first.click()
    await pg.wait_for_selector('#dlgHttp[open]', timeout=30000)
    ok('non protetto' in await pg.locator('#dlgHttpT').inner_text(), 'titolo finestra http errato')
    await ctx.close()

@test
async def mappa_mostra_la_radio(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click(); await pg.wait_for_timeout(500)
    await pg.click('#pWhere')
    await pg.wait_for_selector('#dlgPlayer[open]', timeout=5000)
    await pg.locator('#fpActions button', has_text='mappamondo').click(); await pg.wait_for_timeout(1100)
    info = await pg.locator('#mapInfo').inner_text()
    ok('Radio Che Suona' in info and 'Lombardia' in info, f'info mappa: {info}')
    await pg.screenshot(path=os.path.join(OUT, 'mappa.png'))
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def speciali_paese_e_concorrenza(b, api):
    ctx, pg, err = await open_app(b, api)
    await pg.click('.tab[data-view="special"]'); await pg.wait_for_timeout(300)
    await pg.select_option('#spCountry', 'IT')
    api.calls.clear(); api.peak = 0
    await pg.click('.cat[data-id="traffic"]'); await pg.wait_for_timeout(2500)
    sr = [q for h, p, q in api.calls if p.endswith('/stations/search')]
    ok(sr and all(q.get('countrycode') == 'IT' for q in sr), 'richieste Speciali senza paese IT')
    ok(api.peak <= 2, f'richieste in parallelo: {api.peak}')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def server_lento_non_blocca(b, api):
    # i primi due server non rispondono: la ricerca deve arrivare comunque in pochi secondi
    api.slow_hosts = {'de1.api.radio-browser.info', 'de2.api.radio-browser.info'}
    ctx, pg, err = await open_app(b, api)
    t0 = time.time()
    await pg.fill('#q', 'prova')
    await pg.wait_for_function("document.querySelectorAll('#list li').length > 0", timeout=9000)
    dt = time.time() - t0
    ok(dt < 6, f'risultati dopo {dt:.1f}s')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def ricerche_superate_scartate(b, api):
    api.search = lambda q: [st('x' + q.get('name', ''), 'Esito ' + q.get('name', ''))]
    ctx, pg, err = await open_app(b, api)
    for t in ('r', 'ra', 'rad', 'radi', 'radio'):
        await pg.fill('#q', t); await pg.wait_for_timeout(120)
    await pg.wait_for_timeout(1200)
    names = await pg.locator('#list .nm').all_inner_texts()
    ok(names == ['Esito radio'], f'elenco: {names}')
    n = sum(1 for h, p, q in api.calls if p.endswith('/stations/search') and q.get('name'))
    ok(n <= 2, f'{n} ricerche inviate per una digitazione veloce')
    await ctx.close()

@test
async def paesi_e_generi_in_cache(b, api):
    ctx, pg, err = await open_app(b, api)
    await pg.reload(); await pg.wait_for_timeout(600)
    n = sum(1 for h, p, q in api.calls if p.endswith('/countries'))
    ok(n == 1, f'elenco paesi scaricato {n} volte in due aperture')
    await ctx.close()

@test
async def ascolto_registrato_solo_se_suona(b, api):
    api.search = lambda q: [BAD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_selector('#dlgHttp[open]', timeout=30000)
    rec = await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.recents')||'[]').length")
    clicks = sum(1 for h, p, q in api.calls if '/url/' in p)
    ok(rec == 0, f'radio muta finita nei recenti ({rec})')
    ok(clicks == 0, f'ascolto segnalato all\'archivio per una radio muta ({clicks})')
    await ctx.close()

@test
async def riconnessione_dopo_interruzione(b, api):
    # il tono dura 4 s e poi lo stream "cade": il player deve ricollegarsi da solo
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('Riconnessione')", timeout=10000)
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=10000)
    hits = api.stream_hits.count('ok1')
    clicks = sum(1 for h, p, q in api.calls if '/url/' in p)
    ok(hits >= 2, f'stream richiesto {hits} volte')
    ok(clicks == 1, f'ascolto segnalato {clicks} volte (atteso 1)')
    ok(not await pg.locator('#dlgHttp[open]').count(), 'finestra lettore esterno aperta durante la riconnessione')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def offline_attende_e_riprende(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await ctx.set_offline(True); api.offline = True
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('Connessione assente')", timeout=12000)
    await pg.wait_for_timeout(1500)
    await ctx.set_offline(False); api.offline = False
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=10000)
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def pausa_e_ripresa_manuale(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await pg.click('#pToggle'); await pg.wait_for_timeout(1500)
    s = await pg.locator('#pStatus').inner_text()
    ok(s.startswith('In pausa'), f'dopo pausa: {s}')
    n = api.stream_hits.count('ok1')
    await pg.wait_for_timeout(2000)
    ok(api.stream_hits.count('ok1') == n, 'in pausa il player si è ricollegato da solo')
    await pg.click('#pToggle')
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def cambi_rapidi_un_solo_stream(b, api):
    # T06: cinque radio di fila in pochi istanti, deve restare solo l'ultima
    five = [st(f'r{i}', f'Rapida {i}') for i in range(5)]
    api.stream_ok = {'ok1', 'r0', 'r1', 'r2', 'r3', 'r4'}
    api.search = lambda q: five + [GOOD]
    ctx, pg, err = await open_app(b, api)
    for i in range(5):
        await pg.locator('#list .st-main', has_text=f'Rapida {i}').click(); await pg.wait_for_timeout(60)
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=10000)
    ok(await pg.locator('#pName').inner_text() == 'Rapida 4', 'non suona l\'ultima radio scelta')
    srcs = await pg.evaluate("[...document.querySelectorAll('audio')].length")
    ok(srcs == 0, f'elementi audio nella pagina: {srcs}')
    await pg.wait_for_timeout(1500)
    ok((await pg.locator('#pStatus').inner_text()).startswith('In onda'), 'stato sovrascritto da una radio precedente')
    ok(not await pg.locator('#dlgHttp[open]').count(), 'finestra di errore aperta da una radio abbandonata')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def collegamento_appeso_passa_oltre(b, api):
    # T07: un indirizzo che non risponde mai non lascia il player in «Sintonia» per sempre
    hang = st('hang', 'Radio Appesa', url='https://stream.test/hang.mp3', alts=None)
    api.stream_hang = {'hang'}
    api.search = lambda q: [hang] + STATIONS[:3]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('#list .st-main', has_text='Radio Appesa').click()
    await pg.wait_for_timeout(2000)
    ok('Sintonia' in await pg.locator('#pStatus').inner_text(), 'stato iniziale inatteso')
    await pg.wait_for_function("!document.getElementById('pStatus').textContent.includes('Sintonia')", timeout=20000)
    s = await pg.locator('#pStatus').inner_text()
    ok('non' in s.lower() or 'tocca' in s.lower(), f'dopo il tempo massimo: {s}')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def stop_durante_il_caricamento(b, api):
    hang = st('hang', 'Radio Appesa', url='https://stream.test/hang.mp3')
    api.stream_hang = {'hang'}
    api.search = lambda q: [hang] + STATIONS[:3]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('#list .st-main', has_text='Radio Appesa').click(); await pg.wait_for_timeout(800)
    await pg.click('#pToggle'); await pg.wait_for_timeout(300)
    ok((await pg.locator('#pStatus').inner_text()).startswith('In pausa'), 'stop durante la sintonia non rispettato')
    await pg.wait_for_timeout(13000)
    s = await pg.locator('#pStatus').inner_text()
    ok(s.startswith('In pausa') and not await pg.locator('#dlgHttp[open]').count(), f'dopo lo stop qualcosa è ripartito: {s}')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def dati_locali_rovinati_non_bloccano(b, api):
    # P0-03: JSON illeggibile e tipi sbagliati
    ctx = await b.new_context(ignore_https_errors=True, viewport={'width': 400, 'height': 820}, service_workers='block')
    pg = await ctx.new_page(); err = []
    pg.on('pageerror', lambda e: err.append(str(e)))
    await pg.route('**/*', api.route)
    await pg.add_init_script("""if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1);
      localStorage.setItem('etere.v1.favs', '[{"stationuuid":"ok1","name":"Radio Che Suona"'); localStorage.setItem('etere.v1.recents', '42');
      localStorage.setItem('etere.v1.prefs', '"testo"'); localStorage.setItem('etere.v1.folders', '{"a":1}'); localStorage.setItem('etere.v1.podPos', '[1,2]');
      localStorage.setItem('etere.v1.banks', '"x"'); localStorage.setItem('etere.v1.last', '7'); }""")
    await pg.goto(BASE + 'index.html#preferiti'); await pg.wait_for_timeout(1000)
    ok(not err, f'errori js con dati rovinati: {err}')
    ok(await pg.locator('.tab[data-view="favs"][aria-current]').count() == 1, 'app non utilizzabile')
    saved = await pg.evaluate("localStorage.getItem('etere.v1.favs.illeggibile')")
    ok(saved and saved.startswith('[{'), f'testo originale dei preferiti non conservato: {saved}')
    await ctx.close()

@test
async def una_sola_scheda_suona(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:3]
    ctx, a, err = await open_app(b, api)
    b2 = await ctx.new_page(); err2 = []
    b2.on('pageerror', lambda e: err2.append(str(e)))
    await b2.route('**/*', api.route); await b2.goto(BASE + 'index.html#esplora'); await b2.wait_for_timeout(800)
    await a.locator('.st-main').first.click()
    await a.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await b2.locator('.st-main').first.click()
    await b2.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await a.wait_for_timeout(500)
    s = await a.locator('#pStatus').inner_text()
    ok('altra scheda' in s, f'la prima scheda suona ancora: {s}')
    ok(not err and not err2, f'errori js: {err} {err2}')
    await ctx.close()

@test
async def timer_scaduto_in_background(b, api):
    # P1-06: con i timer rallentati, al ritorno in primo piano la scadenza assoluta ferma la radio
    api.search = lambda q: [GOOD] + STATIONS[:3]
    ctx, pg, err = await open_app(b, api, width=480)
    await pg.clock.install()
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await pg.click('#pSleep'); await pg.locator('#sleepOpts button').first.click()
    await pg.wait_for_timeout(300)
    if await pg.locator('#dlgSleep[open]').count(): await pg.click('#dlgSleepClose')
    await pg.clock.fast_forward('02:00:00')
    await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(300)
    s = await pg.locator('#pStatus').inner_text()
    ok(s.startswith('In pausa'), f'radio non fermata dopo la scadenza: {s}')
    await ctx.close()

@test
async def comandi_player_a_320px(b, api):
    # P1-05: precedente, play/pausa e successiva sempre raggiungibili
    api.search = lambda q: [GOOD] + STATIONS[:3]
    for w in (320, 360, 375, 390, 412, 480):
        ctx, pg, err = await open_app(b, api, width=w)
        await pg.locator('.st-main').first.click(); await pg.wait_for_timeout(300)
        for sel in ('#pPrev', '#pToggle', '#pNext'):
            box = await pg.locator(sel).bounding_box()
            ok(box and box['width'] >= 40 and box['x'] + box['width'] <= w, f'{w}px: {sel} non raggiungibile ({box})')
        over = await pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        ok(over <= 0, f'{w}px: scorrimento orizzontale {over}px')
        await ctx.close()

@test
async def accessibilita_axe(b, api):
    # P1-04: audit automatico (axe-core, regole WCAG 2.2 A/AA) su sezioni e finestre, tema chiaro e scuro
    axe = open(os.path.join(ROOT, 'tests', 'vendor', 'axe.min.js')).read()
    api.search = lambda q: [GOOD] + STATIONS[:3]
    found = []
    for theme in ('light', 'dark', 'night'):
        ctx, pg, err = await open_app(b, api, hash='home', prefs={'theme': theme}, storage={'etere.v1.recents': [GOOD], 'etere.v1.favs': [GOOD]})
        await pg.locator('.st-main').first.click(); await pg.wait_for_timeout(600)
        async def run(where):
            await pg.add_script_tag(content=axe)
            r = await pg.evaluate("axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}).then(r => r.violations.map(v => v.id + ' (' + v.nodes.length + '): ' + v.nodes[0].target.join(' ')))")
            found.extend(f'{theme} {where}: {x}' for x in r)
        for v in ('home', 'esplora', 'mappa', 'sala-radio', 'podcast', 'preferiti', 'recenti'):
            await pg.evaluate(f"location.hash='#{v}'"); await pg.wait_for_timeout(400); await run(v)
        await pg.click('#pWhere'); await pg.wait_for_selector('#dlgPlayer[open]'); await run('player grande'); await pg.click('#fpClose'); await pg.wait_for_timeout(300)
        await pg.locator('#list .st-info').first.click(); await pg.wait_for_selector('#dlgStation[open]'); await run('scheda')
        await pg.go_back(); await pg.wait_for_timeout(300)
        await pg.evaluate("location.hash='#home'"); await pg.wait_for_timeout(300)
        await pg.locator('.home-grid button', has_text='Scoperta').click(); await pg.wait_for_selector('#dlgDx[open]'); await run('scoperta')
        await ctx.close()
    ok(not found, 'violazioni: ' + ' | '.join(found[:8]))

@test
async def podcast_dalle_radio_che_non_partono(b, api):
    api.search = lambda q: [HTTP_ONLY, BAD] + STATIONS[:2]
    ctx, pg, err = await open_app(b, api)
    ok(await pg.locator('#list .st[data-id="h1"] .pod-link').count() == 1, 'manca «Podcast» sulla radio solo http')
    ok(await pg.locator('#list .st[data-id="s0"] .pod-link').count() == 0, '«Podcast» su una radio normale')
    # radio muta: dopo il fallimento la finestra e la riga offrono i podcast
    await pg.locator('#list .st-main', has_text='Radio Muta').click()
    await pg.wait_for_selector('#dlgHttp[open]', timeout=30000)
    ok(await pg.locator('#list .st[data-id="ko1"] .pod-link').count() == 1, 'manca «Podcast» sulla riga della radio fallita')
    ok(await pg.locator('#list .st[data-id="ko1"] .tech.ext').count() == 1, 'manca il segno «↗ VLC» sulla radio fallita')
    ok('ko1' in (await pg.evaluate("localStorage.getItem('etere.v1.noPlay')") or ''), 'segno non ricordato')
    ok(await pg.locator('#list .st[data-id="h1"] .tech.ext').count() == 0, 'segno «↗ VLC» su una radio solo http mai provata')
    ok(await pg.locator('#list .st[data-id="s0"] .tech.ext').count() == 0, 'segno su una radio normale')
    await pg.click('#httpPods')
    await pg.wait_for_selector('#podView .st-main', timeout=8000)
    ok(pg.url.endswith('#podcast') and await pg.input_value('#podQ') == 'Radio Muta', f'ricerca podcast non avviata: {pg.url}')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def consumo_dati_e_tetto_bitrate(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:3]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('#list .st-info').first.click(); await pg.wait_for_selector('#dlgStation[open]')
    ok('≈ 58 MB/ora' in await pg.locator('#stTech').inner_text(), 'stima MB/ora assente o errata (128 kbps → 58)')
    await pg.go_back(); await pg.wait_for_timeout(300)
    await pg.click('#btnInfo'); await pg.select_option('#optKbps', '64'); await pg.wait_for_timeout(600)
    ok(any(c[2].get('bitrateMax') == '64' for c in api.calls), 'tetto di bitrate non applicato alla ricerca')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def scoperta_dx_non_ripete(b, api):
    pool = [st(f'dx{i}', f'Lontana {i}', countrycode='PT', country='Portugal') for i in range(3)]
    api.search = lambda q: pool if q.get('order') == 'random' else STATIONS[:3]
    api.stream_ok = {'ok1', 'dx0', 'dx1', 'dx2'}
    ctx, pg, err = await open_app(b, api, hash='home')
    await pg.locator('.home-grid button', has_text='Scoperta').click(); await pg.wait_for_selector('#dlgDx[open]')
    await pg.check('#dxScope input[value="continent"]'); await pg.select_option('#dxValue', 'EU')
    names = []
    for _ in range(3):
        await pg.click('#dxGo'); await pg.wait_for_timeout(700)
        names.append(await pg.locator('#dxResult b').inner_text())
    ok(len(set(names)) == 3, f'scoperte ripetute: {names}')
    q = [c[2] for c in api.calls if c[2].get('order') == 'random']
    ok(q and all(x.get('countrycode') in 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK'.split() for x in q), f'paese fuori dal continente: {[x.get("countrycode") for x in q]}')
    await pg.click('#dxGo'); await pg.wait_for_timeout(700)
    ok(await pg.locator('#dxResult b').inner_text() == names[-1], 'esaurite le nuove, non deve riproporre una vecchia')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def statistiche_locali(b, api):
    stats = {'since': 1764900000000, 'st': {'ok1': {'n': 'Radio Che Suona', 'cc': 'IT', 's': 5400}, 's1': {'n': 'Radio Prova 1', 'cc': 'PT', 's': 600}}, 'cc': {'IT': 5400, 'PT': 600}}
    ctx, pg, err = await open_app(b, api, hash='recenti', storage={'etere.v1.stats': stats})
    t = await pg.locator('#statsBox').inner_text()
    ok('1 h 40 min' in t and '2 paesi' in t and 'Radio Che Suona' in t, f'statistiche: {t[:200]}')
    await pg.locator('#statsBox button', has_text='Cancella').click(); await pg.click('#askYes'); await pg.wait_for_timeout(300)
    ok('compariranno' in await pg.locator('#statsBox').inner_text(), 'statistiche non cancellate')
    ok(not err, f'errori js: {err}')
    await ctx.close()

async def import_file(pg, content, name='prova.json'):
    path = os.path.join(OUT, name)
    with open(path, 'w' if isinstance(content, str) else 'wb') as f: f.write(content)
    await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(200)
    await pg.set_input_files('#fileImport', path); await pg.wait_for_timeout(500)

@test
async def import_con_anteprima(b, api):
    ctx, pg, err = await open_app(b, api, storage={'etere.v1.favs': [STATIONS[0]]})
    data = {'app': 'etere', 'version': 1, 'stations': [STATIONS[0], STATIONS[1], STATIONS[2], {'name': 'senza id'}, 'testo']}
    await import_file(pg, json.dumps(data))
    ok(await pg.locator('#dlgImport[open]').count() == 1, 'anteprima non mostrata')
    summ = await pg.locator('#impSummary').inner_text()
    items = ' | '.join(await pg.locator('#impList li').all_inner_texts())
    ok('aggiunte 2 radio' in summ, f'riepilogo: {summ}')
    ok('1 già presenti' in items and '2 non valide' in items, f'dettaglio: {items}')
    favs_before = await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.favs')).length")
    ok(favs_before == 1, 'i preferiti sono cambiati prima della conferma')
    await pg.click('#impOk'); await pg.wait_for_timeout(300)
    n = await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.favs')).length")
    ok(n == 3, f'preferiti dopo import: {n}')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def import_rifiuta_file_non_validi(b, api):
    ctx, pg, err = await open_app(b, api)
    cases = [('x' * (2 * 1024 * 1024 + 10), 'troppo grande'),
             ('non è json', 'JSON'),
             (json.dumps({'app': 'etere', 'version': 9, 'stations': []}), 'più recente'),
             (json.dumps({'app': 'altra', 'stations': []}), 'non è un export'),
             (json.dumps([{}] * 5001), 'massimo')]
    for i, (content, expect) in enumerate(cases):
        await import_file(pg, content, f'bad{i}.json')
        t = await pg.locator('#toast').inner_text()
        ok(expect in t, f'caso {i}: avviso «{t}» (atteso «{expect}»)')
        ok(await pg.locator('#dlgImport[open]').count() == 0, f'caso {i}: anteprima aperta per un file non valido')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def offline_avviso_e_ultimi_risultati(b, api):
    ctx, pg, err = await open_app(b, api)
    await ctx.set_offline(True); api.offline = True; await pg.wait_for_timeout(300)
    ok(not await pg.locator('#netbar').is_hidden(), 'avviso offline non mostrato')
    # (la riapertura offline vera richiede il service worker, che nei test è disattivato)
    await pg.fill('#q', 'jazz'); await pg.wait_for_timeout(2500)
    n = await pg.locator('#list li').count()
    state = await pg.locator('#state').inner_text()
    ok(n == 40 and 'ultimi risultati' in state, f'offline: {n} righe, stato «{state}»')
    await ctx.set_offline(False); api.offline = False; await pg.wait_for_timeout(500)
    ok(await pg.locator('#netbar').is_hidden(), 'avviso offline rimasto dopo il ritorno della rete')
    await ctx.close()

@test
async def service_worker_cache_isolate_e_avvio_offline(b, api):
    ctx = await b.new_context(service_workers='allow')
    pg = await ctx.new_page(); err = []
    pg.on('pageerror', lambda e: err.append(str(e)))
    await pg.goto(PLAIN + 'tests/fixtures/vuota.html')
    others = ['intervia-3.1.0', 'concerti-v1', 'paroliere-v5', 'webradio-0.9']
    await pg.evaluate('(n) => Promise.all(n.map(k => caches.open(k)))', others)
    await pg.evaluate("navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready)")
    await pg.wait_for_timeout(1500)
    keys = await pg.evaluate('caches.keys()')
    ok(all(k in keys for k in others[:3]), f'cache di altre app cancellate: {keys}')
    ok('webradio-0.9' not in keys, f'vecchia cache di WebRadio non rimossa: {keys}')
    # avvio senza rete: la pagina arriva dalla cache del service worker
    await pg.route('**/*', api.route)
    await pg.goto(PLAIN + 'index.html'); await pg.wait_for_timeout(800)
    await ctx.set_offline(True); api.offline = True
    await pg.reload(); await pg.wait_for_timeout(1500)
    ok(await pg.locator('#netbar').count() == 1, 'app non caricata offline')
    ok(not await pg.locator('#netbar').is_hidden(), 'avviso offline non mostrato all\'avvio senza rete')
    # T18: senza rete una richiesta di immagine/script non riceve la pagina HTML
    r = await pg.evaluate("fetch('/icons/non-esiste.png').then(r => r.headers.get('content-type') || 'vuoto', e => 'errore')")
    ok(r == 'errore', f'senza rete un\'immagine mancante riceve: {r}')
    await ctx.set_offline(False); api.offline = False
    # T18: una risposta 404 non entra in cache
    st404 = await pg.evaluate("fetch('/non-esiste.js').then(r => r.status)")
    cached = await pg.evaluate("caches.open('webradio-' + (location.hostname, '')).then(() => caches.keys()).then(ks => Promise.all(ks.filter(k => k.startsWith('webradio-')).map(k => caches.open(k).then(c => c.match('/non-esiste.js'))))).then(a => a.some(Boolean))")
    ok(st404 == 404 and not cached, f'risposta 404 finita in cache (stato {st404}, in cache {cached})')
    # T20: le cache delle altre app sono ancora intatte dopo l'uso
    keys = await pg.evaluate('caches.keys()')
    ok(all(k in keys for k in others[:3]), f'cache di altre app cancellate dopo l\'uso: {keys}')
    await ctx.close()

@test
async def tema_e_tasto_indietro(b, api):
    ctx, pg, err = await open_app(b, api, hash=None)
    ok(pg.url.endswith('#home'), f'indirizzo iniziale: {pg.url}')
    await pg.click('.tab[data-view="map"]'); await pg.wait_for_timeout(300)
    await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(300)
    ok(pg.url.endswith('#preferiti'), f'indirizzo: {pg.url}')
    await pg.click('#btnInfo'); await pg.wait_for_timeout(200)
    await pg.go_back(); await pg.wait_for_timeout(300)
    ok(await pg.locator('dialog[open]').count() == 0, 'Indietro non ha chiuso la finestra')
    ok(await pg.evaluate("document.querySelector('.tab[aria-current]').dataset.view") == 'favs', 'Indietro ha cambiato sezione invece di chiudere la finestra')
    await pg.go_back(); await pg.wait_for_timeout(300)
    ok(await pg.evaluate("document.querySelector('.tab[aria-current]').dataset.view") == 'map', 'Indietro non è tornato alla mappa')
    # chiusura con il pulsante: la cronologia non deve restare sporca
    await pg.click('#btnInfo'); await pg.wait_for_timeout(200); await pg.click('#dlgInfoClose'); await pg.wait_for_timeout(300)
    await pg.go_back(); await pg.wait_for_timeout(300)
    ok(await pg.evaluate("document.querySelector('.tab[aria-current]').dataset.view") == 'home', 'dopo Chiudi + Indietro non si è tornati alla Home')
    # tema notte, mantenuto alla riapertura
    await pg.click('#btnInfo'); await pg.check('#themeSeg input[value="night"]'); await pg.wait_for_timeout(200)
    ok(await pg.evaluate("document.documentElement.dataset.theme") == 'night', 'tema notte non applicato')
    await pg.click('#dlgInfoClose'); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash = 'mappa'"); await pg.reload(); await pg.wait_for_timeout(700)
    ok(await pg.evaluate("document.documentElement.dataset.theme") == 'night', 'tema non mantenuto')
    ok(await pg.evaluate("document.querySelector('.tab[aria-current]').dataset.view") == 'map', 'link #mappa non apre la mappa')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def scheda_stazione_e_link_diretto(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE.rstrip('/'))
    await pg.locator('.st-info').first.click(); await pg.wait_for_timeout(300)
    ok(await pg.locator('#dlgStation[open]').count() == 1, 'scheda non aperta')
    ok('Lombardia' in await pg.locator('#stPlace').inner_text(), 'luogo mancante nella scheda')
    await pg.screenshot(path=os.path.join(OUT, 'scheda.png'))
    await pg.click('#stShare'); await pg.wait_for_timeout(300)
    link = await pg.evaluate('navigator.clipboard.readText()')
    ok(link.endswith('#radio-ok1') or '#radio-' in link, f'link condiviso: {link}')
    await pg.click('#stFav'); await pg.wait_for_timeout(200)
    ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.favs')||'[]').length") == 1, 'preferito non aggiunto dalla scheda')
    await pg.click('#stClose')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def link_diretto_apre_la_scheda(b, api):
    uid = '12345678-1234-1234-1234-123456789abc'
    STATIONS.append(st(uid, 'Radio Dal Link'))
    try:
        ctx = await b.new_context(ignore_https_errors=True, service_workers='block')
        pg = await ctx.new_page(); err = []
        pg.on('pageerror', lambda e: err.append(str(e)))
        await pg.route('**/*', api.route)
        await pg.goto(BASE + 'index.html#radio-' + uid); await pg.wait_for_timeout(1200)
        ok(await pg.locator('#dlgStation[open]').count() == 1, 'scheda non aperta dal link')
        ok(await pg.locator('#stName').inner_text() == 'Radio Dal Link', 'radio sbagliata')
        ok(pg.url.endswith('#home'), f'indirizzo dopo apertura: {pg.url}')
        ok(not err, f'errori JavaScript: {err}')
        await ctx.close()
    finally:
        STATIONS.pop()

@test
async def memorie_e_cartelle(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(200)
    await pg.locator('.slot').first.click(); await pg.wait_for_timeout(200)
    banks = await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.banks'))")
    ok(banks['A'][0]['stationuuid'] == 'ok1', f'memoria A1: {banks["A"][0]}')
    # nuova cartella
    await pg.click('#favTop .folders .chip:last-child'); await pg.fill('#askIn', 'Notizie'); await pg.click('#askYes'); await pg.wait_for_timeout(200)
    ok('Notizie' in ' '.join(await pg.locator('#favTop .chip').all_inner_texts()), 'cartella non creata')
    # dalla scheda: aggiungi alla cartella (la aggiunge anche ai preferiti)
    await pg.click('.tab[data-view="explore"]'); await pg.wait_for_timeout(300)
    await pg.locator('.st-info').first.click(); await pg.wait_for_timeout(200)
    await pg.click('#stExtra .chip:has-text("Notizie")'); await pg.wait_for_timeout(200)
    await pg.click('#stClose'); await pg.wait_for_timeout(200)
    await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(300)
    names = await pg.locator('#list .nm').all_inner_texts()
    ok(names == ['Radio Che Suona'], f'cartella Notizie: {names}')
    # memoria: dopo riapertura c'è ancora e suona
    await pg.reload(); await pg.wait_for_timeout(600)
    await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(200)
    await pg.click('#favTop .bank-tabs button:has-text("A")')
    await pg.locator('.slot').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def stream_personale_e_playlist(b, api):
    ctx, pg, err = await open_app(b, api)
    await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(200)
    await pg.click('#btnAddStream')
    await pg.fill('#cuName', 'La mia radio'); await pg.fill('#cuUrl', 'https://stream.test/ok1.mp3')
    await pg.click('#cuTest')
    await pg.wait_for_function("document.getElementById('cuMsg').textContent.includes('Funziona')", timeout=8000)
    await pg.click('#cuSave'); await pg.wait_for_timeout(300)
    names = await pg.locator('#list .nm').all_inner_texts()
    ok(names == ['La mia radio'], f'preferiti: {names}')
    ok((await pg.locator('#list .tech').first.inner_text()).startswith('MIO'), 'etichetta MIO assente')
    await pg.locator('.st-main').first.click()
    await pg.wait_for_function("document.getElementById('pStatus').textContent.startsWith('In onda')", timeout=8000)
    ok(not any('/url/' in p for h, p, q in api.calls), 'stream personale segnalato all\'archivio')
    # playlist M3U
    m3u = '#EXTM3U\n#EXTINF:-1,Radio Uno\nhttps://a.test/1.mp3\n#EXTINF:-1,Radio Due\nhttps://a.test/2.aac\nnon-un-url\n'
    await import_file(pg, m3u, 'lista.m3u')
    summ = await pg.locator('#impSummary').inner_text()
    ok('aggiunte 2 radio' in summ, f'playlist: {summ}')
    await pg.click('#impOk'); await pg.wait_for_timeout(300)
    ok(await pg.locator('#list li').count() == 3, 'radio della playlist non aggiunte')
    # flusso HLS scambiato per playlist
    await import_file(pg, '#EXTM3U\n#EXT-X-TARGETDURATION:10\nseg1.ts\n', 'flusso.m3u8')
    ok('HLS' in await pg.locator('#toast').inner_text(), 'flusso HLS non riconosciuto')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def filtri_lingua_e_regione(b, api):
    ctx, pg, err = await open_app(b, api)
    langs = await pg.locator('#lang option').all_inner_texts()
    ok(langs[:2] == ['Tutte le lingue', 'Italiano (900)'] and 'Friulano (12)' in langs, f'lingue: {langs}')
    ok(await pg.locator('#region').is_disabled(), 'regione attiva senza paese')
    await pg.select_option('#country', 'IT'); await pg.wait_for_timeout(600)
    regs = await pg.locator('#region option').all_inner_texts()
    ok(regs == ['Tutte le regioni', 'Lazio (90)', 'Lombardia (120)'], f'regioni: {regs}')
    api.calls.clear()
    await pg.select_option('#region', 'Lombardia'); await pg.wait_for_timeout(500)
    await pg.select_option('#lang', 'italian'); await pg.wait_for_timeout(500)
    q = [q for h, p, q in api.calls if p.endswith('/stations/search')][-1]
    ok(q.get('countrycode') == 'IT' and q.get('state') == 'Lombardia' and q.get('language') == 'italian', f'parametri: {q}')
    await pg.select_option('#country', 'PT'); await pg.wait_for_timeout(500)
    q = [q for h, p, q in api.calls if p.endswith('/stations/search')][-1]
    ok('state' not in q, f'regione rimasta dopo il cambio di paese: {q}')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def backup_completo_e_link_preferiti(b, api):
    favs = [STATIONS[0], STATIONS[1]]
    uid = '12345678-1234-1234-1234-123456789abc'
    STATIONS.append(st(uid, 'Radio Dal Link'))
    try:
        ctx, pg, err = await open_app(b, api, storage={'etere.v1.favs': favs,
            'etere.v1.folders': [{'id': 'f1', 'name': 'Notizie', 'ids': ['s0']}],
            'etere.v1.banks': {'A': [STATIONS[1], None, None, None, None, None]}})
        await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl:
            await pg.click('#btnExport')
        path = await (await dl.value).path()
        data = json.load(open(path))
        ok(data['version'] == 2 and len(data['stations']) == 2 and data['folders'][0]['name'] == 'Notizie' and data['banks']['A'][0]['stationuuid'] == 's1', 'contenuto del backup errato')
        await ctx.close()
        # ripristino su un dispositivo vuoto
        ctx, pg, err = await open_app(b, api)
        await import_file(pg, json.dumps(data), 'backup.json')
        items = ' | '.join(await pg.locator('#impList li').all_inner_texts())
        ok('1 cartelle' in items and '1 memorie' in items, f'anteprima backup: {items}')
        await pg.click('#impOk'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.folders'))[0].name") == 'Notizie', 'cartella non ripristinata')
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.banks')).A[0].stationuuid") == 's1', 'memoria non ripristinata')
        await ctx.close()
        # link condiviso: genera e riapre
        ctx, pg, err = await open_app(b, api, storage={'etere.v1.favs': [STATIONS[-1]]})
        await pg.click('.tab[data-view="favs"]'); await pg.wait_for_timeout(200)
        await pg.click('#btnShareList'); await pg.wait_for_timeout(300)
        link = await pg.locator('#shLink').inner_text()
        ok('#importa=' in link and await pg.locator('#shQr svg').count() == 1, f'link o QR mancanti: {link}')
        await ctx.close()
        ctx = await b.new_context(ignore_https_errors=True, service_workers='block')
        pg = await ctx.new_page(); err = []
        pg.on('pageerror', lambda e: err.append(str(e)))
        await pg.route('**/*', api.route)
        await pg.goto(BASE + 'index.html' + link[link.index('#'):]); await pg.wait_for_timeout(1500)
        summ = await pg.locator('#impSummary').inner_text()
        ok('aggiunte 1 radio' in summ, f'anteprima dal link: {summ}')
        await pg.click('#impOk'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#list .nm').all_inner_texts() == ['Radio Dal Link'], 'radio del link non importata')
        ok(not err, f'errori JavaScript: {err}')
        await ctx.close()
    finally:
        STATIONS.pop()

@test
async def doppioni_uniti(b, api):
    dup = [st('d1', 'Radio Italia Anni 60', clickcount=50, url='https://a.test/r60.mp3'),
           st('d2', 'Radio Italia anni 60', clickcount=20, url='https://b.test/stream'),
           st('d3', 'RADIO ITALIA ANNI 60!', clickcount=5, url='https://c.test/x'),
           st('d4', 'Radio Italia Anni 60 - Lazio', clickcount=4, url='https://d.test/lazio'),
           st('d5', 'Altro nome', clickcount=3, url='https://a.test/r60.mp3')]
    api.search = lambda q: dup
    ctx, pg, err = await open_app(b, api)
    names = await pg.locator('#list .nm').all_inner_texts()
    ok(names == ['Radio Italia Anni 60', 'Radio Italia Anni 60 - Lazio'], f'elenco: {names}')
    sub = await pg.locator('#list .sub').first.inner_text()
    ok('4 flussi' in sub, f'riga: {sub}')
    alts = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('etere.v1.favs')||'[]'); return s; })()")
    await pg.locator('.fav').first.click()
    saved = await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.favs'))[0].alts")
    ok(saved == ['https://b.test/stream', 'https://c.test/x'], f'flussi di riserva salvati: {saved}')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def filtro_vuoto_per_https_spiegato(b, api):
    def search(q):
        if q.get('language') == 'amharic':
            return [] if q.get('is_https') == 'true' else [st('am1', 'Radio Addis', url='http://plain.test/am1', url_resolved='http://plain.test/am1')]
        return STATIONS
    api.search = search
    ctx, pg, err = await open_app(b, api, prefs={'httpsOnly': True, 'lang': 'amharic'})
    await pg.wait_for_timeout(800)
    st_txt = await pg.locator('#state').inner_text()
    ok('solo in http' in st_txt, f'messaggio: {st_txt}')
    q = [q for h, p, q in api.calls if p.endswith('/stations/search')][0]
    ok(q.get('language') == 'amharic' and 'languageExact' not in q, f'parametri lingua: {q}')
    await pg.click('#state button'); await pg.wait_for_timeout(800)
    ok(await pg.locator('#list .nm').all_inner_texts() == ['Radio Addis'], 'radio http non mostrate dopo il pulsante')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def filtri_nascosti_mostrati_e_azzerabili(b, api):
    api.search = lambda q: [] if q.get('tag') else STATIONS
    ctx, pg, err = await open_app(b, api, prefs={'cc': 'IT', 'tag': 'kids', 'httpsOnly': False})
    txt = await pg.locator('#state').inner_text()
    ok('genere bambini' in txt and 'Italia' in txt, f'messaggio: {txt}')
    vis = await pg.evaluate("""(() => { const c = document.querySelector('#chips .chip[aria-pressed="true"]'), r = c.getBoundingClientRect(), p = c.parentElement.getBoundingClientRect();
        return c.dataset.tag === 'kids' && r.left >= p.left - 1 && r.right <= p.right + 1; })()""")
    ok(vis, 'genere scelto non visibile nella fila')
    await pg.click('#state button'); await pg.wait_for_timeout(700)
    ok(await pg.locator('#list li').count() == 40, 'radio non mostrate dopo aver tolto i filtri')
    ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.prefs')).cc") == 'IT', 'il paese non doveva cambiare')
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def condividi_app_da_info(b, api):
    ctx, pg, err = await open_app(b, api)
    await ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE.rstrip('/'))
    await pg.click('#btnInfo'); await pg.wait_for_timeout(200)
    link = await pg.locator('#appLink').inner_text()
    ok(link == 'https://andreaglightburn.github.io/WebRadio/', f'link app: {link}')
    ok(await pg.locator('#appQr svg').count() == 1, 'QR dell\'app mancante')
    await pg.click('#appCopy'); await pg.wait_for_timeout(200)
    ok(await pg.evaluate('navigator.clipboard.readText()') == link, 'link non copiato')
    await pg.screenshot(path=os.path.join(OUT, 'info.png'))
    ok(not err, f'errori JavaScript: {err}')
    await ctx.close()

@test
async def home_scorciatoie_ricerca_e_suggerite(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:5]
    ctx, pg, err = await open_app(b, api, hash='home', storage={'etere.v1.recents': [GOOD]})
    ok(await pg.locator('.home-grid button').count() == 6, 'scorciatoie mancanti')
    await pg.wait_for_selector('#homeView .home-sec h2:has-text("Suggerite")', timeout=8000)
    txt = await pg.locator('#homeView').inner_text()
    ok('ULTIME ASCOLTATE' in txt.upper(), f'ultime ascoltate assenti: {txt[:200]} {err}')
    # la ricerca porta in Radio con il testo
    await pg.fill('#homeQ', 'jazz'); await pg.press('#homeQ', 'Enter'); await pg.wait_for_timeout(600)
    ok(pg.url.endswith('#esplora'), f'ricerca non porta a Radio: {pg.url}')
    ok(await pg.input_value('#q') == 'jazz', 'testo della ricerca perso')
    ok(any(c[2].get('name') == 'jazz' for c in api.calls), 'ricerca non inviata')
    # Cronologia: la sezione Recenti accende la scheda Home
    await pg.click('.tab[data-view="home"]'); await pg.wait_for_timeout(200)
    await pg.locator('.home-grid button', has_text='Cronologia').click(); await pg.wait_for_timeout(200)
    ok(pg.url.endswith('#recenti'), 'Cronologia non apre i recenti')
    ok(await pg.evaluate("document.querySelector('.tab[aria-current]').dataset.view") == 'home', 'scheda attiva errata in Cronologia')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def sala_radio_fonti_per_categoria(b, api):
    ctx, pg, err = await open_app(b, api, hash='speciali')
    ok(pg.url.endswith('#sala-radio') or pg.url.endswith('#speciali'), f'vecchio indirizzo non accettato: {pg.url}')
    ok(await pg.locator('#cats .cat').count() == 8, 'servono 8 categorie')
    await pg.locator('#cats .cat', has_text='Ricevitori SDR').click(); await pg.wait_for_timeout(500)
    links = await pg.locator('#extLinks a').all_inner_texts()
    ok(len(links) == 3 and all('Ricevitore interattivo' in t for t in links), f'fonti SDR: {links}')
    targets = [await a.get_attribute('target') for a in await pg.locator('#extLinks a').all()]
    ok(all(t == '_blank' for t in targets), 'fonte esterna non apre il sito')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def mappa_tastiera_paese_genere_elenco(b, api):
    near = [st(f'g{i}', f'Radio Vicina {i}', geo_lat=45.4 + i * 0.01, geo_long=9.1 + i * 0.01, tags='jazz' if i % 2 else 'pop') for i in range(6)]
    api.search = lambda q: near if q.get('geo_lat') else STATIONS
    ctx, pg, err = await open_app(b, api, hash='mappa')
    # cerca paese
    await pg.fill('#mapFind', 'Italia'); await pg.press('#mapFind', 'Enter'); await pg.wait_for_timeout(1300)
    ok(any(c[2].get('geo_lat') for c in api.calls), 'cerca paese non avvia la ricerca sulla mappa')
    ok('Italia' in await pg.locator('#mapInfo').inner_text(), 'paese non indicato')
    ok(await pg.locator('#list .st').count() == 6, 'radio della zona non elencate')
    # raggruppamento: a zoom basso le 6 radio vicine sono un unico gruppo
    n = await pg.evaluate("etereMap.state(1).clusters")
    ok(n == 1, f'gruppi attesi 1, trovati {n}')
    # filtro genere
    await pg.select_option('#mapGenre', 'jazz'); await pg.wait_for_timeout(200)
    ok(await pg.locator('#list .st').count() == 3, 'filtro genere sulla mappa non applicato')
    # tastiera
    before = await pg.evaluate('etereMap.state().rot')
    await pg.focus('#globe'); await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(100)
    ok((await pg.evaluate('etereMap.state().rot'))[0] != before[0], 'freccia non ruota il globo')
    calls = len(api.calls); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    ok(len(api.calls) > calls, 'Invio non cerca al centro')
    # solo elenco
    await pg.click('#mapList'); await pg.wait_for_timeout(100)
    ok(await pg.locator('.globe-box').is_hidden(), 'globo non nascosto in modalità elenco')
    ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.prefs')).mapList") is True, 'modalità elenco non ricordata')
    ok(not await pg.locator('#mapNear2').is_hidden(), 'manca «Vicino a me» in modalità elenco')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def layout_largo_mappa_affiancata(b, api):
    ctx, pg, err = await open_app(b, api, width=1280, height=800, hash='mappa')
    g = await pg.locator('.globe-box').bounding_box(); l = await pg.locator('.view-head').bounding_box()
    ok(l['x'] > g['x'] + g['width'] - 5, f'mappa ed elenco non affiancati: {g} {l}')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def radio_da_tavolo(b, api):
    banks = {'A': [GOOD, None, None, None, None, None], 'B': [None] * 6, 'C': [None] * 6}
    ctx, pg, err = await open_app(b, api, hash='home', storage={'etere.v1.banks': banks})
    await pg.click('.home-desk'); await pg.wait_for_selector('#dlgDesk[open]')
    ok(':' in await pg.locator('#dkTime').inner_text(), 'orologio assente')
    ok(await pg.locator('.dk-slot').count() == 6, 'memorie mancanti')
    await pg.keyboard.press('1'); await pg.wait_for_timeout(1200)
    ok(await pg.locator('#dkName').inner_text() == 'Radio Che Suona', 'tasto 1 non sintonizza la memoria')
    ok('on' in (await pg.locator('.dk-slot').first.get_attribute('class')), 'memoria attiva non evidenziata')
    # memoria vuota: un tocco salva la radio in ascolto
    await pg.locator('.dk-slot').nth(2).click(); await pg.wait_for_timeout(200)
    ok('Radio Che Suona' in await pg.locator('.dk-slot').nth(2).inner_text(), 'tocco su memoria vuota non memorizza')
    ok(json.loads(await pg.evaluate("localStorage.getItem('etere.v1.banks')"))['A'][2]['stationuuid'] == 'ok1', 'memoria non salvata')
    await pg.locator('.dk-var button', has_text='Comodino').click()
    ok(await pg.evaluate("document.querySelector('#dlgDesk').dataset.v") == 'comodino', 'stile comodino non applicato')
    ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.prefs')).desk") == 'comodino', 'stile non ricordato')
    await pg.go_back(); await pg.wait_for_timeout(300)
    ok(await pg.locator('#dlgDesk[open]').count() == 0, 'Indietro non chiude la radio da tavolo')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def podcast_ricerca_puntata_e_player(b, api):
    ctx, pg, err = await open_app(b, api)
    await pg.click('.tab[data-view="podcast"]')
    await pg.fill('#podQ', 'radio che suona'); await pg.press('#podQ', 'Enter')
    await pg.wait_for_selector('#podView .st-main', timeout=8000)
    ok('editore' in await pg.locator('#podView .st').first.inner_text(), 'manca il segno editore sul primo risultato')
    await pg.locator('#podView .st-main').first.click()
    await pg.wait_for_selector('#podView .pod-head', timeout=8000)
    ok(await pg.locator('#podView .st').count() == 2, 'puntate non mostrate')
    await pg.locator('#podView button', has_text='Segui').click()
    ok('111' in await pg.evaluate("localStorage.getItem('etere.v1.podFollow')"), 'programma seguito non salvato')
    await pg.locator('#podView .st-main', has_text='Puntata uno').click()
    await pg.wait_for_function("!document.querySelector('audio')?.paused || document.querySelector('#pStatus').textContent.includes('/')", timeout=10000)
    ok(await pg.locator('#pName').inner_text() == 'Puntata uno', 'titolo puntata non nel mini player')
    await pg.click('#pWhere'); await pg.wait_for_selector('#dlgPlayer[open]', timeout=5000)
    ok(await pg.locator('#fpSeekBox').is_visible(), 'barra di avanzamento assente per la puntata')
    ok('15' in await pg.locator('#fpBackLbl').inner_text(), 'manca −15 s')
    await pg.locator('#fpActions button', has_text='×').first.click()
    ok(await pg.evaluate("JSON.parse(localStorage.getItem('etere.v1.prefs')).rate") == 1.25, 'velocità non salvata')
    await pg.click('#fpClose'); await pg.wait_for_timeout(300)
    await pg.evaluate("window.dispatchEvent(new Event('pagehide'))")
    ok('9001' in await pg.evaluate("localStorage.getItem('etere.v1.podPos')"), 'posizione puntata non salvata')
    # Indietro chiude la scheda del programma e torna alla ricerca
    await pg.go_back(); await pg.wait_for_timeout(300)
    ok(await pg.locator('#podQ').count() == 1, 'Indietro non torna alla ricerca podcast')
    ok(not err, f'errori js: {err}')
    await ctx.close()

@test
async def podcast_dalla_scheda_radio(b, api):
    api.search = lambda q: [GOOD] + STATIONS[:3]
    ctx, pg, err = await open_app(b, api)
    await pg.locator('.st-info').first.click()
    await pg.wait_for_selector('#dlgStation[open]')
    await pg.click('#stPods')
    await pg.wait_for_selector('#podView .st-main', timeout=8000)
    ok('#podcast' in pg.url, 'non apre la sezione podcast')
    ok(any(c[0] == 'itunes.apple.com' and c[1] == '/search' for c in api.calls), 'nessuna ricerca nel catalogo')
    ok(not err, f'errori js: {err}')
    await ctx.close()

# ───────────────────────── esecuzione
async def main():
    os.makedirs(OUT, exist_ok=True)
    flt = sys.argv[1] if len(sys.argv) > 1 else ''
    srv = start_server(); srv2 = start_plain_server()
    results = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        for fn in TESTS:
            if flt and flt not in fn.__name__: continue
            api = Api(); t0 = time.time()
            try:
                await asyncio.wait_for(fn(browser, api), timeout=90)
                results.append((fn.__name__, True, '', time.time() - t0))
            except Exception as e:
                results.append((fn.__name__, False, f'{type(e).__name__}: {e}', time.time() - t0))
        await browser.close()
    srv.shutdown(); srv2.shutdown()
    w = max(len(n) for n, *_ in results)
    for n, good, msg, dt in results:
        print(f"{'OK  ' if good else 'FAIL'} {n:<{w}}  {dt:5.1f}s  {msg}")
    failed = sum(1 for _, g, *_ in results if not g)
    print(f'\n{len(results) - failed}/{len(results)} superati')
    sys.exit(1 if failed else 0)

if __name__ == '__main__':
    asyncio.run(main())
