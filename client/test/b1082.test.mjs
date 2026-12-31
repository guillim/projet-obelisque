// B1082 : le boulevard de Magenta, de part et d'autre du carrefour de `maubeuge3`. Les arbres du relevé de la Ville bordent la chaussée des deux
// côtés jusqu'à cent mètres et plus, sur quatre rangs, pied au sol et hors de la chaussée ; le boulevard file entre deux fronts au lieu de buter
// sur un mur à 50 m ; la rive nord porte ses poteaux, ses feux et ses arceaux. Échoue sur `maubeuge3` v13.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const style = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/maubeuge3/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [ox, oy, cap] = style.repere, a = (cap - 90) * Math.PI / 180, lieu = (x, y) => [(x - ox) * Math.cos(a) + (y - oy) * Math.sin(a), (y - oy) * Math.cos(a) - (x - ox) * Math.sin(a)];
const [bx, by, bc] = style.carrefour.usure.axe, b = bc * Math.PI / 180;
/** (u le long du boulevard, v en travers) d'un point du lieu. */
const axe = (x, y) => [(x - bx) * Math.cos(b) + (y - by) * Math.sin(b), (y - by) * Math.cos(b) - (x - bx) * Math.sin(b)];
const [MUR_S, BORD_S, BORD_N, MUR_N] = style.boulevard_loin.bords;
let P, troncs;

beforeAll(async () => {
  P = (await charger('maubeuge3')).paquet;
  const poses = P.inst.find(i => i.nom === 'platanes').poses; troncs = [];
  // une pose : x, hauteur du pied, -y, rotation, échelle
  for (let i = 0; i < poses.length; i += 5) { const [u, v] = axe(...lieu(poses[i], -poses[i + 2])); if (Math.abs(v) < 16) troncs.push({ z: poses[i + 1], ech: poses[i + 4], u, v }); }
});

describe('B1082 : arbres du boulevard de Magenta', () => {
  it('deux rangs au moins de chaque côté de la chaussée, à l’ouest comme à l’est, sans trou de plus de 25 m', () => {
    for (const [nom, sens] of [['ouest', -1], ['est', 1]]) for (const [rive, cote] of [['nord', 1], ['sud', -1]]) {
      const T = troncs.filter(t => t.u * sens > 12 && t.u * sens < 112 && t.v * cote > 0).map(t => t.u * sens).sort((p, q) => p - q);
      expect(T.length, `${nom}, rive ${rive}`).toBeGreaterThanOrEqual(12);
      expect(Math.max(...T.map((u, i) => u - (T[i - 1] ?? 12)), 112 - T.at(-1)), `${nom}, rive ${rive} : trou`).toBeLessThan(25);
    }
  });
  it('chaque tronc part du sol, sur un trottoir, à une taille du relevé', () => {
    for (const t of troncs) {
      expect(t.z).toBe(0);
      expect(t.v > BORD_N - 0.1 && t.v < MUR_N || t.v < BORD_S + 0.1 && t.v > MUR_S, `tronc u ${t.u.toFixed(1)} v ${t.v.toFixed(1)}`).toBe(true);
      expect(t.ech).toBeGreaterThanOrEqual(0.4); expect(t.ech).toBeLessThanOrEqual(1.7);
    }
    expect(new Set(troncs.map(t => t.ech)).size).toBeGreaterThan(20);
  });
  it('plus de mur en travers du boulevard avant 100 m : rien de plein entre les bordures', () => {
    for (const sens of [-1, 1]) {
      let bute = Infinity;
      for (const m of P.mailles) {
        if (m.modele || m.nom.endsWith('-platanes')) continue;
        const p = m.att.position.a, S = i => { const [u, v] = axe(...lieu(p[3 * i], -p[3 * i + 2])); return [u * sens, v, p[3 * i + 1]]; };
        for (let i = 0; i < m.idx.length; i += 3) {
          const T = [0, 1, 2].map(k => S(m.idx[i + k])), haut = Math.max(...T.map(t => t[2])) - Math.min(...T.map(t => t[2])), c = [0, 1, 2].map(k => (T[0][k] + T[1][k] + T[2][k]) / 3);
          if (haut > 4 && c[0] > 20 && c[1] > BORD_S && c[1] < BORD_N) bute = Math.min(bute, c[0]);
        }
      }
      expect(bute, sens < 0 ? 'ouest' : 'est').toBeGreaterThan(100);
    }
  });
});

describe('B1082 : rive nord du carrefour', () => {
  it('poteaux, potelets, feux et arceaux de la fiche ont leur solide, à leur place et hors de la chaussée du passage', () => {
    const S = P.sim.solides.map(s => [s.tag, ...lieu(s.x, s.y)]), pose = (tag, x, y) => S.some(s => s[0] === tag && Math.hypot(s[1] - x, s[2] - y) < 0.06);
    const de = g => style.pieces.find(p => p.genre === g), Q = de('poteaux');
    expect(Q.liste.length).toBe(3);
    for (const [x, y] of Q.liste) expect(pose('zone-potelet', x, y), `poteau ${x} ; ${y}`).toBe(true);
    for (const [x0, y0, x1, y1, n] of Q.files) for (let i = 0; i < n; i++) expect(pose('zone-potelet', x0 + (x1 - x0) * i / (n - 1), y0 + (y1 - y0) * i / (n - 1)), `potelet ${i}`).toBe(true);
    for (const [x, y] of de('feux').liste.filter(f => f[0] > 8)) expect(pose('zone-feu', x, y), `feu ${x} ; ${y}`).toBe(true);
    expect(S.filter(s => s[0] === 'zone-potelet' && s[1] > -26 && s[1] < -22.5 && Math.abs(s[2] - 368.7) < 0.06).length).toBe(4);
    // la rue qui continue vers `maubeuge4` reste libre d'un bord à l'autre
    expect(S.filter(s => s[1] > -6.8 && s[1] < -1.9 && s[2] > 388 && s[2] < 400)).toEqual([]);
  });
});
