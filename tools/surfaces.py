"""Makes assets/tex.js, tex2.js and tex3.js: the surfaces of the game, from Poly Haven scans (CC0), as KTX2 (Basis Universal), so that they stay compressed in graphics memory.
Usage: python3 tools/surfaces.py <work folder> <folder of toktx, from KTX-Software 4.4>
d = colour, n = normal, r = shade in the joints (red), roughness (green), height (blue)"""
import base64, concurrent.futures as cf, json, os, subprocess, sys, urllib.request
import numpy as np
from PIL import Image
src, tool = map(os.path.abspath, sys.argv[1:3]); os.makedirs(src, exist_ok=True); here = os.path.dirname(os.path.abspath(__file__)); env = dict(os.environ, LD_LIBRARY_PATH=os.path.join(tool, '..', 'lib'))
# name in the game: Poly Haven name, mean and spread of each colour channel (the look of the farm)
S = json.load(open(os.path.join(here, 'surfaces.json')))
RAISED = {'cobble', 'paver', 'stone', 'brick', 'lime', 'slate', 'clay', 'gravel', 'deck'}  # these stand out in relief: their height needs a finer packing
SMALL = {'plaster', 'concrete', 'carpet', 'tile', 'asphalt', 'grass', 'soil'}  # 1024 is enough: soft, or drawn from the ground arrays
GROUND = ['grass', 'paver', 'asphalt', 'gravel', 'soil']  # layers of the ground arrays, same order as in src/ground.js
MAPS = {'d': ['diffuse', 'col_01', 'coll1'], 'n': ['nor_gl'], 'ao': ['ao'], 'r': ['rough'], 'h': ['displacement', 'disp']}

def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=200).read()
def fetch(n):
    if all(os.path.exists(f'{src}/{n}.{c}.jpg') for c in MAPS): return
    j = json.loads(get('https://api.polyhaven.com/files/' + S[n]['from'])); low = {k.lower(): k for k in j}
    for c, ks in MAPS.items(): open(f'{src}/{n}.{c}.jpg', 'wb').write(get(j[next(low[k] for k in ks if k in low)]['2k']['jpg']['url']))
def load(n, c, px, mode='RGB'): return Image.open(f'{src}/{n}.{c}.jpg').convert(mode).resize((px, px), Image.LANCZOS)
def colour(n, px):
    a = np.asarray(load(n, 'd', px), float); b = np.asarray(load(n, 'd', 256), float); m, s = np.array(S[n]['mean']), np.array(S[n]['std']); k = np.clip(s / np.maximum(b.std((0, 1)), 1), .05, 1.6)
    return Image.fromarray(np.clip((a - b.mean((0, 1))) * k + m, 0, 255).astype('uint8'))
def height(n, px):
    a = np.asarray(load(n, 'h', px, 'L'), float); lo, hi = np.percentile(a, [1, 99]); return (np.clip((a - lo) / max(1, hi - lo), 0, 1) * 255).astype('uint8')
def shade(n, px): a = np.asarray(load(n, 'ao', px, 'L'), float); return np.clip(a / np.percentile(a, 90) * 255, 0, 255).astype('uint8')  # flat parts are white
def relief(n, px): return Image.fromarray(np.dstack([shade(n, px), np.asarray(load(n, 'r', px, 'L')), height(n, px)]))
def groundN(n, px): a = np.asarray(load(n, 'n', px)).copy(); a[..., 2] = height(n, px); return Image.fromarray(a)

def pack(name, images, enc, srgb):
    files = []; o = f'{src}/{name}.ktx2'  # delete a .ktx2 to make it again
    for i, im in enumerate(images if not os.path.exists(o) else []): f = f'{src}/{name}.{i}.png'; im.transpose(Image.FLIP_TOP_BOTTOM).save(f, compress_level=1); files.append(f)  # a compressed picture cannot be flipped while it loads
    layers = ['--layers', str(len(files))] if len(files) > 1 else []
    if not os.path.exists(o): subprocess.run([f'{tool}/toktx', '--t2', '--genmipmap', '--assign_oetf', 'srgb' if srgb else 'linear', '--assign_primaries', 'bt709' if srgb else 'none', '--threads', '4', *enc, *layers, o, *files], check=True, env=env)
    return 'data:image/ktx2;base64,' + base64.b64encode(open(o, 'rb').read()).decode()
etc = lambda q: ['--encode', 'etc1s', '--clevel', '1', '--qlevel', str(q)]
uastc = lambda l: ['--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', str(l), '--zcmp', '18']
def one(n):
    px = 1024 if n in SMALL else 2048
    return n, {'d': pack(n + '.d', [colour(n, px)], etc(230), True), 'n': pack(n + '.n', [load(n, 'n', px)], etc(245), False), 'r': pack(n + '.r', [relief(n, 1024)], uastc(2.5), False) if n in RAISED else pack(n + '.r', [relief(n, 512)], etc(160), False)}

if __name__ == '__main__':
    with cf.ThreadPoolExecutor(3) as ex:
        list(ex.map(fetch, S)); g = ex.submit(lambda: {'d': pack('ground.d', [colour(n, 2048) for n in GROUND], etc(200), True), 'n': pack('ground.n', [groundN(n, 1024) for n in GROUND], uastc(2), False)}); T = dict(ex.map(one, S)); T['ground'] = g.result()
    # several files, because a Cloudflare Worker takes no file above 25 MB
    size = lambda n: sum(map(len, T[n].values())); F = [[], [], []]
    for n in sorted(T, key=size, reverse=True): min(F, key=lambda L: sum(map(size, L))).append(n)
    for i, L in enumerate(F):
        f = f'tex{i + 1 if i else ""}.js'; t = ('Object.assign(TEX,{%s});\n' if i else 'window.TEX={%s};\n') % ', '.join('"%s": %s' % (n, json.dumps(T[n])) for n in L); open(os.path.join(here, '..', 'assets', f), 'w').write(t); print(f, round(len(t) / 1e6, 1), 'MB')
