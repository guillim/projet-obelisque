// T971 : les devantures de la gare Saint-Lazare, un bloc par numéro (`tools/lieux/commun/numeros/`), chacun avec sa façade de pacotille. Même règle que
// `numeros-lieux.test.mjs` : un seul fichier, car un essai qui lance Python tourne à chaque PR. Un nouveau numéro de la gare s'ajoute ici.
// Sans numpy (GitHub), la sortie figée est relue : voir `lieu/python-fige.mjs`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from './lieu/python-fige.mjs';

// T971 : le 11, rue du Havre (`numeros/havre_011.py`). Ses plaques : noms à l'endroit, lisibles, ni étirées ni floues ; « PARIS » sous le nom ; l'enseigne en
// potence sur deux lignes nettes (ses deux faces : `drapeau`).
{
const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const PY = `
import json, sys
sys.path[:0] = ['tools/lieux', 'tools/lieux/commun', 'tools/map', 'tools/lieux/commun/numeros']
import numpy as np, havre_011 as N
def encre(im):
    im = np.asarray(im, float); m = np.abs(im - im[1, 1]).sum(axis=2) > 200; ys, xs = np.nonzero(m); h = m.shape[0]
    bas = np.nonzero(m[int(h * 0.75):].any(axis=0))[0]
    return dict(x=[int(xs.min()), int(xs.max())], y=[int(ys.min()), int(ys.max())], part=float(m.mean()), bas=[int(bas.min()), int(bas.max())] if len(bas) else None)
I = N.images()
print(json.dumps(dict(plaques={k: dict(t=[I[k][0].shape[1], I[k][0].shape[0]], **encre(I[k][0])) for k in (N.NOM, N.POT)},
    tailles={N.NOM: [N.NOM_L, N.NOM_H], N.POT: [N.COTE, N.COTE]}, facades=sorted(N.FACADES), loin=sorted(N.LOIN))))
`;
const R = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: racine, encoding: 'utf8' }));

describe('T971 : 11 rue du Havre', () => {
  it('chaque plaque porte son encre, sans toucher ses bords, sans étirement, à plus de 45 texels par mètre', () => {
    for (const [nom, p] of Object.entries(R.plaques)) {
      const [w, h] = p.t, [l, ht] = R.tailles[nom];
      expect(p.x[0], nom).toBeGreaterThan(0); expect(p.x[1], nom).toBeLessThan(w - 1);
      expect(p.y[0], nom).toBeGreaterThan(0); expect(p.y[1], nom).toBeLessThan(h - 1);
      expect(p.part, nom).toBeGreaterThan(0.04);
      expect(Math.abs((w / l) / (h / ht) - 1), nom).toBeLessThan(0.05);
      expect(w / l, nom).toBeGreaterThan(45);
    }
  });
  it('le nom tient presque toute sa plaque et « PARIS » reste une petite ligne centrée', () => {
    const p = R.plaques['havre011-nom'], w = p.t[0];
    expect((p.x[1] - p.x[0]) / w).toBeGreaterThan(0.9);
    expect((p.bas[1] - p.bas[0]) / w).toBeLessThan(0.3);
    expect(Math.abs((p.bas[0] + p.bas[1]) / 2 / w - 0.5)).toBeLessThan(0.03);
    expect(R.loin).toEqual(R.facades);
  });
});
}

// T971 : le 105, rue Saint-Lazare (`numeros/saint_lazare_105.py`). Ses plaques : noms à l'endroit, lisibles, ni étirées ni floues ;
// la boutique posée sans recouvrir le 107.
{
const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const PY = `
import json, sys
sys.path[:0] = ['tools/lieux', 'tools/lieux/commun', 'tools/map', 'tools/lieux/commun/numeros']
import numpy as np, saint_lazare_105 as N, saint_lazare_107 as V
def encre(im):
    im = np.asarray(im, float); d = np.abs(im - im[1, 1]).sum(axis=2) > 120; ys, xs = np.nonzero(d)
    return [int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), float(d.mean()), float((np.abs(im - im[1, 1]).sum(axis=2) > 400).mean())]
I = N.images()
print(json.dumps(dict(
    plaques={k: dict(t=[v[0].shape[1], v[0].shape[0]], encre=encre(v[0])) for k, v in I.items() if k == 'stl105-sud'},
    tailles={'stl105-sud': [N.LN, N.HN]},
    lignes={k: v['place'] for d in (N.LIGNES, V.LIGNES) for k, v in d.items()}, facades=sorted(N.FACADES), loin=sorted(N.LOIN))))
`;
const R = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: racine, encoding: 'utf8' }));

describe('T971 : 105 rue Saint-Lazare', () => {
  it('chaque plaque porte son encre, contrastée, sans toucher ses bords, sans étirement', () => {
    for (const [nom, p] of Object.entries(R.plaques)) {
      const [w, h] = p.t, [x0, x1, y0, y1, part, forte] = p.encre, [l, ht] = R.tailles[nom];
      expect(x0, nom).toBeGreaterThan(0); expect(x1, nom).toBeLessThan(w - 1);
      expect(y0, nom).toBeGreaterThan(0); expect(y1, nom).toBeLessThan(h - 1);
      expect(part, nom).toBeGreaterThan(0.06); expect(forte, nom).toBeGreaterThan(0.04);
      expect(Math.abs((w / l) / (h / ht) - 1), nom).toBeLessThan(0.05);
      expect(w / l, nom).toBeGreaterThan(39);
    }
  });
  it('le nom tient au moins la moitié de la largeur de sa plaque', () => {
    for (const nom of ['stl105-sud']) { const p = R.plaques[nom]; expect((p.encre[1] - p.encre[0]) / p.t[0], nom).toBeGreaterThan(0.5); }
  });
  it('la boutique ne recouvre pas le 107', () => {
    const b = Object.values(R.lignes).map(([[x], l]) => [x - l / 2, x + l / 2]).sort((a, c) => a[0] - c[0]);
    for (let i = 1; i < b.length; i++) expect(b[i][0]).toBeGreaterThanOrEqual(b[i - 1][1]);
    expect(R.loin).toEqual(R.facades);
  });
});
}

