// T659 : les façades de la place Vendôme lues dans son paquet : la pierre blonde (gain chaud des trois matières des murs, à l'ombre surtout),
// un fond d'arcade peint par travée à la place de l'aplat sombre de T658, les enseignes sur la traverse de l'entresol, et le budget laissé
// à la colonne et à la vie. Les cases de l'atlas sont celles de tools/lieux/commun/vendome_decor.py.
import { beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import { charger } from './lieu/index.mjs';

const FICHE = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vendome/fiche.json', import.meta.url), 'utf8')), ST = FICHE.paquet.style, F = ST.ordonnance.fronts;
const [CX, CY, CAP] = ST.repere, A = (CAP - 90) * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
const lieu = (x, y) => [(x - CX) * ca + (y - CY) * sa, (y - CY) * ca - (x - CX) * sa];
const TRAVEES = { L: 27, C: 5, D: 9 }, AL = 23, AH = 46, ARC = 6.3, RUE = 5.3;
// atlas des murs, en mètres : fonds d'arcade, enseignes (deux plages)
const fond = (u, v) => u < 20.45 && v > 12.0 && v < 20.0, nom = (u, v) => (u > 11.55 && v > 2.5 && v < 11.7) || (v > 22.55 && v < 24.0);
// gain des murs à l'ombre avant T659 (facades.py, `RENVOI`) : bleu sur rouge
const RENVOI_BLEU = 1.6 / 2.3;
let L, S;
function front(x, y) {
  let r = [-1, Infinity];
  F.forEach(([x0, y0, x1, y1], k) => { const l = Math.hypot(x1 - x0, y1 - y0), s = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / l, p = ((y - y0) * (x1 - x0) - (x - x0) * (y1 - y0)) / l; if (s >= 0 && s <= l && Math.abs(p) < r[1]) r = [k, Math.abs(p)]; });
  return r;
}
beforeAll(async () => {
  L = await charger('vendome'); S = [];
  for (const m of L.paquet.mailles) {
    if (!m.nom.startsWith('vendome-murs')) continue;
    const p = m.att.position.a, t = m.att.uv.a;
    for (let i = 0; i < p.length / 3; i++) { const [x, y] = lieu(p[3 * i], -p[3 * i + 2]); S.push([x, y, p[3 * i + 1], t[2 * i] * AL, t[2 * i + 1] * AH]); }
  }
}, 60_000);

it('la pierre est blonde : les trois matières des murs chauffent, celles de l\'ombre plus que l\'ancien renvoi', () => {
  const mats = Object.fromEntries(L.paquet.mats.map(m => [m.nom, m.coul]));
  for (const n of ['z-mur', 'z-mur-dos', 'z-mur-ombre']) { const [r, g, b] = mats[n]; expect(r).toBeGreaterThan(g); expect(g).toBeGreaterThan(b); }
  expect(mats['z-mur'][2] / mats['z-mur'][0]).toBeLessThan(0.9);
  expect(mats['z-mur-dos'][2] / mats['z-mur-dos'][0]).toBeLessThan(RENVOI_BLEU * 0.85);
});
it('chaque arcade de la place a son fond peint : quatre sommets de l\'atlas par travée dans le cintre, au-dessus des arcades des rues', () => {
  const n = F.map(() => 0);
  for (const [x, y, z, u, v] of S) if (z > RUE + 0.05 && z < ARC + 0.01 && fond(u, v)) { const [k, d] = front(x, y); if (d < 1.9) n[k]++; }
  expect(n).toEqual(F.map(f => 4 * TRAVEES[f[4]]));
});
it('les enseignes sont de petites plaques sur la traverse de l\'entresol, de la place et des rues', () => {
  const E = S.filter(q => nom(q[3], q[4])), cases = new Set();
  expect(E.length % 4).toBe(0);
  for (let i = 0; i < E.length; i += 4) { const Q = E.slice(i, i + 4); cases.add(Math.round(Math.min(...Q.map(q => q[3])) * 10) + ':' + Math.round(Math.min(...Q.map(q => q[4])) * 10)); }
  expect(cases.size).toBeGreaterThanOrEqual(20); expect(E.length / 4).toBeGreaterThanOrEqual(cases.size); expect(E.length / 4).toBeLessThan(60);
  for (const q of E) { expect(q[2]).toBeGreaterThan(3.6); expect(q[2]).toBeLessThan(5.0); }
});
it('le paquet laisse leur part à la colonne et à la vie', () => {
  const tri = L.paquet.mailles.reduce((s, m) => s + m.idx.length / 3, 0);
  expect(fs.statSync(new URL(`../public/zones/vendome-v${FICHE.paquet.version}.txt`, import.meta.url)).size).toBeLessThan(1_450_000);
  expect(tri).toBeLessThan(42_000); expect(L.paquet.mailles.length).toBeLessThanOrEqual(20);
});
