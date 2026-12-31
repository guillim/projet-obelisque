// T739 : les n° 1, 3 et 5 de la rue de la Paix se reconnaissent à leurs mesures, relues dans le paquet publié (docs/details-paix.md) :
// nombre et pas des travées, niveaux, vrai creux des fenêtres, hauteur de la corniche et du faîte, dessin propre à chacun, budget.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const k = await charger('paix'), { paquet } = k;
// repère du lieu : origine à la porte, y vers l'Opéra, x à droite ; ici s le long du mur depuis la rue des Capucines, a devant le nu
const R = 82.13 * Math.PI / 180, COIN = [-12.27, 33.23], N = [0.99993, 0.01159];
const local = (X, Z) => { const x = X - 465, y = -Z - 555, l = x * Math.sin(R) - y * Math.cos(R) - COIN[0], m = y * Math.sin(R) + x * Math.cos(R) - COIN[1]; return [m * N[0] - l * N[1], l * N[0] + m * N[1]]; };
const maillage = n => paquet.mailles.find(m => m.nom.endsWith(n));
function triangles(m) {
  const p = m.att.position.a, uv = m.att.uv.a, T = [];
  for (let i = 0; i < m.idx.length; i += 3) T.push([0, 1, 2].map(j => { const v = m.idx[i + j], [s, x] = local(p[v * 3], p[v * 3 + 2]); return { s, a: x, z: p[v * 3 + 1], u: uv[v * 2], v: uv[v * 2 + 1] }; }));
  return T;
}
const T = triangles(maillage('-fronts'));
// [numéro, du mur s0 à s1, travées, hauteurs où passe une croisée à chaque étage du relevé, haut de la corniche, sommet, travées sans croisée à l'entresol]
const MAISONS = [
  { n: 1, s0: 0, s1: 21.57, travees: 7, z: [5.3, 8.6, 12.0, 14.9], corniche: 17.0, haut: 22.0, porte: 1 },
  { n: 3, s0: 21.57, s1: 37.72, travees: 7, z: [6.2, 9.6, 13.5, 16.9], corniche: 19.5, haut: 21.6, porte: 0 },
  { n: 5, s0: 37.72, s1: 53.96, travees: 6, z: [6.0, 9.8, 13.5, 17.3], corniche: 19.5, haut: 22.0, porte: 2 },
];
const milieu = (t, c) => (t[0][c] + t[1][c] + t[2][c]) / 3;
const chez = (t, h) => milieu(t, 's') > h.s0 && milieu(t, 's') < h.s1;
/** Les croisées d'un étage : pans parallèles au mur, au fond d'un creux, traversés par la hauteur `z` ; [milieu, profondeur]. */
function croisees(h, z) {
  const L = [];
  for (const t of T) {
    const a = t.map(q => q.a), zs = t.map(q => q.z);
    if (!chez(t, h) || Math.max(...a) - Math.min(...a) > 0.02 || a[0] > -0.2 || a[0] < -0.7 || Math.min(...zs) > z || Math.max(...zs) < z) continue;
    const s = t.map(q => q.s); L.push([Math.min(...s), Math.max(...s), -a[0]]);
  }
  L.sort((p, q) => p[0] - q[0]); const r = [];
  for (const q of L) { const d = r[r.length - 1]; if (d && q[0] < d[1] - 0.05) { d[1] = Math.max(d[1], q[1]); } else r.push([...q]); }
  return r.map(([p, q, c]) => [(p + q) / 2, c]);
}