// T971 : la brasserie du 113-115, rue Saint-Lazare (`numeros/saint_lazare_113.py`) : le nom à l'endroit, non étiré, net, lisible des deux sens sur ses caissons,
// et la part de textures de la première vague de la gare. Python.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
// un front de pacotille : il note chaque face texturée [nom, largeur, hauteur, normale vers la rue, bord gauche, image retournée]
const CODE = `import json, math, sys
sys.path[:0] = sys.argv[1:3]
import numeros
N = numeros.charger('havre'); I = N.images(); P = N.facades['morillard']
VUS = []
class R:
    def uv(s, nom, u0, u1, v0, v1): R.nom = nom; return u0, u1, v0, v1
class E:
    rasant = None
    def rel(s, *a, **k): pass
    def _verser(s, M, pts, n, lisse, uv):
        if len(pts) == 4: VUS.append([R.nom, math.dist(pts[0][:2], pts[1][:2]), pts[3][2] - pts[0][2], n[1], pts[0][0], uv[1][0] <= uv[0][0]])
class F:
    R, E, t, n = R(), E(), (1, 0), (0, 1)
    def q(s, a, d, z): return (a, d, z)
    def mur(s, a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1)): VUS.append([nom, b - a, z1 - z0, 1, a, u[1] <= u[0]])
    def __getattr__(s, q): return lambda *a, **k: 0
P(F(), 0.0, 11.4, 4.6)
print(json.dumps([VUS, {k: [v[0].shape[1], v[0].shape[0]] for k, v in I.items() if k.startswith('113-')}]))`;
const r = spawnSync('python3', ['-c', CODE, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const [vus, images] = r.status === 0 ? JSON.parse(r.stdout) : [[], {}];
const lettres = vus.filter(v => v[0].startsWith('113-c') && v[0] !== '113-carte');

describe.skipIf(spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('113-115, rue Saint-Lazare', () => {
  it('le fichier se dessine', () => expect(r.stderr).toBe(''));

  it('neuf caissons épellent le nom, une lettre chacun, de face et jamais en miroir', () => {
    const rangs = [...lettres].sort((a, b) => a[4] - b[4]);
    expect(rangs.map(v => v[0].at(-1)).join('')).toBe('MORILLARD');
    expect(lettres.every(v => v[3] > 0 && !v[5])).toBe(true);
  });

  it('les lettres ne sont pas étirés et restent nets', () => {
    const noms = vus.filter(v => /^113-c.$/.test(v[0]));
    expect(noms.length).toBe(9);
    for (const [nom, l, h] of noms) {
      const [w, t] = images[nom];
      expect(l / h / (w / t), nom).toBeGreaterThan(0.93);
      expect(l / h / (w / t), nom).toBeLessThan(1.07);
      expect(w / l, nom).toBeGreaterThan(65);
    }
  });

  it('la part de textures tient (27 000 texels)', () => {
    expect(Object.values(images).reduce((s, [w, h]) => s + w * h, 0)).toBeLessThanOrEqual(27000);
  });
});
}

// T971 : le 2, rue d'Amsterdam, angle 106 Saint-Lazare (`numeros/amsterdam_002.py`), un fichier pour `havre` et `amsterdam`. Le pan coupé porte le grand emblème. Le nom tient à l'endroit,
// sans étirement et net ; aucune plaque n'est déformée ; l'emblème en potence se lit des deux sens. Le fichier seul.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import devantures_outils as DO
import numeros.amsterdam_002 as N
N.aplat = lambda *a: None
N.BO = MagicMock(); N.BO.garnir.return_value = (0, 0, 0, ())
images, r = N.images(), {}
for cle, l in (('marquis', 11.0), ('am-marquisam', 6.2), ('marquisangle', 2.8), ('marquisretour', 4.0)):
    F = MagicMock(); F.etaler.return_value = 0
    N.FACADES[cle](F, 0.0, l, 3.58)
    r[cle] = [(c.args[5], c.args[0], c.args[1], c.args[2], c.args[3], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list]
print(json.dumps(r))`;
const lancer = () => {
  const r = spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};

describe.skipIf(!present)('la devanture du 2, rue d’Amsterdam (T971)', () => {
  it('chaque face porte le nom dans sa largeur, à l’endroit, à 75 texels par mètre au moins', () => {
    const r = lancer();
    for (const [cle, l] of [['marquis', 11], ['am-marquisam', 6.2]]) {
      const noms = r[cle].filter(q => q[0].includes('-nom'));
      expect(noms.length).toBe(1);
      const [, a, b, , , [px]] = noms[0];
      expect(a).toBeGreaterThan(0); expect(b).toBeLessThan(l); expect(b).toBeGreaterThan(a); expect(px / (b - a)).toBeGreaterThan(75);
    }
  });
  it('le grand emblème est au pan coupé, et les plaques des deux faces tiennent en 40 000 points', () => {
    const r = lancer();
    expect(r.marquisangle.some(q => q[0].endsWith('-rond'))).toBe(true);
    expect(r.marquis.some(q => q[0].endsWith('-rond'))).toBe(false);
    const images = new Map(Object.values(r).flat().filter(q => !/-(brun|pierre|ombre)$/.test(q[0])).map(q => [q[0], q[5][0] * q[5][1]]));
    expect([...images.values()].reduce((a, b) => a + b, 0)).toBeLessThan(40000);
  });
  it('aucune plaque n’est étirée de plus de 5 %', () => {
    const r = lancer();
    for (const q of Object.values(r).flat()) {
      const [nom, a, b, z0, z1, [l, h]] = q;
      expect(Math.abs((l / (b - a)) / (h / (z1 - z0)) - 1), nom).toBeLessThan(0.05);
    }
  });
});
}

// T971 : le 9, rue du Havre (`numeros/havre_009.py`). La plaque du nom : à l'endroit, lisible, ni étirée ni floue, et posée deux fois sur le bandeau ;
// pas de boutique ajoutée (Proman n'est pas dessiné : voir l'en-tête du fichier).
{
const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const PY = `
import json, sys
sys.path[:0] = ['tools/lieux', 'tools/lieux/commun', 'tools/map', 'tools/lieux/commun/numeros']
import numpy as np, boutiques as BO, havre_009 as N
poses = []
class F:
    E = R = None
    def __getattr__(self, n):
        def f(*a, **k):
            if n == 'mur': poses.append([a[4], a[5], a[0], a[1], a[2], a[3]])
            return 0
        return f
N.FACADES['carolombe'](F(), 0.0, 13.7, 4.0)
im = np.asarray(N.images()['hav009-nom'][0], float); d = np.abs(im - im[1, 1]).sum(axis=2) > 120; ys, xs = np.nonzero(d)
print(json.dumps(dict(t=[im.shape[1], im.shape[0]], l=[N.LN, N.HN], encre=[int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), float(d.mean())],
    noms=[q[2:] for q in poses if q[1] == 'hav009-nom'], facades=sorted(N.FACADES), loin=sorted(N.LOIN), lignes=sorted(getattr(N, 'LIGNES', {})))))
`;
const R = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: racine, encoding: 'utf8' }));
const [w, h] = R.t, [x0, x1, y0, y1, part] = R.encre;

describe('T971 : 9 rue du Havre', () => {
  it('le nom tient dans sa plaque, large, contrasté, sans étirement', () => {
    expect(x0).toBeGreaterThan(0); expect(x1).toBeLessThan(w - 1); expect(y0).toBeGreaterThan(0); expect(y1).toBeLessThan(h - 1);
    expect(part).toBeGreaterThan(0.1); expect((x1 - x0) / w).toBeGreaterThan(0.8);
    expect(Math.abs((w / R.l[0]) / (h / R.l[1]) - 1)).toBeLessThan(0.05); expect(w / R.l[0]).toBeGreaterThan(70);
  });
  it('le nom est posé deux fois sur le bandeau, à sa taille, sans se recouvrir', () => {
    expect(R.noms.length).toBe(2);
    for (const [a, b, z0, z1] of R.noms) { expect(b - a).toBeCloseTo(R.l[0], 3); expect(z1 - z0).toBeCloseTo(R.l[1], 3); expect(a).toBeGreaterThan(0); expect(b).toBeLessThan(13.7); }
    expect(R.noms[1][0]).toBeGreaterThan(R.noms[0][1]);
  });
  it('la seule boutique dessinée est celle de la fiche', () => { expect(R.facades).toEqual(['carolombe']); expect(R.loin).toEqual(R.facades); expect(R.lignes).toEqual([]); });
});
}

// T971 : le 13, rue et place du Havre (`numeros/havre_013.py`), boutique d'angle à deux faces. La plaque du nom : à l'endroit, lisible, ni étirée ni floue, d’une
// seule couleur ; une sur chaque face, à sa taille ; l'affiche et l'écran sur la seule face de la rue.
{
const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const PY = `
import json, sys
sys.path[:0] = ['tools/lieux', 'tools/lieux/commun', 'tools/map', 'tools/lieux/commun/numeros']
import numpy as np, havre_013 as N
def poser(l):
    poses = []
    class F:
        E = R = None
        def __getattr__(self, n):
            def f(*a, **k):
                if n == 'mur': poses.append([a[5], a[0], a[1], a[2], a[3]])
                if n == 'carte': poses.append([a[0]])
                return 0
            return f
    N.FACADES['morganelle'](F(), 0.0, l, 3.55)
    return poses
im = np.asarray(N.images()['hav013-nom'][0], float); d = np.abs(im - im[1, 1]).sum(axis=2) > 120; ys, xs = np.nonzero(d)
rouge = int((d & (im[:, :, 0] - im[:, :, 2] > 60)).sum())
print(json.dumps(dict(t=[im.shape[1], im.shape[0]], l=[N.LN, N.HN], encre=[int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), float(d.mean())],
    rouge=rouge, rue=poser(7.3), place=poser(7.2), facades=sorted(N.FACADES), loin=sorted(N.LOIN), lignes=sorted(getattr(N, 'LIGNES', {})))))
`;
const R = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: racine, encoding: 'utf8' }));
const [w, h] = R.t, [x0, x1, y0, y1, part] = R.encre;
const de = (poses, nom) => poses.filter(q => q[0] === nom).map(q => q.slice(1));

describe('T971 : 13 rue et place du Havre', () => {
  it('le nom tient dans sa plaque, large, contrasté, sans étirement', () => {
    expect(x0).toBeGreaterThan(0); expect(x1).toBeLessThan(w - 1); expect(y0).toBeGreaterThan(0); expect(y1).toBeLessThan(h - 1);
    expect(part).toBeGreaterThan(0.05); expect((x1 - x0) / w).toBeGreaterThan(0.85);
    expect(Math.abs((w / R.l[0]) / (h / R.l[1]) - 1)).toBeLessThan(0.05); expect(w / R.l[0]).toBeGreaterThan(70);
  });
  it('aucune lettre d’une autre couleur : ni logo ni quasi-copie', () => { expect(R.rouge).toBe(0); });
  it('une plaque par face, à sa taille, dans le front', () => {
    for (const [poses, l] of [[R.rue, 7.3], [R.place, 7.2]]) {
      const noms = de(poses, 'hav013-nom'); expect(noms.length).toBe(1);
      const [a, b, z0, z1] = noms[0]; expect(b - a).toBeCloseTo(R.l[0], 3); expect(z1 - z0).toBeCloseTo(R.l[1], 3); expect(a).toBeGreaterThan(0); expect(b).toBeLessThan(l);
    }
  });
  it('l’affiche et l’écran : rue du Havre seulement', () => {
    for (const nom of ['hav013-affiche', 'hav013-ecran']) { expect(de(R.rue, nom).length).toBe(1); expect(de(R.place, nom).length).toBe(0); }
  });
  it('pas de mannequin de série derrière les glaces', () => { for (const poses of [R.rue, R.place]) expect(poses.every(q => q[0].startsWith('hav013-'))).toBe(true); });
  it('la seule boutique dessinée est celle de la fiche', () => { expect(R.facades).toEqual(['morganelle']); expect(R.loin).toEqual(R.facades); expect(R.lignes).toEqual([]); });
});
}

// T971 : le 6, rue du Havre (`numeros/havre_006.py`) : le nom est à l'endroit, non étiré, net, dans sa baie, et les triangles restent sous le plafond de la
// boutique (docs/lieux/havre.md). Le fichier du numéro seul, sans paquet.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.havre_006 as N
images, L, H = N.images(), 13.5, 3.85
F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.q = lambda s, d, z: (s, d, z); F.n = (-1, 0); F.t = (1, 0)
N.mandarine(F, 0.0, L, H)
murs = [c.args for c in F.mur.call_args_list]
tris = 2 * (len(murs) + F.pan.call_count + F.joue.call_count + F.plat.call_count + F.verre.call_count) + sum(len(c.args[1]) - 2 for c in F.E._verser.call_args_list)
print(json.dumps(dict(triangles=tris, absentes=[a[5] for a in murs if a[5] not in images], haut=max(a[3] for a in murs),
                      noms=[(*a[:4], images[a[5]][0].shape[1::-1], a[6:] == ()) for a in murs if a[5] == N.NOM])))`;

describe.skipIf(!present)('la devanture du 6, rue du Havre (T971)', () => {
  const r = present ? spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }) : null;
  const lu = () => JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  it('le nom est aux deux baies de côté, à l’endroit, sans étirement et à 79 texels par mètre au moins', () => {
    expect(r.stderr).toBe('');
    const { noms, absentes, haut } = lu();
    expect(absentes).toEqual([]); expect(noms.length).toBe(2); expect(haut).toBeLessThanOrEqual(3.85);
    for (const [a, b, z0, z1, [l, h], entiere] of noms) {
      expect(b).toBeGreaterThan(a); expect(entiere).toBe(true);
      expect(l / (b - a)).toBeGreaterThan(79); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
  });
  // vitrine comprise : sous les 193 de la devanture remplacée
  it('les triangles restent sous le plafond de la boutique', () => { expect(lu().triangles).toBeLessThanOrEqual(193); });
});
}

