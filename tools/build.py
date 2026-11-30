import sys
src, geo, world, out = sys.argv[1:5]
h = open(src).read()
g = open(geo).read().replace('</script', '<\\/script')
w = open(world).read()
assert h.count('<!--@GEO@-->') == 1 and h.count('/*@WORLD@*/null') == 1
h = h.replace('<!--@GEO@-->', '<script>/* d3-geo + topojson-client (ISC) */\n' + g + '</script>')
h = h.replace('/*@WORLD@*/null', w)
open(out, 'w').write(h)
print(len(h))
