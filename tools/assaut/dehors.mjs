// Décor de l'Assaut (T1433) : hors de la cour. Fonds de galerie, passages, parvis, cours latérales, flancs de l'église, murs du pied du Dôme, sols.
import { BANDEAU, CORNICHE, Mur, releve } from './murs.mjs';
import { ORNE } from './matieres.mjs';
import { NAIS, PAS, toit } from './cour.mjs';

/** Fond de galerie, une travée : pilastre à l'axe du pilier et, au milieu, une arcade aveugle (ou une porte close, ou rien). */
export function fondGalerie(S, nom, genre) {
  const m = S.modele(nom, 0.8), M = new Mur(m, [0, 0], [1, 0]), l = PAS / 2;
  m.mat('fond'); const b = { u: 0, l: 0.85, z0: 0, z1: 2.1, f: 0.85, prof: 0.1, fond: (W, q, d) => { if (genre === 'porte') { m.mat('porte'); W.image(-0.85, 0, 0.85, 2.75, d, ORNE.porte); W.rect(-0.85, 2.75, 0.85, 2.96, d); } else { m.mat('voute'); W.rect(-0.85, 0, 0.85, 2.96, d); } m.mat('fond'); } };
  M.panneau(-l, l, 0, 4.3, genre === 'nu' ? [] : [b], 0, { pans: 6 });
  m.mat('pale'); if (genre !== 'nu') M.cadre(b, 0.16, 0.05, 0, 0, 6);
  for (const s of [-1, 1]) { const u = s * (l - 0.2); M.boite(u - 0.2, 0, u + 0.2, NAIS - 0.08, 0, 0.06, s < 0 ? 'fd' : 'fg'); M.boite(u - 0.2, NAIS - 0.08, u + 0.2, NAIS + 0.08, 0, 0.1, s < 0 ? 'fdhb' : 'fghb'); }
  m.mat('socle'); M.boite(-l, 0, genre === 'nu' ? l : -1.03, 0.3, 0, 0.035, 'fh'); if (genre !== 'nu') M.boite(1.03, 0, l, 0.3, 0, 0.035, 'fh');
  return m;
}
/** Mur nu d'un plan, percé de passages [u0, u1, haut] ; `o.h` : hauteur. Sert aux bouts de galerie et aux passages. */
export function murNu(m, a, b, h, trous = [], mat = 'fond') {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = new Mur(m, a, [(b[0] - a[0]) / L, (b[1] - a[1]) / L]);
  const baies = trous.map(([u0, u1, z, f = 0]) => ({ u: (u0 + u1) / 2, l: (u1 - u0) / 2, z0: 0, z1: z, f }));
  m.mat(mat); M.panneau(0, L, 0, h, baies); m.mat('socle'); let u = 0;
  for (const t of [...trous, [L, L]]) { if (t[0] - u > 0.1) M.boite(u, 0, t[0], 0.35, 0, 0.035, 'fh'); u = t[1]; }
  m.mat('pale'); for (const q of baies) M.cadre(q, 0.22, 0.05);
  return M;
}
/** Travée de bâtiment (4 m) : baie grillée au rez-de-chaussée, grande fenêtre à l'étage, corniche, comble. `nue` : sans rez-de-chaussée percé. */
export function batiment(S, nom, nue) {
  const m = S.modele(nom, 0.8), M = new Mur(m, [0, 0], [1, 0]), vit = (z0, z1, l) => (W, b, d) => { m.mat('vitre'); W.image(-l, z0, l, z1, d, ORNE.fenetre); m.mat('taille'); };
  const bas = { u: 0, l: 0.62, z0: 1.35, z1: 3.1, f: 0.3, prof: 0.16, fond: vit(1.35, 3.42, 0.63) }, haut = { u: 0, l: 0.72, z0: 5.3, z1: 7.3, f: 0.35, prof: 0.2, fond: vit(5.3, 7.7, 0.73) };
  m.mat('taille'); M.panneau(-2, 2, 0, 4.4, nue ? [] : [bas], 0, { pans: 6 }); M.panneau(-2, 2, 4.4, 8.4, [haut], 0, { pans: 6 });
  m.mat('pale'); M.cadre(haut, 0.18, 0.08, 0, 5.3, 6); M.boite(-1, 5.1, 1, 5.3, 0, 0.14, 'fgdhb'); M.boite(-0.14, 7.6, 0.14, 8.0, 0, 0.15, 'fgdhb');
  if (!nue) { M.cadre(bas, 0.16, 0.05, 0, 1.35, 6); M.boite(-0.85, 1.2, 0.85, 1.35, 0, 0.07, 'fgdhb'); m.mat('fer'); for (const u of [-0.38, -0.13, 0.13, 0.38]) M.boite(u - 0.015, 1.35, u + 0.015, 3.3, -0.06, -0.03, 'f', { f: 0.3 }); }
  m.mat('pale'); M.moulure(-2, 2, releve(BANDEAU, 4.3)); M.moulure(-2, 2, releve(CORNICHE, 8.3)); m.mat('ornement'); M.frise(-2, 2, 8.46, 8.65, 0.106, 'denticules', 1);
  m.mat('socle'); M.boite(-2, 0, 2, 0.8, 0, 0.04, 'fh'); toit(M, -2, 2);
  return m;
}
/** Mur de clôture (4 m de long, 5,4 m de haut) : arcade aveugle, bandeau, chaperon de pierre. Le ciel passe au-dessus. */
export function cloture(S, nom, aveugle) {
  const m = S.modele(nom, 0.75), M = new Mur(m, [0, 0], [1, 0]), b = { u: 0, l: 1.25, z0: 0.8, z1: 2.9, f: 1.25, prof: 0.09, fond: (W, q, d) => { m.mat('fond'); W.rect(-1.25, 0.8, 1.25, 4.15, d); m.mat('taille'); } };
  m.mat('taille'); M.panneau(-2, 2, 0, 4.9, aveugle ? [b] : [], 0, { pans: 6 }); m.mat('pale'); if (aveugle) M.cadre(b, 0.18, 0.05, 0, 0.8, 6); M.moulure(-2, 2, [[0, 4.8], [0.1, 4.86], [0.1, 4.98], [0.2, 5.06], [0.2, 5.2], [0, 5.34], [-0.5, 5.44]]);
  for (const s of [-1, 1]) M.boite(s > 0 ? 1.75 : -2, 0, s > 0 ? 2 : -1.75, 4.8, 0, 0.07, s > 0 ? 'fg' : 'fd');
  m.mat('socle'); M.boite(-2, 0, 2, 0.8, 0, 0.1, 'fh'); return m;
}
/** Travée du flanc de l'église (4 m) : pilastre-contrefort, grande baie en plein cintre à vitrail, toit du bas-côté, mur et comble de la nef. */
export function flanc(S) {
  const m = S.modele('flanc', 0.8), M = new Mur(m, [0, 0], [1, 0]), b = { u: 0, l: 0.9, z0: 2.7, z1: 4.7, f: 0.9, prof: 0.28, fond: (W, q, d) => { m.mat('vitre'); W.image(-0.9, 2.7, 0.9, 5.62, d, ORNE.fenetre); m.mat('taille'); } };
  m.mat('taille'); M.panneau(-2, 2, 0, 6.2, [b], 0, { pans: 8 }); m.mat('pale'); M.cadre(b, 0.2, 0.09, 0, 2.7, 8); M.boite(-1.15, 2.5, 1.15, 2.7, 0, 0.12, 'fgdhb'); M.moulure(-2, 2, releve(CORNICHE, 6.1, 0.8));
  for (const s of [-1, 1]) M.boite(s > 0 ? 1.6 : -2, 0, s > 0 ? 2 : -1.6, 6.1, 0, 0.1, s > 0 ? 'fg' : 'fd');
  m.mat('socle'); M.boite(-2, 0, 2, 0.9, 0, 0.12, 'fh');
  m.mat('ardoise'); const q = (d0, z0, d1, z1) => m.quad(M.p(-2, d0, z0), M.p(2, d0, z0), M.p(2, d1, z1), M.p(-2, d1, z1), { f: 0.6 }); q(0.3, 6.66, -6, 8.5); q(-6, 9.5, -13, 12.2);
  m.mat('taille'); M.rect(-2, 8.5, 2, 9.5, -6, { f: 0.6 }); return m;
}

