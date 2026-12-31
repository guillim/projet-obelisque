// Les essais propres à un numéro de rue (`tools/lieux/commun/numeros/`), un `describe` par numéro. Un essai qui lance un sous-processus est retenu à chaque PR
// (`selection.mjs`) : un fichier par numéro dépassait le plafond des essais toujours lancés (`selection.test.mjs`). Un numéro nouveau s'ajoute ici.
// Le fichier du numéro seul, sans paquet ; un numéro est sauté sans python3, numpy ou Pillow.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const outils = path.resolve(import.meta.dirname, '../../tools/lieux');
const commun = path.join(outils, 'commun');
const python = (code, ...args) => spawnSync('python3', ['-c', code, ...args], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
/** Ce qu'un lancement imprime (du JSON), sans rien sur la sortie d'erreur. */
const lu = r => { expect(r.stderr).toBe(''); return JSON.parse(r.stdout); };
const aPython = spawnSync('python3', ['-V']).status === 0;
const present = python('import numpy, PIL').status === 0;

// T826, 8 rue du Cloître-Notre-Dame : noms dans la largeur, non étirés et nets ; joues du store écrites des deux bouts, à l'endroit.
describe.skipIf(!present)('les deux devantures du 8, rue du Cloître-Notre-Dame (T826)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.cloitre_008 as N
images, r = N.images(), {}
N.aplat = MagicMock()
for cle, l in (('rosace', 6.6), ('jongleur', 5.4)):
    F = MagicMock(); F.t, F.n = (1.0, 0.0), (0.0, -1.0); F.q = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda nom, *_: (0, 1, 0, 1)
    N.FACADES[cle](F, 0.0, l, 3.6)
    murs = [(*c.args[:4], c.args[5], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list]
    libres = [dict(nom=n.args[0], p=v.args[1], vers=v.args[2], uv=v.kwargs['uv']) for n, v in zip(F.R.uv.call_args_list, F.E._verser.call_args_list)]
    r[cle] = dict(l=l, murs=murs, joues=[q for q in libres if 'joue' in q['nom']], loin=len(N.LOIN[cle]))
print(json.dumps(r))`;
const lancer = () => lu(python(code, outils));

  it('chaque nom est dans la largeur de sa boutique, sans étirement, à 80 texels par mètre au moins', () => {
    const r = lancer();
    expect(Object.keys(r)).toEqual(['rosace', 'jongleur']);
    for (const { l, murs } of Object.values(r)) {
      const noms = murs.filter(m => /rosace$|lambr/.test(m[4]));
      expect(noms.length).toBe(r.rosace.l === l ? 2 : 1);
      for (const [a, b, z0, z1, , [w, h]] of noms) {
        expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(l); expect(z0).toBeGreaterThan(2);
        expect(w / (b - a)).toBeGreaterThan(80); expect((w / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
      }
    }
  });
  it('les deux joues du store se lisent de leur côté : le texte va de gauche à droite pour qui les regarde', () => {
    for (const { l, joues } of Object.values(lancer())) {
      expect(joues.length).toBe(2);
      for (const { p, vers, uv } of joues) {
        const bout = Math.sign(vers[0]);
        expect(p[0][0] < l / 2 ? -1 : 1).toBe(bout);
        // la droite de qui regarde ce bout : le large (d croissant) à l'ouest, le mur à l'est
        expect(Math.sign((p[1][1] - p[0][1]) * -bout)).toBe(1);
        expect(uv[1][0]).toBeGreaterThan(uv[0][0]);
      }
    }
  });
});

// T824, 15 place Dauphine (Restaurant Paul) : les mots dans la largeur, à l’endroit, non étirés et nets.
describe.skipIf(!present)('la devanture du 15, place Dauphine (T824)', () => {
  const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.dauphine_015 as N
tailles = {n: v[0].shape[1::-1] for n, v in N.images().items()}
F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.t = (1, 0); F.jour = (0, 1, 0)
N.FACADES['dauphine-30'](F, 10.0, 13.1, 3.2)
print(json.dumps(dict(murs=[(*c.args[:4], c.args[5], tailles[c.args[5]]) for c in F.mur.call_args_list], loin=len(N.LOIN['dauphine-30']))))`;

  it('ses mots sont sur des plaques à l’endroit, non étirées, à 60 texels par mètre au moins et dans la largeur', () => {
    const { murs, loin } = lu(python(code, outils));
    expect(loin).toBeGreaterThan(0);
    const noms = murs.filter((m) => /bandeau|lambrequin/.test(m[4]));
    expect(noms.length).toBe(2);
    for (const [a, b, z0, z1, , [l, h]] of noms) {
      // le lambrequin déborde de 4 cm de chaque côté, comme le store
      expect(a).toBeGreaterThanOrEqual(9.95); expect(b).toBeLessThanOrEqual(13.15); expect(b).toBeGreaterThan(a); expect(z1).toBeGreaterThan(z0);
      expect(l / (b - a)).toBeGreaterThan(100); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 0);
    }
  });
});

