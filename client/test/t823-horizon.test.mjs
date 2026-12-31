// T823, étape 5 : l'horizon au sud de la place du Louvre et le branchement des boutiques, sur le paquet livré, en mètres du jeu (x à l'est, y au nord).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { charger } from './lieu/index.mjs';

const lire = c => fs.readFileSync(new URL(c, import.meta.url), 'utf8');
const { cat } = await charger('colonnade'), texte = lire(`../public/zones/${nomPaquet(cat)}`), paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length);
const faces = nom => paquet.mailles.filter(m => m.nom === nom).flatMap(m => { const p = m.att.position.a, P = i => [p[i * 3], -p[i * 3 + 2], p[i * 3 + 1]]; return Array.from({ length: m.idx.length / 3 }, (_, k) => [0, 1, 2].map(j => P(m.idx[k * 3 + j]))); });
/** Où le segment pq coupe le triangle abc, de 0 à 1 ; null s'il passe à côté. */
function coupe(p, q, [a, b, c]) {
  const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], cr = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const d = sub(q, p), e = sub(b, a), f = sub(c, a), h = cr(d, f), k = dot(e, h); if (Math.abs(k) < 1e-9) return null;
  const s = sub(p, a), u = dot(s, h) / k, w = cr(s, e), v = dot(d, w) / k, t = dot(f, w) / k; return u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1 ? t : null;
}
const LOTS = ['colonnade-quais', 'colonnade-seine', 'colonnade-murs', 'colonnade-murs-dos', 'colonnade-volumes2'], TOUT = LOTS.flatMap(nom => faces(nom).map(t => [nom, t]));
/** La première face vue de p vers q : [maillage, x, y, z]. */
function vu(p, q) { let m = [null, 1]; for (const [nom, t] of TOUT) { const k = coupe(p, q, t); if (k !== null && k < m[1]) m = [nom, k]; } return [m[0], ...[0, 1, 2].map(i => p[i] + (q[i] - p[i]) * m[1])]; }
// la caméra du jeu, au bord sud de ce qu'on atteint
const OEIL = [1545.7, -33.1, 2.6];

describe('T823 : l\'horizon au sud de la place du Louvre', () => {
  it('le parapet du quai, puis l\'eau, puis les maisons de la rive gauche', () => {
    const p = vu(OEIL, [1545.7, -80, 0.3]); expect(p[0]).toBe('colonnade-quais'); expect(p[2]).toBeGreaterThan(-68); expect(p[2]).toBeLessThan(-60);
    expect(vu([1545.7, -80, 3], [1545.7, -160, -12])[0]).toBe('colonnade-seine');
    for (const x of [1530, 1560, 1600, 1650]) { const m = vu(OEIL, [x, -420, 14]); expect(m[0], `vers x ${x}`).toMatch(/^colonnade-murs/); expect(m[2]).toBeLessThan(-280); }
  });
  it('la coupole à l\'ouest, le Pont Neuf et l\'île au sud-est', () => {
    const c = vu(OEIL, [1444.5, -314.5, 36]); expect(c[0]).not.toBeNull(); expect(Math.hypot(c[1] - 1444.5, c[2] + 314.5)).toBeLessThan(11);
    // les deux bouts du grand bras et son milieu : la rive aval du pont, sous le bord de son tablier
    for (const y of [-173, -138, -103]) { const q = vu(OEIL, [1769, y, 0.5]); expect(q[0], `pont, y ${y}`).toBe('colonnade-quais'); expect(q[1]).toBeGreaterThan(1722); expect(q[1]).toBeLessThan(1740); }
    expect(vu([1620, -120, 12], [1830, -168, 12])[0]).toMatch(/^colonnade-murs/);
  });
  it('un fond seulement : ni solide au-delà du quai, ni pas possible', () => {
    expect(paquet.sim.solides.filter(s => s.y < -62 && s.x > 1500).length).toBe(0);
    expect(faces('colonnade-quais').length + faces('colonnade-seine').length).toBeLessThan(1500);
  });
});

describe('T823 : les boutiques de `colonnade`', () => {
  const source = lire('../../tools/lieux/commun/boutiques_colonnade.py'), clefs = [...source.matchAll(/'(v_[a-z]+)'/g)].map(m => m[1]), dossier = new URL('../../tools/lieux/commun/numeros/', import.meta.url);
  const dessines = fs.readdirSync(dossier).filter(f => f.endsWith('.py')).map(f => fs.readFileSync(new URL(f, dossier), 'utf8')).filter(t => /^LIEU = 'colonnade'/m.test(t));
  it('une clef par commerce du tableau', () => { expect(clefs.sort()).toEqual(['v_cafearts', 'v_cafpy', 'v_fumoir', 'v_ocaras', 'v_paristourisme', 'v_qj', 'v_ripaille']); });
  it('le paquet n\'a de feuille de boutiques que si un numéro en dessine une', () => { expect(paquet.mailles.some(m => m.nom.startsWith('colonnade-boutiques'))).toBe(dessines.length > 0); });
});

const python = (code, ...args) => spawnSync('python3', ['-c', code, ...args], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
describe.skipIf(python('import numpy, PIL').status !== 0)('T823 : le constructeur de l\'horizon', () => {
  // `Horizon` ne passe pas par `Fleuve.__init__` : un champ ajouté au fleuve pour `pontneuf` cassait `lieu.py colonnade`.
  it('se sert des sorties de `Fleuve` sans les sculptures du Pont Neuf', () => {
    const r = python(`
import sys
sys.path[:0] = [sys.argv[1] + '/commun', sys.argv[1] + '/../map']
from unittest.mock import MagicMock
import colonnade_horizon as CH
lieu = MagicMock(); lieu.FA.soleil.attrs, lieu.FA.soleil.fixes = {'position': 3}, {}
H = CH.Horizon(lieu)
print(H.textures(), H.copies())`, path.resolve(import.meta.dirname, '../../tools/lieux'));
    expect(r.stderr).toBe(''); expect(r.stdout.trim()).toBe('[] []');
  });
});