// T971 : le 12, rue du Havre (`numeros/havre_012.py`) : le caisson est à l'endroit, non étiré, net, au-dessus de la vitre ; les beignets restent dans la
// vitrine et les triangles restent bas. Le fichier du numéro seul, sans paquet.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.havre_012 as N
images, L, H = N.images(), 10.2, 3.85
F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.q = lambda s, d, z: (s, d, z); F.n = (-1, 0); F.t = (1, 0); F.jour = (-1, 0)
N.croquignole(F, 0.0, L, H)
murs = [c.args for c in F.mur.call_args_list]
colles = [c.args[1] for c in F.E._verser.call_args_list]
tris = 2 * (len(murs) + F.pan.call_count + F.E.rel.call_count) + 6 + sum(len(p) - 2 for p in colles)
print(json.dumps(dict(triangles=tris, absentes=[a[5] for a in murs if a[5] not in images], haut=max(a[3] for a in murs),
                      s=[[min(p[0] for p in q), max(p[0] for p in q)] for q in colles], interieur=F.boite.call_count + F.etaler.call_count,
                      nom=[(*a[:4], images[a[5]][0].shape[1::-1], a[6:]) for a in murs if a[5] == N.NOM and tuple(a[6]) == (0, 1)])))`;

describe.skipIf(!present)('la devanture du 12, rue du Havre (T971)', () => {
  const r = present ? spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }) : null;
  const lu = () => JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  it('le nom est au-dessus de chaque baie, à l’endroit, sans étirement et à 63 texels par mètre au moins', () => {
    expect(r.stderr).toBe('');
    const { nom, absentes, haut } = lu();
    expect(absentes).toEqual([]); expect(nom.length).toBe(2); expect(haut).toBeLessThanOrEqual(3.85);
    for (const [a, b, z0, z1, [l, h], [u, v]] of nom) {
      expect(b).toBeGreaterThan(a); expect(u).toEqual([0, 1]); expect(z0).toBeGreaterThan(2.7);
      expect(l / (b - a)).toBeGreaterThan(63); expect((l / (b - a)) / (h * (v[1] - v[0]) / (z1 - z0))).toBeCloseTo(1, 1); expect(z1 - z0).toBeLessThan(0.75);
    }
  });
  it('cinq beignets sur la vitrine, deux sur l’affiche, chacun dans sa baie, et aucun décor de série derrière', () => {
    const { s, interieur } = lu();
    expect(interieur).toBe(0); expect(s.length).toBe(7);
    for (const [a, b] of s.slice(0, 5)) { expect(a).toBeGreaterThanOrEqual(3.35); expect(b).toBeLessThanOrEqual(7.5); }
    for (const [a, b] of s.slice(5)) { expect(a).toBeGreaterThanOrEqual(0.25); expect(b).toBeLessThanOrEqual(2.35); }
  });
  it('les triangles de la façade restent bas', () => { expect(lu().triangles).toBeLessThanOrEqual(300); });
});
}

// T971 : 1, rue du Havre (`numeros/havre_001.py`) : les deux noms à l'endroit, non étirés, nets ; les potences lisibles des deux sens ; la part de textures.
// Python.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
// un front de pacotille : il note les faces des plaques [nom, largeur, hauteur, image retournée] et les potences
const SONDE = `import json, sys
sys.path[:0] = sys.argv[1:3]
import numeros
N = numeros.charger('havre'); I = N.images()
M = next(m for f, m in N.fichiers if f == 'havre_001.py')
VUS, POTENCES = [], []
M.drapeau = lambda F, s, z, nom, l, h, chant, *a: POTENCES.append([nom, l, h])
M.salle = M.creux = lambda *a: None
class F:
    def mur(s, a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1)): VUS.append([nom, b - a, z1 - z0, u[1] <= u[0]])
    def __getattr__(s, q): return lambda *a, **k: 0
