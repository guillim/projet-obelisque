// T785 : le 40 bis, rue Fabert, la Sandwicherie (`numeros/fabert_040bis.py`). Panneau et lambrequin lisibles (à l'endroit, non étirés, nets), dans la façade,
// banne sous le panneau, trois glaces, saillie et triangles bornés. Le fichier du numéro seul, sans paquet ; sauté sans python3, numpy ou Pillow.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.fabert_040bis as N
aplats = []
N.aplat = lambda F, a, b, z0, z1, d, nom: aplats.append((a, b, z0, z1, d))
N.BO = MagicMock()                       # la pièce (fond, objets) vient du lieu : ici seule la devanture compte
N.BO.garnir.return_value = (0, 0, 0, ()); N.BO.PROF.__getitem__.return_value = 0.9
F = MagicMock()
N.FACADES['sandwicherie'](F, 0.0, 3.4, 3.6)
images = N.images()
quads = len(aplats) + len(F.mur.call_args_list) + len(F.plat.call_args_list) + len(F.joue.call_args_list) + 2 * len(F.verre.call_args_list) + sum(len(c.args[7]) for c in F.bloc.call_args_list)
print(json.dumps(dict(
    noms=[(*c.args[:5], c.args[5], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list if c.args[5].endswith(('-nom', '-noms'))],
    glaces=[c.args[:4] for c in F.verre.call_args_list], saillie=max([p[4] for p in aplats] + [c.args[3] for c in F.bloc.call_args_list]),
    triangles=2 * quads, large=max(i[0].shape[1] for i in images.values()))))`;
const lancer = () => {
  const r = spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};

describe.skipIf(!present)('la devanture du 40 bis, rue Fabert (T785)', () => {
  it('« SANDWICHERIE » au-dessus de la banne, les deux textes à l’endroit, sans étirement, à 80 texels par mètre au moins', () => {
    const { noms, large } = lancer();
    expect(noms.map(n => n[5]).sort()).toEqual(['fabert040bis-nom', 'fabert040bis-toile-noms']);
    for (const [a, b, z0, z1, , , [l, h]] of noms) {
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(3.4); expect(b).toBeGreaterThan(a);
      expect(l / (b - a)).toBeGreaterThan(80); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
    const par = n => noms.find(q => q[5] === 'fabert040bis-' + n);
    expect(par('nom')[2]).toBeGreaterThan(par('toile-noms')[3]);
    expect(large).toBeLessThanOrEqual(500);
  });
  it('trois glaces jointives, saillie de 0,6 m au plus, 400 triangles au plus', () => {
    const { glaces, saillie, triangles } = lancer();
    expect(glaces.length).toBe(3); expect(glaces[0][1]).toBeCloseTo(glaces[1][0], 5); expect(glaces[1][1]).toBeCloseTo(glaces[2][0], 5);
    expect(saillie).toBeLessThanOrEqual(0.6); expect(triangles).toBeLessThanOrEqual(400);
  });
});
