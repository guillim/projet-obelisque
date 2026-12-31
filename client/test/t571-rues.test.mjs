// T571 : l'entrée du passage couvert, rue du Havre, et les vitrines des locaux vides. Échoue sur `havre` v10 et `tronchet` v14.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// le passage dans le repère du lieu (fiche) : la rue à l'ouest, l'arche de y 101,5 à 110,5, le mur à x 9,05
const [OX, OY, CAP] = [-43, 1063, (124.7 - 90) * Math.PI / 180], c = Math.cos(CAP), s = Math.sin(CAP), MUR = 9.05, AXE = 106;
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s], jeu = (x, y) => [OX + x * c - y * s, OY + x * s + y * c];

describe('T571 : passage couvert de la rue du Havre', () => {
  it('ses portes de verre sont à l’entrée, on s’arrête devant, et rien n’est posé derrière elles', async () => {
    const { cat, paquet: P } = await charger('havre'), v = P.mailles.find(m => m.nom.endsWith('-boutiques-verre')).att.position.a, L = [];
    for (let i = 0; i < v.length; i += 3) { const [x, y] = lieu(v[i], -v[i + 2]); if (Math.abs(y - AXE) < 2.8 && x > MUR + 0.2 && x < 18) L.push(x); }
    expect(L.length).toBeGreaterThan(3); expect(Math.max(...L) - MUR).toBeLessThan(0.8);
    const dans = (x, y) => cat.aire.some(([a, b, hw, hh, t = 0]) => { const q = t * Math.PI / 180, dx = x - a, dy = y - b; return Math.abs(dx * Math.cos(q) + dy * Math.sin(q)) <= hw && Math.abs(dy * Math.cos(q) - dx * Math.sin(q)) <= hh; });
    expect(dans(...jeu(MUR - 0.5, AXE))).toBe(true); expect(dans(...jeu(Math.min(...L), AXE))).toBe(false);
    const poses = P.inst.find(i => i.modele === 'potelet').poses; let n = 0;
    for (let i = 0; i < poses.length; i += 5) { const [x, y] = lieu(poses[i], -poses[i + 2]); if (Math.abs(y - AXE) < 4 && x > MUR - 1 && x < 20) n++; }
    expect(poses.length).toBeGreaterThan(0); expect(n).toBe(0);
  });
  it('ses deux murs portent des vitrines, tournées vers le couloir', async () => {
    const { paquet: P } = await charger('havre'), vu = [0, 0];
    for (const m of P.mailles.filter(q => /-boutiques-(ombre|soleil)$/.test(q.nom))) {
      const p = m.att.position.a, V = i => [...lieu(p[3 * i], -p[3 * i + 2]), p[3 * i + 1]];
      for (let i = 0; i < m.idx.length; i += 3) {
        const [A, B, C] = [0, 1, 2].map(k => V(m.idx[i + k])), y = (A[1] + B[1] + C[1]) / 3; if ([A, B, C].some(q => q[0] < MUR + 0.5 || q[0] > 16.5) || Math.abs(Math.abs(y - AXE) - 2.5) > 0.15) continue;
        const ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]); if (ny * (AXE - y) > 0) vu[y > AXE ? 1 : 0]++;
      }
    }
    expect(vu).toEqual([4, 4]);
  });
});

describe('T571 : locaux vides et voisins du même métier', () => {
  const source = fs.readFileSync(new URL('../../tools/lieux/commun/boutiques.py', import.meta.url), 'utf8') + fs.readFileSync(new URL('../../tools/lieux/commun/boutiques_luxe.py', import.meta.url), 'utf8');
  const fond = cle => { const i = source.indexOf(`'${cle}': B(`), t = source.slice(i, source.indexOf("': B(", i + cle.length + 6)); expect(i, cle).toBeGreaterThan(0); return t.match(/fond='([^']+)'/)?.[1] ?? 'du métier'; };
  it('chaque local vide a sa vitrophanie, et les cinq épiceries de la Madeleine cinq fonds', () => {
    for (const L of [['ferme1', 'ferme2', 'gris', 'louer'], ['eclusette', 'prunelier', 'kaspienne', 'cousins', 'truffier']]) expect(new Set(L.map(fond)).size).toBe(L.length);
  });
});
