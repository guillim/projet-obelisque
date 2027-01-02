// Décor de l'Assaut (T1433) : la vie du chantier. Rien ici n'arrête une balle : à plat, accroché, posé sur un abri ou hors de portée, jamais pris pour un couvert.
import { Mur } from './murs.mjs';
import { hasard } from './fabrique.mjs';
import { DECA } from './matieres.mjs';
import { drapee, faces, pochoir } from './objets.mjs';
import { BOITES } from '../../shared/assaut/carte.ts';

const seau = S => { const m = S.modele('seau', 0.6); m.mat('tole'); m.tour(0, 0, [[0.1, 0], [0.14, 0.28], [0.13, 0.28], [0.095, 0.06]], 7, { cassures: [1, 2] }); m.mat('bloc'); m.tour(0, 0, [[0.13, 0.19], [0, 0.2]], 7); m.mat('fer'); m.fil([-0.14, 0, 0.27], [0.14, 0, 0.27], -0.14, 0.006, 6); return m; };
const touret = S => { const m = S.modele('touret', 0.7); m.mat('boisclair'); for (const z of [0, 0.3]) m.tour(0, 0, [[0.001, z], [0.27, z], [0.27, z + 0.035], [0.001, z + 0.035]], 10, { dur: false, cassures: [1, 2] }); m.mat('noir'); m.tour(0, 0, [[0.19, 0.03], [0.19, 0.3]], 10); return m; };
const rouleau = S => { const m = S.modele('rouleau', 0.6); m.mat('corde'); for (let k = 0; k < 3; k++) m.tour(0.01 * k, 0, [[0.14, 0.02 + k * 0.05], [0.2 - k * 0.01, 0 + k * 0.05], [0.25 - k * 0.01, 0.025 + k * 0.05], [0.14, 0.05 + k * 0.05]], 9); return m; };
const eclats = S => { const m = S.modele('eclats', 0.5), h = hasard(5); m.mat('bloc'); for (let i = 0; i < 14; i++) { const w = h() * 6.28, r = 0.75 * Math.sqrt(h()), s = 0.03 + 0.06 * h(), x = r * Math.cos(w), y = r * Math.sin(w), a = h() * 6, P = [0, 2.2, 4.1].map(k => [x + s * Math.cos(a + k), y + s * Math.sin(a + k), 0]), t = [x, y, s * 0.9]; for (let k = 0; k < 3; k++) m.poly([P[k], P[(k + 1) % 3], t], { f: 0.5 }); } return m; };
const planche = S => { const m = S.modele('madrier', 0.7); m.mat('bois'); m.boite(-1.6, -0.11, 0, 1.6, 0.11, 0.045, 'oesnh', { rot: true }); return m; };
const pigeon = S => { const m = S.modele('pigeon', 0.3); m.mat('plomb'); m.grille([[-0.17, 0.0, 0.1], [-0.08, 0.05, 0.11], [0.02, 0.062, 0.12], [0.09, 0.045, 0.16], [0.12, 0.03, 0.21], [0.16, 0.022, 0.23], [0.19, 0.0, 0.22]].map(([x, r, z]) => Array.from({ length: 6 }, (_, i) => { const w = -i / 5 * 2 * Math.PI; return [x, Math.cos(w) * r, z + Math.sin(w) * r]; })), { ferme: true }); return m; };

