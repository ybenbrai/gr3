"""Twig pictures for the trees, from ez-tree (MIT, github.com/dgreenheck/ez-tree): unpack its npm package into work/ez, then run this from the repo folder."""
import base64, io, json, re, numpy as np
from PIL import Image
def bleed(rgb, al): # leaf colour runs on past the edge, so small mip levels get no dark rim
    have = al > .5; out = rgb * have[..., None]; A = out.copy(); W = have.astype(float)
    for s in (2, 4, 8, 16, 32, 64):
        def bl(v):
            v = np.pad(v, ((s + 1, s), (s + 1, s))).cumsum(0).cumsum(1); n = 2 * s + 1; return v[n:, n:] - v[:-n, n:] - v[n:, :-n] + v[:-n, :-n]
        b = np.stack([bl(A[..., c]) for c in range(3)], -1); bw = bl(W); k = (~have) & (bw > .5); out[k] = b[k] / bw[k][:, None]; have |= k
    return out
src = re.findall(r'data:image/png;base64,([A-Za-z0-9+/=]+)', open('work/ez/package/build/ez-tree.es.js').read()); L = json.loads(re.match(r'window.LEAVES=(\{.*?\});', open('assets/leaves.js').read(), re.S)[1])
for key, i, light in (('leafA', 2, 84), ('leafB', 1, 88)): # oak, and the round leaves of a linden: the picture shows them in autumn, so they are coloured green
    a = np.asarray(Image.open(io.BytesIO(base64.b64decode(src[i]))).convert('RGBA')).astype(float); ys, xs = np.where(a[..., 3] > 60); a = a[ys.min():, xs.min():xs.max() + 1]; h, w = a.shape[:2]; n = max(h, w); b = np.zeros((n, n, 4)); b[n - h:, (n - w) // 2:(n - w) // 2 + w] = a; rgb, al = b[..., :3], b[..., 3] / 255
    l = rgb @ [.3, .59, .11]
    if key == 'leafB':
        sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(1, rgb.max(-1)); k = np.clip((sat - .35) / .25, 0, 1)[..., None]; t = np.clip(l / 200, 0, 1)[..., None]; rgb = rgb * (1 - k) + k * l[..., None] * ((1 - t) * np.array([.62, 1.12, .34]) + t * np.array([.86, 1.16, .5]))
    # two side twigs on the stem, so that one card holds more leaves
    T = Image.fromarray(np.dstack([rgb.clip(0, 255), al * 255]).astype('uint8'), 'RGBA'); C = Image.new('RGBA', (n, n))
    for ang, z, up in ((44, .66, .2), (-46, .64, .3), (0, .97, 0)):
        k = int(n * z); q = Image.new('RGBA', (2 * n, 2 * n)); q.paste(T.resize((k, k), Image.LANCZOS), (n - k // 2, n - k)); q = q.rotate(ang, Image.BICUBIC, center=(n, n)); C.alpha_composite(q.crop((n - n // 2, int(n * up), n - n // 2 + n, int(n * up) + n)))
    c = np.asarray(C).astype(float); rgb, al = c[..., :3], c[..., 3] / 255
    m = al > .5; rgb = rgb * light / (rgb[m] @ [.3, .59, .11]).mean(); im = Image.fromarray(np.dstack([bleed(rgb.clip(0, 255), al), al * 255]).clip(0, 255).astype('uint8'), 'RGBA').resize((512, 512), Image.LANCZOS); o = io.BytesIO(); im.save(o, 'WEBP', quality=84, exact=True, method=6); L[key] = 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode(); im.save(f'work/leaf/new_{key}.png'); print(key, 'cover', round(m.mean(), 2), len(L[key]) // 1024, 'KB')
open('assets/leaves.js', 'w').write('window.LEAVES=' + json.dumps(L) + ';\n')