M.banque(F(), 0.0, 6.6, 4.2); M.esthete(F(), 0.0, 4.1, 4.2)
print(json.dumps([VUS, POTENCES, {k: [v[0].shape[1], v[0].shape[0]] for k, v in I.items() if k.startswith('hav001-')}]))`;
const r = spawnSync('python3', ['-c', SONDE, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const [vus, potences, images] = r.status === 0 ? JSON.parse(r.stdout) : [[], [], {}];

describe.skipIf(spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('1, rue du Havre', () => {
  it('le fichier se dessine', () => expect(r.stderr).toBe(''));

  it.each(['hav001-banque', 'hav001-esthete'])('%s : une face, à l’endroit, non étirée, nette', nom => {
    const faces = vus.filter(v => v[0] === nom);
    expect(faces.length).toBe(1);
    const [, l, h, miroir] = faces[0], [w, t] = images[nom];
    expect(miroir).toBe(false);
    expect(l / h / (w / t)).toBeGreaterThan(0.93);
    expect(l / h / (w / t)).toBeLessThan(1.07);
    expect(w / l).toBeGreaterThan(36);
  });

  it('une potence par boutique, aux proportions de sa plaque (la même image à l’endroit sur les deux faces)', () => {
    expect(potences.map(p => p[0]).sort()).toEqual(['hav001-carre', 'hav001-potence']);
    for (const [nom, l, h] of potences) expect(l / h).toBeCloseTo(images[nom][0] / images[nom][1], 1);
  });

  it('la part de textures tient (13 000 texels)', () => {
    expect(Object.values(images).reduce((s, [w, h]) => s + w * h, 0)).toBeLessThanOrEqual(13000);
  });
});
}

// T971 : 10, rue du Havre (`numeros/havre_010.py`) : le nom une seule fois, à l'endroit, non étiré, net, au-dessus de l'entrée ; la part de textures.
// Python.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
// un front de pacotille : il note les faces des plaques [nom, gauche, largeur, hauteur, image retournée]
const SONDE = `import json, sys
sys.path[:0] = sys.argv[1:3]
import numeros
N = numeros.charger('havre'); I = N.images()
VUS = []
class F:
    def mur(s, a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1)): VUS.append([nom, a, b - a, z1 - z0, u[1] <= u[0]])
    def __getattr__(s, q): return lambda *a, **k: 0
N.facades['lynx'](F(), 0.0, 10.8, 3.87)
print(json.dumps([VUS, {k: [v[0].shape[1], v[0].shape[0]] for k, v in I.items() if k.startswith('hav010-')}]))`;
const r = spawnSync('python3', ['-c', SONDE, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const [vus, images] = r.status === 0 ? JSON.parse(r.stdout) : [[], {}];

describe.skipIf(spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('10, rue du Havre', () => {
  it('le fichier se dessine', () => expect(r.stderr).toBe(''));

  it('le nom : une face, à l’endroit, non étirée, nette, au-dessus de la baie d’entrée', () => {
    const faces = vus.filter(v => v[0] === 'hav010-nom');
    expect(faces.length).toBe(1);
    const [, a, l, h, miroir] = faces[0], [w, t] = images['hav010-nom'];
    expect(miroir).toBe(false);
    expect(l / h / (w / t)).toBeGreaterThan(0.93);
    expect(l / h / (w / t)).toBeLessThan(1.07);
    expect(w / l).toBeGreaterThan(50);
    expect(a).toBeGreaterThan(5.2);
    expect(a + l).toBeLessThan(10.2);
  });

  it('la part de textures tient (12 000 texels, soit moins de 0,05 Mio)', () => {
    expect(Object.values(images).reduce((s, [w, h]) => s + w * h, 0)).toBeLessThanOrEqual(12000);
  });
});
}

// T971 : le 100, rue Saint-Lazare (`numeros/saint_lazare_100.py`). « BANQUE » est à l'endroit, dans la devanture, à peine étiré et net ;
// la potence se lit des deux sens. Le fichier du numéro seul, sans paquet.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.saint_lazare_100 as N
import boutiques as BO
plaques = {n: q[0].shape[1::-1] for n, q in N.images().items()}
BO.garnir = MagicMock(return_value=(0, 0, 0, ())); BO.PROF = MagicMock(); BO.BOUTIQUES = MagicMock()   # la pièce vient du lieu
F = MagicMock(); F.q = lambda s, d, z: (s, d, z); F.t = F.n = F.jour = (1.0, 0.0); dernier = []; F.R.uv = lambda n, u0, u1, v0, v1: (dernier.append(n), (u0, u1, v0, v1))[1]
faces = []; F.E._verser.side_effect = lambda M, P, n, *a, **k: faces.append((dernier[-1], P, n, k['uv']))
N.FACADES['banque2'](F, 3.0, 15.0, 3.58)
murs = [(c.args[5], c.args[0], c.args[1], c.args[3] - c.args[2]) for c in F.mur.call_args_list]
print(json.dumps(dict(murs=murs, faces=faces, plaques=plaques)))`;
const lancer = () => {
  const r = spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};

describe.skipIf(!present)('la devanture du 100, rue Saint-Lazare (T971)', () => {
  it('« BANQUE » est à l’endroit, dans la devanture, à peine étiré et à 60 texels par mètre au moins', () => {
    const { murs, plaques } = lancer();
    const poses = murs.filter(m => m[0] === 'stl100-nom');
    expect(poses.length).toBe(1);
    const [, a, b, h] = poses[0], [l, ph] = plaques['stl100-nom'];
    expect(a).toBeGreaterThanOrEqual(3); expect(b).toBeLessThanOrEqual(15); expect(b).toBeGreaterThan(a);
    expect(l / (b - a)).toBeGreaterThan(60); expect(Math.abs(l / (b - a) / (ph / h) - 1)).toBeLessThan(0.1);
  });
  it('la potence porte le signe à l’endroit sur ses deux faces', () => {
    const { faces } = lancer();
    // les faces de la potence, de biais : ni à plat (`d` constant) ni le chant (`stl100-rouge`)
    const signes = faces.filter(f => f[0] === 'stl100-signe' && f[1][0][1] !== f[1][1][1]).sort((p, q) => p[1][0][0] - q[1][0][0]);
    expect(signes.length).toBe(2);
    signes.forEach(([, P, , uv], i) => {
      // de face, la droite du lecteur va vers les `s` croissants ; au revers, à l'inverse ; les u croissent dans les deux cas
      expect(Math.sign(P[1][0] - P[0][0])).toBe(i === 0 ? 1 : -1);
      expect(uv[1][0]).toBeGreaterThan(uv[0][0]);
    });
  });
});
}

