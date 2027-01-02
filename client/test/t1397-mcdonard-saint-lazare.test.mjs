// T1397 (docs/lieux/devantures-hd.md, « Une façade refaite par numéro ») : le McDonard's du 119 rue Saint-Lazare, posé à la main. Les paquets publiés, sans rendu.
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
const zone = ZONES.find(z => z.nom === 'havre'), CLE = 'mcdonard', p = zone.pres?.find(q => q.cle === CLE), special = aPart('havre', CLE);
const lignes = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/havre/fiche.json'), 'utf8')).paquet, simple = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/havre/simple.json'), 'utf8'));
const vers = (a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
const faces = l => l.flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => vers(m.att.position.a, m.idx[3 * t + k]))));
const numpy = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const python = code => { const q = spawnSync('python3', ['-c', `import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/lieux', 'tools/map']\n${code}`], { cwd: DEPOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); if (q.status) throw new Error(q.stderr); return JSON.parse(q.stdout.trim().split('\n').at(-1)); };

describe('T1397 : McDonard\'s, 119 rue Saint-Lazare', () => {
  let ici, metier, lieu, hd;
  const dans = (s0, s1, d0, d1, z0, z1) => hd.filter(f => f.every(([s, d, z]) => s > s0 && s < s1 && d > d0 && d < d1 && z > z0 && z < z1));
  beforeAll(async () => { ici = await lire(paquetPres('havre', p)); metier = special ? undefined : (await lire(paquetMetier('mcdonard'))).q; lieu = await lire(zone); hd = faces(ici.q.mailles); });

  it('tient ses bornes, avec le dedans de la chaîne ou à part ; le lieu reste sous son plafond', () => {
    expect(p.metier).toBe(special ? undefined : 'mcdonard'); expect(refusPres(ici.q, metier)).toBe(''); expect(ici.octets).toBeLessThan(PRES.OCTETS ?? 400000);
    expect(lieu.octets).toBeLessThanOrEqual(zone.octetsMax ?? 2097152);
  });
  it.skipIf(special)('le dedans est celui de la chaîne : comptoir, menus, bornes, salon', () => {
    const l = new Set(ici.q.pieces.map(x => x[0])); for (const n of ['menu-0', 'borne-a', 'banquette', 'fontaine']) expect([...l], n).toContain(n);
  });
  it('le dehors garde sa façade de bois : balustres tournés, M en relief, grand store, M en potence', () => {
    const B = dans(0.1, 8.9, -0.05, 0.3, 3.5, 4.2), milieu = B.filter(f => { const z = f.map(x => x[2]); return Math.min(...z) > 3.6 && Math.max(...z) < 4.03; }); expect(milieu.length).toBeGreaterThan(300);
    expect(new Set(milieu.map(f => Math.round((f[0][0] + f[1][0] + f[2][0]) / 3 * 5))).size).toBeGreaterThan(18);                      // d'un bout à l'autre, pas un seul poteau
    const M = dans(0.95, 1.8, 0.11, 0.14, 2.75, 3.54); expect(M.length).toBeGreaterThan(7);
    expect(Math.max(...hd.flat().filter(v => v[2] > 1.9 && v[2] < 2.4).map(v => v[1]))).toBeGreaterThan(1.45); expect(dans(8.7, 9, 0.28, 1, 3.55, 4.3).length).toBeGreaterThan(5);
  });
  it('de loin : sa photo est posée, celles des trois autres gardent leur finesse, le M et le mot sont deux plaques', () => {
    expect(simple.densite).toBe(42); expect(simple.baies.some(x => x.cle === CLE)).toBe(true);
    const E = simple.enseignes.filter(x => x.cle === CLE && x.place[2] > 2.7); expect(new Set(E.map(x => x.texels.join())).size).toBe(2); for (const x of E) expect(x.place[1] - x.place[0]).toBeLessThan(4);
  });
  it('ne prend pas le flanc du 117 : aucune face cédée n\'est posée sur le joint, tournée vers la boutique', () => {
    expect(lignes.pres.find(q => q.cle === CLE).flancs).toBe(true); let cedees = 0, flanc = 0;
    for (const m of lieu.q.mailles) { const c = m.coupes?.find?.(x => (x[0] ?? x.nom) === `pres/${CLE}`); if (!c) continue;
      let o = m.idx.length / 3 - m.coupes.reduce((n, x) => n + (x[1] ?? x.n), 0); for (const x of m.coupes) { if (x === c) break; o += x[1] ?? x.n; }
      if (!/boutiques/.test(m.nom)) continue;
      for (const f of faces([m]).slice(o, o + (c[1] ?? c.n))) { cedees++; if (f.every(v => Math.abs(v[0]) < 0.12)) { const [a, b, e] = f, k = (b[1] - a[1]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[1] - a[1]); if (k < -1e-9) flanc++; } } }
    expect(cedees).toBeGreaterThan(30); expect(flanc).toBe(0);
  });
  it.skipIf(!numpy)('l\'outil : `petit` remplit une feuille presque pleine, `plaques` sépare deux images du même plan, `HD` laisse rebâtir la façade', () => {
    const r = python(`import numpy as np, simple_pres as S, importlib
t = [[0, 0, 22, 12], [0, 20, 22, 32]]; une = lambda a, b: [[a, .1, 0], [b, .1, 0], [b, .1, 1]]
print(json.dumps([S.ranger([(0, 1, 0, 1)], t, 20, 9) is None, len(S.ranger([(0, 1, 0, 1)], t, 20, 9, 6) or []), [int(x.sum()) for x in S.plaques(np.array([une(0, .7), une(.1, .7), une(4, 7)]), np.ones(3, bool), .1)], list(importlib.import_module('numeros.saint_lazare_119').HD)]))`);
    expect(r).toEqual([true, 2, [2, 1], [CLE]]);
  });
  it.skipIf(!numpy)('l\'outil : avec `plaques`, un nom répété à côté d\'un M ne fait qu\'une carte, celle du premier (T1396)', () => {
    const r = python(`import numpy as np, simple_pres as S
une = lambda a, b, u: ([[a, .1, 0], [b, .1, 0], [b, .1, 1]], [[u, 0], [u + 40, 0], [u + 40, 20]])
c = [une(0, .7, 0), une(2, 4, 100), une(6, 8, 100)]; q, uv = (np.array([x[k] for x in c], float) for k in (0, 1)); g = S.plaques(q, np.ones(3, bool), .1, uv)
print(json.dumps([[x.tolist() for x in g], [S.une_seule(x, q, uv).tolist() for x in g]]))`);
    expect(r).toEqual([[[true, false, false], [false, true, true]], [[true, false, false], [false, true, false]]]);
  });
});
