// T1396 (docs/lieux/devantures-hd.md) : le McDonard's des Champs-Élysées, 18,7 m, et la base de la chaîne pour les grandes façades. Paquets publiés et outils, sans rendu.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const georgev = ZONES.find(z => z.nom === 'georgev'), adresse = georgev.pres.find(p => p.cle === 'macadamsg');
const special = aPart('georgev', 'macadamsg');       // T749 : à part, les essais du métier le passent
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const lancer = code => { const q = spawnSync('python3', ['-c', `import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport numpy as np\n${code}`], { cwd: DEPOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 26 }); expect(q.status, q.stderr.slice(-800)).toBe(0); return JSON.parse(q.stdout.trim().split('\n').pop()); };

describe('T1396 : le McDonard\'s des Champs-Élysées', () => {
  let ici, metier;
  const tri = m => m.idx.length / 3;
  beforeAll(async () => { metier = await lire(paquetMetier('mcdonard')); ici = await lire(paquetPres('georgev', adresse)); });
  it('tient les plafonds d\'une devanture, avec le dedans de la chaîne', () => {
    expect(adresse.metier).toBe(special ? undefined : 'mcdonard'); expect(refusPres(ici.q, special ? undefined : metier.q)).toBe('');
    if (special) return;
    const n = ici.q.mailles.reduce((s, m) => s + tri(m), 0) + ici.q.pieces.reduce((s, [nom]) => s + tri(metier.q.mailles.find(m => m.nom === nom)), 0);
    expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(ici.octets + metier.octets).toBeLessThan(400000);
  });
  it.skipIf(special)('a sur toute sa largeur les repères de la chaîne : quatre menus, quatre bornes, des tables aux deux bouts', () => {
    const P = ici.q.pieces, n = r => P.filter(([nom]) => r.test(nom)), L = 2 * adresse.demi;
    expect(new Set(n(/^menu-\d$/).map(([nom]) => nom)).size).toBe(4); expect(n(/^borne-[ab]$/)).toHaveLength(4); expect(n(/^caisse$/).length).toBeGreaterThanOrEqual(2);
    const tables = n(/^table-chene$/).map(([, s]) => s); expect(tables).toHaveLength(7); expect(n(/^banquette$/)).toHaveLength(7); expect(n(/^chaise/)).toHaveLength(7);
    expect(Math.min(...tables)).toBeLessThan(3.5); expect(Math.max(...tables)).toBeGreaterThan(L - 2);
    for (const [nom, s, , , , soleil] of P) { expect(s, nom).toBeGreaterThan(0); expect(s, nom).toBeLessThan(L); expect(soleil, nom).toBe(-1); }      // B1087 : la salle tourne le dos au soleil
  });
  it.skipIf(!python)('aucun mur qui reste à l\'écran ne traverse sa salle', () => {       // les vues lointaines d'un voisin que `georgev` efface en s'ouvrant ne comptent pas
    const r = lancer(`import os, fiches, annexe as AN, pres_auto as PA
F = fiches.fiches(); noms = {fiches.nom_paquet(n, f): n for n, f in F.items() if f.get('paquet')}; lire = AN.lire
def sans(p, *a):
    doc, b = lire(p, *a); n = noms.get(os.path.basename(p))
    if n and n != 'georgev': doc = {**doc, 'mailles': [m for m in doc['mailles'] if not PA.effacee('georgev', n, m['nom'], F)]}
    return doc, b
AN.lire = sans; v = {'macadamsg': PA.releve('georgev')['macadamsg']}; r = [PA.intrus('georgev', v)]; PA.parti = lambda *a: False; r.append(PA.intrus('georgev', v)); print(json.dumps(r))`);
    expect(r[0]).toEqual({}); expect(r[1].macadamsg).toContain('georgev');       // et la sonde voit bien ceux que `perce` a rangés
  }, 120000);
});