export function habillage(S) {
  const h = hasard(21), m = S.unique('habillage', 0.8), seaux = seau(S), tr = touret(S), ro = rouleau(S), ec = eclats(S), pl = planche(S), pi = pigeon(S);
  // dans les mains des ouvriers, posé contre un mur ou sur un abri (x, y, z)
  for (const [x, y, z] of [[-14.3, -12.2, 0], [-9.3, -2.9, 0], [5.6, -25.8, 2], [30.6, -12.8, 0], [-30.6, -12.9, 0], [-20.6, -2.4, 1], [14.4, 31.6, 2.6], [20.6, 57.1, 2], [-22.2, 56.6, 2], [-17.5, 9, 3], [-27.9, 55, 3], [27.3, -33.6, 0], [1.2, 24.4, 1.1]]) S.poser(seaux, x, y, z, h() * 6);
  for (const [x, y, z] of [[6.3, -25.7, 2], [-21.6, 56.8, 2], [-17.3, 12.6, 3], [-29, 57.2, 3], [20, 57.3, 2]]) S.poser(tr, x, y, z, h() * 6);
  for (const [x, y, z] of [[3.3, -26.1, 1.2], [20.7, 4.9, 1], [-12.4, 10, 3], [-10.5, -6.2, 1], [30.5, 3, 0], [-30.5, 24.5, 0], [-13.4, -9.3, 0]]) S.poser(ro, x, y, z, h() * 6);
  for (const [x, y] of [[-5.9, -7.5], [-6, -17.8], [6.1, -18], [14.9, -6.8], [-16, -5], [19, 7], [-25.2, -6], [5.2, 9], [9.6, 24.8], [-10, 25], [21.5, 30], [-9.5, -9.5], [-12.6, -17], [24, -14], [-14.6, 52], [14.7, 60], [-4, 76], [5, 80]]) S.poser(ec, x, y, 0, h() * 6, { e: [0.8 + 0.5 * h(), 0.8 + 0.5 * h(), 1] });
  for (const [x, y, c] of [[-6.1, -4.5, 1.5], [-5.8, -5.2, 1.42], [15, -18, 1.62], [15.3, -17.2, 1.5], [-19.6, 11, 1.57], [-19.9, 10.4, 1.5], [5.9, 27, 1.6], [-25, 20, 1.6], [24.8, 8, 1.55], [-16, 66, 0.1], [22, 46, 0.05]]) S.poser(pl, x, y, 0, c);
  // statues sous drap, debout sur des piles hors d'atteinte
  for (const [x, y, z, H, g, c] of [[0, 77.5, 3, 2.5, 3, 0.3], [17, 56.7, 2.6, 2.3, 4, 1], [18.6, 56.7, 2.6, 2.1, 9, 2.1], [-22, -4.2, 2.6, 2.2, 6, 0.4], [-18.9, 49.8, 2.66, 2.2, 7, 2]]) { m.mat('pale'); m.boite(x - 0.42, y - 0.42, z, x + 0.42, y + 0.42, z + 0.22, 'oesnh', { biseau: 0.03 }); drapee(m, x, y, z + 0.22, H, g, c); }
  guirlandes(S, m); lettres(S); combat(S, ec); for (let i = 0; i < 26; i++) { const c = i % 4, t = (h() - 0.5) * 2; const q = c === 0 ? [-25.6, 30 * t, 9.03] : c === 1 ? [25.6, 30 * t, 9.03] : c === 2 ? [20 * t, 35.6, 9.03] : [-3 + 6.6 * h(), 1.2, 4.02]; S.poser(pi, q[0], q[1], q[2], h() * 6); }
  // rigole d'atelier : tuyau souple à plat
  m.mat('noir'); for (const P of [[[-15.3, -12], [-17, -11.4], [-18.6, -12.4], [-20.5, -11.6], [-23, -12], [-25.4, -11.5]], [[6.8, -12], [5.4, -12.6], [3.6, -11.4], [1.5, -12.2], [-1, -11.6]]]) for (let i = 0; i + 1 < P.length; i++) m.tube([...P[i], 0.022], [...P[i + 1], 0.022], 0.02, 4, { f: 0.3 });
}
/** Câbles et ampoules tendus au-dessus de la cour, à plus de 4,4 m. */
function guirlandes(S, m) {
  const a = S.modele('ampoule', 0.3); a.mat('noir'); a.tour(0, 0, [[0.03, -0.1], [0.03, 0]], 5); a.mat('lampe'); a.tour(0, 0, [[0, -0.24], [0.055, -0.19], [0.03, -0.1]], 6);
  for (const [p, q, f] of [[[-6.5, -5, 4.7], [-3, 3.5, 5.6], 0.5], [[3.6, 3.5, 5.6], [26, 12, 7.6], 1.3], [[-3, 3.5, 5.6], [-26, -1, 7.6], 1.3], [[3.6, 3.5, 5.6], [10, -2, 4.7], 0.35], [[-31, 58, 5], [-13, 60, 5.6], 0.7], [[31, 60, 5], [13, 52, 5.6], 0.7]]) {
    m.mat('noir'); m.fil(p, q, f, 0.011, 10); const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 2.2); for (let i = 1; i < n; i++) { const t = i / n; S.poser(a, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t - f * 4 * t * (1 - t)); }
  }
}
/** Lettres des sites et flèches discrètes, au pochoir sur les murs et le sol. */
function lettres(S) {
  const m = S.unique('lettres', 0.4), mur = (x, y, t) => new Mur(m, [x, y], t), R = 'peintureR', B = 'peintureB';
  // appliques à plat au chevet : elles réchauffent le mur d'ombre que la défense voit d'abord
  for (const x of [15.6, 6.5, 0, -6.5, -16.4]) { const W = mur(x, 70, [-1, 0]); m.mat('noir'); W.boite(-0.13, 2.95, 0.13, 3.45, 0, 0.1, 'fgdhb', { f: 0.3 }); m.mat('lampe'); W.rect(-0.09, 3, 0.09, 3.4, 0.104, { f: 0.3 }); S.lampes.push({ p: [x, 70.45, 3.15], e: 3, c: [1, 0.72, 0.42] }); }
  // sol : la lettre se lit en arrivant du sud
  const sol = (cas, x, y, l, cap, mat = B) => { const k = DECA[cas], r = { fleche: 2 }[cas] ?? 1, c = Math.cos(cap), s = Math.sin(cap), P = (u, v) => [x + u * c - v * s, y + u * s + v * c, 0.006]; m.mat(mat); m.image(P(-l / 2, -l / r / 2), P(l / 2, -l / r / 2), P(l / 2, l / r / 2), P(-l / 2, l / r / 2), k, { f: 0.5 }); };
  sol('A', 15.2, 20.9, 2.6, -0.2); sol('B', -24.9, 55.4, 2.4, 0); sol('B', -19, 59.5, 2.2, Math.PI * 0.9);
  for (const [x, y, c, l] of [[21.5, -30, 1.57, 1.7], [22.5, 9, 1.75, 1.7], [-24, -30, 1.57, 1.7], [-24.6, 30, 1.6, 1.7], [-28.8, 43, 1.57, 1.5], [-17.2, 43, 1.57, 1.5], [4.5, 20, 0, 1.7]]) sol('fleche', x, y, l, c);
  for (const [x, y, c, k] of [[21.5, -32, 0, 'A'], [22.4, 7, 0.1, 'A'], [-24, -32, 0, 'B'], [-24.6, 28, 0, 'B'], [2.6, 20, -1.57, 'A']]) sol(k, x, y, 1.2, c);
  // murs
  for (const [W, k, u, z, l, mat, mir] of [
    [mur(-31.08, 45, [0, 1]), 'B', 10, 1.95, 1.9, R], [mur(-31, 69, [1, 0]), 'B', 4, 2.3, 2.4, R], [mur(-13, 45, [-1, 0]), 'B', 9, 2.2, 2, R],
    [mur(-31, 41, [1, 0]), 'B', 6.2, 1.9, 1.3, R], [mur(-31, 41, [1, 0]), 'fleche', 4.9, 1.9, 1.1, R, true], [mur(-31, 41, [1, 0]), 'B', 10.9, 1.9, 1.3, R], [mur(13, 41, [1, 0]), 'A', 9.5, 1.9, 1.3, R], [mur(31, 38, [0, -1]), 'A', 9, 1.8, 1.4, R],
    [mur(13, 70, [-1, 0]), 'fleche', 1.05, 2.1, 1.3, R, true], [mur(13, 70, [-1, 0]), 'A', 2.8, 2.1, 1.6, R], [mur(13, 70, [-1, 0]), 'B', 26.8, 2.25, 1.9, R], [mur(13, 70, [-1, 0]), 'fleche', 28.9, 2.25, 1.5, R],
    [mur(13, 69, [1, 0]), 'A', 3, 2, 1.5, R], [mur(13, 69, [1, 0]), 'fleche', 4.6, 2, 1, R, true],
  ]) pochoir(W, k, u, z, l, k === 'fleche' ? l / 2 : l, 0.012, mat, !!mir);
}
/** Traces de combat (T1461), à plat sur les boîtes : salves dans les piliers et les murs, brûlures au sol, gravats au pied. Aucune ne gêne un pas ni une balle. */
function combat(S, ec) {
  const h = hasard(1461), m = S.unique('combat', 0.4);
  const salve = (W, u, z, l) => pochoir(W, 'impacts', u, z, l, l * 0.8, 0.008, 'impact', h() < 0.5);
  BOITES.filter(b => b.genre === 'pilier').forEach(b => faces(m, b.x0, b.y0, b.x1, b.y1).forEach(([W, L]) => {
    const t = h(), z = 0.9 + 1.5 * h(); if (t < 0.2) salve(W, L / 2, z, L * 0.94);
    if (t < 0.1) { const c = W.p(L / 2, 0.3, 0); S.poser(ec, c[0], c[1], 0, h() * 6, { e: [0.4, 0.4, 0.8] }); }
  }));
  for (const [x, y, t, u, n = 3] of [[-3, -47, [0, 1], 2], [3, -41, [0, -1], 3.5], [-12, -47, [1, 0], 8.3, 1], [3, -47, [1, 0], 0.6, 1], [-31, 69, [1, 0], 8], [31, 41, [0, -1], 20], [-31, -41, [0, 1], 30], [13, 70, [-1, 0], 12]]) { const W = new Mur(m, [x, y], t); for (let k = 0; k < n; k++) salve(W, u + k * 0.8 + 0.3 * h(), 1.2 + 1.3 * h(), 0.9 + 0.4 * h()); }
  const k = DECA.brulure; m.mat('suie');
  for (const [x, y, l] of [[-4.2, -25, 3.4], [7.5, 2, 3], [18, 15, 3.2], [-21, 51, 3], [1.5, 31, 3.2], [-8, -45 - 7, 3]]) { const a = h() * 6, P = (u, v) => [x + l / 2 * (u * Math.cos(a) - v * Math.sin(a)), y + l / 2 * (u * Math.sin(a) + v * Math.cos(a)), 0.007]; m.image(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), k, { f: 0.5 }); S.poser(ec, x + 0.5, y, 0, a, { e: [1.1, 1.1, 0.8] }); }
}
