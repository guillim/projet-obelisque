# Regroupe les sorties de bake.py dans un module TypeScript embarqué dans la page.
# T11 (allègement) : la géométrie passe par tools/blob.py (transformations réversibles + deflate, décodée par client/src/blob.ts) ;
# les textures des corps et des visages sont rangées en plans Y, Cb, Cr (couleur JPEG pleine échelle, chrominance à demi-résolution)
# dans une seule image en niveaux de gris WebP : Y en haut (n × n), Cb | Cr dessous (n/2 × n/2 chacun). En jeu, Y et CbCr deviennent
# deux petites textures (R8 et RG8) : 2,7 fois moins de mémoire graphique qu'une texture couleur, et la page est plus légère.
import json, base64, os, io, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import blob
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build')
Q_BODY, Q_FACE = 85, 90   # qualité WebP des plans (mesurée contre le JPEG couleur d'avant : PSNR égal ou meilleur, voir PROGRESS.md)

def planes(f, q):
    a = np.asarray(Image.open(f'{B}/{f}').convert('RGB'), np.float64); n = a.shape[0]; h = n // 2
    R, G, Bl = a[..., 0], a[..., 1], a[..., 2]
    Y = .299 * R + .587 * G + .114 * Bl; Cb = 128 - .168736 * R - .331264 * G + .5 * Bl; Cr = 128 + .5 * R - .418688 * G - .081312 * Bl
    ds = lambda c: c.reshape(h, 2, h, 2).mean((1, 3))
    p = np.zeros((n + h, n)); p[:n] = Y; p[n:, :h] = ds(Cb); p[n:, h:] = ds(Cr)
    o = io.BytesIO(); Image.fromarray(np.clip(np.round(p), 0, 255).astype(np.uint8), 'L').save(o, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode()

meta = json.load(open(f'{B}/humans.json')); prof = json.load(open(os.path.join(os.path.dirname(B), 'profiles.json')))
for m, p in zip(meta['profiles'], prof): m['male'] = p['male'] > 0.5
raw = open(f'{B}/humans.bin', 'rb').read(); nS = meta['nS']
segs = [(*meta['uv'], 16, 2, -1), (*meta['uv2'], 16, 2, -1), (*meta['fw'], 8, 1, -1), (*meta['ds'], 16, 1, -1), (*meta['sm'], 8, 1, -1),
        (*meta['bi'], 8, 4, -1), (*meta['bw'], 8, 4, -1), (*meta['hi'], 16, 1, -1), (*meta['lo'], 16, 1, -1),
        (*meta['morph']['map'], 16, 2, -1), (*meta['morph']['d'], 8, 3, -1)]
p0 = meta['profiles'][0]
for i, pm in enumerate(meta['profiles']):
    # corps (nS premiers sommets, même topologie pour tous) : écart au profil 0 ; extras (cheveux, lunettes, yeux) : seuls
    (po, pn), (no, nn) = pm['pos'], pm['nrm']
    segs += [(po, nS * 3, 16, 3, p0['pos'][0] if i else -1), (po + nS * 6, pn - nS * 3, 16, 3, -1),
             (no, nS * 2, 8, 2, p0['nrm'][0] if i else -1), (no + nS * 2, nn - nS * 2, 8, 2, -1),
             (*pm['euv'], 16, 2, -1), (*pm['eidx'], 16, 1, -1), (*pm['eidxLo'], 16, 1, -1)]
b64, segs, size, crc = blob.pack(raw, segs); meta['blob'] = dict(segs=segs, size=size, crc=crc)
out = ['// Fichier généré par tools/humans (bake.py puis pack.py) — ne pas modifier à la main.',
       '// Maillage de base, cibles et squelette : MakeHuman / MPFB, licence CC0.',
       f'export const META = {json.dumps(meta, separators=(",", ":"))};',
       f"export const BIN = '{b64}';",
       'export const BODY = [' + ','.join(f"'{planes(f'body{i}.png', Q_BODY)}'" for i in range(10)) + '];',
       'export const FACE = [' + ','.join(f"'{planes(f'face{i}.png', Q_FACE)}'" for i in range(10)) + '];',
       f"export const MASK = 'data:image/png;base64,{base64.b64encode(open(f'{B}/mask.png', 'rb').read()).decode()}';", '']
open(os.path.join(B, '../../../client/src/humans-data.ts'), 'w').write('\n'.join(out))
print('ok', sum(len(o) for o in out), {k: len(o) for k, o in zip(('meta', 'bin', 'body', 'face', 'mask'), out[2:7])})
