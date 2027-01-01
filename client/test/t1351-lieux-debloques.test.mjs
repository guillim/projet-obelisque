// T1351 (docs/lieux/devantures-hd.md) : les causes qui faisaient refuser un lieu entier après une pose automatique. Sur une copie du dépôt, l'outil lui-même ;
// la machine de GitHub n'a pas numpy : ces essais n'y tournent pas.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const DEPOT = fileURLToPath(new URL('../..', import.meta.url)), Z = 'client/public/zones';

describe.skipIf(!outils)('T1351 : refaire les photos d\'un lieu', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't1351-'));
  const env = { ...process.env, LIEUX_RACINE: tmp, PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: ['tools/lieux/commun', 'tools/map'].map(d => path.join(tmp, d)).join(path.delimiter) };
  const python = (...a) => { const q = spawnSync('python3', a, { encoding: 'utf8', env, cwd: tmp, maxBuffer: 1e7 }); expect(q.status, q.stderr).toBe(0); return q.stdout; };
  beforeAll(() => {
    for (const d of ['tools/lieux', 'tools/map', 'shared']) fs.cpSync(path.join(DEPOT, d), path.join(tmp, d), { recursive: true, filter: s => !/__pycache__|node_modules|[/\\]data$/.test(s) });
    fs.mkdirSync(path.join(tmp, Z), { recursive: true });
    for (const f of fs.readdirSync(path.join(DEPOT, Z))) if (f.startsWith('malesherbes-') || f.startsWith('metier-')) fs.copyFileSync(path.join(DEPOT, Z, f), path.join(tmp, Z, f));
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  // `malesherbes` en ligne : les plaques de porte de ses boutiques des deux premiers pavés étaient toutes rangées dans le troisième.
  it('les plaques de porte vont au mobilier du pavé de leur boutique', () => {
    python('-c', "import annexe as AN, fiches, vues_voisines as V\nF = fiches.fiches(); f = V.chemin('malesherbes', F); d, b = AN.lire(f); d['simple'] = 'x'; AN.ecrire(d, b, {}, f)");
    python('tools/lieux/commun/pres_paquets.py', 'malesherbes', '--coupe');
    const out = python('-c', `import json, annexe as AN, fiches, vues_voisines as V
F = fiches.fiches(); d, b = AN.lire(V.chemin('malesherbes', F)); autos = {p['cle']: p for p in F['malesherbes']['paquet']['pres'] if p.get('auto')}; vus, loin = set(), []
for m in d['mailles']:
    if 'uv' in m['att'] or 'color' not in m['att'] or m['nom'].startswith(('repli-', 'loin-')): continue
    I, T = V.triangles(b, m); i = len(I) - sum(n for _, n in m.get('coupes', [])); x, y = T[:i, :, 0], -T[:i, :, 2]
    for k, n in m.get('coupes', []):
        if k.startswith('pres/') and (p := autos.get(k[5:])):
            vus.add(k[5:])
            if not (x.min() - 2 < p['x'] < x.max() + 2 and y.min() - 2 < p['y'] < y.max() + 2): loin.append((k[5:], m['nom']))
print(json.dumps([len(vus), loin]))`);
    const [vus, loin] = JSON.parse(out.trim().split('\n').pop()); expect(vus).toBeGreaterThan(0); expect(loin).toEqual([]);
  }, 400_000);

  // Un voisin bâti avant les photos garde les joues qu'elles ôtent : sa vue lointaine ne montre plus de vrais triangles de la rue (`t556`). Ici, la vue est
  // toute la rue d'avant ses photos.
  it('la vue lointaine d\'un voisin perd les triangles de vitrine que les photos ont ôtés, et aucun autre', () => {
    const out = python('-c', `import json, annexe as AN, avant_photos, fiches, vues_voisines as V
F = fiches.fiches(); d, b = avant_photos.lire('malesherbes', V.chemin('malesherbes', F))
d['mailles'] = [{**m, 'nom': 'repli-malesherbes-%d' % i} for i, m in enumerate(d['mailles']) if 'color' in m['att']]
x, y = AN.lire(V.chemin('malesherbes', F)); restes = {}
for m in x['mailles']:
    if 'color' in m['att']:
        for q in V.triangles(y, m)[1]: restes.setdefault(V.cle(q), []).append((V.teintes(q),))
trop = V.a_oter('ailleurs', d, b, F); otes = faux = 0
for m in d['mailles']:
    if (g := trop.get(m['nom'])) is None: continue
    for q in V.triangles(b, m)[1][~g]: otes += 1; faux += V.parmi(q, restes.get(V.cle(q), ())) is not None
print(json.dumps([otes, int(faux)]))`);
    const [otes, faux] = JSON.parse(out.trim().split('\n').pop()); expect(otes).toBeGreaterThan(100); expect(faux).toBe(0);
  }, 200_000);
});
