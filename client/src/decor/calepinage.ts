// Calepinage de la demi-place est (T253) : ce qui structure le dallage, peint dans la cuisson du sol et dans son masque de
// matériaux, sans rien ajouter au shader. La demi-place était une grille égale de grandes dalles pâles ; elle reçoit
//  - un cours de pavés en rangs droits au pied de chaque bordure (le caniveau pavé parisien), avec son fil d'eau encrassé ;
//  - trois bandes transversales de petites dalles plus claires, là où le relevé place les traversées reposées après 1953
//    (docs/details-concorde.md : est-ouest à y ≈ ±33, nord-sud à x ≈ 63), bordées d'un cours de pavés ;
//  - un caniveau central pavé à fente sur l'esplanade nord-sud et, tous les 19 m environ, un rang de pavés en travers qui
//    remplace un rang de grandes dalles : des travées, chacune d'un ton à peine différent (notre dessin, comme la grille) ;
//  - autour de l'obélisque, deux cours de pavés gris à joints au lieu des deux traits bruns, qui se lisaient comme une tache ;
//  - autour de la couronne pavée des fontaines, un cours de dalles claires entre deux joints (le tablier).
// Les motifs viennent du masque existant : V + A = pavés en rangs droits, V seul = petites dalles (texture de détail),
// B + A = grandes dalles calculées. Le masque fait 0,33 m par pixel : aucun cours n'a moins de deux pixels de large, et un
// joint sombre peint dans la couleur (11 cm par texel) couvre la transition.
import { BLOCKS, ISLETS, PLAZA, WORLD } from '@shared/world';
import { OSM_FOUNTAINS, OSM_ISLAND } from '@shared/map-data';
import type { Toile } from '../sol-vie';

/** Côté de la tuile de détail du sol, en mètres (`DETAIL_TILE` de sol-texture.ts, qui importe ce fichier : égalité testée). */
export const TUILE = 2.4;

/** Bords d'une bande calés sur la tuile de détail (2,4 m) : les rangs des grandes dalles (0,8 m) et ceux des petites (0,6 m)
 *  y commencent ensemble sur un joint, comptés depuis le bord sud de la place. */
export const caler = (y: number): number => -WORLD.halfH + Math.round((y + WORLD.halfH) / TUILE) * TUILE;

export const CALEPIN = {
  /** largeur du cours de pavés au pied des bordures, et de celui qui borde une bande, en mètres */
  cours: 1.0, rive: 0.8,
  /** bandes transversales de petites dalles : [x0, x1, y0, y1], `ns` quand la bande court du nord au sud */
  bandes: [
    { x0: 14, x1: 57, y0: caler(28), y1: caler(37.6), ns: false },
    { x0: 14, x1: 57, y0: caler(-37.6), y1: caler(-28), ns: false },
    { x0: 58.2, x1: 67.8, y0: -15, y1: 15, ns: true },
  ],
  /** caniveau central de l'esplanade : axe, étendue, demi-largeur du cours de pavés */
  fil: { x: 35.5, y0: -132, y1: 132, demi: 0.5 },
  /** rangs de pavés en travers de la demi-place (bord sud, calé : chacun remplace un rang de grandes dalles de 0,8 m) et
   *  rang nord-sud du couloir central, entre les aires de l'est */
  travees: [-114, -95, -76, -57, -14.2, 13.4, 57, 76, 95, 114].map(caler), rang: 0.8, couloir: { x: 79.2, y0: -15, y1: 15 },
  /** ton de chaque travée, du sud au nord : part de blanc (positif) ou de gris sombre (négatif) posée sur ses dalles */
  tons: [0.02, -0.03, 0.04, 0, -0.025, 0.035, 0.05, 0.03, -0.03, 0.045, -0.02, 0.03, 0],
  /** cours de pavés autour de l'obélisque : rayons intérieur et extérieur */
  obelisque: [[8.9, 10.1], [13.2, 13.95]],
  /** tablier des fontaines : largeur du cours de dalles claires au-delà de la couronne pavée (rayon du bassin + 4,9 m) */
  tablier: 0.66, couronne: 4.9,
  /** teintes : pavés des cours, dalles des bandes, dalles du tablier, joint, fente */
  pave: '#cfcebd', bande: '#e0dfce', dalleTablier: '#e1e0d1', joint: 'rgba(70,66,60,0.34)', fente: 'rgba(38,36,34,0.5)',
} as const;

const DALLAGES: readonly (readonly [number, number][])[] = [...ISLETS, ...BLOCKS, OSM_ISLAND];

