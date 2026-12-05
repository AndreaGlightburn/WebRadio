"""Ricompone l'app in un unico index.html per GitHub Pages.

Sorgenti:
  src/index.html   struttura della pagina, con i segnaposto <!--@CSS@-->, <!--@GEO@-->, <!--@JS@-->
  src/css/app.css  stile
  src/js/*.js      codice, concatenato in ordine di nome dentro un'unica funzione ('use strict')
  tools/geo.min.js libreria della mappa (d3-geo + topojson-client)
  tools/qr.min.js  generatore di codici QR (qrcode-generator, MIT)
  tools/world.json mappa del mondo (Natural Earth 110m, con codici paese)

Uso:  python3 tools/build.py            -> scrive index.html
      python3 tools/build.py --check    -> verifica che index.html sia aggiornato
"""
import glob, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = lambda *a: os.path.join(ROOT, *a)

def build():
    h = open(p('src/index.html'), encoding='utf-8').read()
    css = open(p('src/css/app.css'), encoding='utf-8').read()
    js = ''.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(p('src/js/*.js'))))
    geo = open(p('tools/geo.min.js'), encoding='utf-8').read().replace('</script', '<\\/script')
    qr = open(p('tools/qr.min.js'), encoding='utf-8').read().replace('</script', '<\\/script')
    world = open(p('tools/world.json'), encoding='utf-8').read()
    for mark in ('<!--@CSS@-->', '<!--@GEO@-->', '<!--@JS@-->'):
        assert h.count(mark) == 1, mark
    assert js.count('/*@WORLD@*/null') == 1 and '</script' not in js
    h = h.replace('<!--@CSS@-->', '<style>\n' + css + '</style>')
    h = h.replace('<!--@GEO@-->', '<script>/* d3-geo + topojson-client (ISC) */\n' + geo + '</script>\n<script>/* qrcode-generator (MIT) */\n' + qr + '</script>')
    h = h.replace('<!--@JS@-->', "<script>\n(() => {\n'use strict';\n\n" + js.replace('/*@WORLD@*/null', world) + '})();\n</script>')
    return h

if __name__ == '__main__':
    out = build()
    if '--check' in sys.argv:
        same = open(p('index.html'), encoding='utf-8').read() == out
        print('index.html aggiornato' if same else 'index.html NON aggiornato: lancia tools/build.py')
        sys.exit(0 if same else 1)
    open(p('index.html'), 'w', encoding='utf-8').write(out)
    print(len(out.encode('utf-8')), 'byte')