// T751 : le 41, rue Godot-de-Mauroy (`numeros/godot_041.py`). Les deux noms tiennent dans leur boutique, non étirés et nets, et les baies restent dégagées.
describe.skipIf(!present)('les deux devantures du 41, rue Godot-de-Mauroy (T751)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import devantures_outils as DO
import numeros.godot_041 as N
aplats = []
N.aplat = lambda F, a, b, z0, z1, d, nom: aplats.append((cle, a, b, z0, z1))
N.BO = MagicMock()                       # la pièce (fond, objets) vient du lieu : ici seul le bois compte
N.BO.garnir.return_value = (0, 0, 0, ())
images, r = N.images(), {}
for cle, (_, s0, l, dessin, *_) in N.LIGNES.items():
    F = MagicMock(); F.etaler.return_value = 0; F.R.uv.return_value = (0, 1, 0, 1)
    N.FACADES[dessin](F, s0, s0 + l, 3.6)
    r[cle] = dict(s=(s0, s0 + l), noms=[(*c.args[:4], c.args[5], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list if c.args[5] in ('godot041-planche', 'godot041-majouja')],
                  glaces=[c.args[:4] for c in F.verre.call_args_list], bois=[p[1:] for p in aplats if p[0] == cle])
print(json.dumps(r))`;
const lancer = () => lu(python(code, outils));

  it('chaque boutique porte son nom, dans sa largeur, à l’endroit, sans étirement et à 80 texels par mètre au moins', () => {
    const r = lancer();
    expect(Object.keys(r)).toEqual(['barque', 'pinson']);
    for (const { s, noms } of Object.values(r)) {
      expect(noms.length).toBe(1);
      const [a, b, z0, z1, , [l, h]] = noms[0];
      expect(a).toBeGreaterThan(s[0]); expect(b).toBeLessThan(s[1]); expect(b).toBeGreaterThan(a); expect(z0).toBeGreaterThan(2.6);
      expect(l / (b - a)).toBeGreaterThan(80); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
  });
  it('aucun bois ne bouche le milieu d’une glace', () => {
    for (const { glaces, bois } of Object.values(lancer())) {
      expect(glaces.length).toBeGreaterThan(1);
      for (const [a, b, z0, z1] of glaces) {
        const x = (a + b) / 2, z = (z0 + z1) / 2;
        expect(bois.filter(([c, d, e, f]) => c < x && x < d && e < z && z < f)).toEqual([]);
      }
    }
  });
});

// T823 : le 6, rue de l'Amiral-de-Coligny (`numeros/coligny_006.py`). Chaque nom tient dans sa boutique, à l'endroit, non étiré et net, et les glaces restent dégagées.
describe.skipIf(!present)('les trois devantures du 6, rue de l’Amiral-de-Coligny (T823)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import devantures_outils as DO
import numeros.coligny_006 as N
aplats = []
N.aplat = lambda F, a, b, z0, z1, d, nom: d >= 0 and aplats.append((a, b, z0, z1))     # derrière la glace : le fond
images, r = N.images(), {}
for cle, l, nom in (('v_cafpy', 4.6, 'cafpy'), ('v_paristourisme', 4.6, 'paris'), ('v_fumoir', 14.0, 'fumoir')):
    F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); aplats.clear()
    N.FACADES[cle](F, 10.0, 10.0 + l, 4.16)
    r[cle] = dict(s=(10.0, 10.0 + l), noms=[(*c.args[:4], [n * (c.args[k][1] - c.args[k][0] if len(c.args) > k else 1) for n, k in zip(images[c.args[5]][0].shape[1::-1], (6, 7))]) for c in F.mur.call_args_list if c.args[5] == 'coligny006-' + nom],
                  glaces=[c.args[:4] for c in F.verre.call_args_list], bois=list(aplats), loin=cle in N.LOIN)
print(json.dumps(r))`;
const lancer = () => lu(python(code, outils));

  it('chaque boutique porte son nom, dans sa largeur, à l’endroit, sans étirement et à 80 texels par mètre au moins', () => {
    for (const [cle, { s, noms, loin }] of Object.entries(lancer())) {
      expect(loin).toBe(true);
      expect(noms.length).toBe(cle === 'v_paristourisme' ? 2 : 1);
      for (const [a, b, z0, z1, [l, h]] of noms) {
        expect(a).toBeGreaterThan(s[0]); expect(b).toBeLessThan(s[1]); expect(b).toBeGreaterThan(a); expect(z0).toBeGreaterThanOrEqual(2.6);
        expect(l / (b - a)).toBeGreaterThan(80); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
      }
    }
  });
  it('aucun aplat ne bouche le milieu d’une glace', () => {
    for (const { glaces, bois } of Object.values(lancer())) {
      expect(glaces.length).toBeGreaterThan(1);
      for (const [a, b, z0, z1] of glaces) {
        const x = (a + b) / 2, z = (z0 + z1) / 2;
        expect(bois.filter(([c, d, e, f]) => c < x && x < d && e < z && z < f)).toEqual([]);
      }
    }
  });
});

