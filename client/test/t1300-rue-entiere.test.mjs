// T1300 : une rue entière garnie d'une seule commande (`pres_auto.py <lieu> --rue`, `pres_rue.py`) : les murs rangés suivent la règle du jeu, et ce que les essais refusent est laissé de côté, raison écrite.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ZONES } from '../../shared/zones.ts';
import { mesure } from './pose-rapport.mjs';

const DEPOT = path.resolve(import.meta.dirname, '../..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't1300-'));
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const lancer = code => { const q = spawnSync('python3', ['-c', `import sys, json, os, io, contextlib; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport numpy as np, pres_auto as PA, pres_rue as PR, fiches\n${code}`], { cwd: tmp, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 26 }); expect(q.status, q.stderr).toBe(0); return JSON.parse(q.stdout.trim().split('\n').pop()); };

it('l\'argument de l\'`expect` fautif est lu jusqu\'au bout, parenthèses comprises', () => {
  expect(mesure('expect(A.lus, `x`).toBeGreaterThan(300); expect(Math.max(...g.attributes.color.array)).toBeLessThan(12);', 45)).toBe('Math.max(...g.attributes.color.array)');
  expect(mesure('expect(A.lus, `x`).toBeGreaterThan(300); expect(A.pire).toBeLessThan(0.02);', 20)).toBe('A.lus'); expect(mesure('rien', 3)).toBe('');
});

it('une boutique laissée de côté dit pourquoi, et n\'est pas dans la fiche', () => {
  for (const d of fs.readdirSync(path.join(DEPOT, 'tools/lieux'))) {
    const f = path.join(DEPOT, 'tools/lieux', d, 'devantures.json'); if (!fs.existsSync(f)) continue;
    const posees = new Set((JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux', d, 'fiche.json'), 'utf8')).paquet.pres ?? []).map(p => p.cle));
    for (const [c, v] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) if (v.ecartee) { expect(v.ecartee.raison, `${d} ${c}`).toBeTruthy(); expect(v.ecartee.detail, `${d} ${c}`).toBeTruthy(); expect(posees.has(c), `${d} ${c}`).toBe(false); }
  }
});

describe.skipIf(!python)('l\'outil', () => {
  beforeAll(() => {
    for (const d of ['tools/lieux', 'tools/map', 'shared/lieux']) fs.cpSync(path.join(DEPOT, d), path.join(tmp, d), { recursive: true, filter: s => !/__pycache__|[/\\]data$/.test(s) });
    fs.mkdirSync(path.join(tmp, 'client/public/zones'), { recursive: true });
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('un repli n\'est tenu pour caché que si le jeu le cache : parent direct montré, ou `remplace`', () => {
    const r = lancer(`F = fiches.fiches(); print(json.dumps([[n, a, m] for n in F for a in F if a != n for m in F[a].get('catalogue', {}).get('repli') or [] if PA.effacee(n, a, m, F)]))`);
    const attendu = []; for (const z of ZONES) for (const a of ZONES) if (a !== z) for (const m of a.repli ?? []) if (a.parent === z.nom || z.remplace.includes(`zone-${a.nom}-${m}`)) attendu.push(`${z.nom} ${a.nom} ${m}`);
    expect(r.map(x => x.join(' ')).sort()).toEqual(attendu.sort()); expect(r.length).toBeGreaterThan(20);
  }, 60000);

  it('une face cachée qui traverse les salles de deux rues est partagée ; celle d\'une seule reste entière', () => {
    // deux salles de 4 m derrière le même mur, l'une à la rue `un`, l'autre à `deux` ; le grand triangle les traverse, le petit n'entre que dans la première
    const r = lancer(`
R = PA.pieces('amsterdam', {k: {'a': [s, 0], 'b': [s + 4, 0]} for k, s in (('un', 0), ('deux', 12))}); clefs = {'un/voisin', 'deux/voisin'}
P = np.zeros((6, 4), np.float32); P[:, :3] = [[-1, 0, -1.5], [21, 0, -1.5], [10, 9, -1.5], [1, 0, -1.5], [3, 0, -1.5], [2, 2.5, -1.5]]
def essai(salles, *faces):
    for sens in (1, -1):
        A, reste, pris = PA.percer({'position': P.copy()}, [list(f)[::sens] for f in faces], [(k + '/voisin', R[k]) for k in salles], clefs)
        if pris: return {k: [sorted(map(int, f)) for f in v] for k, v in pris.items()}, len(reste)
def deja(salles):      # les deux faces sont déjà rangées d'un bloc pour la première rue, dans un paquet livré
    for sens in (1, -1):
        PA.tableaux = lambda m, b: ({'position': P.copy()}, np.array([(0, 1, 2)[::sens], (3, 4, 5)[::sens]]))
        m = {'nom': 'mur', 'coupes': [['un/voisin', 2]]}
        if PA.ouvrir_maille(m, b'', [(k + '/voisin', R[k]) for k in salles], clefs): return m['coupes']
print(json.dumps([essai(['un', 'deux'], (0, 1, 2), (3, 4, 5)), essai(['un'], (0, 1, 2), (3, 4, 5)), deja(['un', 'deux']), deja(['un'])]))`);
    const [deux, une, repris, laisse] = r; expect(repris.map(c => c[0]).sort()).toEqual(['deux/voisin', 'un/voisin']); expect(laisse).toBe(null);      // seule sa rue la traverse : rien à refaire
     expect(Object.keys(deux[0]).sort()).toEqual(['deux/voisin', 'un/voisin']); expect(deux[1]).toBeGreaterThan(0);      // le reste du mur tient debout
    expect(deux[0]['un/voisin']).toContainEqual([3, 4, 5]); for (const l of Object.values(deux[0])) expect(l).not.toContainEqual([0, 1, 2]);
    expect(une).toEqual([{ 'un/voisin': [[0, 1, 2], [3, 4, 5]] }, 0]);
  }, 60000);

  it('les refus des essais vont à leur boutique, avec la mesure en clair', () => {
    const r = lancer(`
faux = [('t743-paquets-reels.test.mjs', 'amsterdam kiosque', 'A.lus', 'AssertionError: expected 212 to be greater than 300', '212'),
        ('t743-paquets-reels.test.mjs', 'amsterdam lampe', 'A.pire', 'AssertionError: expected 0.0312 to be less than 0.02', '0.0312'),
        ('t995-pose-automatique.test.mjs', 'copies', 'copies', 'AssertionError: expected [ …(1) ] to deeply equal []', '["amsterdam kiosque et amsterdam lampe"]'),
        ('b1108-retours.test.mjs', 'amsterdam, porte', 'trous', 'AssertionError: expected [ …(2) ] to deeply equal []', '[\\n  "début à 0.3 m",\\n  "fin à 0.4 m",\\n]'),
        ('t995-pose-automatique.test.mjs', 'murs', 'gris', 'AssertionError: expected [ …(2) ] to deeply equal []', '[\\n  "amsterdam angle : un-mur",\\n  "amsterdam recoin : autre-mur",\\n]'),
        ('t995-pose-automatique.test.mjs', 'tout', 'n', 'AssertionError: rien de nommé', '3')]
f, s = PR.lire_refus('amsterdam', faux, ['kiosque', 'lampe', 'porte', 'angle', 'recoin'])
print(json.dumps([f, s]))`);
    expect(r[0].kiosque).toEqual(['sommets lus', 't743, 212 mesuré, il faut plus que 300', true]); expect(r[0].lampe).toEqual(['clarté', 't743, 0,031 mesuré, il faut moins que 0,02', true]);
    expect(r[0].porte).toEqual(['retour du mur', 'b1108, début à 0.3 m (et 1 de plus)', false]); expect(r[0].angle[1]).toBe('t995, amsterdam angle : un-mur'); expect(r[0].recoin[1]).toBe('t995, amsterdam recoin : autre-mur');      // chacune lit sa ligne, pas la première de la liste
    expect(r[1]).toHaveLength(1); expect(r[1][0]).toMatch(/rien de nommé/);
  }, 60000);

  it('de deux garnitures en double, la seconde change ; une boutique déjà livrée n\'est jamais écartée', () => {
    const r = lancer(`
f, _ = PR.lire_refus('amsterdam', [('t995-x', 'copies', 'copies', 'm', '["amsterdam un et amsterdam deux"]')], ['un', 'deux'])
print(json.dumps(f))`);
    expect(Object.keys(r)).toEqual(['deux']); expect(r.deux[0]).toBe('garniture en double');
    const dit = lancer(`
cle = next(p['cle'] for p in fiches.fiches()['amsterdam']['paquet']['pres'] if p.get('auto')); avant = open('tools/lieux/amsterdam/fiche.json').read()
PR.essayer = lambda nom, ensemble=False: [('t743-x', 'amsterdam ' + cle, 'A.lus', 'expected 2 to be greater than 300', '2')]
try: PR.tamiser('amsterdam', set()); dit = 'passé'
except SystemExit as e: dit = str(e)
print(json.dumps([dit, open('tools/lieux/amsterdam/fiche.json').read() == avant]))`);
    expect(dit[0]).toMatch(/déjà livrées échouent/); expect(dit[1]).toBe(true);
  }, 60000);

  it('neuve, elle essaie toutes les garnitures, puis quitte la fiche avec sa raison ; nommée, elle est réessayée', () => {
    const r = lancer(`
import pres_paquets as PP
f = fiches.fiches()['amsterdam']; seule = lambda p: len(PR.maison([q for q in f['paquet']['pres'] if q.get('auto')], PA.releve('amsterdam'), p)) == 1
p = next(p for p in f['paquet']['pres'] if p.get('auto') and seule(p)); cle, essais = p['cle'], []
ecrire = lambda nom, p: open(PA.paquet_de(nom, p), 'w').write('pièce %d' % (p['variante'] % 4)); ecrire('amsterdam', p); passages = []      # quatre pièces différentes pour douze garnitures
PP.metier = lambda n: {'x': 1}; PP.paquet = lambda nom, p, r, m: (essais.append(p['variante']), ecrire(nom, p)); fiches.generer = lambda: None; fiches.empreinte = lambda *a: None
PR.essayer = lambda nom, ensemble=False: passages.append(1) or [('t743-x', 'amsterdam ' + cle, 'A.lus', 'expected 2 to be greater than 300', '2')] if any(q['cle'] == cle for q in fiches.fiches()[nom]['paquet']['pres']) else []
PR.tamiser('amsterdam', {cle}); v = PA.releve('amsterdam')[cle]; tri = lambda: {c: non for c, m, g, non in PA.trier('amsterdam', PA.releve('amsterdam'), fiches.fiches()['amsterdam']['paquet']['pres'])}[cle]
ici = lambda: any(q['cle'] == cle for q in fiches.fiches()['amsterdam']['paquet']['pres']); un = [ici(), v['ecartee'], tri(), len(set(essais)), p['variante'] in essais]
PA.poser('amsterdam', [cle]); print(json.dumps(un + [ici(), 'ecartee' in PA.releve('amsterdam')[cle], len(passages)]))`);
    expect(r[7]).toBe(5);      // une pièce déjà refusée ne repasse pas les essais
    expect(r[0]).toBe(false); expect(r[1].raison).toBe('sommets lus'); expect(r[1].detail).toMatch(/2 mesuré.*12 garnitures essayées/); expect(r[2]).toMatch(/^laissée de côté, sommets lus/); expect(r[3]).toBe(11); expect(r[4]).toBe(false); expect(r[5]).toBe(true); expect(r[6]).toBe(false);
  }, 60000);

  it('la rue repart d\'où elle est partie : version, paquets et fiches des voisins', () => {
    const r = lancer(`
f = lambda n: os.path.join(fiches.SORTIE, fiches.nom_paquet(n, fiches.fiches()[n]))
for n in ('amsterdam', 'havre'): open(f(n), 'w').write('départ ' + n)
d = PR.Depart('amsterdam'); lire = lambda: {n: open(p, encoding='utf-8').read() for n in ('amsterdam', 'havre') for p in [f(n), 'tools/lieux/%s/fiche.json' % n]}; avant = lire(); tous = sorted(os.listdir(fiches.SORTIE))
for n in ('amsterdam', 'havre'): v = f(n); fiches.monter(n); os.remove(v); open(f(n), 'w').write('changé')
d.rendre(); print(json.dumps([lire() == avant, sorted(os.listdir(fiches.SORTIE)) == tous]))`);
    expect(r).toEqual([true, true]);
  }, 60000);
});