type Boite = readonly [number, number, number, number];
/** Trace le contour de toutes les bordures que longe la demi-place (terre-plein, aires, refuges, trottoirs `tr`). */
function bordures(T: Toile, tr: readonly Boite[]): void {
  const { c, X, Y } = T; c.beginPath();
  for (const b of DALLAGES) { b.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); }
  for (const [x0, x1, y0, y1] of tr) c.rect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1));
}
const rect = (T: Toile, x0: number, x1: number, y0: number, y1: number) => T.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
/** Les deux cours de pavés d'une bande : [x0, x1, y0, y1], le long de ses deux grands bords, à l'intérieur. */
export function rives(b: typeof CALEPIN.bandes[number]): [number, number, number, number][] {
  const r = CALEPIN.rive;
  return b.ns ? [[b.x0, b.x0 + r, b.y0, b.y1], [b.x1 - r, b.x1, b.y0, b.y1]] : [[b.x0, b.x1, b.y0, b.y0 + r], [b.x0, b.x1, b.y1 - r, b.y1]];
}
/** Les rangs de pavés en travers : [x0, x1, y0, y1], hors des bandes (toute la largeur de la demi-place, découpée ensuite). */
export function rangs(): [number, number, number, number][] {
  const k = CALEPIN.couloir;
  return [...CALEPIN.travees.map((y): [number, number, number, number] => [-WORLD.halfW, WORLD.halfW, y, y + CALEPIN.rang]), [k.x, k.x + CALEPIN.rang, k.y0, k.y1]];
}
const anneau = (T: Toile, x: number, y: number, r0: number, r1: number) => { const { c, X, Y, s } = T; c.beginPath(); c.arc(X(x), Y(y), r1 * s, 0, 7); c.arc(X(x), Y(y), r0 * s, 0, 7, true); };

/** Masque : `M` les matériaux (on y peint `dalle`, la teinte des dallages), `P` le canal alpha (blanc = pavés en rangs sur un
 *  dallage, grandes dalles sur l'asphalte). À appeler après le remplissage de la demi-place et avant celui des dallages
 *  surélevés, qui recouvrent la moitié intérieure des cours de bordure. */
export function masqueCalepin(M: Toile, P: Toile, dalle: string, tr: readonly Boite[]): void {
  const gm = M.c, gp = P.c, f = CALEPIN.fil;
  gm.save(); M.poly(PLAZA); gm.clip(); gm.fillStyle = gm.strokeStyle = dalle; gm.lineJoin = 'round';
  for (const b of CALEPIN.bandes) { rect(M, b.x0, b.x1, b.y0, b.y1); gm.fill(); }
  rect(M, f.x - f.demi, f.x + f.demi, f.y0, f.y1); gm.fill();
  for (const r of rangs()) { rect(M, ...r); gm.fill(); }
  gm.lineWidth = 2 * CALEPIN.cours * M.s; bordures(M, tr); gm.stroke();
  gm.restore();
  // alpha : l'intérieur des bandes est en petites dalles (noir), leurs rives et le cours des bordures restent en pavés (blanc)
  gp.save(); P.poly(PLAZA); gp.clip(); gp.lineJoin = 'round';
  gp.fillStyle = '#000'; for (const b of CALEPIN.bandes) { rect(P, b.x0, b.x1, b.y0, b.y1); gp.fill(); }
  gp.fillStyle = '#fff'; for (const b of CALEPIN.bandes) for (const r of rives(b)) { rect(P, ...r); gp.fill(); }
  for (const r of rangs()) { rect(P, ...r); gp.fill(); }
  gp.strokeStyle = '#fff'; gp.lineWidth = 2 * CALEPIN.cours * P.s; bordures(P, tr); gp.stroke();
  gp.restore();
}
/** Masque, après le noir des dallages surélevés : les deux cours de pavés autour de l'obélisque. */
export function masqueObelisque(P: Toile): void {
  P.c.fillStyle = '#fff'; for (const [r0, r1] of CALEPIN.obelisque) { anneau(P, 0, 0, r0, r1); P.c.fill(); }
}