// T824 : le 19, place Dauphine (`numeros/dauphine_019.py`). Le nom de chaque store va à l'endroit, sans étirement, à 80 texels par mètre au moins, et le tout tient en 40 triangles.
describe.skipIf(!present)('les deux devantures du 19, place Dauphine (T824)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.dauphine_019 as N
chasses, serif = [], N.serif
def note(p, x0, x1, z, h, texte, c, esp=0.07, *a):
    chasses.append([texte, (x1 - x0) / h / (sum(N.SERIF[q][0] for q in texte) + esp * (len(texte) - 1))]); serif(p, x0, x1, z, h, texte, c, esp, *a)
N.serif = note
images, r = N.images(), {}
for cle, store in (('dauphine-27', 'dauphine019-store2'), ('dauphine-28', 'dauphine019-store1')):
    F = MagicMock(); F.R.uv.return_value = (0, 1, 0, 1); F.jour = (0, 1); F.q.side_effect = lambda s, d, z: (s, d, z)
    N.FACADES[cle](F, 10.0, 13.2, 3.45)
    m = [c for c in F.mur.call_args_list if c.args[5] == store]
    a, b, z0, z1 = m[0].args[:4]
    h, l = images[store][0].shape[:2]
    lunes = [(c.args[1], c.kwargs['uv']) for c in F.E._verser.call_args_list]
    r[cle] = dict(n=len(m), s=(a, b), z=(z0, z1), px=(l / (b - a), h / (z1 - z0)), uv=m[0].args[6:], lunes=lunes,
                  tri=2 * (F.mur.call_count + F.plat.call_count + F.joue.call_count + F.E._verser.call_count), loin=cle in N.LOIN)
print(json.dumps(dict(r=r, chasses=chasses)))`;
let sortie;
const tout = () => (sortie ??= lu(python(code, outils))), lancer = () => tout().r;

  it('aucun nom n’est écrasé : chaque ligne garde au moins 80 % de sa chasse normale', () => {
    const { chasses } = tout();
    expect(new Set(chasses.map(q => q[0]))).toEqual(new Set(['LE CAVEAU DU PALAIS', 'RESTAURANT - CAFE']));
    for (const [texte, k] of chasses) { expect(k, texte).toBeGreaterThan(0.8); expect(k, texte).toBeLessThan(1.05); }
  });
  it('chaque store porte son nom à l’endroit, sans étirement, à 80 texels par mètre au moins', () => {
    for (const { n, s, z, px, uv, loin } of Object.values(lancer())) {
      expect(loin).toBe(true);
      expect(n).toBe(1);
      expect(uv).toEqual([]);                                   // la plaque entière, non retournée
      expect(s[1]).toBeGreaterThan(s[0]); expect(z[1]).toBeGreaterThan(z[0]);
      expect(px[0]).toBeGreaterThan(80); expect(px[0] / px[1]).toBeCloseTo(1, 1);
    }
  });
  it('les arcades se lisent à l’endroit et la boutique coûte 40 triangles au plus', () => {
    const r = lancer();
    let tri = 0;
    for (const { lunes, tri: t } of Object.values(r)) {
      tri += t;
      expect(lunes.length).toBeGreaterThan(0);
      for (const [points, uv] of lunes) for (let i = 1; i < points.length; i++) for (let j = i + 1; j < points.length; j++)
        expect((points[j][0] - points[i][0]) * (uv[j][0] - uv[i][0])).toBeGreaterThanOrEqual(0);
    }
    expect(tri).toBeLessThanOrEqual(40);
  });
});

// T824, 13 place du Pont-Neuf (Taverne Henry IV, Raphaël Bedos). On teste le fichier du numéro, pas le paquet livré.
describe.skipIf(!present)('les devantures du 13, place du Pont-Neuf (T824)', () => {
  const ici = c => path.resolve(import.meta.dirname, c);
  const pontneuf = code => lu(python(`import sys, json, re\nsys.path[:0] = [sys.argv[1] + '/lieux/commun', sys.argv[1] + '/lieux', sys.argv[1] + '/map']\nimport numeros.pontneuf_013 as N\n${code}`, ici('../../tools')));
  it('se branche sur une clef qui existe, avec sa vue lointaine', () => {
    const r = pontneuf('print(json.dumps([N.LIEU, list(N.FACADES), list(N.LOIN)]))');
    expect(r).toEqual(['pontneuf', ['dauphine-3'], ['dauphine-3']]);
    expect(fs.readFileSync(ici('../../tools/lieux/pontneuf/fiche.json'), 'utf8')).toMatch(/dauphine-3/);
  });
  it('le côté ouest va du coin sud-ouest au coin nord-ouest du pavillon de la fiche', () => {
    const P = JSON.parse(fs.readFileSync(ici('../../tools/lieux/pontneuf/fiche.json'), 'utf8')), trouve = o => o && typeof o === 'object' ? (Array.isArray(o.masses) ? o.masses : Object.values(o).map(trouve).find(Boolean)) : null;
    const poly = trouve(P)[0].poly, no = pontneuf('print(json.dumps(list(N.NO_SO)))');
    const paires = poly.flatMap(a => poly.map(b => [b[0] - a[0], b[1] - a[1]]));
    expect(paires.some(([x, y]) => Math.abs(x - no[0]) < 0.05 && Math.abs(y - no[1]) < 0.05)).toBe(true);
  });
  it('chaque plaque est préfixée, posée par le dessin, et les enseignes se détachent de leur fond', () => {
    const r = pontneuf(`I = N.images()
src = open(N.__file__).read()
def contraste(a):\n    from PIL import Image\n    im = Image.fromarray(a)
    h = im.convert('L').histogram(); n = sum(h)
    def q(p):
        c = 0
        for i, v in enumerate(h):
            c += v
            if c >= p * n: return i
    return q(0.995) - q(0.005)
print(json.dumps({k: [contraste(v[0] if isinstance(v, tuple) else v), len(re.findall("'%s'" % k, src))] for k, v in I.items()}))`);
    for (const [k, [c, n]] of Object.entries(r)) { expect(k).toMatch(/^pontneuf013-/); expect(n, `${k} déclarée et posée`).toBeGreaterThan(1); }
    for (const k of ['arc', 'porte', 'cafe', 'petite', 'bedos']) expect(r[`pontneuf013-${k}`][0], k).toBeGreaterThan(80);
  });
});

// T747 : un fichier par numéro (`tools/lieux/commun/numeros/`), trouvé tout seul, sans que deux numéros se marchent dessus. Python seul, sans numpy ni Pillow ;
// sauté là où python3 manque.
const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'numeros-'));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));

/** Un fichier de numéro : `lignes` est du Python, `dessins` les clefs dessinées, `images` les noms de ses plaques. */
const numero = ({ lieu = 'ici', lignes = '{}', dessins = [], images = [] } = {}) => `LIEU = '${lieu}'
LIGNES = ${lignes}
FACADES = {${dessins.map(c => `'${c}': print`).join(', ')}}
LOIN = {${dessins.map(c => `'${c}': ()`).join(', ')}}
def images(): return {${images.map(n => `'${n}': 0`).join(', ')}}
`;
const ligne = (cle, nom, metier = 'tables') => `('GE', 10, 4, '${cle}', ${nom === null ? 'None' : `'${nom}'`}, '${metier}', 'T', 'A', {})`;
const LISTE = `[('GE', 10, 4, 'a', 'A', 'tables', 'T', 'A', {'fond': 'f1', 'pieces': ('p',)}), ('GE', 20, 4, 'b', 'B', 'vide', 'T', 'A', {}), ('GO', 30, 4, 'a', None, 0, 0, 0, {})]`;

/** Écrit les fichiers dans un dossier neuf, charge le lieu `ici` et rend ce qu'imprime `code` (du JSON). */
function charger(fichiers, code) {
  const d = fs.mkdtempSync(path.join(racine, 'd-'));
  for (const [nom, texte] of Object.entries(fichiers)) fs.writeFileSync(path.join(d, nom), texte);
  const r = python(`import json, sys\nsys.path.insert(0, sys.argv[1])\nimport numeros\nN = numeros.charger('ici', sys.argv[2])\nLISTE = ${LISTE}\n${code}`, commun, d);
  return { erreur: r.stderr.trim(), ok: r.status === 0, lu: r.status === 0 ? JSON.parse(r.stdout) : null };
}
const appliquer = "r, rangs = N.appliquer(LISTE, (('fx', ('q',)),))\nprint(json.dumps([r, rangs]))";

describe.skipIf(!aPython)('numeros (T747)', () => {
  it('trouve les fichiers du lieu dans l’ordre de leurs noms, et laisse ceux d’un autre lieu', () => {
    const r = charger({ 'rue_012.py': numero({ images: ['deux'] }), 'rue_008.py': numero({ images: ['un'] }), 'ailleurs_001.py': numero({ lieu: 'autre', images: ['un'] }), '_note.py': 'raise Exception' },
      'print(json.dumps([[f for f, _ in N.fichiers], list(N.images())]))');
    expect(r.erreur).toBe('');
    expect(r.lu).toEqual([['rue_008.py', 'rue_012.py'], ['un', 'deux']]);
  });

  it('une clef ou un nom d’image pris deux fois : l’erreur nomme les deux fichiers', () => {
    for (const [a, b] of [[{ dessins: ['a'] }, { dessins: ['a'] }], [{ lignes: `{'a': ${ligne('neuf', 'N')}}` }, { lignes: `{'neuf': ${ligne('neuf', 'M')}}` }]]) {
      const r = charger({ 'rue_008.py': numero(a), 'rue_012.py': numero(b) }, 'print(0)');
      expect(r.ok).toBe(false);
      expect(r.erreur).toMatch(/clef de boutique « (a|neuf) » est prise par rue_008\.py et par rue_012\.py/);
    }
    const r = charger({ 'rue_008.py': numero({ images: ['x'] }), 'rue_012.py': numero({ images: ['x'] }) }, 'N.images()');
    expect(r.erreur).toMatch(/« x » est pris par rue_008\.py et par rue_012\.py/);
    expect(charger({ 'rue_008.py': numero({ images: ['x'] }) }, "N.images({'x'})").erreur).toMatch(/la feuille du lieu et par rue_008\.py/);
  });

  it('un fichier incomplet, ou un dessin sans ligne, arrête tout', () => {
    for (const [texte, dit] of [["LIEU = 'ici'\nFACADES, LOIN = {}, {}\n", 'images()'], ['', 'LIEU'], ["LIEU = 'ici'\nFACADES = {'a': print}\nLOIN = {}\ndef images(): return {}\n", 'LOIN']]) {
      const r = charger({ 'rue_008.py': texte }, 'print(0)');
      expect(r.erreur).toContain('rue_008.py'); expect(r.erreur).toContain(dit);
    }
    expect(charger({ 'rue_008.py': numero({ dessins: ['zz'] }) }, appliquer).erreur).toMatch(/rue_008\.py : FACADES dessine zz/);
  });

  it('une ligne reprise garde sa place et son rang ; renommée, ses autres fronts la suivent', () => {
    const r = charger({ 'rue_008.py': numero({ lignes: `{'a': ${ligne('z', 'Z')}}` }) }, appliquer);
    expect(r.erreur).toBe('');
    const [liste, rangs] = r.lu;
    expect(liste.map(q => q[3])).toEqual(['z', 'b', 'z']); expect(rangs).toEqual([0, 1, 2]);
    // le restaurant qui en remplace un prend son décor
    expect(liste[0][8]).toEqual({ fond: 'f1', pieces: ['p'] });
  });

  it('une boutique ajoutée va à la fin : ni son rang ni son décor ne dépendent des autres numéros', () => {
    const neuf = { 'rue_012.py': numero({ lignes: `{'n': ${ligne('n', 'N')}}` }) };
    const seul = charger(neuf, appliquer).lu, avec = charger({ ...neuf, 'rue_008.py': numero({ lignes: `{'m': ${ligne('m', 'M')}}` }) }, appliquer).lu;
    const de = ([l, r]) => { const i = l.findIndex(q => q[3] === 'n'); return [l[i], r[i]]; };
    expect(de(avec)).toEqual(de(seul));
    expect(seul[0].slice(0, 3).map(q => q[3])).toEqual(['a', 'b', 'a']); expect(seul[1].slice(0, 3)).toEqual([0, 1, 2]);
    expect(de(seul)[0][8]).toEqual({ fond: 'fx', pieces: ['q'] });
  });
});

// T826 : le 23, rue d'Arcole (`numeros/arcole_023.py`) : noms sur la boutique, non étirés et nets ; « CAFE » sur la joue gauche du seul café, à l'endroit.
describe.skipIf(!present)('les deux devantures du 23, rue d’Arcole (T826)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.arcole_023 as N
N.aplat = MagicMock()
images, r = N.images(), {}
for cle, l in (('galerie', 5.4), ('tours', 6.6)):
    F = MagicMock(); F.t, F.jour = (1.0, 0.0), (0.0, -1.0); F.q = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda nom, u0, u1, v0, v1: (u0, u1, v0, v1)
    N.FACADES[cle](F, 10.0, 10.0 + l, 3.9)
    nom = 'arcole023-' + cle
    joues = [dict(p=c.args[1], uv=c.kwargs['uv']) for c in F.E._verser.call_args_list if len({round(p[0], 3) for p in c.args[1]}) == 1]
    r[cle] = dict(l=l, noms=[c.args[:4] for c in F.mur.call_args_list if c.args[5] == nom], px=images[nom][0].shape[1::-1], joues=joues, loin=cle in N.LOIN)
print(json.dumps(r))`;
const lancer = () => lu(python(code, outils));

  it('chaque nom est sur sa boutique, sans étirement, à 80 texels par mètre au moins', () => {
    const r = lancer();
    for (const { l, noms, px: [w, h], loin } of Object.values(r)) {
      expect(loin).toBe(true); expect(noms.length).toBe(1);
      const [a, b, z0, z1] = noms[0];
      expect(a).toBeGreaterThanOrEqual(10); expect(b).toBeLessThanOrEqual(10 + l + 1e-9); expect(z0).toBeGreaterThan(2.4);
      expect(w / (b - a)).toBeGreaterThan(80); expect((w / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
  });

  it('le café seul a une joue lettrée, à gauche après la porte de l’immeuble, à l’endroit', () => {
    const { galerie, tours } = lancer();
    expect(galerie.joues).toEqual([]);
    expect(tours.joues.length).toBe(1);
    const { p, uv } = tours.joues[0];
    expect(p[0][0]).toBeGreaterThan(10.5); expect(p[0][0]).toBeLessThan(tours.noms[0][0]);
    for (let i = 0; i < 4; i++) expect(uv[i][0] > 0.5).toBe(p[i][1] > 0.5);
  });
});

// T825 : le 3, boulevard du Palais (`numeros/palais_003.py`) : noms sur la boutique, non étirés et nets ; chaque boutique a sa forme au loin.
describe.skipIf(!present)('les deux devantures du 3, boulevard du Palais (T825)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.palais_003 as N
N.aplat = MagicMock()
images, r = N.images(), {}
for cle, l, nom in (('palais-6', 4.8, 'palais003-enseigne'), ('palais-7', 3.2, 'palais003-nom')):
    F = MagicMock(); F.t, F.n = (1.0, 0.0), (0.0, -1.0); F.q = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, u0, u1, v0, v1: (u0, u1, v0, v1)
    N.FACADES[cle](F, 10.0, 10.0 + l, 3.45)
    r[cle] = dict(l=l, noms=[c.args[:4] for c in F.mur.call_args_list if c.args[5] == nom], px=images[nom][0].shape[1::-1], loin=cle in N.LOIN)
print(json.dumps(r))`;

  it('chaque nom est sur sa boutique, sans étirement, à 80 texels par mètre au moins', () => {
    for (const { l, noms, px: [w, h], loin } of Object.values(lu(python(code, outils)))) {
      expect(loin).toBe(true); expect(noms.length).toBe(1);
      const [a, b, z0, z1] = noms[0];
      // Le café dépasse du tronçon de 0,7 m de chaque côté.
      expect(a).toBeGreaterThanOrEqual(10 - 0.7); expect(b).toBeLessThanOrEqual(10 + l + 0.75); expect(z0).toBeGreaterThan(1.9);
      expect(w / (b - a)).toBeGreaterThan(80); expect((w / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
  });
});

// T825 : le 5, boulevard du Palais (`numeros/palais_005.py`) : « L'ANNEXE » non étiré et net ; carotte et oriflamme à l'endroit des deux côtés.
describe.skipIf(!present)('les deux devantures du 5, boulevard du Palais (T825)', () => {
const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.palais_005 as N
N.aplat = MagicMock()
images, r = N.images(), {}
for cle, nom in (('palais-9', 'palais005-annexe'), ('palais-8', 'palais005-rideau')):
    F = MagicMock(); F.t, F.jour = (1.0, 0.0), (0.0, -1.0); F.q = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, u0, u1, v0, v1: (u0, u1, v0, v1)
    N.FACADES[cle](F, 10.0, 13.2, 3.45)
    cotes = [dict(vers=c.args[2][0], p=c.args[1], uv=c.kwargs['uv']) for c in F.E._verser.call_args_list if len({p[0] for p in c.args[1]}) == 1]
    r[cle] = dict(noms=[c.args[:4] for c in F.mur.call_args_list if c.args[5] == nom], px=images[nom][0].shape[1::-1], cotes=cotes, loin=cle in N.LOIN)
print(json.dumps(r))`;
const lancer = () => lu(python(code, outils));

  it('le nom et le rideau tiennent dans leur boutique, sans étirement, à 80 texels par mètre au moins pour le nom, 60 pour le rideau', () => {
    for (const [cle, { noms, px: [w, h], loin }] of Object.entries(lancer())) {
      expect(loin).toBe(true); expect(noms.length).toBe(1);
      const [a, b, z0, z1] = noms[0];
      // le restaurant déborde de 0,7 m de chaque côté de son jour
      expect(a).toBeGreaterThanOrEqual(9.3 - 1e-9); expect(b).toBeLessThanOrEqual(13.9 + 1e-9);
      expect(w / (b - a)).toBeGreaterThanOrEqual(cle === 'palais-9' ? 80 : 59.9); expect((w / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
  });
  it('les enseignes en drapeau se lisent à l’endroit de leurs deux côtés', () => {
    // les consoles sont d'une teinte unie (coin 0,3 à 0,7 de la plaque) : seules la carotte et l'oriflamme portent des mots
    const cotes = lancer()['palais-8'].cotes.filter(c => !c.uv.every(([u]) => Math.abs(Math.abs(u - 0.5) - 0.2) < 1e-9));
    expect(cotes.length).toBe(8);
    for (const { vers, p, uv } of cotes) {
      // qui regarde la face tournée vers +s a la rue à sa gauche : u décroît quand on s'éloigne du mur ; l'inverse de l'autre côté
      for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) expect((p[j][1] - p[i][1]) * (uv[j][0] - uv[i][0]) * vers).toBeLessThanOrEqual(1e-9);
    }
  });
});

// T825 : Stratto et Le Soleil d'or (`numeros/palais_015.py`) : chaque inscription à l'endroit, dans la travée, non étirée et nette ; chaque clef a sa forme au loin.
describe.skipIf(!present)('les devantures de Stratto et du Soleil d\'or (T825)', () => {
const code = `
import json, math, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.palais_015 as N
images, r = N.images(), dict(loin=sorted(N.LOIN) == sorted(N.FACADES), plaques={})
for cle in N.FACADES:
    s0 = 0.83 if cle == 'marche-1' else 10.0
    F = MagicMock(); F.L = s0 + 4.3; F.q = lambda s, d, z: (s, d, z); F.R.uv.side_effect = lambda n, u0, u1, v0, v1: (u0, u1, v0, v1)
    N.FACADES[cle](F, s0, s0 + 3.2, 3.45)
    for n, v in zip(F.R.uv.call_args_list, F.E._verser.call_args_list):
        nom, P, uv = n.args[0][10:], v.args[1], v.kwargs['uv']
        if nom in ('stratto', 'service', 'nom', 'aperitivo', 'angle', 'quai', 'pizze', 'pasta', 'trattoria', 'frange'):
            h, w = images['palais015-' + nom][0].shape[:2]
            r['plaques'][nom] = dict(s=[P[0][0], P[1][0]], z=[P[0][2], P[3][2]], uv=uv, travee=[s0, s0 + 3.2, F.L], texels=[w / math.dist(P[0], P[1]), h / math.dist(P[0], P[3])])
print(json.dumps(r))`;

  it('les dix inscriptions se lisent à l\'endroit, sur leur devanture, nettes (80 texels par mètre) et sans étirement', () => {
    const { loin, plaques } = lu(python(code, outils));
    expect(loin).toBe(true);
    expect(Object.keys(plaques).sort()).toEqual(['angle', 'aperitivo', 'frange', 'nom', 'pasta', 'pizze', 'quai', 'service', 'stratto', 'trattoria']);
    for (const [nom, { s, z, uv, travee: [s0, s1, L], texels: [h, v] }] of Object.entries(plaques)) {
      expect(s[1], nom).toBeGreaterThan(s[0]); expect(z[1], nom).toBeGreaterThan(z[0]);
      expect(uv[1][0], nom).toBeGreaterThan(uv[0][0]); expect(uv[3][1], nom).toBeGreaterThan(uv[0][1]);
      // Le nom du quai court sur les deux travées ; les autres restent sur la leur, à l'auvent près.
      expect(s[0], nom).toBeGreaterThanOrEqual(['quai', 'pizze', 'pasta', 'trattoria', 'frange'].includes(nom) ? 0 : s0 - 0.8); expect(s[1], nom).toBeLessThanOrEqual(['quai', 'pizze', 'pasta', 'trattoria', 'frange'].includes(nom) ? s0 + 8.6 : Math.max(s1 + 0.8, L));
      expect(Math.min(h, v), nom).toBeGreaterThanOrEqual(80); expect(h / v, nom).toBeGreaterThan(0.8); expect(h / v, nom).toBeLessThan(1.25);
    }
    // Sur le quai (photo) : PIZZE contre le bord gauche, PASTA un peu avant le milieu, TRATTORIA rentré depuis le bord droit.
    const { pizze, pasta, trattoria } = plaques, droite = pizze.travee[0] + 8.55, milieu = (pasta.s[0] + pasta.s[1]) / 2 / droite;
    expect(pizze.s[0]).toBeLessThan(0.2); expect(milieu).toBeGreaterThan(0.38); expect(milieu).toBeLessThan(0.48);
    expect(droite - trattoria.s[1]).toBeGreaterThan(0.8); expect(trattoria.s[0]).toBeGreaterThan(pasta.s[1] + 0.5);
  });
});

// T1042 : le 8, rue d'Amsterdam (`numeros/amsterdam_008.py`). Le nom sur ses deux bandeaux et sur le drapeau : à l'endroit, non étiré, net.
describe.skipIf(!present)('la devanture du 8, rue d’Amsterdam (T1042)', () => {
  const code = `
import json, sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import numeros.amsterdam_008 as N
drapeaux = []
N.drapeau = lambda F, s, z, nom, l, h, *a, **k: drapeaux.append((l, h, N.images()[nom][0].shape[1::-1]))
images = N.images()
F = MagicMock()
N.FACADES['am-okiliam'](F, 20.0, 26.5, 4.0)
print(json.dumps(dict(noms=[(*c.args[:4], images[c.args[5]][0].shape[1::-1]) for c in F.mur.call_args_list if c.args[5] == 'amsterdam008-nom'], drapeaux=drapeaux)))`;

  it('les deux noms et le drapeau sont dans la boutique, à l’endroit, non étirés et à 80 texels par mètre au moins', () => {
    const { noms, drapeaux } = lu(python(code, outils));
    expect(noms.length).toBe(2); expect(drapeaux.length).toBe(1);
    for (const [a, b, z0, z1, [l, h]] of noms) {
      expect(a).toBeGreaterThan(20); expect(b).toBeLessThan(26.5); expect(b).toBeGreaterThan(a); expect(z0).toBeGreaterThan(2.2);
      expect(l / (b - a)).toBeGreaterThan(80); expect((l / (b - a)) / (h / (z1 - z0))).toBeCloseTo(1, 1);
    }
    const [[l, h, [pl, ph]]] = drapeaux;
    expect(pl / l).toBeGreaterThan(80); expect((pl / l) / (ph / h)).toBeCloseTo(1, 1);
  });
});