// T971 : les devantures du 101, rue Saint-Lazare (`numeros/saint_lazare_101.py`) : noms à l'endroit, non étirés, nets, dans leur front, plaques légères.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
const py = c => spawnSync('python3', ['-c', c, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const code = `
import json, sys
sys.path[:0] = sys.argv[1:3]
import numeros
M = dict((f, m) for f, m in numeros.charger('havre').fichiers)['saint_lazare_101.py']
I = M.images()
class R:
    def uv(self, *a): return a[1], a[2], a[3], a[4]
class E:
    rasant = None; couverts = []
    def __getattr__(self, n): return lambda *a, **k: None
class Verre:
    def face(self, *a, **k): pass
E.verre = Verre()
class F:
    jour = (0, 1); E = E(); R = R(); t = (1, 0); n = (0, 1); aere = 1.0
    def __init__(self): self.murs = []
    def q(self, s, d, z): return (s, d, z)
    def mur(self, s0, s1, z0, z1, d, nom, u=(0, 1), v=(0, 1)): self.murs.append((s0, s1, z0, z1, nom, u, v, d))
    def __getattr__(self, n): return lambda *a, **k: None
import boutiques as BO
BO.BOUTIQUES.setdefault('libre', BO.B('telephones', 'T', (0, 0, 0)))   # ajoutée par sa ligne : boutiques_numeros le fait dans une vraie construction
r = {}
for cle, l in (('flambelle', 9.0), ('libre', 6.4)):
    f = F(); M.FACADES[cle](f, 0.0, l, 4.6)
    r[cle] = [dict(nom=nom, s=[s0, s1], z=[z0, z1], d=d, u=list(u), v=list(v), px=[I[nom][0].shape[1], I[nom][0].shape[0]]) for s0, s1, z0, z1, nom, u, v, d in f.murs]
print(json.dumps(dict(images=sorted(I), loin=sorted(M.LOIN), ligne=M.LIGNES['libre']['metier'], poses=r, poids=sum(q[0].shape[0] * q[0].shape[1] for q in I.values()))))
`;

describe.skipIf(py('import numpy, PIL').status !== 0)('devantures du 101, rue Saint-Lazare (T971)', () => {
  const p = py(code), r = p.status === 0 ? JSON.parse(p.stdout) : null;
  it('se chargent et dessinent leurs deux clefs', () => {
    expect(p.stderr).toBe('');
    expect(r.loin).toEqual(['flambelle', 'libre']);
    expect(r.ligne).toBe('telephones');
    expect(r.images.every(n => n.startsWith('stl101-'))).toBe(true);
  });

  it('chaque nom est posé une fois, à l’endroit, peu étiré, net et dans son front', () => {
    for (const [cle, l, nom] of [['flambelle', 9.0, 'stl101-store'], ['flambelle', 9.0, 'stl101-marquise'], ['flambelle', 9.0, 'stl101-caumartin'], ['flambelle', 9.0, 'stl101-neon'], ['flambelle', 9.0, 'stl101-cinema'], ['libre', 6.4, 'stl101-free']]) {
      const q = r.poses[cle].filter(m => m.nom === nom && m.u[1] - m.u[0] > 0.2);
      expect(q.length, nom).toBe(1);
      const [m] = q, large = m.s[1] - m.s[0], haut = m.z[1] - m.z[0], vu = (m.u[1] - m.u[0]) * m.px[0];
      expect(m.u[1]).toBeGreaterThan(m.u[0]); expect(large).toBeGreaterThan(0);
      const etire = large / haut / (vu / ((m.v[1] - m.v[0]) * m.px[1]));
      expect(etire, nom).toBeGreaterThan(0.85); expect(etire, nom).toBeLessThan(1.18);
      expect(vu / large, nom).toBeGreaterThan(22);
      expect(m.s[0]).toBeGreaterThanOrEqual(0); expect(m.s[1]).toBeLessThanOrEqual(l);
    }
  });

  it('les plaques pèsent moins de 14 000 texels en tout', () => {
    expect(r.poids).toBeLessThan(14000);
  });
});
}

// T971 : le 104, rue Saint-Lazare (`numeros/lazare_104.py`). Les noms sont à l'endroit, dans leur boutique, à peine étirés et nets ; la potence « DÖNER » se lit des deux sens.
// Le fichier du numéro seul, sans paquet.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, math, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.lazare_104 as N
plaques = {n: q[0].shape[1::-1] for n, q in N.images().items()}
N.BO = MagicMock(); N.BO.garnir.return_value = (0, 0, 0, ()); N.BO.PROF = MagicMock()   # la pièce vient du lieu
r = {}
for cle, s0, l in (('buffet', 0.0, 10.4), ('broche', 10.6, 7.6)):
    F = MagicMock(); F.q = lambda s, d, z: (s, d, z); F.jour = (0.0, 1.0); F.n = F.t = (0.0, 1.0); dernier = []; F.R.uv = lambda n, u0, u1, v0, v1: (dernier.append(n), (u0, u1, v0, v1))[1]
    poses = []; F.E._verser.side_effect = lambda M, P, *a, **k: poses.append((dernier[-1], P, k['uv']))
    N.FACADES[cle](F, s0, s0 + l, 3.58)
    noms = [(c.args[5], c.args[0], c.args[1], c.args[3] - c.args[2], (c.args[6] if len(c.args) > 6 else (0, 1))) for c in F.mur.call_args_list]
    pentes = []
    for n, (a, b, _, d), uv in poses:                                   # bas gauche, bas droit, haut droit, haut gauche : faces éclairées et pans en pente
        noms.append((n, a[0], b[0], math.dist(a[1:], d[1:]), (uv[0][0], uv[1][0])))
        if n == 'lazare104-toile': pentes.append((a[0], b[0], math.dist(a[1:], d[1:]), uv[0][0] < uv[1][0]))
    r[cle] = dict(s=(s0, s0 + l), noms=noms, pentes=pentes)
print(json.dumps(dict(r=r, plaques=plaques)))`;
const lancer = () => {
  const r = spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};

describe.skipIf(!present)('les deux devantures du 104, rue Saint-Lazare (T971)', () => {
  it('chaque nom est à l’endroit, dans sa boutique, à peine étiré et à 60 texels par mètre au moins', () => {
    const { r, plaques } = lancer();
    const voulus = { buffet: ['lazare104-caisson', 'lazare104-lambrequin'], broche: ['lazare104-nom'] };
    for (const [cle, { s, noms }] of Object.entries(r)) {
      for (const nom of voulus[cle]) {
        const poses = noms.filter(n => n[0] === nom && n[4][1] - n[4][0] > 0.5);
        expect(poses.length).toBeGreaterThan(0);
        for (const [, a, b, h, [u0, u1]] of poses) {
          expect(u1).toBeGreaterThan(u0); expect(a).toBeGreaterThanOrEqual(s[0]); expect(b).toBeLessThanOrEqual(s[1]); expect(b).toBeGreaterThan(a);
          const [l, ph] = plaques[nom], texels = (l * (u1 - u0)) / (b - a);
          expect(texels).toBeGreaterThan(60); expect(Math.abs(texels / (ph / h) - 1)).toBeLessThan(0.2);
        }
      }
    }
  });
  it('« CAFÉ / LE St LAZARE » est sur la toile en pente, à l’endroit et sans étirement', () => {
    const { r, plaques } = lancer();
    const [a, b, h, endroit] = r.buffet.pentes[0];
    expect(endroit).toBe(true); expect(b).toBeGreaterThan(a);
    const [l, ph] = plaques['lazare104-toile'];
    expect(Math.abs((l / (b - a)) / (ph / h) - 1)).toBeLessThan(0.2);
  });
});
}

// T971 : les devantures du 107, rue Saint-Lazare (`numeros/saint_lazare_107.py`) : noms à l'endroit, non étirés, nets, chaque clef posée et dans son front.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
const py = c => spawnSync('python3', ['-c', c, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const code = `
import json, sys
sys.path[:0] = sys.argv[1:3]
import numeros
M = dict((f, m) for f, m in numeros.charger('havre').fichiers)['saint_lazare_107.py']
I = M.images()
class R:
    def uv(self, *a): return a[1], a[2], a[3], a[4]
class E:
    rasant = None
    def _verser(self, *a, **k): pass
class F:
    jour = (0, 1); E = E(); R = R(); t = (1, 0); n = (0, 1)
    def __init__(self): self.murs = []
    def q(self, s, d, z): return (s, d, z)
    def mur(self, s0, s1, z0, z1, d, nom, u=(0, 1), v=(0, 1)): self.murs.append((s0, s1, z0, z1, nom, u, v))
    def __getattr__(self, n): return lambda *a, **k: None
import boutiques as BO
assert BO.BOUTIQUES['marteau']['metier'] == 'bottines'
BO.BOUTIQUES.setdefault('bradier', BO.B('pain', 'T', (0, 0, 0)))   # ajoutée par sa ligne : boutiques_numeros le fait dans une vraie construction
r = {}
for cle, l in (('marteau', 8.0), ('bradier', 6.0)):
    f = F(); M.FACADES[cle](f, 0.0, l, 4.0)
    r[cle] = [dict(nom=nom, s=[s0, s1], z=[z0, z1], u=list(u), px=[I[nom][0].shape[1], I[nom][0].shape[0]], v=list(v)) for s0, s1, z0, z1, nom, u, v in f.murs]
print(json.dumps(dict(images=sorted(I), loin=sorted(M.LOIN), lignes=M.LIGNES, poses=r, poids=sum(q[0].shape[0] * q[0].shape[1] for q in I.values()))))
`;

describe.skipIf(py('import numpy, PIL').status !== 0)('devantures du 107, rue Saint-Lazare (T971)', () => {
  const p = py(code), r = p.status === 0 ? JSON.parse(p.stdout) : null;
  it('se chargent et dessinent leurs deux clefs', () => {
    expect(p.stderr).toBe('');
    expect(r.loin).toEqual(['bradier', 'marteau']);
    expect(r.images.every(n => n.startsWith('stl107-'))).toBe(true);
  });

  it('les noms sont à l’endroit, non étirés, nets et dans leur front', () => {
    for (const [cle, l, nom, n] of [['marteau', 8.0, 'stl107-martiens', 1], ['bradier', 6.0, 'stl107-bradier', 1]]) {
      const q = r.poses[cle].filter(m => m.nom === nom);
      expect(q.length).toBe(n);
      for (const m of q) {
        const large = m.s[1] - m.s[0], haut = m.z[1] - m.z[0], vu = (m.u[1] - m.u[0]) * m.px[0];
        expect(m.u[1]).toBeGreaterThan(m.u[0]); expect(m.s[1]).toBeGreaterThan(m.s[0]);
        expect(large / haut / (vu / m.px[1])).toBeCloseTo(1, 1);
        expect(vu / large).toBeGreaterThan(55);
        expect(m.s[0]).toBeGreaterThanOrEqual(0); expect(m.s[1]).toBeLessThanOrEqual(l);
      }
    }
  });

  it('la boulangerie ajoutée ne mord pas sur la voisine de gauche', () => {
    const [[x], l] = r.lignes.bradier.place;
    expect(x - l / 2).toBeGreaterThanOrEqual(45 + 8 / 2);
  });

  it('le poids des plaques reste sous 0,14 Mio de texels par devanture', () => {
    expect(r.poids * 4).toBeLessThan(4 * 0.14 * 1048576);
  });
});
}

// T971 : le 108-110, rue Saint-Lazare (`numeros/saint_lazare_108.py`) : les noms tiennent dans leur arcade, non étirés et nets, et les triangles restent sous
// les plafonds par boutique (docs/lieux/havre.md). Le fichier du numéro seul, sans paquet.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.saint_lazare_108 as N
images, p, r = N.images(), 4.6, {}
for cle, i, j in (('painjour', 2, 3), ('pharmacie', 4, 5), ('quai', 8, 11), ('verres', 13, 16)):
    F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.R.etals = []; F.q = lambda s, d, z: (s, d, z); F.n = (0, 1); F.t = (1, 0)
    F.arches = [((k + 0.5) * p - 1.5, (k + 0.5) * p + 1.5) for k in range(i, j + 1)]
    N.FACADES[cle](F, i * p, (j + 1) * p, 5.5)
    murs = [c.args for c in F.mur.call_args_list]
    faces = [c.args[1] for c in F.E._verser.call_args_list]
    r[cle] = dict(s=(i * p, (j + 1) * p), triangles=2 * len(murs) + sum(len(f) - 2 for f in faces), absentes=[a[5] for a in murs if a[5] not in images],
                  noms=[(*a[:4], images[a[5]][0].shape[1::-1]) for a in murs if a[5].split('-')[1] in ('pharma', 'lambrequin', 'pain', 'quai', 'drings')])
print(json.dumps(r))`;

describe.skipIf(!present)('les devantures du 108-110, rue Saint-Lazare (T971)', () => {
  const r = present ? spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }) : null;
  it('chaque nom tient dans ses arcades, sans étirement et à 80 texels par mètre au moins', () => {
    expect(r.stderr).toBe('');
    for (const { s, noms, absentes } of Object.values(JSON.parse(r.stdout))) {
      expect(absentes).toEqual([]); expect(noms.length).toBeGreaterThan(0);
      for (const [a, b, z0, z1, [l, h]] of noms) {
        expect(a).toBeGreaterThan(s[0]); expect(b).toBeLessThan(s[1]);
        expect(l / (b - a)).toBeGreaterThan(80); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
      }
    }
  });
  it('les triangles restent sous le plafond de chaque boutique', () => {
    const plafonds = { painjour: 80, pharmacie: 96, quai: 110, verres: 110 };
    for (const [cle, { triangles }] of Object.entries(JSON.parse(r.stdout))) expect([cle, triangles <= plafonds[cle], triangles]).toEqual([cle, true, expect.any(Number)]);
  });
});
}

