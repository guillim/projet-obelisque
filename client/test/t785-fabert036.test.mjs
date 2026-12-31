// T785 : le 36, rue Fabert, Le Nusa (`numeros/fabert_036.py`). Banne et trumeau lisibles (à l'endroit, non étirés, nets), dans la façade, fond sombre derrière les glaces, glaces dégagées.
// Le fichier du numéro seul, sans paquet ; sauté sans python3, numpy ou Pillow.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.fabert_036 as N
aplats = []
N.aplat = lambda F, a, b, z0, z1, d, nom: aplats.append((a, b, z0, z1))
N.BO = MagicMock()                       # la pièce (fond, objets) vient du lieu : ici seule la devanture compte
N.BO.garnir.return_value = (0, 0, 0, ()); N.BO.PROF.__getitem__.return_value = 0.9
F = MagicMock(); F.etaler.return_value = 0
N.FACADES['nusa'](F, 0.0, 9.0, 3.6)
images = N.images()
print(json.dumps(dict(
    noms=[(*c.args[:4], c.args[5], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list if c.args[5].split('-')[1] in ('banne', 'bistro', 'indo', 'trumeau')],
    glaces=[c.args[:4] for c in F.verre.call_args_list], aplats=aplats, large=max(i[0].shape[1] for i in images.values()))))`;
const lancer = () => {
  const r = spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};

describe.skipIf(!present)('la devanture du 36, rue Fabert (T785)', () => {
  it('les noms sont dans la façade, à l’endroit, sans étirement, à 80 texels par mètre au moins ; « LE NUSA » au-dessus de la porte', () => {
    const { noms, large } = lancer();
    expect(noms.map(n => n[4]).sort()).toEqual(['fabert036-banne', 'fabert036-bistro', 'fabert036-indo', 'fabert036-trumeau']);
    for (const [a, b, z0, z1, , [l, h]] of noms) {
      expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(9); expect(b).toBeGreaterThan(a);
      expect(l / (b - a)).toBeGreaterThan(80); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
    const [a, b, z0] = noms.find(n => n[4] === 'fabert036-banne'); expect((a + b) / 2).toBeCloseTo(4.5, 1); expect(z0).toBeGreaterThan(2.7);
    expect(large).toBeLessThanOrEqual(500);
  });
  it('deux fenêtres symétriques, au quart de leur largeur rien ne les bouche', () => {
    const { glaces, aplats } = lancer();
    expect(glaces.length).toBe(2); expect(glaces[0][0] + glaces[1][1]).toBeCloseTo(9, 1);
    for (const [a, b] of glaces) for (const x of [a + (b - a) / 4, b - (b - a) / 4]) expect(aplats.filter(([c, d, e, f]) => c < x && x < d && e < 1.4 && 1.4 < f)).toEqual([]);
  });
});
