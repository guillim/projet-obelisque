// T1398 (docs/lieux/devantures-hd.md, « Une façade refaite par numéro ») : le McDonard's du 34 boulevard des Italiens, posé à la main. Les paquets publiés, sans rendu.
// T749 : la boutique peut devenir un intérieur à part ; on la cherche par sa clé, et les essais de la chaîne sont alors passés.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const DEPOT = path.resolve(import.meta.dirname, '../..'), lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'capucines'), CLE = 'mcdonard34', p = zone.pres?.find(q => q.cle === CLE), special = aPart('capucines', CLE);
const lignes = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/capucines/fiche.json'), 'utf8')).paquet, simple = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/capucines/simple.json'), 'utf8'));
const vers = (a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
// le lieu range ses coupes en fin d'index : ce que la boutique fait partir (`true`), ou ce qui reste dessiné avec elle
const part = (m, cede) => { let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, x) => n + (x[1] ?? x.n), 0); const l = [[0, o, false]]; for (const x of m.coupes ?? []) { const n = x[1] ?? x.n; l.push([o, o + n, (x[0] ?? x.nom) === `pres/${CLE}`]); o += n; } return faces([m]).filter((_, i) => l.some(([a, b, q]) => i >= a && i < b && q === cede)); };
const faces = l => l.flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => vers(m.att.position.a, m.idx[3 * t + k]))));
const numpy = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const python = code => { const q = spawnSync('python3', ['-c', `import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/lieux', 'tools/map']\n${code}`], { cwd: DEPOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); if (q.status) throw new Error(q.stderr); return JSON.parse(q.stdout.trim().split('\n').at(-1)); };

describe('T1398 : McDonard\'s, 34 boulevard des Italiens', () => {
  let ici, metier, lieu, hd;
  const dans = (s0, s1, d0, d1, z0, z1, l = hd) => l.filter(f => f.every(([s, d, z]) => s > s0 && s < s1 && d > d0 && d < d1 && z > z0 && z < z1));
  beforeAll(async () => { ici = await lire(paquetPres('capucines', p)); metier = special ? undefined : (await lire(paquetMetier('mcdonard'))).q; lieu = await lire(zone); hd = faces(ici.q.mailles); });

  it('tient ses bornes, avec le dedans de la chaîne ou à part ; le lieu reste sous son plafond', () => {
    expect(p.metier).toBe(special ? undefined : 'mcdonard'); expect(refusPres(ici.q, metier)).toBe(''); expect(ici.octets).toBeLessThan(PRES.OCTETS ?? 400000);
    expect(lieu.octets).toBeLessThanOrEqual(zone.octetsMax ?? 2097152);
  });
  it.skipIf(special)('le dedans est celui de la chaîne : comptoir, menus, borne, salon', () => {
    const l = new Set(ici.q.pieces.map(x => x[0])); for (const n of ['menu-0', 'borne-a', 'banquette', 'fontaine']) expect([...l], n).toContain(n);
  });
  it('le dehors garde sa façade : la borne noire à gauche, deux stores dont le gauche est plus haut, les deux tables', () => {
    expect(dans(0, 1.15, 0.19, 0.25, 0, 2.95).length).toBeGreaterThan(30);
    const haut = (s0, s1) => Math.max(...hd.flat().filter(([s, d]) => s > s0 && s < s1 && d > 1).map(v => v[2])), bas = (s0, s1) => Math.min(...hd.flat().filter(([s, d, z]) => s > s0 && s < s1 && d > 1.1 && z > 1.5).map(v => v[2]));
    expect(haut(1.2, 3.8) - haut(4, 6.5)).toBeGreaterThan(0.25); expect(bas(1.2, 3.8) - bas(4, 6.5)).toBeGreaterThan(0.25);
    for (const s of [4.8, 6]) expect(dans(s - 0.4, s + 0.4, 0.5, 1.3, 0.6, 0.8).length, `table à ${s}`).toBeGreaterThan(20);
  });
  it('aucun mur du lieu ne traverse la salle : le flanc d\'immeuble rangé avec le décor cède avec elle', () => {
    let cede = 0; const long = f => Math.max(...f.map(v => v[2])) - Math.min(...f.map(v => v[2])) > 1.2;
    for (const m of lieu.q.mailles) {
      if (!/mobilier|boutiques|volumes/.test(m.nom) || m.nom.startsWith('repli')) continue;
      expect(dans(0.1, 6.5, -2.9, -0.3, -0.1, 3.1, part(m, false).map(f => [[0, 1, 2].map(k => (f[0][k] + f[1][k] + f[2][k]) / 3)])).length, m.nom).toBe(0); cede += part(m, true).filter(f => long(f) && f.some(v => v[1] < -2)).length;
    }
    expect(cede).toBeGreaterThan(0);
  });
  it('de loin : sa photo est posée à pleine finesse, et ses trois images sont prises une par une', () => {
    expect(simple.densite).toBe(42); expect(simple.baies.map(x => x.cle)).toContain(CLE);
    const E = simple.enseignes.filter(x => x.cle === CLE); expect(new Set(E.map(x => x.texels.join())).size).toBe(3); for (const x of E) expect(x.place[3] - x.place[2]).toBeLessThan(1.4);
  });
  it.skipIf(!numpy)('l\'outil : `peint` prend la salle peinte derrière sa glace et pas le fond, `plaques` sépare une tête de sa carte, deux stores ont chacun leur pente', () => {
    const r = python(`import numpy as np, simple_pres as S, facade_main as FM
R = np.array([[0, -.12, 0], [6.6, -.12, 0], [6.6, -.12, 3.5], [1.3, -.113, .3], [6.5, -.113, .3], [6.5, -.113, 2.5]], float); I = np.array([[0, 1, 2], [3, 4, 5]]); V = [(1.3, 6.5, 0.)]
une = lambda a, b: [[0, .2, a], [1, .2, a], [1, .2, b]]
class A: a, t, n, mailles = np.zeros(2), np.array((1., 0.)), np.array((0., 1.)), None
def ombre(s, d, z):
    from zones_outils import VERS_SOLEIL as v; n = np.array((v[0], v[2], -v[1]), float); n /= np.linalg.norm(n); a = A(); a.mailles = lambda: [dict(position=np.array([(s, z, -d)], float), normal=n[None])]
    m = FM.a_lombre(a, [(.1, 3.5, 1.3, 2.9, 1, 3), (.1, 3.2, 1.2, 2.6, 4, 6)]).mailles()[0]['normal'][0]; return bool(m @ n < .5)
print(json.dumps([len(S.baies_de(R, I, V)), [x[:2] for x in S.baies_de(R, I, V, True)], len(S.plaques(np.array([une(.5, 1.7), une(2, 2.8)]), np.ones(2, bool), .2)), ombre(2, .1, 3.5), ombre(5, .1, 3.2), ombre(2, .1, 3.2), ombre(.5, .2, 2)]))`);
    expect(r).toEqual([0, [[1.3, 6.5]], 2, false, false, true, true]);
  });
});