// T971 : le 43, rue Pasquier (`numeros/pasquier_043.py`), un seul dessin de 15,2 m, le même mur dans `havre` et `pepiniere` :
// le nom est à l'endroit, entier, non étiré, net, au même endroit du mur dans les deux lieux, sous l'entablement et au-dessus de la marquise.
// Le fichier du numéro seul, sans paquet.
{
const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const present = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.pasquier_043 as N
images, H, r = N.images(), 3.58, {}
for lieu, s0, s1 in (('havre', 0.36, 15.56), ('pepiniere', 0.43, 15.63)):
    F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.q = lambda s, d, z: (s, d, z); F.jour = (1, 0); F.etaler.return_value = 0
    N.starbrick(F, s0, s1, H)
    murs = [c.args for c in F.mur.call_args_list]
    nom = [(a[0] - s0, a[1] - a[0], a[2], a[3], a[6:] == ()) for a in murs if a[5] == 'pasquier043-nom']
    r[lieu] = dict(nom=nom, haut=max(a[3] for a in murs), dehors=[a for a in murs if a[0] < s0 - 0.01 or a[1] > s1 + 0.01],
                   absentes=[a[5] for a in murs if a[5] not in images], triangles=2 * len(murs) + sum(len(c.args[1]) - 2 for c in F.E._verser.call_args_list))
r['texels'] = images['pasquier043-nom'][0].shape[1::-1]
print(json.dumps(r))`;

describe.skipIf(!present)('la devanture du 43, rue Pasquier (T971)', () => {
  const r = present ? spawnSync('python3', ['-c', code, outils], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }) : null;
  const lu = () => JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  it('le nom est entier, non étiré, net, et au même endroit du mur dans les deux lieux', () => {
    expect(r.stderr).toBe('');
    const { havre, pepiniere, texels: [l, h] } = lu();
    for (const q of [havre, pepiniere]) {
      expect(q.absentes).toEqual([]); expect(q.dehors).toEqual([]); expect(q.haut).toBeLessThanOrEqual(3.58); expect(q.nom.length).toBe(1);
      const [, large, z0, z1, entier] = q.nom[0];
      expect(large).toBeGreaterThan(0); expect(entier).toBe(true); expect(z0).toBeGreaterThan(2.84);
      expect(l / large).toBeGreaterThan(55); expect((l / large) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
    expect(havre.nom[0][0]).toBeCloseTo(pepiniere.nom[0][0], 2);
  });
  // hors intérieur (boîte, glace et pièces, repris tels quels) : bien sous les 283 de la devanture remplacée
  it('les triangles de la façade restent bas', () => { const { havre, pepiniere } = lu(); expect(havre.triangles).toBeLessThanOrEqual(80); expect(pepiniere.triangles).toBe(havre.triangles); });
});
}

// T971 : la devanture du 102, rue Saint-Lazare (`numeros/saint_lazare_102.py`) : nom à l'endroit, non étiré, net, dans son front.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
const py = c => spawnSync('python3', ['-c', c, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const code = `
import json, sys
sys.path[:0] = sys.argv[1:3]
import numeros
M = dict((f, m) for f, m in numeros.charger('havre').fichiers)['saint_lazare_102.py']
I = M.images()
class R:
    def uv(self, *a): return a[1], a[2], a[3], a[4]
class E:
    rasant = None
    def _verser(self, *a, **k): pass
class F:
    jour = (0, 1); E = E(); R = R(); t = (1, 0); n = (0, 1)
    def __init__(self): self.murs = []
    def q(self, s, d, z): return (s, d, z)
    def mur(self, s0, s1, z0, z1, d, nom, u=(0, 1), v=(0, 1)): self.murs.append((s0, s1, z0, z1, nom, u, v))
    def __getattr__(self, n): return lambda *a, **k: None

r = {}
for cle, l in (('otocos', 3.4),):
    f = F(); M.FACADES[cle](f, 0.0, l, 4.0)
    r[cle] = [dict(nom=nom, s=[s0, s1], z=[z0, z1], u=list(u), px=[I[nom][0].shape[1], I[nom][0].shape[0]], v=list(v)) for s0, s1, z0, z1, nom, u, v in f.murs]
print(json.dumps(dict(images=sorted(I), loin=sorted(M.LOIN), lignes=M.LIGNES, poses=r, poids=sum(q[0].shape[0] * q[0].shape[1] for q in I.values()))))
`;

describe.skipIf(py('import numpy, PIL').status !== 0)('devanture du 102, rue Saint-Lazare (T971)', () => {
  const p = py(code), r = p.status === 0 ? JSON.parse(p.stdout) : null;
  it('se charge et dessine sa clef', () => {
    expect(p.stderr).toBe('');
    expect(r.loin).toEqual(['otocos']);
    expect(r.images.every(n => n.startsWith('stl102-'))).toBe(true);
  });

  it('le nom est à l’endroit, non étiré, net et dans son front', () => {
    for (const [cle, l, nom, n] of [['otocos', 3.4, 'stl102-nom', 1]]) {
      const q = r.poses[cle].filter(m => m.nom === nom);
      expect(q.length).toBe(n);
      for (const m of q) {
        const large = m.s[1] - m.s[0], haut = m.z[1] - m.z[0], vu = (m.u[1] - m.u[0]) * m.px[0];
        expect(m.u[1]).toBeGreaterThan(m.u[0]); expect(m.s[1]).toBeGreaterThan(m.s[0]);
        expect(large / haut / (vu / m.px[1])).toBeCloseTo(1, 1);
        expect(vu / large).toBeGreaterThan(55);
        expect(m.s[0]).toBeGreaterThanOrEqual(0); expect(m.s[1]).toBeLessThanOrEqual(l);
      }
    }
  });

  it('tient entre ses deux voisines', () => {
    const [[x], l] = r.lignes.otocos.place;
    expect(x - l / 2).toBeGreaterThanOrEqual(54.4 + 7.6 / 2); expect(x + l / 2).toBeLessThanOrEqual(68 - 12 / 2);
  });

  it('le poids des plaques reste sous 0,05 Mio de texels', () => {
    expect(r.poids * 4).toBeLessThan(0.05 * 1048576);
  });
});
}

// T971 : les devantures du 109, rue Saint-Lazare (`numeros/saint_lazare_109.py`) : noms à l'endroit, non étirés, nets, chaque clef posée et dans son front.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
const py = c => spawnSync('python3', ['-c', c, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const code = `
import json, sys
sys.path[:0] = sys.argv[1:3]
import numeros
M = dict((f, m) for f, m in numeros.charger('havre').fichiers)['saint_lazare_109.py']
I = M.images()
class R:
    def uv(self, *a): return a[1], a[2], a[3], a[4]
class E:
    rasant = None
    def _verser(self, *a, **k): pass
class F:
    jour = (0, 1); E = E(); R = R(); t = (1, 0); n = (0, 1)
    def __init__(self): self.murs = []
    def q(self, s, d, z): return (s, d, z)
    def mur(self, s0, s1, z0, z1, d, nom, u=(0, 1), v=(0, 1)): self.murs.append((s0, s1, z0, z1, nom, u, v))
    def __getattr__(self, n): return lambda *a, **k: None
import boutiques as BO
for c, m in (('frenac', 'culture'), ('frenac2', 'culture'), ('geodix', 'chaussures')): assert BO.BOUTIQUES[c]['metier'] == m
r = {}
for cle, l in (('frenac', 12.6), ('frenac2', 15.4), ('tamarin', 4.1), ('geodix', 9.0)):
    f = F(); M.FACADES[cle](f, 0.0, l, 4.0)
    r[cle] = [dict(nom=nom, s=[s0, s1], z=[z0, z1], u=list(u), px=[I[nom][0].shape[1], I[nom][0].shape[0]], v=list(v)) for s0, s1, z0, z1, nom, u, v in f.murs]
print(json.dumps(dict(images=sorted(I), loin=sorted(M.LOIN), poses=r, poids=sum(q[0].shape[0] * q[0].shape[1] for q in I.values()))))
`;

describe.skipIf(py('import numpy, PIL').status !== 0)('devantures du 109, rue Saint-Lazare (T971)', () => {
  const p = py(code), r = p.status === 0 ? JSON.parse(p.stdout) : null;
  it('se chargent et dessinent leurs quatre clefs', () => {
    expect(p.stderr).toBe('');
    expect(r.loin).toEqual(['frenac', 'frenac2', 'geodix', 'tamarin']);
    expect(r.images.every(n => n.startsWith('stl109-'))).toBe(true);
  });

  it('les noms sont à l’endroit, non étirés, nets et dans leur front', () => {
    for (const [cle, l, nom, n] of [['frenac', 12.6, 'stl109-bandeau', 2], ['frenac2', 15.4, 'stl109-bandeau', 3], ['geodix', 9.0, 'stl109-neox', 1], ['tamarin', 4.1, 'stl109-tamarin', 1]]) {
      const q = r.poses[cle].filter(m => m.nom === nom);
      expect(q.length).toBe(n);
      for (const m of q) {
        const large = m.s[1] - m.s[0], haut = m.z[1] - m.z[0], vu = (m.u[1] - m.u[0]) * m.px[0];
        expect(m.u[1]).toBeGreaterThan(m.u[0]); expect(m.s[1]).toBeGreaterThan(m.s[0]);
        expect(large / haut / (vu / m.px[1])).toBeCloseTo(1, 1);
        expect(vu / large).toBeGreaterThan(55);
        expect(m.s[0]).toBeGreaterThanOrEqual(0); expect(m.s[1]).toBeLessThanOrEqual(l);
      }
    }
  });

  it('le poids des plaques reste sous 0,14 Mio de texels par devanture', () => {
    expect(r.poids * 4).toBeLessThan(4 * 0.14 * 1048576);
  });
});
}

// T971 : le 111, rue Saint-Lazare (`numeros/saint_lazare_111.py`, brasserie Garnier) : ses trois inscriptions à l'endroit, non étirées, nettes,
// et la part de textures (0,05 Mio au plus : marge du lieu). Python.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
// un front de pacotille : il note chaque face texturée [nom, largeur, hauteur, normale vers la rue, image retournée]
const CODE = `import json, math, sys
sys.path[:0] = sys.argv[1:3]
import numeros
N = numeros.charger('havre'); I = N.images(); P = N.facades['garnier']
VUS = []
class R:
    def uv(s, nom, u0, u1, v0, v1): R.nom = nom; return u0, u1, v0, v1
class E:
    rasant, couverts = None, []
    def _verser(s, M, pts, n, lisse, uv):
        droite = (-n[1], n[0]); sens = (pts[1][0] - pts[0][0]) * droite[0] + (pts[1][1] - pts[0][1]) * droite[1]
        VUS.append([R.nom, math.dist(pts[0][:2], pts[1][:2]), pts[3][2] - pts[0][2], (sens > 0) == (uv[1][0] > uv[0][0])])
    def rel(s, *a): pass
class F:
    R, E, t, n, jour = R(), E(), (1, 0), (0, 1), (0, 1)
    def q(s, a, d, z): return (a, -d, z)
    def mur(s, a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1)): VUS.append([nom, b - a, z1 - z0, u[1] > u[0] and b > a])
    def __getattr__(s, q): return lambda *a, **k: 0
