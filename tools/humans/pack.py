# Regroupe les sorties de bake.py dans un module TypeScript embarqué dans la page (T11 : allégé).
# Par rapport aux fichiers bruts de bake.py :
#  - les normales ne sont plus embarquées (recalculées au chargement à partir des triangles) ;
#  - les sommets touchés par les expressions (T4) sont renumérotés en tête (0..nX-1), ce qui permet au nuanceur de lire les
#    déplacements dans une petite texture indexée par gl_VertexID au lieu d'un tampon dense par sommet ;
#  - un troisième niveau de détail « xlo » (~1 200 triangles) est dérivé de « lo » avec meshoptimizer, pour les personnes lointaines ;
#  - les cartes du corps sont réduites à 768 px (qualité 72) et celles du visage ré-encodées (qualité 78).
import json, base64, os, io, subprocess
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.join(H, 'build')
meta = json.load(open(f'{B}/humans.json')); prof = json.load(open(os.path.join(H, 'profiles.json')))
buf = open(f'{B}/humans.bin', 'rb').read()
view = lambda dt, r: np.frombuffer(buf, dtype=dt, count=r[1], offset=r[0]).copy()
for m, p in zip(meta['profiles'], prof): m['male'] = p['male'] > 0.5
nC = meta['nC']
uv, uv2, fw = view(np.uint16, meta['uv']).reshape(-1, 2), view(np.uint16, meta['uv2']).reshape(-1, 2), view(np.uint8, meta['fw'])
bi, bw = view(np.uint8, meta['bi']).reshape(-1, 4), view(np.uint8, meta['bw']).reshape(-1, 4)
hi, lo = view(np.uint16, meta['hi']), view(np.uint16, meta['lo'])
ex_idx = view(np.uint16, meta['expr']['idx']); nX = len(ex_idx)
# Renumérotation : sommets d'expression d'abord, puis les autres dans l'ordre
order = np.concatenate([ex_idx, np.setdiff1d(np.arange(nC), ex_idx)]); old2new = np.empty(nC, np.int64); old2new[order] = np.arange(nC)
remap = lambda ix: np.where(ix < nC, old2new[np.minimum(ix, nC - 1)], ix).astype(np.uint16)
uv, uv2, fw, bi, bw = uv[order], uv2[order], fw[order], bi[order], bw[order]
hi, lo = remap(hi), remap(lo)
profiles = []
for pm in meta['profiles']:
    pos = view(np.int16, pm['pos']).reshape(-1, 3); pos = np.concatenate([pos[:nC][order], pos[nC:]])
    profiles.append(dict(pm, pos=pos, euv=view(np.uint16, pm['euv']), eidx=view(np.uint16, pm['eidx'])))
# Troisième niveau de détail : simplification de « lo » (positions du profil 0, UV comme attribut) par meshoptimizer
P0 = profiles[0]['pos'][:nC].astype(np.float32) / 32767 * 1.25
open(f'{B}/xlo.bin', 'wb').write(P0.tobytes() + (uv.astype(np.float32) / 65535).tobytes() + lo.astype(np.uint32).tobytes())
open(f'{B}/xlo.mjs', 'w').write(f"""import {{ MeshoptSimplifier }} from 'meshoptimizer'; import fs from 'fs';
await MeshoptSimplifier.ready; const b = fs.readFileSync('{B}/xlo.bin'), nC = {nC}, nI = {len(lo)};
const pos = new Float32Array(b.buffer, b.byteOffset, nC * 3), uv = new Float32Array(b.buffer, b.byteOffset + nC * 12, nC * 2), idx = new Uint32Array(b.buffer, b.byteOffset + nC * 20, nI);
const [out, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, uv, 2, [0.3, 0.3], null, 1200 * 3, 0.12, []);
fs.writeFileSync('{B}/xlo.out.json', JSON.stringify({{ idx: Array.from(out), err }}));""")
subprocess.run(['node', f'{B}/xlo.mjs'], check=True)
xo = json.load(open(f'{B}/xlo.out.json')); xlo = np.array(xo['idx'], np.uint16); print('xlo', len(xlo) // 3, 'triangles, erreur', round(xo['err'], 4))
# Nouveau fichier binaire
chunks = []
def put(a, dt): b = np.ascontiguousarray(a.astype(dt)).tobytes(); off = sum(len(c) for c in chunks); chunks.append(b + b'\0' * (-len(b) % 4)); return [off, a.size]
out = dict(bones=meta['bones'], parent=meta['parent'], nC=nC, uv=put(uv, np.uint16), uv2=put(uv2, np.uint16), fw=put(fw, np.uint8),
           expr=dict(names=meta['expr']['names'], n=nX, d=put(view(np.int8, meta['expr']['d']), np.int8), scale=meta['expr']['scale']),
           bi=put(bi, np.uint8), bw=put(bw, np.uint8), hi=put(hi, np.uint16), lo=put(lo, np.uint16), xlo=put(xlo, np.uint16), profiles=[])
for pm in profiles:
    out['profiles'].append(dict(pos=put(pm['pos'], np.int16), joints=pm['joints'], nE=pm['nE'], euv=put(pm['euv'], np.uint16), eidx=put(pm['eidx'], np.uint16),
                                long=pm['long'], height=pm['height'], scale=pm['scale'], male=pm['male']))
BIN = b''.join(chunks); print('bin', len(buf), '→', len(BIN))
def jpg(f, size, q):
    im = Image.open(f'{B}/{f}')
    if im.size[0] != size: im = im.resize((size, size), Image.LANCZOS)
    o = io.BytesIO(); im.save(o, 'JPEG', quality=q, optimize=True); return base64.b64encode(o.getvalue()).decode()
b64 = lambda f: base64.b64encode(open(f'{B}/{f}', 'rb').read()).decode()
body = [jpg(f'body{i}.jpg', 768, 72) for i in range(10)]; face = [jpg(f'face{i}.jpg', 512, 78) for i in range(10)]
print('corps', sum(map(len, body)), 'visages', sum(map(len, face)))
ts = ['// Fichier généré par tools/humans (bake.py puis pack.py) — ne pas modifier à la main.',
      '// Maillage de base, cibles et squelette : MakeHuman / MPFB, licence CC0.',
      f'export const META = {json.dumps(out, separators=(",", ":"))};',
      f"export const BIN = '{base64.b64encode(BIN).decode()}';",
      'export const BODY = [' + ','.join(f"'data:image/jpeg;base64,{b}'" for b in body) + '];',
      'export const FACE = [' + ','.join(f"'data:image/jpeg;base64,{b}'" for b in face) + '];',
      f"export const MASK = 'data:image/png;base64,{b64('mask.png')}';", '']
open(os.path.join(H, '../../client/src/humans-data.ts'), 'w').write('\n'.join(ts)); print('ok', sum(len(o) for o in ts))
