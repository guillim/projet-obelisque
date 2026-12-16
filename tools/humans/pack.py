# Regroupe les sorties de bake.py dans un module TypeScript embarqué dans la page.
import json, base64, os
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build'); b64 = lambda f: base64.b64encode(open(f'{B}/{f}', 'rb').read()).decode()
meta = json.load(open(f'{B}/humans.json')); prof = json.load(open(os.path.join(os.path.dirname(B), 'profiles.json')))
for m, p in zip(meta['profiles'], prof): m['male'] = p['male'] > 0.5
out = ['// Fichier généré par tools/humans (bake.py puis pack.py) — ne pas modifier à la main.',
       '// Maillage de base, cibles et squelette : MakeHuman / MPFB, licence CC0.',
       f'export const META = {json.dumps(meta, separators=(",", ":"))};',
       f"export const BIN = '{b64('humans.bin')}';",
       'export const BODY = [' + ','.join(f"'data:image/jpeg;base64,{b64(f'body{i}.jpg')}'" for i in range(10)) + '];',
       'export const FACE = [' + ','.join(f"'data:image/jpeg;base64,{b64(f'face{i}.jpg')}'" for i in range(10)) + '];',
       f"export const MASK = 'data:image/png;base64,{b64('mask.png')}';", '']
open(os.path.join(B, '../../../client/src/humans-data.ts'), 'w').write('\n'.join(out)); print('ok', sum(len(o) for o in out))
