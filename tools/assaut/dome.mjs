// Décor de l'Assaut (T1433) : l'église du Dôme, hors d'atteinte derrière le mur du fond. Cotes de docs/details-invalides.md réduites à 0,6 comme la cour.
import { BANDEAU, CORNICHE, Mur, colonne, releve } from './murs.mjs';
import { ORNE } from './matieres.mjs';

const K = 0.62, CY = 100.5, X = 17;
export function dome(S) {
  facade(S); tambour(S); coupole(S); lanterne(S);
}
/** Le bloc carré : deux ordres, côté chevet (vers la cour). */
function facade(S) {
  const m = S.unique('dome-bloc', 0.6, { calque: 1 }), M = new Mur(m, [-X, 83], [1, 0]), L = 2 * X;
  const vit = (u, z0, z1, l) => (W, b, d) => { m.mat('vitre'); W.image(u - l, z0, u + l, z1, d, ORNE.fenetre); m.mat('taille'); };
  const bas = [5.2, 11, 23, 28.8].map(u => ({ u, l: 0.95, z0: 2.4, z1: 5.4, f: 0.95, prof: 0.35, fond: vit(u, 2.4, 6.4, 0.96) })), haut = [5.2, 11, 23, 28.8].map(u => ({ u, l: 0.95, z0: 10.6, z1: 13.6, f: 0.95, prof: 0.35, fond: vit(u, 10.6, 14.6, 0.96) }));
  m.mat('taille'); M.panneau(0, L, 0, 8.1, [...bas, { u: 17, l: 1.5, z0: 0, z1: 4.6, f: 1.5, prof: 0.3, fond: (W, b, d) => { m.mat('porte'); W.image(15.5, 0, 17, 6.1, d, ORNE.porte); W.image(17, 0, 18.5, 6.1, d, ORNE.porte); m.mat('taille'); } }], 0, { pans: 8 });
  M.panneau(0, L, 9.4, 16.2, [...haut, { u: 17, l: 1.6, z0: 10.6, z1: 13.4, f: 1.6, prof: 0.5, fond: vit(17, 10.6, 15.1, 1.62) }], 0, { pans: 8 });
  m.mat('pale'); for (const b of [...bas, ...haut]) M.cadre(b, 0.25, 0.1, 0, b.z0, 8); M.cadre({ u: 17, l: 1.5, z0: 0, z1: 4.6, f: 1.5 }, 0.32, 0.1, 0, 0, 8);
  for (const u of [0.6, 2.6, 7.8, 8.9, 13.2, 14.4, 19.6, 20.8, 25.1, 26.2, 31.4, 33.4]) { M.pilastre(u, 0.72, 0.9, 8.1, 0.09); M.pilastre(u, 0.66, 9.9, 16.2, 0.12); }
  m.mat('pale'); for (const z of [8.1, 16.2]) { M.moulure(0, L, releve(CORNICHE, z, 1.9)); } m.mat('ornement'); for (const z of [8.5, 16.6]) M.frise(0, L, z, z + 0.52, 0.12, 'rinceaux', 1.5);
  m.mat('socle'); M.boite(0, 0, 15, 0.9, 0, 0.1, 'fh'); M.boite(19, 0, L, 0.9, 0, 0.1, 'fh');
  m.mat('ornement'); for (const [a, b] of [[1, 12.6], [21.4, L - 1]]) { const n = Math.round((b - a) / 2.2); for (let i = 0; i < n; i++) M.image(a + (b - a) * i / n, 17.5, a + (b - a) * (i + 1) / n, 18.5, -0.3, ORNE.balustres); }
  m.mat('pale'); for (const u of [0.6, 12.9, 21.1, L - 0.6]) { M.boite(u - 0.4, 17.5, u + 0.4, 18.7, -0.7, 0.05, 'fgdh'); const p = M.p(u, -0.3, 0); m.tour(p[0], p[1], [[0.18, 18.7], [0.4, 19.2], [0.42, 19.6], [0.2, 19.8], [0.24, 20], [0.0, 20.9]], 6); }
  // fronton central
  m.mat('taille'); m.poly([M.p(12.8, 0.35, 17.5), M.p(21.2, 0.35, 17.5), M.p(17, 0.35, 19.7)]); m.mat('ornement'); M.image(16.1, 17.55, 17.9, 19.1, 0.38, ORNE.armes);
  m.mat('pale'); for (const s of [-1, 1]) { const P = [[0.35, -0.1], [0.7, 0], [0.7, 0.22], [-0.3, 0.3]].map(([d, z]) => { const r = [M.p(17 + s * 4.6, d, 17.5 + z), M.p(17, d, 19.8 + z)]; return s < 0 ? r : r.reverse(); }); m.grille(P, { dur: true }); }
  // retours sur les flancs et terrasse
  m.mat('taille'); for (const s of [-1, 1]) { const W = new Mur(m, s > 0 ? [X, 83] : [-X, 118], [0, s]); W.rect(0, 0, 35, 16.2, 0, { f: 0.5 }); m.mat('pale'); W.moulure(0, 35, releve(CORNICHE, 8.1, 1.9), { f: 0.5 }); W.moulure(0, 35, releve(CORNICHE, 16.2, 1.9), { f: 0.5 }); for (const u of [0.6, 6, 12]) { W.pilastre(u, 0.72, 0, 8.1, 0.09); W.pilastre(u, 0.66, 9.9, 16.2, 0.12); } m.mat('taille'); }
  m.mat('plomb'); m.quad([-X, 83, 17.5], [X, 83, 17.5], [X, 118, 17.5], [-X, 118, 17.5], { f: 0.25 });
}
const Z = z => 17.5 + (z - 28.4) * K, R = r => r * K, N = 12, W0 = 2 * Math.PI / N;
/** Tambour : douze baies cintrées, colonnes jumelées, contreforts, attique à volutes et pots à feu. */
function tambour(S) {
  const s = S.unique('dome-tambour', 0.45, { calque: 1 });
  s.mat('pierre'); s.tour(0, CY, [[R(16.6), Z(28.4)], [R(16.6), Z(33.6)]], 24); s.mat('pale'); s.tour(0, CY, [[R(16.6), Z(33.5)], [R(17.3), Z(33.7)], [R(17.3), Z(34.2)], [R(13.5), Z(34.25)]], 24, { dur: false, cassures: [1, 2] });
  // corniches du tambour et de l'attique
  s.tour(0, CY, [[R(13.6), Z(45.4)], [R(15.2), Z(45.7)], [R(15.2), Z(46.4)], [R(15.0), Z(46.5)], [R(15.0), Z(47)], [R(16.2), Z(47.4)], [R(16.2), Z(47.9)], [R(13), Z(48)]], 24, { cassures: [1, 2, 4, 5, 6] });
  s.tour(0, CY, [[R(13), Z(54.9)], [R(14.2), Z(55.3)], [R(14.2), Z(56)], [R(13), Z(56.1)]], 24, { cassures: [1, 2] });
  const t = S.modele('dome-travee', 0.55), M = new Mur(t, [0, 0], [1, 0]), baie = (l, z0, z1) => ({ u: 0, l: R(l), z0: Z(z0), z1: Z(z1), f: R(l), prof: 0.3, fond: (q, b, e) => { t.mat('vitre'); q.image(-R(l), Z(z0), R(l), Z(z1) + R(l) + 0.01, e, ORNE.fenetre); t.mat('taille'); } });
  const cote = r => R(r) * Math.tan(W0 / 2);
  const a = baie(1.5, 36.2, 42.2), b = baie(1.05, 50, 52.6);
  t.mat('taille'); M.panneau(-cote(13.7), cote(13.7), Z(34.2), Z(45.6), [a], R(13.7), { pans: 6 }); M.panneau(-cote(13), cote(13), Z(48), Z(55), [b], R(13), { pans: 6 });
  t.mat('pale'); M.cadre(a, 0.2, 0.1, R(13.7), Z(36.2), 6); M.cadre(b, 0.16, 0.08, R(13), Z(50), 6); M.boite(-1.2, Z(35.5), 1.2, Z(36.2), R(13.7), R(13.7) + 0.18, 'fhgd');
  t.mat('ornement'); M.image(-1.1, Z(43.9), 1.1, Z(45.5), R(13.7) + 0.06, ORNE.rinceaux); M.image(-R(2.6), Z(47.9), R(2.6), Z(49.3), R(15.6), ORNE.balustres);
  const c = S.modele('dome-contrefort', 0.5), C = new Mur(c, [0, 0], [1, 0]); c.mat('pierre'); C.boite(-R(1.5), Z(34.2), R(1.5), Z(45.5), R(13.4), R(14.7), 'fgd');
  for (const u of [-1, 1]) { const p = C.p(R(u), R(15.6), 0); colonne(c, p[0], p[1], Z(34.2), Z(45.5), R(0.66), 7); }
  c.mat('pale'); C.boite(-R(2.1), Z(45.5), R(2.1), Z(47.9), R(13.5), R(16.9), 'fgdhb');
  c.mat('pierre'); const V = [[16, 48], [15.7, 49.4], [14.3, 50.8], [13.7, 53.4], [13, 54.6]].map(([r, z]) => [R(r), Z(z)]);
  c.grille(V.map(([d, z]) => [C.p(-0.35, d, z), C.p(0.35, d, z)]), {}); for (const u of [-0.35, 0.35]) { const P = [C.p(u, R(12.8), Z(48)), ...V.map(([d, z]) => C.p(u, d, z))]; c.poly(u < 0 ? P.reverse() : P, { f: 0.5 }); }
  c.mat('plomb'); { const p = C.p(0, R(13.8), 0); c.tour(p[0], p[1], [[0.2, Z(56)], [0.3, Z(56.5)], [0.2, Z(57.2)], [0.34, Z(57.8)], [0, Z(59.2)]], 6); }
  // le dos du Dôme n'est vu de nulle part
  for (let i = -N / 2; i < N / 2; i++) { if (Math.abs(i + 0.5) < 4) S.poser(t, 0, CY, 0, (i + 0.5) * W0, { calque: 1 }); if (Math.abs(i) < 3.1) S.poser(c, 0, CY, 0, i * W0, { calque: 1 }); }
}
const PROF = [[13.1, 56.0], [13.05, 58.0], [12.7, 60.4], [12.0, 62.8], [10.9, 65.2], [9.4, 67.4], [7.5, 69.3], [5.9, 70.5], [4.6, 71.2]].map(([r, z]) => [R(r), Z(z)]);
/** Coupole : plomb, douze côtes dorées, un champ de trophées dorés entre deux côtes. */
function coupole(S) {
  const a = S.unique('dome-bague', 0.5, { calque: 1 }); a.mat('or'); a.tour(0, CY, [[R(13.3), Z(56)], [R(13.55), Z(56.3)], [R(13.5), Z(57)], [R(13.1), Z(57.1)]], 36);
  const f = S.modele('dome-champ', 0.8), part = r => 0.35 + 0.65 * r / PROF[0][0], k = ORNE.trophee;
  const bande = (l0, l1, d, n, mat, o = {}) => { f.mat(mat); f.grille(PROF.map(([r, z]) => Array.from({ length: n + 1 }, (_, i) => { const w = -Math.PI / 2 + l0(r) + (l1(r) - l0(r)) * i / n; return [(r + d) * Math.cos(w), (r + d) * Math.sin(w), z]; })), o); };
  const b = r => W0 / 2 - 1.15 * K * part(r) / r, lim = () => W0 / 2;
  bande(r => -b(r), r => b(r), 0, 4, 'plomb'); const e = r => b(r) * 0.94;
  // deux trophées l'un sur l'autre dans chaque champ
  for (const [j0, j1] of [[0, 4], [4, 8]]) { const P = PROF.slice(j0, j1 + 1); f.mat('dorure'); f.grille(P.map(([r, z]) => Array.from({ length: 4 }, (_, i) => { const w = -Math.PI / 2 - e(r) + 2 * e(r) * i / 3; return [(r + 0.05) * Math.cos(w), (r + 0.05) * Math.sin(w), z + 0.02]; })), { uvs: (i, j) => [k[0] + (k[2] - k[0]) * i, k[1] + (k[3] - k[1]) * j] }); }
  // côte : trois bandes, l'âme de plomb entre deux baguettes d'or
  for (const s of [-1, 1]) { const g = r => s * lim(r), h = r => s * b(r), L = s < 0 ? [g, h] : [h, g]; bande(L[0], L[1], 0.16, 1, 'or'); }
  for (let i = -4; i < 4; i++) S.poser(f, 0, CY, 0, (i + 0.5) * W0, { calque: 1 });
}
/** Lanterne dorée, flèche et croix. */
function lanterne(S) {
  const m = S.unique('dome-lanterne', 0.5, { calque: 1 }); m.mat('or'); const z = h => Z(h);
  m.tour(0, CY, [[R(4.4), z(71)], [R(5.1), z(72.2)], [R(4.6), z(72.5)], [R(4.6), z(73.9)], [R(5.3), z(74.1)], [R(5.3), z(74.7)], [R(4), z(74.9)], [0.01, z(75.2)]], 16, { cassures: [1, 2, 3, 4, 5, 6] });
  for (let i = 0; i < 8; i++) { const w = (i + 0.5) * Math.PI / 4; m.mat('or'); m.tour(R(3.3) * Math.cos(w), CY + R(3.3) * Math.sin(w), [[R(0.55), z(75)], [R(0.42), z(76)], [R(0.4), z(80.6)], [R(0.6), z(81.3)]], 6); }
  m.mat('noir'); m.tour(0, CY, [[R(2), z(75)], [R(2), z(81.2)]], 8); m.mat('or');
  m.tour(0, CY, [[R(2.8), z(81)], [R(3.9), z(81.3)], [R(3.9), z(82)], [R(3), z(82.3)], [R(2.6), z(83.4)], [R(1.6), z(84.8)], [R(1.5), z(86.2)], [R(1), z(87.2)], [R(0.95), z(88)], [R(0.14), z(98)]], 10, { cassures: [1, 2, 3] });
  for (let i = 0; i < 4; i++) { const w = (i + 0.5) * Math.PI / 2; m.tour(R(3.4) * Math.cos(w), CY + R(3.4) * Math.sin(w), [[R(0.45), z(82)], [R(0.4), z(83.5)], [R(0.2), z(84)], [R(0.25), z(84.5)], [0, z(85)]], 6); }
  m.tour(0, CY, [[0.02, z(97.8)], [R(0.45), z(98.3)], [0.02, z(98.9)]], 8); m.boite(-0.07, CY - 0.07, z(98.6), 0.07, CY + 0.07, z(101.5), 'oesnh'); m.boite(-0.55, CY - 0.06, z(100), 0.55, CY + 0.06, z(100.3), 'oesnhb');
}