/** Pose des modules le long de murs [x0, y0, x1, y1] (l'intérieur à droite quand on va de a vers b… vu de face, de gauche à droite). */
export function murs(S, G) {
  const pose = (mod, a, b, z = 0, pas = 4) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / pas)), cap = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = Array.isArray(mod) ? mod[i % mod.length] : mod; S.poser(k, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z, cap, { e: [L / n / pas, 1, 1] }); }
  };
  const B = batiment(S, 'batiment'), C = cloture(S, 'cloture', true), MP = cloture(S, 'mur-plein', false), F = flanc(S), fa = fondGalerie(S, 'fond-arc', 'arc'), fp = fondGalerie(S, 'fond-porte', 'porte');
  // fonds des longues galeries : une travée par pilier
  for (const c of [-1, 1]) for (let k = -9; k < 9; k++) S.poser((k + 9) % 4 === 1 ? fp : fa, c * 31, (k + 0.5) * PAS, 0, c > 0 ? -Math.PI / 2 : Math.PI / 2);
  const u = S.unique('fonds', 0.8);
  for (const c of [-1, 1]) for (const s of [-1, 1]) { const y0 = s * 9 * PAS, y1 = s * 41, a = c > 0 ? Math.max(y0, y1) : Math.min(y0, y1), b = c > 0 ? Math.min(y0, y1) : Math.max(y0, y1); murNu(u, [c * 31, a], [c * 31, b], 4.3); }
  // mur nord des galeries : quatre portes de 2,6 m vers les cours ; l'église au milieu
  murNu(u, [-31, 41], [-13, 41], 4.3, [[0.5, 4, 2.6], [12, 15.5, 2.6]]); murNu(u, [13, 41], [31, 41], 4.3, [[2.5, 6, 2.6], [14, 17.5, 2.6]]);
  for (let k = -3; k < 3; k++) S.poser(k === -1 || k === 0 ? fp : fa, (k + 0.5) * 26 / 6, 41, 0, 0, { e: [26 / 6 / PAS, 1, 1] });
  // mur sud : porche et départ des couloirs
  murNu(u, [31, -41], [3, -41], 4.3, [[1.5, 5, 2.5, 1.4]]); murNu(u, [-3, -41], [-31, -41], 4.3, [[23, 26.5, 2.5, 1.4]]);
  // porche : deux murs et un berceau surbaissé
  murNu(u, [-3, -47], [-3, -41], 2.72); murNu(u, [3, -41], [3, -47], 2.72);
  const A = Mur.arc(0, 3, 2.7, 1.42, 12); u.mat('voute'); for (let i = 0; i < 2; i++) u.grille([-41 - 3 * i, -44 - 3 * i].map(y => A.map(([x, z]) => [x, y, z])), {}); u.mat('pale');
  for (const y of [-41.1, -43.8, -46.6]) { const k = (e, dy) => A.map(([x, z]) => [x * (3 - e) / 3, y + dy, 2.7 + (z - 2.7) * (1.42 - e) / 1.42]); u.grille([k(0, -0.25), k(0.1, -0.25), k(0.1, 0.25), k(0, 0.25)], { dur: true }); }
  for (const [x0, x1] of [[-3, 3]]) { const M = new Mur(u, [x1, -41], [-1, 0]); u.mat('fond'); const R = Mur.arc(3, 3, 2.7, 1.42, 12); u.grille([R.map(([x, z]) => M.p(x, 0, z)).reverse().reverse(), R.map(([x]) => M.p(x, 0, 4.3))], { dur: true, ...M._uvplan(R, 4.3, {}) }); }
  // parvis : façade du porche, bâtiment, mur de la grille
  pose(B, [-12, -47], [-3, -47], 0, 4); pose(B, [3, -47], [12, -47], 0, 4);
  const P = S.unique('porche', 0.9), M = new Mur(P, [-3, -47], [1, 0]), b = { u: 3, l: 2.999, z0: 0, z1: 2.7, f: 1.42 };
  P.mat('taille'); M.panneau(0, 6, 0, 8.4, [b], 0, { pans: 12 }); P.mat('pale'); M.cadre(b, 0.3, 0.1, 0, 2.7, 12); M.moulure(0, 6, releve(CORNICHE, 8.3)); M.boite(2.75, 4, 3.25, 4.75, 0, 0.25, 'fgdb'); P.mat('ornement'); M.image(1.5, 5.1, 4.5, 8.0, 0.04, ORNE.armes); P.mat('pale'); M.moulure(0, 6, releve(BANDEAU, 4.72)); toit(M, 0, 6);
  for (const s of [-1, 1]) { pose(B, s > 0 ? [12, -51] : [-26, -51], s > 0 ? [26, -51] : [-12, -51]); pose(C, s > 0 ? [29.5, -55] : [-12, -55], s > 0 ? [12, -55] : [-29.5, -55]); pose(C, s > 0 ? [29.5, -41] : [-29.5, -55], s > 0 ? [29.5, -55] : [-29.5, -41]); pose(B, s > 0 ? [26, -51] : [-26, -41], s > 0 ? [26, -41] : [-26, -51], 0, 4); }
  pose(B, [12, -47], [12, -51]); pose(B, [-12, -51], [-12, -47]); pose(C, [12, -55], [12, -58], 0, 3); pose(C, [-12, -58], [-12, -55], 0, 3);
  pose(C, [12, -58], [4, -58]); pose(C, [-4, -58], [-12, -58]);
  { const q = S.unique('grille', 0.9), W = new Mur(q, [4, -58], [-1, 0]); q.mat('taille'); W.panneau(0, 8, 0, 6.6, [{ u: 4, l: 2.5, z0: 0, z1: 3.4, f: 1.7, prof: 0.3, fond: (w, k, d) => { q.mat('porte'); w.image(1.5, 0, 4, 5.1, d, ORNE.porte); w.image(4, 0, 6.5, 5.1, d, ORNE.porte); q.mat('taille'); } }], 0, { pans: 12 }); q.mat('pale'); W.cadre({ u: 4, l: 2.5, z0: 0, z1: 3.4, f: 1.7 }, 0.3, 0.1, 0, 0, 12); W.moulure(0, 8, releve(CORNICHE, 6.5)); for (const a of [0.55, 7.45]) W.pilastre(a, 0.7, 0, 6.5, 0.08); q.mat('ornement'); W.image(3.2, 5.25, 4.8, 6.5, 0.05, ORNE.armes); }
  // couloirs : haut du mur sud au-dessus des arcs
  { const q = S.unique('couloirs', 0.7); for (const s of [-1, 1]) { const a = s > 0 ? [26, -41] : [-29.5, -41], W = new Mur(q, a, [1, 0]), k = { u: 1.75, l: 1.749, z0: 0, z1: 2.5, f: 1.4 }; q.mat('taille'); W.panneau(0, 3.5, 0, 8.4, [k]); q.mat('pale'); W.cadre(k, 0.2, 0.08, 0, 2.5); W.moulure(0, 3.5, releve(CORNICHE, 8.3)); toit(W, s > 0 ? 0 : -1.5, s > 0 ? 5 : 3.5); } }
  cours(S, { pose, B, C, F, MP });
}
/** Cours latérales et pied du Dôme. */
function cours(S, { pose, B, C, F, MP }) {
  const q = S.unique('passages', 0.8);
  for (const s of [-1, 1]) {
    // façade nord des galeries, percée de deux portes ; entre elles, des travées de bâtiment sans rez-de-chaussée
    const a = s > 0 ? [31, 45] : [-13, 45], b = s > 0 ? [13, 45] : [-31, 45], trous = s > 0 ? [[0.5, 4], [12, 15.5]] : [[2.5, 6], [14, 17.5]], M = murNu(q, a, b, 4.4, trous.map(t => [...t, 2.6]), 'taille');
    q.mat('pale'); M.moulure(0, 18, releve(BANDEAU, 4.3)); q.mat('taille'); const hauts = [3, 9, 15].map(u => ({ u, l: 0.72, z0: 5.3, z1: 7.2, f: 0.35, prof: 0.2, fond: (W, k, d) => { q.mat('vitre'); W.image(u - 0.73, 5.3, u + 0.73, 7.6, d, ORNE.fenetre); q.mat('taille'); } }));
    M.panneau(0, 18, 4.4, 8.4, hauts, 0, { pans: 6 }); q.mat('pale'); for (const h of hauts) M.cadre(h, 0.18, 0.08, 0, 5.3, 6); M.moulure(0, 18, releve(CORNICHE, 8.3)); toit(M, 0, 18);
    for (const [u0, u1] of trous) {
      const X = u => a[0] + (b[0] - a[0]) / 18 * u, [x0, x1] = [X(u0), X(u1)].sort((p, r) => p - r);
      murNu(q, [x0, 41], [x0, 45], 2.62); murNu(q, [x1, 45], [x1, 41], 2.62); q.mat('bois'); q.quad([x0, 45, 2.6], [x1, 45, 2.6], [x1, 41, 2.6], [x0, 41, 2.6]);
      q.mat('sombre'); for (let i = 0; i < 4; i++) q.boite(x0, 41.5 + i, 2.48, x1, 41.66 + i, 2.6, 'snb');
    }
    pose(F, s > 0 ? [13, 45] : [-13, 69], s > 0 ? [13, 69] : [-13, 45]);
    pose(C, s > 0 ? [31, 69] : [-31, 45], s > 0 ? [31, 45] : [-31, 69]); pose(C, s > 0 ? [31, 83] : [-31, 70], s > 0 ? [31, 70] : [-31, 83]);
    // mur entre cour latérale et pied du Dôme : 1 m d'épaisseur, une porte
    const d = s > 0 ? [18, 21.5] : [-23, -19.5], f = s > 0 ? [13, 31] : [-31, -13];
    for (const [p, r] of [[[f[0], 69], [f[1], 69]], [[f[1], 70], [f[0], 70]]]) {
      const inv = p[0] > r[0], t = inv ? [p[0] - d[1], p[0] - d[0]] : [d[0] - p[0], d[1] - p[0]], W = murNu(q, p, r, 4.9, [[...t, 2.6]], 'taille'); q.mat('pale'); W.moulure(0, 18, [[0, 4.8], [0.1, 4.86], [0.1, 4.98], [0.2, 5.06], [0.2, 5.2], [0, 5.34], [-0.52, 5.44]]);
      for (const u of [0.3, 17.7]) W.pilastre(u, 0.6, 0, 4.8, 0.07); q.mat('ornement'); W.image((t[0] + t[1]) / 2 - 0.6, 3.1, (t[0] + t[1]) / 2 + 0.6, 4.4, 0.05, ORNE.armes);
    }
    q.mat('taille'); q.quad([d[0], 69, 0], [d[0], 70, 0], [d[0], 70, 2.6], [d[0], 69, 2.6]); q.quad([d[1], 70, 0], [d[1], 69, 0], [d[1], 69, 2.6], [d[1], 70, 2.6]); q.quad([d[0], 70, 2.6], [d[1], 70, 2.6], [d[1], 69, 2.6], [d[0], 69, 2.6]);
  }
  // chevet de l'église, côté Dôme
  // pan nu face au départ de la défense : la lettre peinte s'y lit d'un coup
  pose(MP, [13, 70], [5, 70]); pose(C, [5, 70], [-13, 70]); q.mat('taille'); q.quad([7, 69, 5], [-7, 69, 5], [-7, 69, 9.5], [7, 69, 9.5]); q.poly([[7, 69, 9.5], [-7, 69, 9.5], [0, 69, 12.2]]);
  // bas-côtés : sans ces pans, on verrait le ciel sous leurs toits depuis le pied du Dôme
  for (const s of [-1, 1]) { const P = [[13, 69, 5], [7, 69, 5], [7, 69, 8.5], [13, 69, 6.66]].map(([x, y, z]) => [s * x, y, z]); q.quad(...(s > 0 ? P : P.reverse())); }
  // le pied du Dôme lui-même est dans dome.mjs ; de part et d'autre, la clôture
  pose(C, [-31, 83], [-17, 83]); pose(C, [17, 83], [31, 83]);
}
/** Les sols, un grand rectangle par partie, découpés à 8 m (la brume se calcule au sommet). */
export function sols(S) {
  const R = [['sol', -26.8, -36.8, 26.8, 36.8], ['dalle', -31.12, -41, -26.8, 41.12], ['dalle', 26.8, -41, 31.12, 41.12], ['dalle', -26.8, -41, 26.8, -36.8], ['dalle', -26.8, 36.8, 26.8, 41.12], ['sol', -12, -58, 12, -47], ['dalle', -3, -47, 3, -41],
    ['sol', 12, -55, 29.5, -51], ['sol', 26, -51, 29.5, -41], ['sol', -29.5, -55, -12, -51], ['sol', -29.5, -51, -26, -41], ['sol', -31, 45, -13, 69], ['sol', 13, 45, 31, 69], ['sol', -31, 70, 31, 83],
    ['dalle', -30.5, 41, -27, 45], ['dalle', -19, 41, -15.5, 45], ['dalle', 15.5, 41, 19, 45], ['dalle', 27, 41, 30.5, 45], ['dalle', -23, 69, -19.5, 70], ['dalle', 18, 69, 21.5, 70]];
  R.forEach(([mat, x0, y0, x1, y1], k) => {
    const m = S.unique('sol-' + k, mat === 'sol' ? 1.35 : 1.25).mat(mat), nx = Math.ceil((x1 - x0) / 9), ny = Math.ceil((y1 - y0) / 9);
    m.grille(Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, 0])), { dec: [x0, y0] });
  });
}
