"""Make assets/sky.js. python3 tools/sky.py out.js name=picture_4k.hdr,light_1k.hdr,exposure ...   (a .jpg in place of the first file makes a sky without light)
The picture keeps the glow of the sun: c / (1 + max(c)) fits in a JPEG, and the game turns it back (skyBall in src/game.js). Skies: polyhaven.com, CC0."""
import base64, io, json, sys
import numpy as np
from PIL import Image

def rgbe(path):
    b = open(path, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); h, w = int(b[i:j].split()[1]), int(b[i:j].split()[3]); p = j + 1; out = np.zeros((h, 4, w), np.uint8)
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2; p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]; p += 1
                if n > 128: out[y, c, x:x + n - 128] = b[p]; x += n - 128; p += 1
                else: out[y, c, x:x + n] = np.frombuffer(b, np.uint8, n, p); x += n; p += n
    f = out.astype(np.float32).transpose(0, 2, 1); return f[..., :3] * np.exp2(f[..., 3:] - 136)

if __name__ == '__main__':
    sky = {}
    for a in sys.argv[2:]:
        name, v = a.split('='); pic, light, k = v.split(',')
        if pic.endswith('.jpg'): s = np.asarray(Image.open(pic).convert('RGB'), np.float32) / 255; c = np.where(s < .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
        else: c = rgbe(pic)
        up = c[:c.shape[0] // 2]; y, x = np.unravel_index(up.sum(-1).argmax(), up.shape[:2]); print(name, c.shape, 'median', np.median(up, (0, 1)).round(3), 'sun height', round(90 - (y + .5) / c.shape[0] * 180, 1), 'at u', round(x / c.shape[1], 3), 'peak', c.max())
        c = c * float(k); e = c / (1 + c.max(-1, keepdims=True)); e = np.where(e < .0031308, e * 12.92, 1.055 * np.maximum(e, 1e-9) ** (1 / 2.4) - .055)
        f = io.BytesIO(); Image.fromarray((e * 255 + .5).clip(0, 255).astype(np.uint8)).save(f, 'JPEG', quality=88, subsampling=0, optimize=True, progressive=True); open('/tmp/sky_%s.jpg' % name, 'wb').write(f.getvalue()) if 0 else None
        sky[name] = {**({'hdr': base64.b64encode(open(light, 'rb').read()).decode()} if light else {}), 'jpg': 'data:image/jpeg;base64,' + base64.b64encode(f.getvalue()).decode()}; print('  jpg', len(f.getvalue()) // 1024, 'KB')
    open(sys.argv[1], 'w').write('window.SKY=' + json.dumps(sky) + ';')
