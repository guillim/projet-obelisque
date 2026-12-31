// T769 : un fichier par numéro dans un lieu dont la fiche place les commerces (`havre`), dans la rue et sous les arcades de l'hôtel
// (`tools/lieux/commun/boutiques_numeros.py`). Python ; la seconde moitié est sautée là où numpy et Pillow manquent.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), carte = path.resolve(import.meta.dirname, '../../tools/map');
const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'numeros-havre-'));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const a = m => spawnSync('python3', ['-c', m]).status === 0;
const style = JSON.parse(fs.readFileSync(path.resolve(commun, '../havre/fiche.json'), 'utf8')).paquet;

/** Un fichier de numéro : `dessins` les clefs dessinées (chaque dessin note son appel dans `VUS`), `images` les noms de ses plaques. */
const numero = ({ lignes = '{}', dessins = [], images = [] } = {}) => `import builtins
LIEU = 'havre'
LIGNES = ${lignes}
def dessin(cle): return lambda F, s0, s1, H: builtins.VUS.append([cle, round(s0, 2), round(s1, 2), H, [[round(a, 2), round(b, 2)] for a, b in F.arches]])
FACADES = {c: dessin(c) for c in ${JSON.stringify(dessins)}}
LOIN = {c: () for c in FACADES}
def images():
    import numpy as np
    return {n: (np.zeros((8, 8, 3), np.uint8), 1, 1, None) for n in ${JSON.stringify(images)}}
`;
function python(fichiers, code) {
  const d = fs.mkdtempSync(path.join(racine, 'd-'));
  for (const [nom, texte] of Object.entries(fichiers)) fs.writeFileSync(path.join(d, nom), texte);
  const r = spawnSync('python3', ['-c', `import builtins, json, sys\nsys.path[:0] = sys.argv[1:3]\nimport numeros\nbuiltins.VUS = []\nN = numeros.charger('havre', sys.argv[3])\n${code}`, commun, carte, d], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  return { erreur: r.stderr.trim(), ok: r.status === 0, lu: r.status === 0 ? JSON.parse(r.stdout) : null };
}
const RUE = "[[-1, 10, 20, 'a'], [[5, 6], 8, 'b'], [[9, 9], 7, 'b']]", ARCS = "[[2, 3, 'x'], [10, 13, 'y']]";
const regler = `print(json.dumps([N.regler(${RUE}), N.regler(${ARCS}, True)]))`;

describe.skipIf(!a('import sys'))('une devanture vue de deux lieux (T769)', () => {
  const deux = lieux => numero({ dessins: ['marquis', 'am-marquisam'], lignes: "{'am-marquisam': dict(place=[1, -19.4, -13.2])}" }).replace("LIEU = 'havre'", `LIEU = ${lieux}`);
  it('un seul fichier sert aux deux, chacun n’y prend que ses clefs et leurs lignes', () => {
    const r = python({ 'rue_001.py': deux("{'havre': ('marquis',), 'amsterdam': ('am-marquisam',)}") }, "print(json.dumps([[sorted(n.facades), sorted(n.loin), sorted(n.lignes)] for n in (numeros.charger(l, sys.argv[3]) for l in ('havre', 'amsterdam', 'vignon'))]))");
    expect(r.erreur).toBe('');
    expect(r.lu).toEqual([[['marquis'], ['marquis'], []], [['am-marquisam'], ['am-marquisam'], ['am-marquisam']], [[], [], []]]);
  });

  it('une clef que LIEU oublie, ou que FACADES ne dessine pas, arrête la construction', () => {
    expect(python({ 'rue_001.py': deux("{'havre': ('marquis',)}") }, 'print(1)').erreur).toMatch(/rue_001\.py : LIEU et FACADES.*am-marquisam/);
    expect(python({ 'rue_001.py': deux("{'havre': ('marquis', 'zz'), 'amsterdam': ('am-marquisam',)}") }, 'print(1)').erreur).toMatch(/: zz$/m);
  });
});

describe.skipIf(!a('import sys'))('lignes d’un lieu placé par sa fiche (T769)', () => {
  it('sans fichier, rien ne bouge', () => {
    expect(python({}, regler).lu).toEqual([[[-1, 10, 20, 'a'], [[5, 6], 8, 'b'], [[9, 9], 7, 'b']], [[2, 3, 'x'], [10, 13, 'y']]]);
  });

  it('un successeur prend la place, sur tous ses fronts ; une boutique ajoutée va à la fin, dans la rue ou sous les arcades', () => {
    const r = python({ 'rue_001.py': numero({ dessins: ['b2', 'a', 'n', 'z', 'y2'], lignes: "{'b': dict(clef='b2'), 'a': dict(place=[-1, 11, 19]), 'n': dict(place=[[1, 2], 4], metier='tables', rang='T'), 'z': dict(arcades=[5, 6], metier='tables', rang='T'), 'y': dict(clef='y2', arcades=[10, 11])}" }) }, regler);
    expect(r.erreur).toBe('');
    expect(r.lu).toEqual([[[-1, 11, 19, 'a'], [[5, 6], 8, 'b2'], [[9, 9], 7, 'b2'], [[1, 2], 4, 'n']], [[2, 3, 'x'], [10, 11, 'y2'], [5, 6, 'z']]]);
  });

  it('une ligne fausse arrête tout et nomme le fichier', () => {
    for (const [lignes, dessins, dit] of [
      ["{'a': dict(largeur=3)}", ['a'], /champs inconnus : largeur/], ["{'a': dict(place=[-1, 1, 2], arcades=[0, 1])}", ['a'], /pas les deux/], ["{'a': dict(metier='pain')}", [], /que FACADES dessine/],
      ["{'b': dict(place=[[1, 2], 4])}", ['b'], /b a 2 fronts/], ["{'a': dict(clef='b')}", ['b'], /« b » est déjà celle/], ["{'a': ('GE', 1, 2, 'a', 'A', 'tables', 'T', 'A', {})}", ['a'], /forme de LISTE/]]) {
      const r = python({ 'rue_001.py': numero({ lignes, dessins }) }, regler);
      expect(r.ok).toBe(false); expect(r.erreur).toMatch(dit); expect(r.erreur).toContain('rue_001.py');
    }
    expect(python({ 'rue_001.py': numero({ lignes: "{'a': dict(clef='b')}", dessins: ['b'] }), 'rue_002.py': numero({ dessins: ['b'] }) }, regler).erreur).toMatch(/« b » est prise par rue_001\.py et par rue_002\.py/);
    expect(python({ 'rue_001.py': numero({ lignes: "{'a': dict(metier='pain')}", dessins: ['a'] }) }, 'N.appliquer([], ())').erreur).toMatch(/elle prend 9 champs/);
  });
});

// La vraie classe du constructeur, sur les commerces et les arcades de la fiche de `havre` ; la rue : un front de 60 m le long de x = -10, vu depuis l'axe
const hotel = style.style.volumes.find(v => v.arcades);
const monter = `
import boutiques as BO, boutiques_numeros as BN, grand_magasin as GM
numeros.charger = lambda lieu, dossier=None: N
class O:
    def a_l_ombre(self, *q): return False
V = GM.Maille({'position': 3, 'normal': 3, 'color': 3})
L, A = json.loads('''${JSON.stringify(style.style.commerces)}'''), json.loads('''${JSON.stringify(hotel.arcades)}''')
# T971 : deux commerces de la fiche (beykoz, otocos) n'existent que par leur fichier de numéro, absent de ce banc
L = [q for q in L if q[-1] in BO.BOUTIQUES]
SERIE = []
serie = BO.Devanture.boutique; BO.Devanture.boutique = lambda F, s0, s1, H, cle, pierre: (SERIE.append(cle), serie(F, s0, s1, H, cle, pierre))
B = BN.module('havre').Boutiques(V, O(), L, True, [q[-1] for q in A])
g = (-10, 0, -10, 60, 1, 0); S = B.sur(*g); B.poser(g, [(s0, s1, 3.8, cle) for s0, s1, cle in S], lambda *q: None)
n = lambda: len(B.E[1].rasant.idx) // 3
t0 = n(); B.arcades((0, 0), (92, 0), (0, -1), 20, A); t1 = n(); B.rendre('essai')
print(json.dumps(dict(serie=SERIE, vus=builtins.VUS, arcades=t1 - t0, images=sorted(B.images), base=BN.module('havre') is BO)))`;

describe.skipIf(!a('import numpy, PIL'))('devantures dessinées dans la rue et sous l’hôtel (T769)', () => {
  const nu = python({}, monter);
  it('sans fichier, le constructeur garde ses boutiques de série', () => {
    expect(nu.erreur).toBe('');
    expect(nu.lu.base).toBe(true); expect(nu.lu.vus).toEqual([]);
    expect(nu.lu.serie).toEqual(['banque', 'isaure', 'helmia', 'marceau', 'paulino']);
  });

  it('le dessin d’un numéro remplace la série, à la place de la fiche ; les autres ne changent pas', () => {
    const r = python({ 'rue_001.py': numero({ dessins: ['isaure', 'quai', 'neuf'], images: ['rue001-nom'], lignes: "{'neuf': dict(arcades=[7, 7], metier='tables', rang='T')}" }) }, monter);
    expect(r.erreur).toBe('');
    expect(r.lu.serie).toEqual(['banque', 'helmia', 'marceau', 'paulino']);
    expect(r.lu.vus.map(v => v[0])).toEqual(['isaure', 'quai', 'neuf']);
    // rue : son début et sa fin sur le front, la hauteur sous l'entablement, aucune arcade
    expect(r.lu.vus[0].slice(1)).toEqual([13.9, 18, 3.8, []]);
    // hôtel : un appel pour les arcades 10 à 13, d'axe de pile à axe de pile (4,6 m), le vide de chacune
    expect(r.lu.vus[1].slice(1)).toEqual([46, 64.4, 5.5, [10, 11, 12, 13].map(k => [4.6 * k + 0.8, 4.6 * k + 3.8].map(v => +v.toFixed(2)))]);
    expect(r.lu.vus[2][4]).toHaveLength(1);
    // les bandeaux de série de `quai` sont partis, ceux des trois autres restent
    const de = k => python({}, monter.replace('L, A = ', `L, A0 = `).replace("SERIE = []", `A = [q for q in A0 if q[2] ${k} 'quai']\nSERIE = []`)).lu.arcades;
    expect(r.lu.arcades).toBe(de('!=')); expect(nu.lu.arcades - r.lu.arcades).toBe(de('=='));
    expect(de('==')).toBeGreaterThan(0);
    // la feuille : ses plaques entrent, son enseigne de série sort, celles des autres restent
    expect(r.lu.images).toContain('rue001-nom');
    expect(nu.lu.images.filter(n => !r.lu.images.includes(n))).toEqual(['ens-isaure', 'ens-quai']);
  });

  it('refuse une devanture HD, une clef inconnue, une arcade prise ou absente, deux boutiques l’une sur l’autre', () => {
    const neuf = place => `{'neuf': dict(${place}, metier='tables', rang='T')}`;
    expect(style.pres.map(q => q.cle)).toContain('helmia');
    for (const [q, dit] of [
      [{ dessins: ['helmia'] }, /helmia a une devanture HD/], [{ dessins: ['nh'], lignes: "{'helmia': dict(clef='nh')}" }, /helmia a une devanture HD/], [{ dessins: ['zz'] }, /zz n’est pas une boutique du lieu/],
      [{ dessins: ['quai'], lignes: "{'quai': dict(metier='inconnu', rang='T')}" }, /métier « inconnu »/],
      [{ dessins: ['neuf'], lignes: neuf('place=[[50, 30], 6]') }, /neuf n’est posée sur aucun front/],
      [{ dessins: ['neuf'], lignes: neuf('arcades=[13, 14]') }, /arcade 13 est à quai/], [{ dessins: ['neuf'], lignes: neuf('arcades=[19, 20]') }, /l’arcade (19 est à verres|20 n’existe pas)/],
      [{ dessins: ['neuf'], lignes: neuf('place=[-1, 16, 18.1]') }, /(isaure et neuf|neuf et isaure) se recouvrent/], [{ dessins: ['isaure'], images: ['ens-quai'] }, /« ens-quai » est pris par la feuille du lieu/]]) {
      const r = python({ 'rue_001.py': numero(q) }, monter);
      expect(r.erreur).toMatch(dit); expect(r.ok).toBe(false);
    }
  });

  it('le constructeur des lieux passe par là', () => {
    expect(fs.readFileSync(path.join(commun, 'brouillon.py'), 'utf8')).toMatch(/else boutiques_numeros\.module\(nom\)\)\.Boutiques\(/);
  });
});