/** Couleur, sur la demi-place déjà remplie et marbrée, avant les dallages surélevés. */
export function peindreCalepin(T: Toile, tr: readonly Boite[]): void {
  const { c: g, s, X, Y } = T, f = CALEPIN.fil, tx = Math.max(1, Math.round(0.11 * s));
  g.save(); T.poly(PLAZA); g.clip(); g.lineJoin = 'round';
  // travées : un ton par travée, entre deux rangs de pavés ou deux bandes (± 2 à 5 % : la variété est à l'échelle de 19 m,
  // dessinée, et non tirée dalle par dalle comme avant T91)
  { const ys = [-WORLD.halfH, ...CALEPIN.travees, ...CALEPIN.bandes.filter(b => !b.ns).map(b => b.y0), WORLD.halfH].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ys.length; i++) { const t = CALEPIN.tons[i % CALEPIN.tons.length]; if (!t) continue;
      g.fillStyle = t > 0 ? `rgba(255,254,246,${t})` : `rgba(62,58,52,${-t})`; rect(T, -WORLD.halfW, WORLD.halfW, ys[i], ys[i + 1]); g.fill(); } }
  for (const [x0, x1, y0, y1] of rangs()) { g.fillStyle = CALEPIN.pave; rect(T, x0, x1, y0, y1); g.fill(); g.fillStyle = CALEPIN.joint;
    if (x1 - x0 < 2) { g.fillRect(Math.round(X(x0)), Y(y1), tx, Y(y0) - Y(y1)); g.fillRect(Math.round(X(x1)) - tx, Y(y1), tx, Y(y0) - Y(y1)); }
    else { g.fillRect(X(x0), Math.round(Y(y1)), X(x1) - X(x0), tx); g.fillRect(X(x0), Math.round(Y(y0)) - tx, X(x1) - X(x0), tx); } }
  // bandes transversales : dalles plus claires, rives de pavés, un joint de part et d'autre de chaque rive
  for (const b of CALEPIN.bandes) {
    g.fillStyle = CALEPIN.bande; rect(T, b.x0, b.x1, b.y0, b.y1); g.fill();
    for (const [x0, x1, y0, y1] of rives(b)) { g.fillStyle = CALEPIN.pave; rect(T, x0, x1, y0, y1); g.fill();
      g.fillStyle = CALEPIN.joint;
      if (b.ns) for (const x of [x0, x1]) g.fillRect(Math.round(X(x)) - (x === x1 ? tx : 0), Y(y1), tx, Y(y0) - Y(y1));
      else for (const y of [y0, y1]) g.fillRect(X(x0), Math.round(Y(y)) - (y === y0 ? tx : 0), X(x1) - X(x0), tx); }
  }
  // caniveau central : cours de pavés, fente d'un texel dans l'axe, joints de rive ; il s'interrompt sur les bandes
  { const xa = Math.round(X(f.x - f.demi)), xb = Math.round(X(f.x + f.demi)), xm = Math.round((xa + xb - tx) / 2);
    const ys = [f.y0, ...CALEPIN.bandes.filter(b => b.x0 < f.x && b.x1 > f.x).flatMap(b => [b.y0, b.y1]), f.y1].sort((a, b) => a - b);
    for (let i = 0; i < ys.length; i += 2) { const y0 = Math.round(Y(ys[i + 1])), h = Math.round(Y(ys[i])) - y0;
      g.fillStyle = CALEPIN.pave; g.fillRect(xa, y0, xb - xa, h);
      g.fillStyle = CALEPIN.joint; g.fillRect(xa, y0, tx, h); g.fillRect(xb - tx, y0, tx, h);
      g.fillStyle = CALEPIN.fente; g.fillRect(xm, y0, tx, h); } }
  // cours de pavés au pied des bordures : un joint au bord extérieur, puis le fil d'eau (poussière claire, crasse au pied)
  g.strokeStyle = CALEPIN.joint; g.lineWidth = 2 * (CALEPIN.cours + 0.11) * s; bordures(T, tr); g.stroke();
  g.strokeStyle = CALEPIN.pave; g.lineWidth = 2 * CALEPIN.cours * s; bordures(T, tr); g.stroke();
  for (const [w, col] of [[0.7, 'rgba(214,200,170,0.12)'], [0.3, 'rgba(58,52,46,0.2)']] as const) { g.strokeStyle = col; g.lineWidth = 2 * w * s; bordures(T, tr); g.stroke(); }
  g.restore();
}
/** Couleur, sur le terre-plein : les deux cours de pavés gris de l'obélisque, chacun entre deux joints. */
export function peindreObelisque(T: Toile): void {
  const { c: g, s, X, Y } = T;
  for (const [r0, r1] of CALEPIN.obelisque) { g.fillStyle = CALEPIN.pave; anneau(T, 0, 0, r0, r1); g.fill();
    g.strokeStyle = CALEPIN.joint; g.lineWidth = Math.max(1, 0.11 * s);
    for (const r of [r0, r1]) { g.beginPath(); g.arc(X(0), Y(0), r * s, 0, 7); g.stroke(); } }
}
/** Couleur, après la couronne pavée des fontaines : joint, cours de dalles claires, joint ; pied du bassin plus sombre. */
export function peindreTabliers(T: Toile): void {
  const { c: g, s, X, Y } = T;
  for (const [x, y, r] of OSM_FOUNTAINS) { const r0 = r + CALEPIN.couronne, r1 = r0 + CALEPIN.tablier;
    g.fillStyle = CALEPIN.dalleTablier; anneau(T, x, y, r0, r1); g.fill();
    g.strokeStyle = CALEPIN.joint; g.lineWidth = Math.max(1, 0.11 * s);
    for (const q of [r0, r1]) { g.beginPath(); g.arc(X(x), Y(y), q * s, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(60,56,50,0.13)'; g.lineWidth = 0.9 * s; g.beginPath(); g.arc(X(x), Y(y), (r + 0.45) * s, 0, 7); g.stroke(); }
}