describe('T739 : façades des n° 1, 3 et 5', () => {
  for (const h of MAISONS) {
    it(`n° ${h.n} : ${h.travees} travées au pas du relevé, à chaque étage, en creux de 0,30 à 0,45 m`, () => {
      const pas = (h.s1 - h.s0) / h.travees;
      h.z.forEach((z, e) => {
        const C = croisees(h, z), rang = C.map(c => (c[0] - h.s0) / pas - 0.5);
        expect(C.length, `étage ${e}`).toBe(h.travees - (e ? 0 : h.porte));
        for (const r of rang) expect(Math.abs(r - Math.round(r)) * pas).toBeLessThan(0.1);
        for (const [, creux] of C) { expect(creux).toBeGreaterThanOrEqual(0.299); expect(creux).toBeLessThanOrEqual(0.451); }
      });
    });
    it(`n° ${h.n} : corniche à ${h.corniche} m, rien au-dessus de ${h.haut} m`, () => {
      const q = T.filter(t => chez(t, h)).flat(), saillie = q.filter(p => p.a > 0.4);
      expect(Math.max(...saillie.map(p => p.z))).toBeCloseTo(h.corniche, 1); expect(Math.max(...q.map(p => p.z))).toBeCloseTo(h.haut, 1);
    });
  }
  it('deux voisins ne lisent jamais le même mur de la feuille', () => {
    const murs = MAISONS.map(h => new Set(T.filter(t => chez(t, h) && t.every(q => q.z > 8 && q.z < 16) && Math.max(...t.map(q => q.u)) - Math.min(...t.map(q => q.u)) > 0.03).flat().map(q => `${q.u.toFixed(3)} ${q.v.toFixed(3)}`)));
    for (const m of murs) expect(m.size).toBeGreaterThan(20);
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) expect([...murs[a]].filter(q => murs[b].has(q))).toEqual([]);
  });
  it('pas de pointillés : le métal des vitres qui déborde sur la pierre claire ne fait jamais passer le calcul du reflet par zéro', () => {
    // three divise par 1 - E·F : F, la teinte (texel d'au plus 1, fois le gain de la matière), E, la part de lumière qu'une surface de cette rugosité perd
    const masque = paquet.tex.find(x => x.nom === 'fronts-m'), gain = Math.max(...paquet.mats.find(m => m.nom === 'z-fronts').coul); let g = 0;
    for (let i = 1; i < masque.data.length; i += 4) g = Math.max(g, masque.data[i]);
    const perdue = (r, mu) => {
      const a2 = r ** 4, n = 64, v = Math.sqrt(1 - mu * mu); let e = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const u = (i + 0.5) / n, c = Math.sqrt((1 - u) / (1 + (a2 - 1) * u)), vh = v * Math.sqrt(1 - c * c) * Math.cos(2 * Math.PI * (j + 0.5) / n) + mu * c, nl = 2 * vh * c - mu;
        if (nl > 0 && vh > 0) e += 2 * nl * vh / (c * (nl * Math.sqrt(a2 + (1 - a2) * mu * mu) + mu * Math.sqrt(a2 + (1 - a2) * nl * nl)));
      }
      return 1 - e / n / n;
    };
    const E = Math.max(...[0.2, 0.4, 0.6, 0.8, 0.95, 1].map(mu => perdue(g / 255, mu)));
    expect(perdue(235 / 255, 0.95)).toBeCloseTo(0.6, 1); expect(1 - E * (gain + (1 - gain) / 21)).toBeGreaterThan(0.1);
  });
  it('n° 1 : la porte bleue est à 45 m de la porte du lieu, large de 2,4 m (relevé : y 43,5 à 46,5)', () => {
    const s = T.filter(t => t.every(q => Math.abs(q.a + 0.42) < 0.01 && q.s > 8.5 && q.s < 16)).flat().map(q => q.s), l = Math.min(...s), r = Math.max(...s);
    expect((l + r) / 2 + COIN[1]).toBeCloseTo(45, 1); expect(r - l).toBeCloseTo(2.4, 1);
  });
  it('l\'ancien dessin ne reste pas dessous, et le n° 7 garde le sien', () => {
    const y = triangles(maillage('-murs-dos')).filter(t => Math.abs(milieu(t, 'a')) < 1.2 && milieu(t, 'z') > 5).map(t => milieu(t, 's'));
    expect(y.filter(s => s > 0 && s < 53.9)).toEqual([]); expect(y.filter(s => s > 54 && s < 70.7).length).toBeGreaterThan(50);
  });
  it('budget : au plus 350 000 octets et 12 000 triangles de plus que le brouillon, 6 appels, 24 Mio', () => {
    expect(paquet.octets).toBeLessThanOrEqual(1130888); expect(paquet.mailles.reduce((n, m) => n + m.idx.length / 3, 0)).toBeLessThanOrEqual(22997);
    expect(paquet.mailles.length).toBeLessThanOrEqual(19); expect(paquet.gpu / 1048576).toBeLessThanOrEqual(24);
  });
});
