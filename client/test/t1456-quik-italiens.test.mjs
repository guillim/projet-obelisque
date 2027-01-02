// T1456 (docs/lieux/devantures-hd.md, « Une façade refaite par numéro ») : le Quik du 27 boulevard des Italiens, 12,6 m, le dedans de la chaîne et sa photo de loin. Paquets publiés et outils, sans rendu.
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
const zone = ZONES.find(z => z.nom === 'capucines'), CLE = 'quik27', p = zone.pres.find(q => q.cle === CLE), special = aPart('capucines', CLE);      // T749 : à part, les essais du métier le passent
const simple = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/capucines/simple.json'), 'utf8'));
const vers = (a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
const faces = m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => vers(m.att.position.a, m.idx[3 * t + k])));
const numpy = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const python = code => { const q = spawnSync('python3', ['-c', `import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/lieux', 'tools/map']\nimport numpy as np\n${code}`], { cwd: DEPOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); expect(q.status, q.stderr.slice(-800)).toBe(0); return JSON.parse(q.stdout.trim().split('\n').at(-1)); };

describe('T1456 : le Quik du 27 boulevard des Italiens', () => {
  let ici, metier, lieu;
  const tri = m => m.idx.length / 3;
  beforeAll(async () => { metier = await lire(paquetMetier('quik')); ici = await lire(paquetPres('capucines', p)); lieu = await lire(zone); });

  it('tient les plafonds d\'une devanture ; le lieu reste sous les siens', () => {
    expect(p.metier).toBe(special ? undefined : 'quik'); expect(refusPres(ici.q, special ? undefined : metier.q)).toBe('');
    expect(lieu.octets).toBeLessThanOrEqual(zone.octetsMax ?? 2097152);
    if (special) return;
    const n = ici.q.mailles.reduce((s, m) => s + tri(m), 0) + ici.q.pieces.reduce((s, [nom]) => s + tri(metier.q.mailles.find(m => m.nom === nom)), 0);
    expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(ici.octets + metier.octets).toBeLessThan(400000);
  });
  it.skipIf(special)('a les repères de la chaîne sur toute sa largeur, dos au soleil', () => {
    const P = ici.q.pieces, n = r => P.filter(([nom]) => r.test(nom)), L = 2 * p.demi;
    for (const r of [/^menu-/, /^borne-/, /^caisse$/, /^banquette$/, /^table/, /^chaise/, /^globe$/]) expect(n(r).length, String(r)).toBeGreaterThan(1);
    const S = P.map(x => x[1]); expect(Math.min(...S)).toBeLessThan(1.5); expect(Math.max(...S)).toBeGreaterThan(L - 2);
    for (const [nom, s, , , , soleil] of P) { expect(s, nom).toBeGreaterThan(0); expect(s, nom).toBeLessThan(L); expect(soleil, nom).toBe(-1); }
  });
  it('aucun mur du lieu ne traverse la salle ; l\'ancienne salle plate s\'efface quand elle s\'ouvre', () => {
    let cede = 0; const L = 2 * p.demi, milieu = f => [0, 1, 2].map(k => (f[0][k] + f[1][k] + f[2][k]) / 3), dedans = f => { const [s, d, z] = milieu(f); return s > 0.1 && s < L - 0.1 && d > -2.9 && d < -0.3 && z > -0.1 && z < 3.1; };
    for (const m of lieu.q.mailles) {
      if (!/mobilier|boutiques|volumes/.test(m.nom) || m.nom.startsWith('repli')) continue;
      // les coupes sont rangées en fin d'index, dans l'ordre : `pres/quik27` est ce qui s'efface quand la boutique s'ouvre
      const F = faces(m), C = (m.coupes ?? []).map(x => [x[0] ?? x.nom, x[1] ?? x.n]); let o = F.length - C.reduce((n, x) => n + x[1], 0); const parti = new Set(); for (const [nom, n] of C) { if (nom === `pres/${CLE}`) for (let k = o; k < o + n; k++) parti.add(k); o += n; }
      expect(F.filter((f, k) => !parti.has(k) && dedans(f)).length, m.nom).toBe(0); cede += parti.size;
    }
    expect(cede).toBeGreaterThan(0);
  });
  it('de loin : la photo couvre toute la glace, à pleine finesse, et rien ne reste collé devant', () => {
    expect(simple.densite).toBe(42); const B = simple.baies.filter(x => x.cle === CLE).map(x => x.baie); expect(B).toHaveLength(1);
    const [s0, s1, z0, z1, d] = B[0]; expect([s0, s1, z0, z1]).toEqual([0.1, 12.5, 0.3, 2.49]);
    // l'affiche et les néons de la simple, devant la photo, y faisaient des carrés d'un autre ton ; les montants, du relief, ne sont pas dans la feuille
    const colles = lieu.q.mailles.filter(m => /boutiques/.test(m.nom) && !/verre/.test(m.nom) && m.att.uv).flatMap(faces).filter(f => f.every(([s, e, z]) => s > s0 && s < s1 && z > z0 && z < z1 && e > d + 0.02 && e < 0.1));
    expect(colles).toHaveLength(0);
  });
  it('le McDonald\'s voisin garde sa photo', () => { expect(simple.baies.find(x => x.cle === 'mcdonard34').baie).toEqual([1.321, 6.497, 0.297, 2.5, -0.085]); });
  it.skipIf(!numpy)('l\'outil : `peint` en liste pose la photo devant un fond uni plus large que la glace, et seulement s\'il y en a un', () => {
    const r = python(`import simple_pres as S
R = np.array([[0, -.12, 0], [12.6, -.12, 0], [12.6, -.12, 3.5]], float); I = np.array([[0, 1, 2]]); V = [(.1, 12.5, 0.)]; b = [.1, 12.5, .3, 2.49]
print(json.dumps([S.baies_de(R, I, V, b), S.baies_de(R * (1, 9, 1), I, V, b), S.baies_de(R * (.5, 1, 1), I, V, b)]))`);
    expect(r).toEqual([[[0.1, 12.5, 0.3, 2.49, -0.11]], [], []]);
  });
  it.skipIf(special || !numpy)('la recette : un sol mat (T1454), et des bandes de matière qui n\'écrasent pas la rangée des couleurs', () => {
    const r = python(`sys.path.insert(0, 'tools/lieux/capucines')\nimport pres\nA = pres.quik27((0., 0.), (12.6, 0.)); A = A[0] if isinstance(A, tuple) else A
P = A.palettes[0]; print(json.dumps([bool(A.palettes[-1].mat['carreau'][4]), max(v[2] for v in P.mat.values())]))`);
    expect(r[0]).toBe(false); expect(r[1]).toBeLessThanOrEqual(184);       // les tuiles du nom commencent à la ligne 192
  }, 60000);
});