P(F(), 0.0, 11.0, 4.6)
print(json.dumps([VUS, {k: [v[0].shape[1], v[0].shape[0]] for k, v in I.items() if k.startswith('111-')}]))`;
const r = spawnSync('python3', ['-c', CODE, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const [vus, images] = r.status === 0 ? JSON.parse(r.stdout) : [[], {}];
const noms = ['111-nom', '111-service', '111-cartouche'];
// le nom du bandeau est posé en trois morceaux (le bord étiré de part et d'autre) : on juge le plus large de chaque image
const lettres = noms.map(n => vus.filter(v => v[0] === n).sort((a, b) => b[1] - a[1])[0]).filter(Boolean);

describe.skipIf(spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('111, rue Saint-Lazare', () => {
  it('le fichier se dessine', () => expect(r.stderr).toBe(''));

  it('le nom, le lambrequin et le cartouche se lisent à l\'endroit, non étirés et nets', () => {
    expect(lettres.map(v => v[0]).sort()).toEqual([...noms].sort());
    for (const [nom, l, h, droit] of lettres) {
      const [w, t] = images[nom];
      expect(droit, nom).toBe(true);
      expect(l / h / (w / t), nom).toBeGreaterThan(0.93);
      expect(l / h / (w / t), nom).toBeLessThan(1.07);
      expect(w / l, nom).toBeGreaterThan(29);
    }
  });

  it('la part de textures tient (9 800 texels, 0,05 Mio avec les mipmaps)', () => {
    expect(Object.values(images).reduce((s, [w, h]) => s + w * h, 0)).toBeLessThanOrEqual(9800);
  });
});
}

// T971 : le 117, rue Saint-Lazare (`numeros/saint_lazare_117.py`) : les deux noms à l'endroit, non étirés, nets, lisibles des deux côtés du caisson,
// et la part de textures. Python.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
// un front de pacotille : il note chaque face texturée [nom, largeur, hauteur, sens (vers la rue 1, sinon le côté du flanc), image retournée]
const CODE = `import json, math, sys
sys.path[:0] = sys.argv[1:3]
import numeros
N = numeros.charger('havre'); I = N.images(); VUS = {}
class R:
    def uv(s, nom, u0, u1, v0, v1): R.nom = nom; return u0, u1, v0, v1