describe.skipIf(!python)('T1396 : la base des grandes façades', () => {
  const base = `import chaine_rapide as CH, metier_mcdonard as MD, metier_quik as QK, fiches, annexe as AN, os\n`;
  it('`disposer_large` : rien n\'est étiré, tout tient dans la façade et n\'emploie que des pièces de la chaîne', () => {
    const r = lancer(`${base}R = []
for M, k in ((MD, 'mcdonard'), (QK, 'quik')):
    doc, _ = AN.lire(os.path.join(fiches.SORTIE, fiches.nom_metier(k, fiches.metiers()[k]['version']))); noms = {m['nom'] for m in doc['mailles']}
    for L, p in ((18.7, (3.6, 4.9)), (18.7, (13.8, 15.1)), (15.4, (1.5, 2.7)), (15.4, (12.5, 13.8))):
        d = CH.disposer_large(M, L, p); z = d['salle']['zones']; b = [q[1] for q in d['pieces'] if q[0].startswith('borne-')]
        R.append([k, L, sorted({q[0] for q in d['pieces']} - noms), min(q[1] for q in d['pieces']) > 0, max(q[1] for q in d['pieces']) < L, len([q for q in d['pieces'] if q[0].startswith('menu-')]), round(sum(b) / 4 - sum(p) / 2, 3), round(d['salle']['comptoir'][1] - d['salle']['comptoir'][0], 2), z[0][0] == 0 and abs(z[-1][1] - L) < 1e-9 and all(abs(x[1] - y[0]) < 1e-9 for x, y in zip(z, z[1:]))])
print(json.dumps(R))`);
    for (const [k, L, inconnues, a, b, menus, ecart, comptoir, suite] of r) { expect(inconnues, `${k} ${L}`).toEqual([]); expect([a, b, menus, ecart, comptoir, suite], `${k} ${L}`).toEqual([true, true, 4, 0, 5.72, true]); }
  });
  it('une façade jusqu\'à 14 m garde la réponse de `disposer` : celle du McDonard\'s de Wagram', () => {
    const r = lancer(`${base}d = CH.disposer(MD, 9.0, (6.9, 8.2)); print(json.dumps([d['salle']['comptoir'], len(d['pieces']), CH.LARGE]))`);
    expect(r[0][0]).toBeCloseTo(0.35, 6); expect(r[0][1]).toBeCloseTo(5.05, 6); expect(r[2]).toBe(14);
  });
  it('une enseigne répétée n\'est photographiée qu\'une fois ; deux cartes différentes le sont toutes', () => {
    const r = lancer(`import simple_pres as S
def carte(s, u): return [[(s, .1, 4), (s + 2, .1, 4), (s + 2, .1, 4.5)], [(s, .1, 4), (s + 2, .1, 4.5), (s, .1, 4.5)]], [[(u, 0), (u + 50, 0), (u + 50, 9)], [(u, 0), (u + 50, 9), (u, 9)]]
def cas(*c):
    q, uv = (np.array([t for x in c for t in carte(*x)[k]], float) for k in (0, 1)); return S.une_seule(np.ones(len(q), bool), q, uv).tolist()
print(json.dumps([cas((1, 0)), cas((1, 0), (8, 0)), cas((1, 0), (8, 60))]))`);
    expect(r).toEqual([[true, true], [true, true, false, false], [true, true, true, true]]);
  });
  it('une joue ne montre pas ce qui passe derrière son œil (façade de plus de 17,7 m)', () => {
    const r = lancer(`import simple_pres as S
def mur(s0, s1, d, k): return [[(s0, d, 0), (s1, d, 0), (s1, d, 3)], [(s0, d, 0), (s1, d, 3), (s0, d, 3)]], [k, k]
T = np.array([[(.06, 0, 0), (.06, -3, 0), (.06, -3, 3)], [(.06, 0, 0), (.06, -3, 3), (.06, 0, 3)], *mur(17.2, 18.64, -.075, 1)[0]], float); R = np.array([0, 0, 1, 1]); A = [np.full((2, 2, 3), .2), np.full((2, 2, 3), .9)]
im = S.photo((T, np.full((4, 3, 2), .5), R, A, [], None), .6, 3, 0, 20, S.DEHORS, joue=(.2, 1, 0, 9.35)); print(json.dumps([float(np.nanmin(im)), float(np.nanmax(im)), float(np.isnan(im).mean())]))`);
    expect(r[0]).toBeCloseTo(0.2, 6); expect(r[1]).toBeCloseTo(0.2, 6); expect(r[2]).toBeLessThan(0.5);
  });
});
