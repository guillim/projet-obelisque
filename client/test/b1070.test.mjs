// B1070 (T580) : porte du quai fermée, `louvre` montre par ses guichets l'entrée du pont du Carrousel telle que `galerie` la dessine : lanternes des lampadaires,
// statues sur les deux socles, traits du passage piéton. Avant, les mâts s'arrêtaient à 10 m, noirs (leur vert tombait sur une vitre de la feuille), les socles étaient vides.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = m => { const p = m.att.position.a, T = []; for (let i = 0; i < m.idx.length; i += 3) { const s = [0, 1, 2].map(k => m.idx[i + k]); T.push({ s, t: s.map(v => [p[v * 3], -p[v * 3 + 2], p[v * 3 + 1]]) }); } return T; };
const autour = (T, x, y, r) => T.filter(q => q.t.every(p => Math.hypot(p[0] - x, p[1] - y) < r)), haut = T => Math.max(0, ...T.flatMap(q => q.t.map(p => p[2])));
const LAMPES = [[1084.9, -178.1], [1055.8, -180.9], [1095.7, -290.0], [1066.7, -292.9]], SOCLES = [[1050.6, -176.6], [1088.8, -173.0]];
// là où l'on se tient pour voir au travers, porte fermée
const OEIL = [1064, -122, 2.9];
let L, m, loin, vrai, statues, lampes;
beforeAll(async () => {
  const [l, G] = (await Promise.all(['louvre', 'galerie'].map(charger))).map(q => q.paquet); L = l; m = L.mailles.find(e => e.nom === 'loin-galerie-rue-dos'); loin = lire(m);
  vrai = G.mailles.filter(e => !e.modele && !/^(loin-|repli|porte)/.test(e.nom)).flatMap(lire);
  lampes = G.mailles.filter(e => e.nom === 'galerie-pierre').flatMap(e => LAMPES.flatMap(([x, y]) => autour(lire(e), x, y, 1.5)).map(q => ({ ...q, m: e })));
  const [a, z, b, r, e] = G.inst.find(q => q.nom === 'i-petitot').poses, c = Math.cos(r) * e, k = Math.sin(r) * e; statues = lire(G.mailles.find(q => q.nom === 'petitot-loin')).map(q => ({ t: q.t.map(([x, y, h]) => [a + x * c - y * k, -b + x * k + y * c, h * e + z]) }));
});
/** Aire vue de l'œil : les faces tournées vers lui, projetées à 1 m. */
const vue = T => T.reduce((S, { t }) => { const [a, b, c] = t.map(p => p.map((v, i) => v - OEIL[i])), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], v = n[0] * c[0] + n[1] * c[1] + n[2] * c[2], [A, B, C] = [a, b, c].map(p => Math.hypot(...p)), d = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; return S + Math.max(0, -2 * Math.atan2(v, A * B * C + d(a, b) * C + d(b, c) * A + d(c, a) * B)); }, 0);

describe('entrée du pont du Carrousel vue du Louvre, porte fermée (B1070)', () => {
  it.each(LAMPES)('le lampadaire en %d ; %d va jusqu\'à sa lanterne', (x, y) => {
    const T = autour(loin, x, y, 1.5), V = autour(vrai, x, y, 1.5); expect(haut(V)).toBeGreaterThan(13); expect(haut(T)).toBeCloseTo(haut(V), 1);
    const lanterne = q => q.t.every(p => p[2] > 11.7); expect(vue(T.filter(lanterne)) / vue(V.filter(lanterne))).toBeGreaterThan(0.85);
  });
  it.each(SOCLES)('le socle en %d ; %d porte sa statue', (x, y) => {
    const T = autour(loin, x, y, 3), S = autour(statues, x, y, 3); expect(S.length).toBeGreaterThan(150); const pied = Math.min(...S.flatMap(q => q.t.map(p => p[2]))), corps = T.filter(q => q.t.every(p => p[2] > pied - 0.02));
    expect(haut(T)).toBeCloseTo(haut(S), 1); expect(vue(corps) / vue(S)).toBeGreaterThan(0.85);
  });
  it('les 35 traits du passage piéton sont au sol, d\'un trottoir à l\'autre', () => {
    const traits = T => T.filter(q => q.t.every(p => p[2] < 0.03 && p[0] > 1050 && p[0] < 1087 && Math.abs(p[1] + 165.6 - (p[0] - 1050.8) * 0.074) < 2.3)); expect(traits(vrai).length).toBe(70); expect(traits(loin).length).toBe(70);
  });
  it('la fonte verte prend un vert peint, aucune façade n\'en a (elle sortait brune)', () => {
    // les teintes peintes : une rangée de carrés dans les 48 premières lignes de la feuille, de 1 536
    const c = m => m.att.color, srgb = v => 255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), uv = m.att.uv.a, milieu = t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3);
    const verts = lampes.filter(q => { const [r, v] = [0, 1].map(k => srgb(q.s.reduce((w, j) => w + c(q.m).a[j * c(q.m).t + k], 0) / 3)); return v - r > 15; }).map(q => milieu(q.t));
    const T = LAMPES.flatMap(([x, y]) => autour(loin, x, y, 1.5)).filter(q => { const p = milieu(q.t); return verts.some(w => Math.hypot(...w.map((v, k) => v - p[k])) < 0.03); });
    expect(T.length).toBeGreaterThan(80); expect(T.filter(q => uv[q.s[0] * 2 + 1] * 1536 > 48).length).toBe(0);
  });
  it('la fonte des lampadaires ne prend pas sa teinte sur une vitre', () => {
    // carte de matière : le bleu est le métal, nul sur la pierre et la fonte peinte, 100 et plus sur les vitres
    const mat = L.mats.find(e => e.nom === m.mat), f = L.tex.find(t => t.nom === mat.tex.metalnessMap), uv = m.att.uv.a; expect(f.data.length).toBe(f.l * f.h * 4);
    const metal = LAMPES.flatMap(([x, y]) => autour(loin, x, y, 1.5)).map(q => f.data[(Math.floor(uv[q.s[0] * 2 + 1] % 1 * f.h) * f.l + Math.floor(uv[q.s[0] * 2] % 1 * f.l)) * 4 + 2]); expect(Math.max(...metal)).toBeLessThan(30);
  });
});
