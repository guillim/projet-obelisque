// T995, T1048 à T1052, T1056 : la pose et les garnitures automatiques, un fichier `garnir_<métier>.py` par métier (docs/lieux/devantures-hd.md, « Ajouter une garniture »).
// Un seul fichier pour tous les métiers : un essai qui lance Python tourne à chaque changement, documents compris (selection.mjs). Un métier de plus s'ajoute ici, dans son bloc.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nomPaquet, ZONES } from '@shared/zones';

const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0, DEPOT = fileURLToPath(new URL('../..', import.meta.url));

// T1048 : le registre des garnitures automatiques, un fichier `garnir_<métier>.py` par métier (docs/lieux/devantures-hd.md, « Ajouter une garniture »).
{

const lancer = code => JSON.parse(execFileSync('python3', ['-c', `import sys, json, os, tempfile; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport garnitures as G\n${code}`], { cwd: DEPOT, encoding: 'utf8' }).trim().split('\n').pop());

describe.skipIf(!python)('T1048 : le registre des garnitures', () => {
  it('la liste des métiers est écrite dans l\'ordre de l\'outil : un bâti ne la réordonne pas (T1056)', () => {
    const ordre = l => [...l].sort(), noms = Object.keys(JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/commun/metiers.json'), 'utf8'))), ts = [...fs.readFileSync(path.join(DEPOT, 'shared/lieux/metiers.ts'), 'utf8').matchAll(/^ {2}(\w+): \d+,$/gm)].map(m => m[1]);
    expect(noms.pop()).toBe('//'); expect(noms).toEqual(ordre(noms)); expect(ts).toEqual(noms);
  });
  it('range une boutique par son commerce, ou par sa clé quand un métier la réclame ; le reste dit pourquoi', () => {
    const r = lancer(`
v = lambda b, c: {'boutique': b, 'commerce': c}
with tempfile.TemporaryDirectory() as d:
    w = lambda n, t: open(os.path.join(d, 'garnir_%s.py' % n), 'w').write(t + '\\ndef garnir(P): pass\\n')
    w('beaute', "COMMERCES = {'beaute': 'parfum'}\\nSAUF = {'ongles': 'onglerie', 'mains': 'onglerie'}"); w('pharmacie', "COMMERCES = {}\\nBOUTIQUES = {'croix': 'verte', 'ongles': 'mains'}"); R = G.lire(d)
    r = {'range': [G.ranger(v(*q), R) for q in (('x', 'beaute'), ('croix', 'beaute'), ('ongles', 'beaute'), ('mains', 'beaute'), ('x', 'timbres'))], 'fautes': []}
    for t in ("COMMERCES = {'beaute': 1}", "COMMERCES = {}\\nBOUTIQUES = {'croix': 1}", "PRESQUE = 1"):
        w('zinc', t)
        try: G.lire(d); r['fautes'].append('accepté')
        except SystemExit as e: r['fautes'].append(str(e))
print(json.dumps(r))`);
    expect(r.range).toEqual([['beaute', 'parfum', null], ['pharmacie', 'verte', null], ['pharmacie', 'mains', null], [null, null, 'aucune garniture pour « onglerie »'], [null, null, 'aucune garniture pour « timbres »']]);
    expect(r.fautes[0]).toMatch(/« beaute » est réclamé deux fois : garnir_beaute\.py et garnir_zinc\.py/); expect(r.fautes[1]).toMatch(/« croix » est réclamé deux fois : garnir_pharmacie\.py et garnir_zinc\.py/); expect(r.fautes[2]).toMatch(/garnir_zinc\.py : il lui faut COMMERCES/);
  });
  it('T1453 : un commerce sans garniture prend l\'intérieur le plus proche ; un fichier qui le réclame passe devant ; une laverie reste peinte', () => {
    const r = lancer(`v = lambda b, c: {'boutique': b, 'commerce': c}; R = G.lire(); genres = lambda m: [*R[m].COMMERCES.values(), *getattr(R[m], 'BOUTIQUES', {}).values()]
print(json.dumps({'range': [G.ranger(v('x', c)) for c in ('epicerie', 'primeur', 'agence', 'emploi', 'voyages', 'beignets', 'laverie', 'fleurs')], 'doubles': [c for c in G.PROCHES for m in R.values() if c in m.COMMERCES], 'inconnus': [c for c, (m, g) in G.PROCHES.items() if m not in R or g not in genres(m)],
    'devant': G.ranger(v('x', 'beignets'), {'rapide': R['rapide'], 'beignets': type('M', (), {'COMMERCES': {'beignets': 'anneaux'}})}), 'malle': G.ranger(v('louisvoyageur', 'voyages'))}))`);
    expect(r.range).toEqual([['epicerie', 'superette', null], ['epicerie', 'primeur', null], ...Array(3).fill(['agence', 'agence', null]), ['rapide', 'burger', null], [null, null, 'aucune garniture pour « laverie »'], [null, null, 'aucune garniture pour « fleurs »']]);
    expect(r).toMatchObject({ doubles: [], inconnus: [], devant: ['beignets', 'anneaux', null], malle: ['maroquinerie', 'malles', null] });
  });
  it('les garnitures du dépôt se lisent, sans place réclamée deux fois', () => {
    const r = lancer(`print(json.dumps({n: [m.COMMERCES, getattr(m, 'BOUTIQUES', {})] for n, m in G.lire().items()}))`);
    expect(Object.keys(r)).toEqual(expect.arrayContaining(['vetements', 'beaute', 'hotel'])); expect(r.vetements[0].mode).toBe('femme');
  });
  it('cafés et restaurants : la sonde ne trouve rien, le compte tient, les genres et les voisins se distinguent', () => {
    const r = lancer(`
import math, collections, pres_auto as PA, pres_paquets as PP, annexe as AN, fiches
V = PA.releve('tronchet'); vrai = PA.Plan; sortie = {}
def tri(n): d, _ = AN.lire(os.path.join(fiches.SORTIE, fiches.nom_metier(n, fiches.metiers()[n]['version']))); return {m['nom']: m['idx'][1] // 3 for m in d['mailles']}
class Muet:
    def eteindre(s, l, m=(), i=()): return l
def poser(cle, metier, genre, k):
    v = V[cle]; p = PA.entree(cle, metier, v, k); a, b = PP.coins(p); plans = []
    PA.Plan = lambda *q: plans.append(vrai(*q)) or plans[-1]
    A = PA.recette(p, v, a, b, T[metier], genre, Muet()); return {'essais': int(len(plans) / 2), 'tri': sum(len(f[0]) - 2 for f in A.F), 'L': A.L, 'poses': dict(collections.Counter(q[0] for q in A.poses))}
T = {n: tri(n) for n in ('cafe', 'restaurant')}
print(json.dumps({'range': {**{c: G.ranger(V[c])[:2] for c in ('temple', 'bout-marmite')}, 'cantine': G.ranger({'boutique': 'rizroule', 'commerce': 'cafe'})[0]}, 'cafe': [poser('temple', 'cafe', 'cafe', k) for k in range(2)], 'genres': {g: poser('bout-marmite', 'restaurant', g, 0) for g in ('bistrot', 'brasserie', 'soignee')}}))`);
    expect(r.range).toMatchObject({ temple: ['cafe', 'cafe'], 'bout-marmite': ['restaurant', 'brasserie'] }); expect(r.range.cantine).not.toBe('cafe');      // une cantine asiatique n'est pas un café
    for (const q of [...r.cafe, ...Object.values(r.genres)]) { expect(q.tri).toBeLessThanOrEqual(5912); expect(q.essais).toBe(1); }
    expect(Object.keys(r.cafe[0].poses).sort()).not.toEqual(Object.keys(r.cafe[1].poses).sort());
    const { bistrot, brasserie, soignee } = r.genres;
    expect(bistrot.poses['table-vichy']).toBeGreaterThan(0); expect(brasserie.poses.tireuse).toBe(1); expect(brasserie.poses['table-vichy']).toBeUndefined();
    expect(soignee.poses['table-nappe']).toBeGreaterThan(2); expect(soignee.poses.bougie).toBeGreaterThan(2); expect(soignee.poses.suspension).toBeUndefined();
  }, 180000);
  it('`doser` sert chaque place au plus simple avant d\'en garnir une', () => {
    const r = lancer(`
P = G.Plan.__new__(G.Plan); P.tri = {'table': 10, 'vase': 10}; P.mis = []; P.reste = 45
t, v = (lambda s: ('table', s, 0, 0, 0)), (lambda s: ('vase', s, 0, 1, 0)); P.doser([[[t(k), v(k)], [t(k)]] for k in range(3)]); print(json.dumps([[q[0], q[1]] for q in P.mis]))`);
    expect(r.filter(q => q[0] === 'table').map(q => q[1])).toEqual([0, 1, 2]); expect(r.filter(q => q[0] === 'vase')).toHaveLength(1);
  });
  it('une pièce accrochée ne quitte pas son mur pour éteindre un éclat', () => {
    const r = lancer(`
import pres_auto as PA
E = PA.Eclats.__new__(PA.Eclats); E.piece = lambda n, s, d, z, a: 9 if abs(s) < 0.1 and abs(d) < 0.1 else 0
print(json.dumps([E.eteindre([('cadre', 0, 0, 1, a)], ('cadre',))[0][1:3] for a in (90, 0)] + [E.eteindre([('pied', 0, 0, 1, 90)], ('cadre',))[0][1:3]]))`);
    expect(r[0][0]).toBeCloseTo(0); expect(r[0][1]).toBeLessThan(0); expect(r[1][1]).toBeCloseTo(0); expect(r[1][0]).not.toBe(0); expect(r[2]).not.toEqual([0, 0]);
  });
  it('une pièce poussée dans sa voisine change de place, et la vitrine passe', () => {
    const r = lancer(`
import pres_auto as PA
E = PA.Eclats.__new__(PA.Eclats); E.piece = lambda n, s, d, z, a: 9 if n == 'epices' and abs(s) < 0.03 and abs(d) < 0.03 else 0
l = [('couvert', 0.3, 0, 1, 0), ('epices', 0, 0, 1, 0)]; un = E.eteindre(l)[1][1:3]; deux = E.eteindre(l, (), {(1, round(un[0], 3), round(un[1], 3))})[1][1:3]
print(json.dumps([[float(x) for x in un], [float(x) for x in deux]]))`);
    expect(r[0]).not.toEqual([0, 0]); expect(r[1]).not.toEqual([0, 0]); expect(r[1]).not.toEqual(r[0]);
  });
  it('le décor de la devanture simple oublié dans une pièce est nommé, pas celui qu\'on ôte', () => {
    const r = lancer(`
import numpy as np, pres_auto as PA
R = {'zinc': (np.array([0.0, 0.0]), np.array([1.0, 0.0]), np.array([0.0, 1.0]), 4.0, 2.8)}      # la rue est vers +y : la pièce, vers -y
P = lambda d: np.array([[1.0, 1.0, -d], [1.4, 1.0, -d], [1.2, 1.5, -d]]); I = np.array([[0, 1, 2]]); vide = I[:0]
l = [('x-boutiques-soleil', P(-0.3), I, []), ('x-boutiques-ombre', P(-0.3), I, []), ('x-mobilier1', P(0.6), I, []), ('x-mobilier2', P(-0.3), vide, [['pres/zinc', I]]), ('x-murs', P(-0.3), I, [])]
print(json.dumps(PA.oubliees(l, R, {'x-boutiques-ombre'})))`);
    expect(r).toEqual({ 'x-boutiques-soleil': ['zinc'] });
  });
});
}

// T1049 : bijoux, chaussures, opticien posés tout seuls, à blanc, sur quatre façades (étroite, porte au bout, large, sans porte).
{

// `essais` à 1 : la première garniture doit passer la sonde ; en jeu l'outil en essaie six.
const CODE = `import sys, json, importlib, functools; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import pres_auto as PA, garnitures as G
from devanture_pres import Atelier
G.lire = functools.cache(G.lire); PA.ESSAIS = 1; ECLATS = type('E', (), {'eteindre': lambda s, l, *_: l})()
FACADES = {'etroite': (3.0, [0.2, 1.3], [[1.4, 2.8]]), 'bout': (5.0, [0.2, 1.5], [[1.6, 4.8]]), 'large': (8.0, [3.3, 4.7], [[0.2, 3.2], [4.8, 7.8]]), 'pleine': (4.5, None, [[0.2, 4.3]])}
def facade(nom, commerce):
    L, porte, baies = FACADES[nom]; commerce, _, b = commerce.partition(':')      # « commerce:clé » : une boutique rangée par sa clé
    return {'boutique': b or nom, 'commerce': commerce, 'a': [0, 0], 'b': [L, 0], 'zh': 2.78, 'zs': 0.42, 'av': 0.1, 'piles': [0.2, L - 0.2], 'porte': porte, 'baies': baies, 'c': [23, 60, 48], 'cadre': [31, 28, 24], 'pierre': False, 'rang': 'T', 'lumiere': {k: [1, 1, 1] for k in 'ngdhb'}}
r = []
for commerce, k in json.loads(sys.argv[1]):
    m, genre, _ = G.ranger(facade('large', commerce)); M = importlib.import_module('metier_' + m); M.palette = functools.cache(M.palette); tri = {}
    A = Atelier('x', (0, 0), (8.4, 0), {}, {}, M.LAMPES, M.AMBIANCE, metier=M.palette())
    for n in M.PIECES: i = len(A.F); M.poser(A, [(n, 4, -1.5, 1, 0)]); tri[n] = sum(len(f[0]) - 2 for f in A.F[i:])
    for nom in FACADES:
        v = facade(nom, commerce)
        try: A = PA.recette({'cle': nom, 'metier': m, 'variante': k}, v, v['a'], v['b'], tri, genre, ECLATS)
        except G.Refus as e: r.append([commerce, nom, k, str(e)]); continue
        r.append([commerce, nom, k, '', sum(len(f[0]) - 2 for f in A.F), [q[0] for q in A.poses], [q[0] for q in A.poses if q[2] > -0.95]])
print(json.dumps(r))`;
const poser = l => JSON.parse(execFileSync('python3', ['-c', CODE, JSON.stringify(l)], { cwd: DEPOT, encoding: 'utf8', maxBuffer: 1 << 24 }).trim().split('\n').pop())
  .map(([commerce, facade, k, refus, tri, pieces, vitrine]) => ({ commerce, facade, k, refus, tri, pieces, vitrine }));
const garnies = l => { const r = poser(l); expect(r.filter(x => x.refus)).toEqual([]); for (const x of r) expect(x.tri, `${x.commerce} ${x.facade}`).toBeLessThanOrEqual(6000); return r; };
const voisines = (r, a, b) => { for (const f of ['bout', 'large', 'pleine']) { const de = k => r.find(x => x.facade === f && x.k === k).vitrine.join(' '); expect(de(a), `vitrines ${f}`).not.toBe(de(b)); } };
const dans = (x, motif) => x.pieces.filter(n => motif.test(n)).length;

describe.skipIf(!python)('T1049 : trois garnitures automatiques', () => {
  it('bijoux : un bijoutier montre des parures, un horloger des montres et aucun buste', { timeout: 120000 }, () => {
    const r = garnies([['bijoux', 0], ['bijoux', 1], ['horlogerie', 0]]); voisines(r, 0, 1);
    for (const x of r) { if (x.commerce === 'bijoux') expect(dans(x, /^buste|^plateau-(bagues|joncs|pendentifs)|^ecrin|^boucles/), x.facade).toBeGreaterThan(2); else { expect(dans(x, /^montre|^plateau-montres/), x.facade).toBeGreaterThan(2); expect(dans(x, /^buste/)).toBe(0); } }
  });
  it('chaussures : chacun son rayon, ville, baskets ou bottines', { timeout: 120000 }, () => {
    const r = garnies([['chaussures', 0], ['chaussures', 1], ['baskets', 0], ['bottines', 1]]); voisines(r.filter(x => x.commerce === 'chaussures'), 0, 1);
    for (const x of r) { if (x.commerce === 'baskets') { expect(dans(x, /^(basket|course|montante|toile)/), x.facade).toBeGreaterThan(2); expect(dans(x, /^escarpin/)).toBe(0); } if (x.commerce === 'bottines') expect(dans(x, /bottine|chelsea|botte/), x.facade).toBeGreaterThan(1); }
  });
  it('opticien : des lunettes sur chaque façade', { timeout: 120000 }, () => {
    const r = garnies([['optique', 0], ['optique', 1]]); voisines(r, 0, 1);
    for (const x of r) expect(dans(x, /^(vue|sol)-/), x.facade).toBeGreaterThan(2);
  });
  // T1062, lot B : un métier par essai, façades et sonde communes au bloc
  it('coiffeur : des glaces et leurs fauteuils partout ; l\'enseigne tournante chez le barbier seul', { timeout: 120000 }, () => {
    const r = garnies([['coiffure', 0], ['coiffure', 1], ['coiffure:barbier', 0], ['coiffure:barbier', 1]]); voisines(r.filter(x => x.commerce === 'coiffure'), 0, 1); voisines(r.filter(x => x.commerce !== 'coiffure'), 0, 1);
    for (const x of r) { const barbe = x.commerce !== 'coiffure'; expect(dans(x, /^coiffeuse/), x.facade).toBeGreaterThan(0); expect(dans(x, /^fauteuil-/), x.facade).toBe(dans(x, /^coiffeuse/)); expect(dans(x, /^enseigne/) > 0, `${x.commerce} ${x.facade}`).toBe(barbe); expect(dans(x, /^(tete-|casque-)/) > 0 && barbe).toBe(false); }
  });
  it('maroquinerie : la bagagerie a ses valises, le sellier ses malles et son établi, la maison de sacs ni l\'un ni l\'autre', { timeout: 120000 }, () => {
    const r = garnies([['sacs', 0], ['sacs', 1], ['sacs:sacocherie', 0], ['sacs:cuir', 0]]); voisines(r.filter(x => x.commerce === 'sacs'), 0, 1);
    for (const x of r) { const c = x.commerce, quoi = `${c} ${x.facade}`; expect(dans(x, /^valise-(grise|bleue|corail|verte|moutarde)$/) > 0, quoi).toBe(c === 'sacs:sacocherie'); expect(dans(x, /^malle/) > 0, quoi).toBe(c === 'sacs:cuir'); if (c === 'sacs') expect(dans(x, /^(rabat|cabas|seau|lune|cartable)-/), quoi).toBeGreaterThan(0); }
  });
  it('couture : le mariage a ses robes blanches, les retouches leurs outils, la maison ses pièces du soir', { timeout: 120000 }, () => {
    const r = garnies([['couture', 0], ['couture', 1], ['mariee', 0], ['homme:m-ne-retouches', 0]]); voisines(r.filter(x => x.commerce === 'couture'), 0, 1);
    for (const x of r) { const c = x.commerce, quoi = `${c} ${x.facade}`; expect(dans(x, /^(mariee-|voile)/) > 0, quoi).toBe(c === 'mariee'); expect(dans(x, /^(toile|machine|table-coupe|bobines)$/) > 0, quoi).toBe(c === 'homme:m-ne-retouches'); if (c === 'couture') expect(dans(x, /^(robe-|tailleur|cape)/), quoi).toBeGreaterThan(0); }
  });
  it('lingerie : le linge de nuit sur buste, les caleçons sur leur corde, les chaussettes au portant', { timeout: 120000 }, () => {
    const r = garnies([['lingerie', 0], ['lingerie', 1], ['calecon', 0], ['bas', 0]]); voisines(r.filter(x => x.commerce === 'lingerie'), 0, 1);
    for (const x of r) { const c = x.commerce, quoi = `${c} ${x.facade}`; expect(dans(x, /^(nuit|peignoir)-/) > 0, quoi).toBe(c === 'lingerie'); expect(dans(x, /^(corde|calecon-|pyjama-raye)/) > 0, quoi).toBe(c === 'calecon'); expect(dans(x, /^(rateau|corbeille)$/) > 0, quoi).toBe(c === 'bas'); }
  });
});

// T1062 : une page `#test` n'a pas de boucle d'animation ; un banc photo qui n'avance pas les zones lui-même attend une devanture qui ne se montrera jamais.
it('T1062 : le banc photo d\'un métier fait avancer le chantier de sa devanture à chaque tour d\'attente', () => {
  const lire = f => fs.readFileSync(path.join(DEPOT, 'client', f), 'utf8'), etat = lire('test/banc-metier.mjs').match(/const etat = [^\n]*/)[0].replace(/\s+/g, ' ');
  expect(etat).toMatch(/import\('\/src\/jeu\/zones\.ts'\)\)\.imageDesZones\(.*__game\.render\(/);
  expect(lire('src/jeu/zones.ts')).toContain('export function imageDesZones(');
});
// T1062, lot A : cinq commerces de passage, mêmes façades. Chacun se reconnaît à ses marchandises, jamais à celles du voisin.
describe.skipIf(!python)('T1062, lot A', () => {
  it('bazar et tabac : seaux et gondoles chez l\'un, comptoir et cigares chez l\'autre', { timeout: 120000 }, () => {
    const r = garnies([['bazar', 0], ['bazar', 1], ['tabac', 0], ['tabac', 1]]); voisines(r.filter(x => x.commerce === 'bazar'), 0, 1); voisines(r.filter(x => x.commerce === 'tabac'), 0, 1);
    for (const x of r) { const menage = dans(x, /^(gondole|seaux|bassines|balais|ballons|bac-|cabas|boites|arrosoirs|peluches|flacons)/), fumeur = dans(x, /^(carotte|cigares|pipes|briquets|grattage)/); if (x.commerce === 'bazar') { expect(menage, x.facade).toBeGreaterThan(1); expect(fumeur).toBe(0); } else { expect(fumeur, x.facade).toBeGreaterThan(1); expect(menage).toBe(0); } }
  });
  it('souvenirs : la tour et les cartes, jamais les seaux du bazar', { timeout: 120000 }, () => {
    const r = garnies([['souvenirs', 0], ['souvenirs', 1]]); voisines(r, 0, 1);
    for (const x of r) { expect(dans(x, /^(tour|boule|porte-cles|tasses|tee-|aimants|assiettes|berets|bac-cartes|affiche|plaque)/), x.facade).toBeGreaterThan(1); expect(dans(x, /^(gondole|seaux|balais|carotte|cigares)/)).toBe(0); }
  });
  it('téléphones et télévisions : téléphones chez l\'un, écrans et machines chez l\'autre', { timeout: 120000 }, () => {
    const r = garnies([['telephones', 0], ['telephones', 1], ['televiseurs', 0], ['televiseurs', 1]]); voisines(r.filter(x => x.commerce === 'telephones'), 0, 1); voisines(r.filter(x => x.commerce === 'televiseurs'), 0, 1);
    for (const x of r) { const mobile = dans(x, /^(geant|telephones|table-demo|tourniquet|anneau|caisson)/), ecran = dans(x, /^(tele-|ecran-|lave-linge|petit-menager|aspirateur|colonne|table-ecrans|rail)/); if (x.commerce === 'telephones') { expect(mobile, x.facade).toBeGreaterThan(1); expect(ecran).toBe(0); } else { expect(ecran, x.facade).toBeGreaterThan(1); expect(mobile).toBe(0); } }
  });
  it('sport : course, football, yoga, vélo et montagne ont chacun leurs objets', { timeout: 120000 }, () => {
    const r = garnies([['sport', 0], ['sport', 1]]); voisines(r, 0, 1);
    for (const x of r) { expect(dans(x, /^(coureur|podium|chaussures-)/), x.facade).toBeGreaterThan(0); expect(dans(x, /^(yogi|velo-|randonneur|tente)/)).toBe(0); }
  });
  it('image : la photo a ses appareils, le cinéma ses affiches', { timeout: 120000 }, () => {
    const r = garnies([['image', 0], ['image', 1]]); voisines(r, 0, 1);
    for (const x of r) { expect(dans(x, /^(appareil|objectifs|boite-lumiere|tirages)/), x.facade).toBeGreaterThan(0); expect(dans(x, /^(affiche-|projecteur|cornets|fauteuils)/)).toBe(0); }
  });
});
}

// T1050 : épiceries, chocolatiers, boulangeries et pharmacies posés tout seuls (`tools/lieux/commun/garnir_*.py`), sur des façades étroites, larges, sans porte.
// L'outil lui-même juge : `recette` refuse une garniture qui traverse, flotte ou barre la porte.
{

const code = `
import sys, json, functools, os
sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import annexe as AN, fiches, garnitures as G, importlib, pres_auto as PA
facade = lambda b, c, L, porte, zs: dict(boutique=b, commerce=c, a=[0.0, 0.0], b=[L, 0.0], porte=porte, baies=[q for q in ([[0.2, porte[0] - 0.1], [porte[1] + 0.1, L - 0.2]] if porte else [[0.2, L - 0.2]]) if q[1] - q[0] > 0.3], zs=zs, zh=2.8, av=0.1, piles=[0.2, L - 0.2], c=[90, 90, 90], cadre=[60, 60, 60], pierre=False, rang='E')
FACADES = {'etroite': (3.6, [2.176, 3.4], 0.55), 'large': (10.8, [1.564, 2.864], 0.3), 'sans-porte': (6.5, None, 0.42)}
class Mat:                                                                          # le soleil sur le laiton n'est pas l'affaire de cet essai
    eteindre = staticmethod(lambda l, *_: l)
r = {}
for boutique, commerce in (('x', 'pain'), ('x', 'chocolat'), ('am-pharma', 'beaute'), ('am-pharma2', 'beaute'), ('x', 'bio'), ('pouilles', 'bio'), ('francpanier', 'bio')):
    m, genre, non = G.ranger({'boutique': boutique, 'commerce': commerce}); l = r[boutique + ' ' + commerce] = {'metier': m, 'genre': genre, 'poses': {}}
    if not m or m == 'beaute': continue
    M = importlib.import_module('metier_' + m); M.palette = M.palette if hasattr(M.palette, 'cache_info') else functools.cache(M.palette)
    tri = {q['nom']: q['tri'] for q in AN.lire(os.path.join(fiches.SORTIE, fiches.nom_metier(m, fiches.metiers()[m]['version'])))[0]['mailles']}
    for nom, (L, porte, zs) in FACADES.items():
        for variante in (0, 1):
            v = facade(boutique, commerce, L, porte, zs); p = dict(cle='essai', metier=m, variante=variante)
            try: A = PA.recette(p, v, (0.0, 0.0), (L, 0.0), tri, genre, Mat)
            except SystemExit as e: l['poses'][nom + str(variante)] = str(e); continue
            l['poses'][nom + str(variante)] = [sum(len(f[0]) - 2 for f, d in zip(A.F, A.de) if d[1] is None) + sum(tri[q[0]] for q in A.poses), [q[0] for q in A.poses]]
print(json.dumps(r))`;


describe.skipIf(!python)('T1050 : quatre garnitures', () => {
  let r; const posees = k => Object.entries(r[k].poses), NOMS = [];
  beforeAll(() => { r = JSON.parse(execFileSync('python3', ['-c', code], { cwd: DEPOT, encoding: 'utf8' }).trim().split('\n').pop()); NOMS.push(...Object.keys(r)); }, 240000);

  it('chaque boutique va à son métier ; une pharmacie n\'est plus une parfumerie, un beignet n\'est pas un chocolat', () => {
    expect(Object.fromEntries(NOMS.map(k => [k, [r[k].metier, r[k].genre]]))).toEqual({
      'x pain': ['boulangerie', 'pain'], 'x chocolat': ['chocolatier', 'maison'], 'am-pharma beaute': ['pharmacie', 'moderne'], 'am-pharma2 beaute': ['pharmacie', 'ancien'],
      'x bio': ['epicerie', 'primeur'], 'pouilles bio': ['epicerie', 'fine'], 'francpanier bio': ['epicerie', 'superette'] });
  });
  it('passe la sonde et le compte de triangles : étroite, large, sans porte', () => {
    for (const k of NOMS) { expect(posees(k).length, k).toBe(6); for (const [f, p] of posees(k)) { expect(Array.isArray(p), `${k}, ${f} : ${p}`).toBe(true); expect(p[0], `${k}, ${f}`).toBeLessThanOrEqual(6000); expect(p[1].length, `${k}, ${f}`).toBeGreaterThanOrEqual(5); } }
  });
  it('deux voisines du même métier n\'ont pas la même garniture', () => {
    for (const k of NOMS) for (const f of ['etroite', 'large', 'sans-porte']) expect(r[k].poses[f + 1][1], `${k}, ${f}`).not.toEqual(r[k].poses[f + 0][1]);
  });
  it('se lit comme son métier : du pain, des cageots, une vitrine à la coupe, des gondoles, des lampes', () => {
    const a = (k, motif) => posees(k).filter(([f, p]) => !p[1].some(n => motif.test(n))).map(([f]) => f);
    expect(a('x pain', /^(baguettes|gradin-|tarte|corbeille-|croissants)/)).toEqual([]); expect(a('x pain', /^suspension$/)).toEqual([]); expect(a('x bio', /^cageot-/)).toEqual([]); expect(a('pouilles bio', /^(vitrine-coupe|conserves|huiles|confitures)/)).toEqual([]);
    expect(a('x chocolat', /^(bonbons|tablette|macarons|cabosse|bocaux)/)).toEqual([]); expect(a('am-pharma beaute', /^ecran$/)).toEqual([]); expect(a('am-pharma2 beaute', /^(vase|alambic|meuble)$/)).toEqual([]);
    for (const f of ['large', 'sans-porte']) expect(r['francpanier bio'].poses[f + 0][1]).toContain('gondole');
  });
  it('un seul tableau noir au mur de la boulangerie jusqu\'à 9,8 m ; aucun départ de mur ne fait tourner une salle sans fin (B1487, B1490)', () => {
    const q = spawnSync('python3', ['-c', `
import sys, json, contextlib; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import importlib, garnir_boulangerie as B, metier_cafe as C, metier_epicerie as E
class A:                                                                            # un atelier qui ne fait que compter les faces : une salle en a quelques centaines
    cle, de = 'essai', ()
    def __init__(self, L): self.L, self.n = L, 0
    def dedans(self, *a): return contextlib.nullcontext()
    def face(self, P, *a, **k):
        self.n += 1
        if self.n > 20000: raise SystemExit('%s : salle sans fin' % quoi)
    def __getattr__(self, k): return lambda *a, **k: None
def tourne(d, a, b, pas):                                                           # sans garde, ce mur, lu depuis d, ne finit plus
    s = a
    for _ in range(40):
        if s >= b - 1e-6: return False
        s += min(pas - (d + s - a) % pas, b - s)
    return True
n = 0
for peints in ((C.MUR, C.MURS, {'zinc': 'chene', 'coffee': 'chene', 'salon': 'chene'}), (E.MUR, E.MURS, {'primeur': 'chene', 'fine': 'noyer', 'frais': 'chene'})):
    for nom, (m0, m1) in peints[1].items():
        for d, a in [(d, a / 100) for d in (0.0, 0.55, 1.2) for a in range(6, 500) if tourne(d, a / 100, a / 100 + 5.3, m1 - m0)][:20]: quoi = nom; C.salle(A(a + 5.36), murs=((a, a + 5.3, nom, d),), peints=peints); n += 1
cas = {}
for m in ('agence', 'bazar', 'bijoux', 'boulangerie', 'cave', 'coiffeur', 'couture', 'hotel', 'image', 'librairie', 'lingerie', 'maison', 'maroquinerie', 'quincaillerie', 'rapide', 'restaurant', 'souvenirs', 'sport', 'table', 'telephones'):      # T1064 : chaque métier a sa boucle, et sa garde
    M = importlib.import_module('metier_' + m); quoi = m; styles = getattr(M, 'STYLES', {None: {'mur': (0.0, M.MUR)}}); cas[m] = 0
    for style, S in styles.items():
        w = S['mur'][1] - S['mur'][0]; tour = m in ('bijoux', 'hotel', 'maison', 'table', 'cave', 'librairie', 'quincaillerie')               # ceux-là font le tour de la pièce : trois murs, lus depuis depart + 4 w
        vus = [(L, d) for L in (5.0, 8.4, 9.7, 12.3) for d in (k / 100 for k in range(-int(w * 100), int(w * 100))) if (any(tourne(q, 0.0, l, w) for q, l in ((d + 4 * w, L - 0.12), (d + 4 * w - 2.93, 2.93), (d + 4 * w + L - 0.12, 2.93))) if tour else tourne(d, 0.06, L - 0.06, w))]
        for L, d in vus[:12]: M.salle(A(L), *([()] if m == 'boulangerie' else []), depart=d, **({'style': style} if style else {})); cas[m] += 1
print(json.dumps({'tableaux': [len(B.mur(L / 10, m * L / 100)[1]) for L in range(25, 99) for m in range(1, 10)], 'cas': n, 'metiers': cas}))`], { cwd: DEPOT, encoding: 'utf8', timeout: 60000 });
    expect(q.status, q.stderr || 'boucle sans fin').toBe(0); const r = JSON.parse(q.stdout.trim().split('\n').pop()); expect([...new Set(r.tableaux)]).toEqual([1]); expect(r.cas).toBeGreaterThan(20);
    for (const [m, n] of Object.entries(r.metiers)) expect(n, m).toBeGreaterThan(3);
  }, 70000);
  // T1314 : avant, c'est `salle` qui arrêtait l'outil, et toute la rue avec lui.
  it('une pharmacie entre deux nombres de rayons est refusée par la garniture, aux bornes de sa salle (T1314)', () => {
    const q = spawnSync('python3', ['-c', `import sys, json, collections; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import garnitures as G, garnir_pharmacie as P, metier_pharmacie as M
class Faux:
    part = ''
    def plat(self, *a, **o): pass
    face = pan = plat
    def dedans(self, *a): import contextlib; return contextlib.nullcontext()
def essai(L, r):
    A = Faux(); A.L = L; A.retrait = r
    v = dict(a=[0, 0], b=[L, 0], baies=[[0.2, L / 2 - 0.75], [L / 2 + 0.75, L - 0.2]], porte=[L / 2 - 0.65, L / 2 + 0.65], zs=0.25, retrait=r)
    vu = []; M.salle, garde = (lambda A, style, fond, *a, **o: vu.append((A.L - 0.12) / len(fond) / M.TRAVEE)), M.salle
    try: P.garnir(G.Plan(v, 0, 'moderne', collections.defaultdict(int), 6000))[1](A)
    except G.Refus: return None
    finally: M.salle = garde
    return vu[0]
print(json.dumps([{'%.2f' % (x / 20): essai(x / 20, r) for x in range(60, 280)} for r in ((0.05, 0.05), (0.22, 0.17))]))      # cloisons à leur place, puis poussées`], { cwd: DEPOT, encoding: 'utf8' }); expect(q.status, q.stderr.slice(-800)).toBe(0);
    const [r, poussee] = JSON.parse(q.stdout.trim().split('\n').pop());
    expect(r['4.00']).toBeNull(); expect(r['5.00']).toBeNull(); expect(r['6.00']).not.toBeNull(); expect(r['7.50']).not.toBeNull();
    for (const l of [r, poussee]) {
      const posees = Object.values(l).filter(x => x !== null); expect(posees.length).toBeGreaterThan(150);
      for (const x of posees) { expect(x).toBeGreaterThanOrEqual(0.93); expect(x).toBeLessThanOrEqual(1.13); }      // les bornes de `salle`, qui arrête l'outil au-delà
    }
  });
});
}

// T1051 : l'agence et le comptoir rapide, posés tout seuls (docs/lieux/devantures-hd.md, « L'agence », « Le comptoir rapide »).
{

const lancer = (code, timeout = 60000) => JSON.parse(execFileSync('python3', ['-c', `import sys, json, math; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport numpy as np\n${code}`], { cwd: DEPOT, encoding: 'utf8', timeout }).trim().split('\n').pop());

describe.skipIf(!python)('T1051 : agence et comptoir rapide', () => {
  it('range banques, grills et rôtisseries ; écarte ce qui n\'en est pas', () => {
    const r = lancer(`import garnitures as G\nprint(json.dumps([G.ranger({'boutique': b, 'commerce': c}) for b, c in (('x', 'banque'), ('poste', 'banque'), ('x', 'grill'), ('p-grill', 'grill'), ('poule', 'rotisserie'), ('cy-delta', 'grill'), ('peio', 'rotisserie'))]))`);
    expect(r.map(q => q.slice(0, 2))).toEqual([['agence', 'agence'], ['agence', 'guichets'], ['rapide', 'grill'], ['rapide', 'grec'], ['rapide', 'roti'], [null, null], [null, null]]);
  });
  it('le mur peint finit toujours, quel que soit l\'arrondi de la largeur', () => {
    // un pas de 1e-17 m tournait sans fin sur une vraie façade de 8,85 m
    const n = lancer(`
import random
from devanture_pres import Atelier
import metier_rapide as R, metier_agence as G
A = random.Random(1); n = 0
def essai(M, L, **o):
    a = Atelier('x', (0, 0), (L, 0), {}, {}, (), M.AMBIANCE, M.CHAUD, metier=PAL[M.NOM], taille=(512, 32), y0=0, libres=()); M.salle(a, **o); return len(a.F) < 4000
PAL = {M.NOM: M.palette() for M in (R, G)}
for d in (0.0, 0.7, 1.38): L = 8.850040549624568; n += essai(R, L, comptoir=None, depart=d, peint=(L - 0.35 - 4.0 - 1.05, L))      # la façade qui tournait
for k in range(60):
    L = A.uniform(3.4, 12); n += essai(R, L, style=('grec', 'burger', 'roti')[k % 3], comptoir=None, depart=(0.0, 0.7, 1.38)[k % 3 - 1], peint=(A.uniform(0, 1), L)); n += essai(G, L, style=('clair', 'boise')[k % 2], depart=(0.0, 0.7, 1.38)[k % 3])
print(json.dumps(n))`, 100000);
    expect(n).toBe(123);
  }, 120000);
  it('aucune pièce n\'étincelle au soleil : la pose automatique n\'a rien à pousser contre sa voisine', () => {
    const r = lancer(`
import pres_auto as P, fiches
C = next(v for v in vars(P).values() if isinstance(v, type) and hasattr(v, 'eteindre')); vus = []
for m in ('rapide', 'agence', 'coiffeur', 'maroquinerie', 'couture', 'lingerie'):
    for az in range(0, 360, 45):
        t = np.array([math.cos(math.radians(az)), math.sin(math.radians(az))]); e = C(m, 1, t, np.array([t[1], -t[0]]), 6.0, True)
        vus += [n for n in e.pieces for s in (0.6, 2.0, 3.0, 4.2, 5.4) for d, z in ((-1.6, 1.13), (-2.7, 1.0), (-0.4, 1.1)) if e.piece(n, s, d, z, 0) >= P.ECLAT]
print(json.dumps(sorted(set(vus))))`, 100000);
    expect(r).toEqual([]);
  }, 120000);
});
}

// T1052 : la cantine asiatique et le salon de thé, et leurs garnitures automatiques (docs/lieux/devantures-hd.md).
{

const lancer = code => JSON.parse(execFileSync('python3', ['-c', `import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport garnitures as G\n${code}`], { cwd: DEPOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());

describe.skipIf(!python)('T1052 : cantine asiatique et salon de thé', () => {
  it('chaque commerce va à son métier, et le marchand de thé n\'est pas le salon', () => {
    const r = lancer(`R = G.lire()
print(json.dumps([G.ranger({'boutique': b, 'commerce': c}, R) for b, c in (('x', 'comptoir-japonais'), ('pagode', 'comptoir-japonais'), ('pho', 'comptoir-japonais'), ('braises', 'comptoir-japonais'), ('x', 'salonthe'), ('x', 'the'))]))`);
    expect(r).toEqual([['asiatique', 'japon', null], ['asiatique', 'chine', null], ['asiatique', 'vietnam', null], ['asiatique', 'grillades', null], ['salonthe', 'salon', null], ['salonthe', 'marchand', null]]);
  });
  it('toute marchandise mesurée par une garniture est une pièce de son métier', () => {
    const r = lancer(`import importlib
print(json.dumps({n: [len(P), sorted(k for k in importlib.import_module('garnir_' + n).LARGE if k not in P)] for n in ('asiatique', 'salonthe') for P in [importlib.import_module('metier_' + n).PIECES]}))`);
    expect(r).toEqual({ asiatique: [38, []], salonthe: [34, []] });
  });
});
}

{
const lancer = code => JSON.parse(execFileSync('python3', ['-c', `import sys, json, importlib; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport garnitures as G\n${code}`], { cwd: DEPOT, encoding: 'utf8', timeout: 100000 }).trim().split('\n').pop());

describe.skipIf(!python)('T1062, lot C : maison, table, cave, librairie, quincaillerie', () => {
  it('chaque commerce va à son métier, et une enseigne voisine reste refusée', () => {
    const r = lancer(`R = G.lire()
def ou(b, c):
    try: return G.ranger({'boutique': b, 'commerce': c}, R)[:2]
    except Exception as e: return None
print(json.dumps([ou(b, c) for b, c in (('x', 'meubles'), ('x', 'maison'), ('x', 'literie'), ('x', 'rideaux'), ('p-tapis', 'x'), ('retouches', 'rideaux'), ('x', 'cuisine'), ('x', 'cristal'), ('x', 'porcelaine'), ('x', 'couteaux'), ('bultenhof', 'cuisine'), ('x', 'cavistes'), ('chardon', 'cave'), ('m-rodrere', 'cavistes'), ('x', 'culture'), ('x', 'livres'), ('x', 'papeterie'), ('x', 'jeux'), ('am-joujou', 'x'), ('x', 'bricolage'), ('serrurerie', 'vide'), ('x', 'outils'), ('x', 'cles'), ('x', 'vide'), ('mt-serrurier', 'brasserie'))]))`);
    const refus = q => !q || !q[0];
    expect(r.slice(0, 5)).toEqual([['maison', 'meubles'], ['maison', 'meubles'], ['maison', 'literie'], ['maison', 'rideaux'], ['maison', 'tapis']]); expect(refus(r[5])).toBe(true);
    expect(r.slice(6, 10)).toEqual([['table', 'cuisine'], ['table', 'cristal'], ['table', 'porcelaine'], ['table', 'couteaux']]); expect(refus(r[10])).toBe(true);
    expect(r.slice(11, 14)).toEqual([['cave', 'vin'], ['cave', 'eau-de-vie'], ['cave', 'bulles']]);
    expect(r.slice(14, 19)).toEqual([['librairie', 'livres'], ['librairie', 'livres'], ['librairie', 'papier'], ['librairie', 'jeux'], ['librairie', 'jeux']]);
    expect(r.slice(19, 23)).toEqual([['quincaillerie', 'outils'], ['quincaillerie', 'clefs'], ['quincaillerie', 'outils'], ['quincaillerie', 'clefs']]);
    for (const x of r.slice(23)) expect(x?.[0]).not.toBe('quincaillerie');      // « Au Serrurier » est une brasserie
  });
  it.each([['maison', 'meubles'], ['table', 'cuisine'], ['cave', 'vin'], ['librairie', 'livres'], ['quincaillerie', 'outils']])('%s : une façade étroite et une large passent la sonde sous 6 000 triangles, et deux voisines diffèrent', (metier, genre) => {
    const r = lancer(`import pres_auto as PA
PA.ESSAIS = 1; r = {}
class S:
    def eteindre(s, l, *a, **k): return l
def facade(L, p): return dict(a=(0, 0), b=(L, 0), baies=[[0.2, p[0] - 0.1], [p[1] + 0.1, L - 0.2]][:2 if L - p[1] > 0.6 else 1], porte=list(p), zs=0.42, zh=2.6, pierre=False, c=(60, 70, 66), cadre=(40, 40, 40), av=0.08, piles=(0.1, L - 0.1), rang='A')
for m, g in (('${metier}', '${genre}'),):
    M = importlib.import_module('metier_' + m); T = {n: round(len(q['idx']) / 3) for n, q in M.modele().pieces().items()}; vus = []
    for L, p, var in ((3.0, (1.8, 2.8), 0), (8.0, (3.4, 4.6), 0), (8.0, (3.4, 4.6), 1)):
        v = facade(L, p); A = PA.recette({'cle': 'essai', 'metier': m, 'variante': var}, v, v['a'], v['b'], T, g, S()); vus.append([sum(len(f[0]) - 2 for f in A.F), [q[0] for q in A.poses]])
    r[m] = [max(t for t, _ in vus), all(q for _, q in vus), vus[1][1] != vus[2][1]]
print(json.dumps(r))`);
    expect(Object.keys(r)).toEqual([metier]);
    for (const [m, [t, plein, differe]] of Object.entries(r)) { expect(t, m).toBeLessThanOrEqual(6000); expect(plein && differe, m).toBe(true); }
  }, 110000);
});
}

describe.skipIf(!python)('T995 : la pose automatique', () => {
  it('l\'outil refuse une boutique faite à la main, à part ou sans métier prêt, et n\'écrit rien', () => {
    const f = new URL('../../tools/lieux/tronchet/fiche.json', import.meta.url), avant = fs.readFileSync(f, 'utf8');
    const s = execFileSync('python3', ['-c', `
import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import pres_auto as PA, fiches
ecrits = []; fiches.ecrire = lambda f, t: ecrits.append(t)
def essai(cles):
    try: PA.poser('tronchet', cles); return 'pose'
    except SystemExit as e: return str(e)
r = {c: essai([c]) for c in ('temple', 'colonnade', 'erenie', 'bout-ferme2', 'nulle-part', 'jamais')}; r['ecrits'] = len(ecrits)
vrai = [p for p in fiches.fiches()['tronchet']['paquet']['pres'] if not p.get('auto')]
v = PA.releve('tronchet'); r['mains'] = sum(1 for c in v if PA.prise(v[c], vrai)); r['vraies'] = len(vrai)
import io, os; PA.retirer('tronchet', 'clairiere'); trouee = ecrits[-1]      # la rue est complète (T1457) : en mémoire, sa fiche perd une boutique \`auto\`, que l'outil doit remettre
PA.open = lambda f, *a, **k: io.StringIO(trouee) if os.path.abspath(f) == os.path.abspath(os.path.join(fiches.LIEUX, 'tronchet', 'fiche.json')) else open(f, *a, **k)
PA.poser('tronchet'); del PA.open; cles = lambda t: {p['cle'] for p in json.loads(t)['paquet']['pres']}; r['remises'] = sorted(cles(ecrits[-1]) - cles(trouee))
apres = json.loads(ecrits[-1])['paquet']['pres']; r['gardees'] = [p for p in apres if not p.get('auto')] == vrai
r['ajoutees'] = [c for c in (p['cle'] for p in apres if p.get('auto')) if PA.prise(v[c], vrai)]
r['part'] = 'ok'
r['croise'] = {c: PA.croisee('mathurins', v[c]) for c in ('marionnette', 'pierrot')}; r['chez'] = [c for c in r['croise'] if PA.croisee('tronchet', v[c])]      # la même boutique d'angle, relevée depuis l'autre rue
PA.retirer('tronchet', 'cafelin'); r['ote'] = [p['cle'] for p in fiches.fiches()['tronchet']['paquet']['pres'] if p not in json.loads(ecrits[-1])['paquet']['pres']]
q = json.loads(ecrits[-1]); a = next(p for p in q['paquet']['pres'] if p.get('auto')); a['aPart'] = {'demande': 'essai', 'date': '2026-12-30'}
try: fiches.verifier_pres({'tronchet': q}); r['part'] = 'accepté'
except SystemExit: pass
print('\\n' + json.dumps(r))`], { cwd: DEPOT, encoding: 'utf8' }), r = JSON.parse(s.trim().split('\n').pop());
    expect(r.temple).toMatch(/faite à la main \(village\)/); expect(r.colonnade).toMatch(/faite à la main/); expect(r.erenie).toMatch(/aucune garniture pour/); expect(r['bout-ferme2']).toMatch(/rue voisine/); expect(r['nulle-part']).toMatch(/inconnue/); expect(r.jamais).toMatch(/jamais : faite à la main/);
    expect(r).toMatchObject({ ecrits: 0, remises: ['clairiere'], gardees: true, ajoutees: [], part: 'ok', croise: { marionnette: 'marionnette, tronchet', pierrot: 'pierrot, tronchet' }, chez: [], ote: ['cafelin'] }); expect(r.mains).toBe(r.vraies); expect(fs.readFileSync(f, 'utf8')).toBe(avant);
  }, 180000);
  it('T1063 : au coin de deux rues du même lieu, une seule salle ; une maison à deux façades, un seul décor ; une cantine asiatique ne devient pas un grill', () => {
    const r = JSON.parse(execFileSync('python3', ['-c', `
import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import pres_auto as PA, fiches, garnitures as G
V = PA.releve('mathurins'); coins = lambda l: {c: n.split()[-1] for c, m, g, n in PA.trier('mathurins', V, l) if n and 'coin de rue' in n}
r = {'vide': coins([]), 'pose': coins([PA.entree('mtgreville3', 'cafe', V['mtgreville3'], 0)]), 'nusa': G.ranger(V['mtnusa'])[0]}
ecrits = []; PA.inscrire = lambda n, f, t, l: ecrits.append(l); PA.preparer = lambda n: None
PA.trier = lambda n, v, l: [(c, 'cafe', 'cafe', None) for c in ('mtcoulisses', 'mtgreville', 'mtwicket', 'mtgreville2')]; PA.releve = lambda n: V; lit = json.loads
def vide(t): d = lit(t); d['paquet']['pres'] = []; return d      # la fiche repart sans aucune boutique posée
PA.json.loads = vide; PA.poser('mathurins'); json.loads = lit; r['variantes'] = {p['cle']: p['variante'] for p in ecrits[-1]}
def main(t): d = lit(t); d['paquet']['pres'] = [{**p, 'variante': 7} for p in d['paquet']['pres'] if p['cle'] == 'mtwicket']; return d      # changée à la main, contre un reflet
PA.json.loads = main; PA.poser('mathurins'); json.loads = lit; r['main'] = {p['cle']: p['variante'] for p in ecrits[-1]}
PA.trier = lambda n, v, l: [('mtcoulisses', 'restaurant', 'restaurant', None), ('mtwicket', 'cafe', 'cafe', None)]
def change(t): d = lit(t); d['paquet']['pres'] = [{**p, 'variante': 7} if p['cle'] == 'mtcoulisses' else p for p in d['paquet']['pres'] if p['cle'] in ('mtcoulisses', 'mtpiada', 'mtserrurier')]; return d
PA.json.loads = change; PA.poser('mathurins', ['mtcoulisses']); json.loads = lit; r['change'] = {p['cle']: [p['metier'], p['variante']] for p in ecrits[-1]}
print('\\n' + json.dumps(r))`], { cwd: DEPOT, encoding: 'utf8' }).trim().split('\n').pop());
    expect(r.vide).toEqual({ mtwicket2: 'mtwicket', mtgreville3: 'mtgreville2', mtophelie3: 'mtophelie2', mtecrins3: 'mtecrins' });
    expect(r.pose).toMatchObject({ mtgreville: 'mtgreville3', mtgreville2: 'mtgreville3' }); expect(r.pose.mtgreville3).toBeUndefined();      // ce qui est déjà posé garde sa place
    expect(r.nusa).toBeNull(); expect(r.variantes).toEqual({ mtcoulisses: 0, mtgreville: 1, mtwicket: 2, mtgreville2: 1 });
    expect(r.main).toMatchObject({ mtwicket: 7, mtcoulisses: 8, mtgreville: 9, mtgreville2: 9 });      // T1064 : une `variante` changée à la main survit à `--poser`
    expect(r.change).toEqual({ mtpiada: ['restaurant', 0], mtserrurier: ['restaurant', 1], mtcoulisses: ['restaurant', 2] });      // T1064 : qui change de métier prend une `variante` du nouveau, pas celle de l'ancien
  }, 120000);
  it('T1063 : dans un grand hall de palace la plante se pose sur le tapis, jamais dedans', () => {
    const r = JSON.parse(execFileSync('python3', ['-c', `
import sys, json, io, contextlib; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import pres_auto as PA, garnir_hotel as H, garnitures as G
mis = []; vrai = PA.Plan.met; PA.Plan.met = lambda P, n, s, d, z, *a: mis.append((n, d, z)) or vrai(P, n, s, d, z, *a)
E = type('E', (PA.Eclats,), {'__init__': lambda s: None, 'piece': lambda s, n, *_: 99.0 * (n == 'plante')})(); dit = io.StringIO();      # la plante étincelle où qu'on la pousse, rien d'autre
V = PA.releve('mathurins'); r = {}
import annexe as AN, fiches, os
tri = {q['nom']: q['tri'] for q in AN.lire(os.path.join(fiches.SORTIE, fiches.nom_metier('hotel', fiches.metiers()['hotel']['version'])))[0]['mailles']}
v = V['mttrinitaires']; PA.ESSAIS = 1
try:
    with contextlib.redirect_stdout(dit): PA.recette(PA.entree('mttrinitaires', 'hotel', v, 1), v, v['a'], v['b'], tri, G.ranger(v)[1], E); r['refus'] = ''
except (SystemExit, G.Refus) as e: r['refus'] = str(e)
r['z'] = sorted({z for n, d, z in mis if n == 'plante' and d == -0.5}); r['sol'] = G.SOL; r['dit'] = dit.getvalue()
print('\\n' + json.dumps(r))`], { cwd: DEPOT, encoding: 'utf8' }).trim().split('\n').pop());
    expect(r.refus).toBe(''); expect(Math.max(...r.z)).toBeGreaterThan(r.sol);
    expect(r.dit).toMatch(/ATTENTION : mttrinitaires : « plante » .*étoile de soleil/); expect(r.dit.match(/« (?!plante)/)).toBeNull();      // T1064 : l'outil dit l'étoile qu'il ne sait pas éteindre
  }, 120000);
});

// T1056 (« Pose automatique ») : une boutique posée par l'outil n'est jamais bouchée par un mur, d'ici ou d'un voisin, ni ouverte sur la rue d'à côté. Posée à blanc, dans un arbre d'essai :
// des façades qui sortaient bouchées ou de travers avant la règle (B1486, B1489, B1491), sans rien poser dans le jeu.
{

const Z = 'client/public/zones', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't1056-')), env = { ...process.env, LIEUX_RACINE: tmp, PYTHONDONTWRITEBYTECODE: '1' };
/** Des relevés de `pres_auto.py`, tels quels. */
const VUES = {
  vignon: {
    europe: {boutique: 'europe', commerce: 'ecran', a: [73.7396, 672.6469], b: [69.9563, 685.7001], zh: 2.78, zs: 0.2, av: 0.1, piles: [0.2, 13.39], porte: [6.145, 7.445], baies: [[0.2, 6.045], [7.545, 13.39]], c: [236, 238, 240], cadre: [255, 255, 255], pierre: false, rang: 'E'},
    pasta: {boutique: 'pasta', commerce: 'tables', a: [22.8704, 848.1591], b: [22.1327, 850.7043], zh: 2.78, zs: 0.42, av: 0.1, piles: [0.2, 2.45], porte: [0.2, 1.101], baies: [[1.201, 2.45]], c: [46, 48, 51], cadre: [62, 64, 68], pierre: false, rang: 'T'},
    faubourgs: {boutique: 'faubourgs', commerce: 'optique', a: [21.9365, 851.3814], b: [19.9878, 858.1047], zh: 2.78, zs: 0.3, av: 0.1, piles: [0.2, 6.8], porte: [0.995, 2.295], baies: [[0.2, 0.895], [2.395, 6.8]], c: [96, 104, 112], cadre: [129, 140, 151], pierre: false, rang: 'T'},
    azur: {boutique: 'azur', commerce: 'tables', a: [37.3918, 839.7406], b: [38.5135, 835.9011], zh: 2.78, zs: 0.3, av: 0.1, piles: [0.2, 3.8], porte: [0.2, 1.5], baies: [[1.6, 3.8]], c: [27, 36, 64], cadre: [36, 48, 86], pierre: false, rang: 'T'},
    finchley: {boutique: 'finchley', commerce: 'chaussures', a: [120.4974, 672.7683], b: [125.4973, 672.7985], zh: 2.78, zs: 0.3, av: 0.1, piles: [0.2, 4.8], porte: [0.2, 1.5], baies: [[1.6, 4.8]], c: [24, 24, 26], cadre: [32, 32, 35], pierre: false, rang: 'E'},
    eglantine: {boutique: 'eglantine', commerce: 'chocolat', a: [81.6284, 924.3359], b: [83.3042, 916.5134], zh: 2.78, zs: 0.42, av: 0.02, piles: [0.34, 7.66], porte: [3.35, 4.65], baies: [[0.34, 3.25], [4.75, 7.66]], c: [226, 222, 212], cadre: [255, 255, 255], pierre: true, rang: 'E'},
    francpanier: {boutique: 'francpanier', commerce: 'bio', a: [77.5513, 894.8435], b: [75.856, 902.6618], zh: 2.78, zs: 0.55, av: 0.1, piles: [0.2, 7.8], porte: [5.555, 6.855], baies: [[0.2, 5.455], [6.955, 7.8]], c: [70, 36, 40], cadre: [94, 48, 54], pierre: false, rang: 'E'},
    pouilles: {boutique: 'pouilles', commerce: 'bio', a: [79.9892, 883.601], b: [78.7177, 889.4648], zh: 2.78, zs: 0.3, av: 0.1, piles: [0.2, 5.8], porte: [0.2, 1.5], baies: [[1.6, 5.8]], c: [24, 60, 40], cadre: [32, 81, 54], pierre: false, rang: 'E'},
    chemins: {boutique: 'chemins', commerce: 'bio', a: [66.592, 948.9541], b: [64.2922, 959.5007], zh: 2.78, zs: 0.3, av: 0.1, piles: [0.2, 10.594], porte: [1.564, 2.864], baies: [[0.2, 1.464], [2.964, 10.594]], c: [29, 122, 69], cadre: [39, 164, 93], pierre: false, rang: 'E'},
    jambon: {boutique: 'jambon', commerce: 'pain', a: [71.936, 920.7392], b: [70.8764, 925.6257], zh: 2.78, zs: 0.42, av: 0.1, piles: [0.2, 4.8], porte: [1.85, 3.15], baies: [[0.2, 1.75], [3.25, 4.8]], c: [238, 238, 234], cadre: [255, 255, 255], pierre: false, rang: 'E'}
  },
  malesherbes: {
    meve: {boutique: 'm-eve', commerce: 'optique', a: [-436.5274, 793.6644], b: [-440.0124, 796.5114], zh: 3.1, zs: 0.42, av: 0.1, piles: [0.2, 4.3], porte: [1.6, 2.9], baies: [[0.2, 1.5], [3.0, 4.3]], c: [238, 238, 234], cadre: [30, 30, 32], pierre: false, rang: 'T'},
    mroddys: {boutique: 'm-roddys', commerce: 'chaussures', a: [-431.4744, 833.8111], b: [-425.8706, 828.8162], zh: 3.1, zs: 0.4, av: 0.02, piles: [0.34, 7.167], porte: [3.103, 4.403], baies: [[0.34, 3.003], [4.503, 7.167]], c: [226, 220, 206], cadre: [30, 30, 32], pierre: true, rang: 'E'}
  },
  pepiniere: {
    psentiment: {boutique: 'p-sentiment', commerce: 'restaurant', a: [-119.438, 1030.4559], b: [-111.9601, 1027.6131], zh: 2.78, zs: 0.42, av: 0.1, piles: [0.2, 7.8], porte: [3.35, 4.65], baies: [[0.2, 3.25], [4.75, 7.8]], c: [60, 34, 28], cadre: [81, 45, 37], pierre: false, rang: 'E'},
    parche: {boutique: 'p-arche', commerce: 'cafe', a: [-183.1004, 990.664], b: [-171.4726, 993.6294], zh: 2.78, zs: 0.42, av: 0.1, piles: [0.2, 11.8], porte: [5.35, 6.65], baies: [[0.2, 5.25], [6.75, 11.8]], c: [26, 34, 60], cadre: [35, 45, 81], pierre: false, rang: 'E'}
  },
  augustin: {
    vieverte: {boutique: 'vieverte', commerce: 'bio', a: [-402.6899, 903.4409], b: [-416.2518, 899.9655], zh: 3.1, zs: 0.42, av: 0.1, piles: [0.2, 13.8], porte: [10.04, 11.34], baies: [[0.2, 9.94], [11.44, 13.8]], c: [28, 32, 28], cadre: [96, 160, 70], pierre: false, rang: 'T'}
  }
};
const AUTOUR = ['vignon', 'malesherbes', 'pepiniere', 'augustin', 'haussmann', 'tronchet', 'madeleine', 'havre', 'opera'];      // les lieux dont un mur touche ces façades
const CLES = Object.fromEntries(Object.entries(VUES).filter(([l]) => l !== 'augustin').map(([l, v]) => [l, Object.keys(v).filter(c => !['finchley', 'europe'].includes(c))]));
const lancer = code => { const q = spawnSync('python3', ['-c', `import sys, json, os, io, contextlib; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport pres_auto as PA, fiches, annexe as AN\n${code}`], { cwd: tmp, encoding: 'utf8', env, maxBuffer: 1 << 26 }); expect(q.status, q.stderr).toBe(0); return JSON.parse(q.stdout.trim().split('\n').pop()); };

describe.skipIf(!python)('T1056 : murs voisins, angles, pieds de mur', () => {
  beforeAll(() => {
    for (const d of ['tools/lieux', 'tools/map', 'shared/lieux']) fs.cpSync(path.join(DEPOT, d), path.join(tmp, d), { recursive: true, filter: s => !/__pycache__|[/\\]data$/.test(s) });
    fs.mkdirSync(path.join(tmp, Z), { recursive: true }); for (const z of ZONES) if (AUTOUR.includes(z.nom) && fs.existsSync(path.join(DEPOT, Z, nomPaquet(z)))) fs.copyFileSync(path.join(DEPOT, Z, nomPaquet(z)), path.join(tmp, Z, nomPaquet(z)));
    for (const [l, v] of Object.entries(VUES)) fs.writeFileSync(path.join(tmp, 'tools/lieux', l, 'devantures.json'), JSON.stringify(v));
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('à un angle aigu, une salle qui sortirait dans la rue d\'à côté est refusée, avec le fond mesuré ; 14 m tout juste passent', () => {
    const r = lancer(`print(json.dumps({'fond': [PA.fond_libre(PA.releve('vignon')[c]) for c in ('europe', 'finchley', 'azur')]} | {l: {c: non for c, m, g, non in PA.trier(l, PA.releve(l), fiches.fiches()[l]['paquet'].get('pres', []))} for l in ('vignon', 'malesherbes', 'pepiniere', 'augustin')}))`);
    expect(r.vignon.finchley).toMatch(/sort de l'immeuble dans la rue d'à côté : 1\.\d m de fond/); expect(r.fond[0]).toBeLessThan(1); expect(r.fond[1]).toBeLessThan(2); expect(r.fond[2]).toBe(3); expect(r.augustin.vieverte ?? '').not.toMatch(/trop large/);
    for (const [l, c] of [['vignon', 'faubourgs'], ['vignon', 'azur'], ['malesherbes', 'meve'], ['malesherbes', 'mroddys'], ['pepiniere', 'psentiment']]) expect(r[l][c] ?? null, c).toBeNull();
  }, 120000);
  it('une boutique neuve refusée, ou qu\'un mur traverse encore, est laissée de côté : la rue continue ; déjà livrée, l\'outil s\'arrête', () => {
    const r = lancer(`
import pres_paquets as PP
vues = PA.releve('vignon'); f = fiches.LIEUX + '/vignon/fiche.json'; texte = open(f).read(); poses = lambda: [p['cle'] for p in json.load(open(f))['paquet']['pres'] if p.get('auto')]
def essai(cles, livrees=()):
    F = json.loads(texte); F['paquet']['pres'] = [p for p in F['paquet'].get('pres', []) if not p.get('auto')] + [PA.entree(c, PA.ranger(vues[c])[0], vues[c], 0) for c in cles]; json.dump(F, open(f, 'w'))
    chemin = lambda c: PA.paquet_de('vignon', next(p for p in json.load(open(f))['paquet']['pres'] if p['cle'] == c)); fichiers = {c: chemin(c) for c in cles}; [open(fichiers[c], 'w').close() for c in livrees]
    def paquet(nom, p, *a):
        if p['cle'] == 'azur': raise PA.Refus('azur : trop de triangles')
        open(fichiers[p['cle']], 'w').close()
    PP.paquet = paquet; PP.metier = lambda n: None; PA.degager = lambda nom, l, **k: {p['cle']: vues[p['cle']] for p in l}; PA.intrus = lambda nom, v: {c: ['augustin'] for c in v if c == 'pasta'}
    PA.retraits = PA.oubliees_du_lieu = lambda *a: {}; fiches.generer = lambda *a: None; fiches.empreinte = lambda *a: None; fiches.verifier_versions = lambda *a: None; s = io.StringIO(); arret = None
    try:
        with contextlib.redirect_stdout(s): PA.batir('vignon')
    except (SystemExit, PA.Refus) as e: arret = str(e)
    q = poses(), [c for c in cles if os.path.exists(fichiers[c])], [l for l in s.getvalue().split('\\n') if 'LAISS' in l], arret; [os.remove(x) for x in fichiers.values() if os.path.exists(x)]; open(f, 'w').write(texte); return q
print(json.dumps([essai(['azur', 'pasta', 'jambon']), essai(['pasta'], ['pasta']), essai(['azur'], ['azur'])]))`);
    expect(r[0].slice(0, 2)).toEqual([['jambon'], ['jambon']]); expect(r[0][2]).toHaveLength(2); expect(r[0][2].join()).toMatch(/azur : trop de triangles.*pasta : un mur traverse encore sa salle \(augustin\)/); expect(r[0][3]).toBeNull();
    expect(r[1][3]).toMatch(/un mur caché traverse encore/); expect(r[2][3]).toMatch(/azur : trop de triangles/);
  }, 60000);
  it('`royale` et `madeleine` se relèvent par leur propre constructeur, ou disent quel relevé manque', () => {
    const r = lancer(`
import zones, tempfile
F = fiches.fiches(); r = {}
for nom in ('royale', 'madeleine'):
    try: PA.constructeur(nom, F[nom]); r[nom] = 'prêt'
    except SystemExit as e: r[nom] = str(e)
zones.HERE = tempfile.mkdtemp(); os.mkdir(zones.HERE + '/data'); zones.projection = lambda: 'projection'
for nom in ('royale', 'madeleine'):
    source = F[nom]['paquet'].get('releve_de', nom); open(zones.HERE + '/data/' + source + '.osm', 'w').write('x'); setattr(zones, nom, lambda src, proj: [os.path.basename(src), proj]); r[nom + ' relevé'] = PA.constructeur(nom, F[nom])()
print(json.dumps(r))`);
    for (const l of ['royale', 'madeleine']) { expect(r[l]).toMatch(/prêt|relevé absent, tools\/map\/data\/royale\.osm/); expect(r[l + ' relevé']).toEqual(['royale.osm', 'projection']); }
  }, 60000);
  it('tout lieu se relève sans lire de travers ses commerces ; sans relevé, l\'outil dit quelle commande lancer, et ce n\'est pas celle qui rebâtit le lieu', () => {
    const r = lancer(`
r, F = {}, fiches.fiches(); vrai = PA.constructeur
def absent(nom, f): return lambda: open(os.path.join('tools', 'map', 'data', 'absent.json'))
def dit(nom, f): return lambda: sys.exit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
PA.constructeur = lambda nom, f: lambda: None
for nom in F:
    try: PA.relever(nom)
    except SystemExit as e: r[nom] = str(e)
textes = {}
for nom, c in (('mathurins', absent), ('opera', dit)):
    PA.constructeur = c
    try: PA.relever(nom)
    except SystemExit as e: textes[nom] = str(e)
import boutiques, types; boutiques.Devanture.boutique = lambda *a: None                 # une façade factice, relevée trois fois
class E:
    _verser = None
    def rel(self, *a): self._verser(None, None, None, color=[[1, 1, 1]])
ou = [0.0]; PA.constructeur = lambda nom, f: lambda: boutiques.Devanture.boutique(types.SimpleNamespace(R=types.SimpleNamespace(), E=E(), q=lambda s, *a: (s, ou[0], 0)), 0.0, 6.0, 4.0, next(iter(boutiques.BOUTIQUES)), False)
v = PA.relever('mathurins'); c = next(iter(v)); v[c]['retrait'] = [0.4, 0.06]; json.dump(v, open(PA.fichier('mathurins'), 'w')); garde = [PA.relever('mathurins')[c].get('retrait')]
ou[0] = 1.0; garde.append(PA.relever('mathurins')[c].get('retrait')); os.remove(PA.fichier('mathurins'))
print(json.dumps([sorted(F), {k: v.split(' : ')[-1] for k, v in r.items()}, textes, garde]))`);
    expect(r[3]).toEqual([[0.4, 0.06], null]);                                    // relever à blanc une rue posée garde ses cloisons, sauf si la façade a bougé
    expect(Object.keys(r[1]).sort()).toEqual(r[0]); expect(new Set(Object.values(r[1]))).toEqual(new Set(['aucune devanture simple relevée']));      // des commerces placés [[x, y], L, clé] faisaient planter vingt lieux
    expect(r[2].mathurins).toContain('releves.py mathurins --dossier tools/map/data --fetch'); expect(r[2].opera).toContain('releves.py haussmann --dossier'); expect(Object.values(r[2]).join()).not.toContain('--releve');
  }, 60000);
  it('une rue neuve se prépare toute seule : `--poser` écrit ce qui manque à sa fiche et sa recette ; rien si la clé est refusée, et `--batir` seul dit quoi faire', () => {
    const r = lancer(`
f = lambda n: fiches.LIEUX + '/%s/fiche.json' % n; pp = lambda n: fiches.LIEUX + '/%s/pres.py' % n; avant = {n: open(f(n)).read() for n in ('augustin', 'notredame')}; cle = 'vieverte'; vues = PA.releve('augustin'); s = io.StringIO(); refus = {}
def essai(quoi, faire):
    try: faire()
    except SystemExit as e: refus[quoi] = str(e)
PA.trier = lambda nom, v, l: [(c, 'epicerie', 'bio', None) for c in v]
essai('batir', lambda: PA.batir('augustin')); essai('inconnue', lambda: PA.poser('augustin', ['personne'])); intacte = open(f('augustin')).read() == avant['augustin'] and not os.path.exists(pp('augustin'))
with contextlib.redirect_stdout(s):
    PA.poser('augustin', [cle]); un = open(f('augustin')).read(); PA.poser('augustin', [cle]); deux = open(f('augustin')).read()
    json.dump({'essai': vues[cle]}, open(PA.fichier('notredame'), 'w')); PA.poser('notredame')
d = {n: json.load(open(f(n))) for n in avant}; import pres_paquets as PP; recette = PP.charger('augustin'); a = json.loads(avant['augustin']); p = d['augustin']['paquet']; q = d['notredame']['paquet']
r = dict(refus=refus, intacte=intacte, stable=un == deux, cles=[x['cle'] for x in p['pres']], coupe=p['pres_coupe'], reste={k: v for k, v in p.items() if k not in ('pres', 'pres_coupe')} == a['paquet'] and d['augustin']['catalogue'] == a['catalogue'], ajoutees=[l for l in un.split('\\n') if l not in avant['augustin'].split('\\n')][:1], recette=[recette.PROF, recette.HAUT, recette.RECETTES], voisins=[x['cle'] for x in q['pres']])
for n, t in avant.items(): open(f(n), 'w').write(t); os.remove(pp(n))
print(json.dumps(r))`);
    expect(r.refus.batir).toMatch(/aucune boutique posée par l'outil : `--poser` d'abord/); expect(r.refus.inconnue).toMatch(/personne : inconnue du lieu/); expect(r.intacte).toBe(true);
    expect(r).toMatchObject({ stable: true, cles: ['vieverte'], coupe: { entiers: [], tailles: [], fonds: ['augustin-sol'] }, reste: true, ajoutees: ['    "pres": ['], recette: [3, 2.95, {}], voisins: ['essai'] });      // `notredame` a d'autres listes `pres` dans sa fiche
  }, 60000);
  // T1064 : le relevé tourne le soleil dans le repère de la rue ; `--poser … --batir` bâtissait ensuite, dans le même processus, sous ce soleil-là.
  it('le relevé d\'une rue en biais voit le soleil de la rue, et le rend : bâtie juste après, la boutique a les mêmes octets', () => {
    const r = lancer(`
import types, math, boutiques as BO, zones_outils as Z, pres_paquets as PP
from repere import RepereLieu
F = fiches.fiches(); p = next(p for p in F['tronchet']['paquet']['pres'] if p['cle'] == 'cafelin'); m = {p['metier']: PP.metier(p['metier'])}; bati = lambda: PA.assembler('tronchet', p, m)[1]
jeu, dos, avant = [Z.VERS_SOLEIL], [Z.DOS], bati(); st = F['mathurins']['paquet']['style']; a = RepereLieu(*st['repere']).a; vu = []
class E:
    _verser = None
    def rel(self, *a): self._verser(None, None, None, color=[[1, 1, 1]])
def faire(): vu.append([*BO.VERS_SOLEIL, BO.DOS if hasattr(BO, 'DOS') else Z.DOS, Z.DOS]); BO.Devanture.boutique(types.SimpleNamespace(R=types.SimpleNamespace(), E=E(), q=lambda s, *a: (s, 0, 0)), 0.0, 6.0, 4.0, next(iter(BO.BOUTIQUES)), False)
vrai = BO.Devanture.boutique; BO.Devanture.boutique = lambda *a: None; PA.constructeur = lambda nom, f: faire; garde = open(PA.fichier('mathurins')).read() if os.path.exists(PA.fichier('mathurins')) else None
PA.relever('mathurins'); BO.Devanture.boutique = vrai; os.remove(PA.fichier('mathurins')) if garde is None else open(PA.fichier('mathurins'), 'w').write(garde)
c, s = math.cos(a), math.sin(a); print(json.dumps({'vu': vu[0], 'attendu': [jeu[0][0] * c + jeu[0][1] * s, jeu[0][1] * c - jeu[0][0] * s, jeu[0][2], st['rasant'], st['rasant']], 'rendu': [Z.VERS_SOLEIL == jeu[0], BO.VERS_SOLEIL == jeu[0], Z.DOS == dos[0]], 'octets': bati() == avant}))`);
    r.vu.forEach((v, k) => expect(v).toBeCloseTo(r.attendu[k], 9)); expect(Math.abs(r.vu[0] - 0.2)).toBeGreaterThan(0.01); expect(r.rendu).toEqual([true, true, true]); expect(r.octets).toBe(true);
  }, 120000);
  it('une façade disparue, déplacée ou qui change de commerce se dit : `--poser` met à jour, `--batir` refuse, `--retirer` ôte la boutique et son paquet', () => {
    const r = lancer(`
import pres_paquets as PP
nom = 'tronchet'; f, g = fiches.LIEUX + '/tronchet/fiche.json', PA.fichier('tronchet'); garde = {x: open(x).read() for x in (f, g)}; pres = lambda: {p['cle']: p for p in json.load(open(f))['paquet']['pres']}; avant = pres()
def essai(faire, *a, **k):
    s = io.StringIO(); arret = None
    try:
        with contextlib.redirect_stdout(s): faire(*a, **k)
    except SystemExit as e: arret = str(e)
    return [s.getvalue(), arret]
r = {'intacte': essai(PA.poser, nom, ['cafelin'])[0] == '' and pres() == avant}
v = json.loads(garde[g]); ote = v.pop('cafelin'); q = v['pierrot']; q['a'], q['b'] = ([x + 0.5 * (b - a) / 10 for x, a, b in zip(q[k], q['a'], q['b'])] for k in 'ab'); r['commerces'] = [v['natalune']['commerce'], 'pain']; v['natalune']['commerce'] = 'pain'; json.dump(v, open(g, 'w'))
r['trie'] = PA.ranger(v['natalune'])[0]; r['batir'] = essai(PA.batir, nom); r['construire'] = essai(PP.construire, nom, paquets=False); r['un'] = {c: essai(PA.assembler, nom, avant[c], {}) for c in ('cafelin', 'pierrot', 'natalune')}; r['rien'] = pres() == avant
r['poser'] = essai(PA.poser, nom, ['savonine']); d = pres(); r['garde'] = d['cafelin'] == avant['cafelin'] and list(d) == list(avant); r['place'] = not PA.bougee(d['pierrot'], v['pierrot']) and {k for k in d['pierrot'] if d['pierrot'][k] != avant['pierrot'][k]} <= {*PA.PLACE}; r['metier'] = [avant['natalune']['metier'], d['natalune']['metier']]
r['autres'] = all(d[c] == avant[c] for c in d if c not in ('pierrot', 'natalune')); r['encore'] = essai(PA.batir, nom)[1]; r['nomme'] = essai(PA.poser, nom, ['cafelin'])[1]
faits = []; PP.construire = lambda n, paquets=True: faits.append(['construire', n, paquets]); fiches.generer = fiches.empreinte = lambda *a: None
r['refus'] = {c: essai(PA.oter, nom, [c])[1] for c in ('jamais', 'personne')}; r['sans'] = essai(PA.oter, nom, [])[1]; paquet = PA.paquet_de(nom, avant['cafelin']); open(paquet, 'a').close(); r['oter'] = essai(PA.oter, nom, ['cafelin'])[1]; r['parti'] = [c for c in d if c not in pres()], os.path.exists(paquet); r['faits'] = faits
for x, t in garde.items(): open(x, 'w').write(t)
print(json.dumps(r))`);
    expect(r).toMatchObject({ intacte: true, rien: true, garde: true, place: true, autres: true }); expect(r.trie).toBe('boulangerie'); expect(r.metier[0]).not.toBe('boulangerie'); expect(r.metier[1]).toBe('boulangerie');
    for (const m of [/cafelin : façade absente du relevé ; l'ôter : `--retirer cafelin`/, /pierrot : sa façade a bougé/, /natalune : son commerce a changé/]) expect(r.batir[1]).toMatch(m);
    expect(r.construire[1]).toMatch(/cafelin : façade absente/); expect(r.construire[1]).toMatch(/pierrot : sa façade/); expect(r.un.cafelin[1]).toMatch(/absente/); expect(r.un.pierrot[1]).toMatch(/bougé/); expect(r.un.natalune[1]).toMatch(/commerce/);
    expect(r.poser[1]).toBeNull(); for (const m of [/cafelin : façade absente du relevé, gardée/, /pierrot : sa façade a bougé, fiche mise à jour/, /natalune : son commerce a changé, \w+ devient boulangerie/]) expect(r.poser[0]).toMatch(m);
    expect(r.encore).toMatch(/cafelin/); expect(r.encore).not.toMatch(/pierrot|natalune/); expect(r.nomme).toMatch(/cafelin : façade absente du relevé/);
    expect(r.refus.jamais).toMatch(/jamais : faite à la main/); expect(r.refus.personne).toMatch(/pas posée ici/); expect(r.sans).toMatch(/veut les clés/); expect(r.oter).toBeNull(); expect(r.parti).toEqual([['cafelin'], false]);
    expect(r.faits).toEqual([['construire', 'tronchet', false]]);
  }, 120000);
  // Le chemin de `batir` sans ses photos : la coupe du lieu, puis celle des voisins. `reste` est ce que `batir` refuse de livrer.
  it('les murs et le décor d\'ici et des voisins s\'ôtent, sans rien nommer dans la fiche ; ce qui ne peut pas l\'être est dit', () => {
    fs.writeFileSync(path.join(tmp, 'cles.json'), JSON.stringify(CLES));
    const r = lancer(`
import numpy as np, pres_paquets as PP, avant_photos
def rouvrir(ici, l):                                                                # le jour où ces rues seront posées pour de bon, leurs murs repartent d'ici comme avant la pose
    d, b = AN.lire(ici); neufs = {}
    for m in PA.dessinees(d):
        if any(k.startswith(('pres/', l + '/')) for k, _ in m.get('coupes', [])):
            A, I = PA.tableaux(m, b); tete, q = PA.bouts(m, I); a = lambda k: k.startswith(('pres/', l + '/')); neufs[m['nom']] = (A, np.concatenate([tete, *(i for k, i in q if a(k)), *(i for k, i in q if not a(k))])); m['coupes'] = [[k, len(i)] for k, i in q if not a(k)]
    if neufs: AN.ecrire(d, b, neufs, ici)
r = {}
for l, cles in json.load(open(os.environ['LIEUX_RACINE'] + '/cles.json')).items():
    f = fiches.LIEUX + '/%s/fiche.json' % l; F = json.load(open(f)); vues = PA.releve(l); F['paquet']['pres'] = [p for p in F['paquet'].get('pres', []) if not p.get('auto')] + [PA.entree(c, PA.ranger(vues[c])[0] or 'vetements', vues[c], 0) for c in cles]; json.dump(F, open(f, 'w'))
    if not os.path.exists(fiches.LIEUX + '/%s/pres.py' % l): open(fiches.LIEUX + '/%s/pres.py' % l, 'w').write('PROF = 3.0\\nRECETTES = {}\\n')
    paquet = lambda n: os.path.join(fiches.SORTIE, fiches.nom_paquet(n, fiches.fiches()[n])); tous = [n for n in fiches.fiches() if fiches.fiches()[n].get('paquet') and os.path.exists(paquet(n))]
    with contextlib.redirect_stdout(io.StringIO()):
        for n in tous: rouvrir(paquet(n), l)
        PA.retraits(l); fi = fiches.fiches()[l]; vues = {c: PA.releve(l)[c] for c in cles}; avant = PA.intrus(l, vues)
        d, b = avant_photos.lire(l, paquet(l)); d, b, _ = PA.ouvrir_chez(l, d, b); PP.couper(l, fi, d, b, paquet(l))
        for n in sorted({n for q in avant.values() for n in q} - {l}): d, b, _ = PA.ouvrir_chez(n, *AN.lire(paquet(n))); AN.ecrire(d, b, {}, paquet(n))
    r[l] = {'avant': avant, 'reste': PA.intrus(l, vues), 'oubli': PA.oubliees_du_lieu(l, vues)}
print(json.dumps(r))`);
    const vu = (l, c, n) => expect(r[l].avant[c] ?? [], `${c} : ${n}`).toContain(n);
    for (const c of ['azur', 'pasta', 'faubourgs']) vu('vignon', c, 'haussmann'); vu('malesherbes', 'meve', 'augustin'); vu('pepiniere', 'psentiment', 'havre');      // des murs dans le plan de la glace, ou dans l'ouverture
    for (const c of ['eglantine', 'francpanier', 'pouilles', 'chemins', 'jambon']) vu('vignon', c, 'vignon');      // B1491 : un flanc d'immeuble rangé avec le décor
    expect(r.vignon.reste).toEqual({}); expect(r.malesherbes.reste).toEqual({}); expect(r.vignon.oubli).toEqual({}); expect(r.malesherbes.oubli).toEqual({});
    expect(r.pepiniere.reste).toEqual({ parche: ['pepiniere'] });                    // dessinée aussi par `augustin` : `batir` la laisse de côté, jamais posée bouchée
  }, 600000);
});
}

// T1390 : les chaînes de restauration rapide, des réglages sur une seule base (docs/lieux/devantures-hd.md, « Les chaînes de restauration rapide »).
{
const lancer = code => JSON.parse(execFileSync('python3', ['-c', `import sys, json, math, contextlib; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport garnitures as G, chaine_rapide as CH, metier_mcdonard as M, metier_quik as QK, metier_kinq as K, metier_kfd as KF\n${code}`], { cwd: DEPOT, encoding: 'utf8', timeout: 100000 }).trim().split('\n').pop());

describe.skipIf(!python)('T1390 : les chaînes de restauration rapide', () => {
  it('un « McDonard\'s » reçoit sa chaîne, jamais le comptoir rapide commun', () => {
    const r = lancer(`print(json.dumps([G.ranger({'boutique': b, 'commerce': c}) for b in ('wa-donard', 'macadams-g') for c in ('grill',)]))`);
    for (const q of r) expect(JSON.stringify(q)).toContain('mcdonard');
  });
  it('une autre chaîne est un jeu de réglages : mêmes pièces de base, ses couleurs, aucun module touché', () => {
    const r = lancer(`
H = {}; CH.installer(H, {**M.REGLAGES, 'nom': 'essai', 'couleurs': {**M.REGLAGES['couleurs'], 'c-fond': (120, 30, 30)}, 'menus': M.REGLAGES['menus'][:2]})
print(json.dumps({'nom': [M.NOM, H['NOM']], 'menus': [sum(n.startswith('menu-') for n in P) for P in (M.PIECES, H['PIECES'])], 'reste': sorted(n for n in set(M.PIECES) ^ set(H['PIECES']))}))`);
    expect(r.nom).toEqual(['mcdonard', 'essai']); expect(r.menus).toEqual([4, 2]); expect(r.reste).toEqual(['menu-2', 'menu-3']);
  });
  it('T1391 : un « Quik » reçoit la sienne, qui ne ressemble pas à l\'autre : murs, chaises, lampe, tabouret et menus à elle', () => {
    const r = lancer(`
R, S = M.REGLAGES, QK.REGLAGES; pieces = [{p[0] for p in X.disposer(6.0, (2.4, 3.6))['pieces']} for X in (M, QK)]; zones = [{z[2] for z in X.disposer(6.0, (2.4, 3.6))['salle']['zones']} for X in (M, QK)]
print(json.dumps({'quik': [G.ranger({'boutique': b, 'commerce': 'grill'}) for b in ('cy-burger', 'vif', 'ita27-rapide')], 'pareils': [k for k in ('cuisine', 'salon', 'bas', 'comptoir', 'tabouret', 'lampe', 'affiche') if R[k] == S[k]], 'chaises': sorted(set(R['chaises']) & set(S['chaises'])),
    'titres': sorted({m[2] for m in R['menus']} & {m[2] for m in S['menus']} - {'BURGERS', 'BOISSONS'}), 'lampe': [R['lampe'] in pieces[0], 'globe' in pieces[1], R['lampe'] in pieces[1]], 'murs': ['mural' in z for z in zones]}))`);
    expect(r.quik).toHaveLength(3); for (const q of r.quik) expect(JSON.stringify(q)).toContain('quik');
    expect(r.pareils).toEqual([]); expect(r.chaises).toEqual([]); expect(r.titres).toEqual([]); expect(r.lampe).toEqual([true, true, false]); expect(r.murs).toEqual([false, true]);
  });
  it('T1392 : un « Burger Kinq » reçoit la sienne, et garde ses signes : brique, grill, lampe d\'atelier', () => {
    const r = lancer(`
q = K.disposer(5.8, (2.25, 3.55)); s = q['salle']; vus = []
class Faux:
    def face(self, p, m, *a, **o): vus.append(m)
    def pan(self, a, b, z0, z1, d, m, *x, **o): vus.append(m)
s['cotes'](Faux(), 0, -3.0, -0.07, 1.2, CH.HAUT, 1); murs = len(vus); s['facade'](Faux(), 0.35, 5.05, 0.1, 0.9)
print(json.dumps({'kinq': [G.ranger({'boutique': b, 'commerce': 'grill'}) for b in ('wa-burger', 'am-marquisam', 'marquis', 'marquisangle', 'marquisretour')],
  'murs': murs, 'brique': sum(isinstance(m, tuple) and m[0] == 'fond' and -1e-9 <= min(m[1]) and max(m[1]) <= 1 + 1e-9 for m in vus[:murs]), 'facade': [m[0] for m in vus[murs:] if isinstance(m, tuple)],
  'lampe': [p[0] for p in q['pieces'] if p[0] == 'atelier'], 'pieces': ['atelier' in K.PIECES, 'atelier' in M.PIECES, 'tambour' in K.PIECES], 'plafond': s['plafond']}))`);
    for (const q of r.kinq) expect(JSON.stringify(q)).toContain('kinq');
    expect(r.murs).toBeGreaterThan(4); expect(r.brique).toBe(r.murs); expect(r.facade).toEqual(['fond', 'fond']);
    expect(r.lampe).toEqual(['atelier']); expect(r.pieces).toEqual([true, false, false]); expect(r.plafond).toBe('c-plafond');
  });
  it('T1393 : un « KFD » reçoit la sienne : clins peints aux murs, tôle au comptoir, osier et paniers de poulet, rien des trois autres', () => {
    const r = lancer(`
q = KF.disposer(5.8, (2.25, 3.55)); s = q['salle']; vus = []
class Faux:
    def face(self, p, m, *a, **o): vus.append(m)
    def pan(self, a, b, z0, z1, d, m, *x, **o): vus.append(m)
s['cotes'](Faux(), 0, -3.0, -0.07, 1.2, CH.HAUT, 1); murs = len(vus); s['facade'](Faux(), 0.35, 5.05, 0.1, 0.9); R = KF.REGLAGES; noms = {p[0] for p in q['pieces']}
print(json.dumps({'kfd': [G.ranger({'boutique': b, 'commerce': 'grill'}) for b in ('crousti', 'mon20-rapide2')], 'murs': [m[0] for m in vus[:murs]], 'facade': [m[0] for m in vus[murs:] if isinstance(m, tuple)],
  'pieces': sorted(noms & {'suspension', 'bidon', 'chaise-moutarde', 'chaise-canard'}), 'maison': [KF.PIECES[n] is not X.PIECES[n] for n in ('plateau-burger', 'desserts', 'table-chene', 'tablette') for X in (M, QK, K)],
  'pareils': [k for X in (M, QK, K) for k in ('cuisine', 'salon', 'chaises', 'tabouret', 'lampe', 'affiche', 'comptoir') if R[k] == X.REGLAGES[k]], 'titres': sorted({m[2] for m in R['menus']} & {m[2] for X in (M, QK, K) for m in X.REGLAGES['menus']})}))`);
    for (const q of r.kfd) expect(JSON.stringify(q)).toContain('kfd');
    expect(r.murs.length).toBeGreaterThan(4); expect(new Set(r.murs)).toEqual(new Set(['fond'])); expect(r.facade).toEqual(['fond', 'fond']);
    expect(r.pieces).toContain('suspension'); expect(r.pieces).toContain('bidon'); expect(r.maison).not.toContain(false); expect(r.pareils).toEqual([]); expect(r.titres).toEqual([]);
  });
  it.each(['M', 'QK', 'K', 'KF'])('%s : de 3,5 à 14 m, porte à gauche, au milieu ou à droite : rien ne sort du mur, rien ne se chevauche, les signes de la chaîne sont là', nom => {
    const r = lancer(`
M = ${nom}
LARGE = {'menu': CH.LM, 'borne': 0.6, 'banquette': CH.MODULE}; fautes = []; n = 0
class Faux:
    part = ''; cle = 'essai'; n = 0
    def dedans(self, *a): return contextlib.nullcontext()
    def __getattr__(self, k): return self.un
    def un(self, *a, **o):
        self.n += 1
        if self.n > 20000: raise SystemExit('salle sans fin')
for L10 in range(35, 141, 3):
    L = L10 / 10
    for c in (0.9, L / 2, L - 0.9):
        q = M.disposer(L, (c - 0.6, c + 0.6)); n += 1; ou = '%.1f m, porte à %.1f' % (L, c); noms = [p[0] for p in q['pieces']]
        fautes += ['%s : %s hors du mur' % (ou, p[0]) for p in q['pieces'] if not 0 <= p[1] <= L]
        for k, l in LARGE.items():
            s = sorted(p[1] for p in q['pieces'] if p[0].startswith(k)); fautes += ['%s : %s se chevauchent' % (ou, k) for a, b in zip(s, s[1:]) if b - a < l - 0.005]
        fautes += ['%s : sans %s' % (ou, k) for k in ('menu-', 'caisse', 'borne-') if not any(x.startswith(k) for x in noms)]
        fautes += ['%s : %s tournée de %d degrés, elle sortirait orangée' % (ou, p[0], p[4]) for p in q['pieces'] if len(p) > 4 and abs(p[4]) > 45 and p[0] != 'affiche']
        z = q['salle']['zones']; fautes += ['%s : trou dans le mur du fond' % ou] * (abs(z[0][0]) > 1e-6 or abs(z[-1][1] - L) > 1e-6 or any(abs(a[1] - b[0]) > 1e-6 for a, b in zip(z, z[1:])))
        A = Faux(); A.L = L; M.salle(A, **q['salle'])
print(json.dumps({'n': n, 'fautes': fautes}))`);
    expect(r.fautes).toEqual([]); expect(r.n).toBe(108);
  }, 110000);
});
}