class E:
    rasant = None; couverts = []
    def rel(s, *a, **k): pass
    def _verser(s, M, pts, n, lisse, uv):
        x, y = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]                   # du bord gauche au bord droit de l'image
        droite = (-n[1], n[0])                                                # la droite de qui regarde la face
        VUS[max(VUS)].append([R.nom, math.hypot(x, y), pts[2][2] - pts[1][2], n[0], (x * droite[0] + y * droite[1] < 0) != (uv[1][0] < uv[0][0])])
class F:
    R, E, t, n, jour = R(), E(), (1, 0), (0, -1), (0, -1)
    def q(s, a, d, z): return (a, -d, z)
    def mur(s, a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1)): VUS[max(VUS)].append([nom, b - a, z1 - z0, 0, u[1] <= u[0] or b <= a])
    def __getattr__(s, q): return lambda *a, **k: 0
import boutiques as BO
BO.garnir = lambda q: (0, 0, 0, 0); BO.BOUTIQUES.setdefault('beykoz', {'rang': 'T'})
for i, (clef, l) in enumerate((('crousti', 8.0), ('beykoz', 5.2))): VUS[i] = []; N.facades[clef](F(), 0.0, l, 4.3)
print(json.dumps([VUS, {k: [v[0].shape[1], v[0].shape[0]] for k, v in I.items() if k.startswith('117-')}]))`;
const r = spawnSync('python3', ['-c', CODE, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const [vus, images] = r.status === 0 ? JSON.parse(r.stdout) : [{}, {}];
const faces = nom => Object.values(vus).flat().filter(v => v[0] === nom);

describe.skipIf(spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('117, rue Saint-Lazare', () => {
  it('le fichier se dessine', () => expect(r.stderr).toBe(''));

  it('chaque nom est là, jamais en miroir', () => {
    expect(faces('117-kfd').length).toBe(3);                      // le bandeau et les deux caissons du premier
    expect(faces('117-kfd-store').length).toBe(2); // deux des trois stores
    expect(faces('117-beykoz').map(v => v[3]).sort()).toEqual([-1, 0, 1]); // la face et les deux flancs
    expect(Object.values(vus).flat().filter(v => v[4]).map(v => v[0]).filter(n => /kfd|beykoz|doner/.test(n))).toEqual([]);
  });

  it('les noms ne sont pas étirés et restent nets de face', () => {
    for (const nom of ['117-kfd', '117-kfd-store', '117-beykoz', '117-doner']) {
      const [w, t] = images[nom];
      for (const [, l, h, cote] of faces(nom)) {
        if (cote) continue;
        expect(l / h / (w / t), nom).toBeGreaterThan(0.87);
        expect(l / h / (w / t), nom).toBeLessThan(1.13);
        expect(w / l, nom).toBeGreaterThan(30);
      }
    }
  });

  it('la part de textures tient (16 000 texels)', () => {
    expect(Object.values(images).reduce((s, [w, h]) => s + w * h, 0)).toBeLessThanOrEqual(16000);
  });
});
}

// T971 : le 119, rue Saint-Lazare (`numeros/saint_lazare_119.py`) : le nom à l'endroit, non étiré, net, le M aussi sur les deux faces de sa potence,
// et la part de textures de la gare. Python.
{
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
// un front de pacotille : il note chaque face texturée [nom, largeur, hauteur, normale vers la rue, image retournée]
const CODE = `import json, math, sys
sys.path[:0] = sys.argv[1:3]
import numeros
N = numeros.charger('havre'); I = N.images(); P = N.facades['mcdonard']
import boutiques as BO
BO.BOUTIQUES['mcdonard'] = dict(metier='grill', pieces=None, rang0=0, fond=None, rang='T')
VUS = []
class R:
    def uv(s, nom, u0, u1, v0, v1): R.nom = nom; return u0, u1, v0, v1
class E:
    rasant, couverts = None, []
    def _verser(s, M, pts, n, lisse, uv):
        droite = (-n[1], n[0]); sens = (pts[1][0] - pts[0][0]) * droite[0] + (pts[1][1] - pts[0][1]) * droite[1]
        VUS.append([R.nom, math.dist(pts[0][:2], pts[1][:2]), pts[3][2] - pts[0][2], (sens > 0) == (uv[1][0] > uv[0][0])])
    def rel(s, *a): pass
class F:
    R, E, t, n, jour = R(), E(), (1, 0), (0, 1), (0, 1)
    def q(s, a, d, z): return (a, -d, z)
    def mur(s, a, b, z0, z1, d, nom, u=(0, 1), v=(0, 1)): VUS.append([nom, b - a, z1 - z0, u[1] > u[0] and b > a])
    def __getattr__(s, q): return lambda *a, **k: 0
P(F(), 0.0, 9.0, 4.6)
print(json.dumps([VUS, {k: [v[0].shape[1], v[0].shape[0]] for k, v in I.items() if k.startswith('119-')}]))`;
const r = spawnSync('python3', ['-c', CODE, commun, carte], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const [vus, images] = r.status === 0 ? JSON.parse(r.stdout) : [[], {}];
const lettres = vus.filter(v => ['119-mot', '119-store-mot', '119-m'].includes(v[0]));

describe.skipIf(spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('119, rue Saint-Lazare', () => {
  it('le fichier se dessine', () => expect(r.stderr).toBe(''));

  it('les deux noms, le M du bandeau et les deux faces de la potence se lisent à l\'endroit, non étirés et nets', () => {
    expect(lettres.map(v => v[0]).sort()).toEqual(['119-m', '119-m', '119-m', '119-mot', '119-store-mot']);
    for (const [nom, l, h, droit] of lettres) {
      const [w, t] = images[nom];
      expect(droit, nom).toBe(true);
      expect(l / h / (w / t), nom).toBeGreaterThan(0.93);
      expect(l / h / (w / t), nom).toBeLessThan(1.07);
      expect(w / l, nom).toBeGreaterThan(60);
    }
  });

  it('la part de textures tient (27 000 texels)', () => {
    expect(Object.values(images).reduce((s, [w, h]) => s + w * h, 0)).toBeLessThanOrEqual(27000);
  });
});
}
