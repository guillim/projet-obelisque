// T112 (B108) — coque : quatrième niveau de détail des voitures, pour les voitures garées vues de très loin (au-delà de
// COQUE_DIST, où elles n'étaient plus dessinées du tout depuis la revue du 20 déc. : le niveau lointain coûte ~850 triangles).
// Un loft grossier des mêmes surfaces que la caisse, avec leurs vraies normales (celles de la surface analytique, lissées d'une
// station à l'autre) : c'est l'éclairage, plus que la silhouette, qui faisait sauter l'image à la bascule (revue du 23 déc. :
// vitres trop petites et noires, jantes noires, arrière en boîte, reflet du ciel perdu sur une première coque à faces planes).
//  - bas de caisse : six stations, trois points par flanc pris sur la section (bas du flanc, plus grande largeur, ceinture), la
//    crête du capot et de la plage arrière, deux bouts arrondis par leurs normales ;
//  - pavillon : six stations, vitrage de côté de la ceinture à 88 % de la hauteur et du montant arrière au pied du pare-brise
//    (les mêmes limites que le niveau lointain), épaule, pare-brise, toit, lunette ;
//  - roues : pneu et jante en deux hexagones à plat, aux teintes du niveau lointain ; un rectangle par pneu vu de face ou de dos.
// Même matériau que le niveau lointain (même programme, peinture par instance, vernis). 162 triangles par modèle (lointain : 880 et
// 796). Mesuré à la caméra de jeu (78 m, recadrage de 128 × 64 px d'écran, pixels changés de plus de 24/255, cinq voitures) :
// 62 à 128 entre le niveau lointain et la coque (86 à 205 avec la première coque), 72 à 181 pour un pas de caméra de 0,2 m sans
// bascule. Il reste donc un liseré qui change au contour de la voiture ; détail et limites : docs/domaines/voitures.md.
import * as THREE from 'three';
import { Buf, beltAt, roofAt, curve, gradN, lerp, clamp01, PAINT, BLACK, TYRE, PIECE_ROUE, JANTE_LOIN, vitreCuite } from './cars';
import type { Body, V3 } from './cars';

/** Distance (m) au-delà de laquelle une voiture garée passe du niveau lointain à la coque, et marge d'hystérésis. */
export const COQUE_DIST = 75, COQUE_HYST = 5;
/** Une voiture garée à `d` m de la caméra est-elle en coque ? `etait` : son état à l'image d'avant. Elle y passe au-delà de
 *  COQUE_DIST + COQUE_HYST et n'en revient qu'en deçà de COQUE_DIST : aucun clignotement à la limite. */
export const enCoque = (d: number, etait: boolean): boolean => d > COQUE_DIST + (etait ? 0 : COQUE_HYST);
/** Maillage qui dessine une voiture hors du niveau proche : la coque (voiture garée très loin, si son modèle en a une), sinon le
 *  niveau intermédiaire (`lod` 1) ou le lointain. Un seul des trois, jamais deux. */
export const maillageLoin = (coque: boolean, aCoque: boolean, lod: number): 'coque' | 'mid' | 'far' => coque && aCoque ? 'coque' : lod === 1 ? 'mid' : 'far';

// flasques de jante du niveau lointain (`wheelGeo`, niveau 0), par modèle
const JANTE_R = [0.74, 0.66];

export function coque(B: Body, model: number): THREE.BufferGeometry {
  const s = B.s, b = new Buf(), roof = curve(s.roof);
  const mir = (p: V3): V3 => [p[0], p[1], -p[2]];
  const unit = (v: number[]): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const som = (a: V3, c: V3, k = 1): V3 => unit([a[0] + c[0] * k, a[1] + c[1] * k, a[2] + c[2] * k]);
  // pente d'une ligne de crête y(x) aux stations X (différences centrées) → normale tournée vers le haut
  const haut = (X: number[], y: (x: number) => number) => X.map((_, i) => { const a = X[Math.max(0, i - 1)], c = X[Math.min(X.length - 1, i + 1)]; return unit([-(y(a) - y(c)) / (a - c), 1, 0]); });

  // --- bas de caisse : anneau [bas du flanc, plus grande largeur, ceinture, crête], de l'avant vers l'arrière ---
  const XB = [s.xF - 0.015, s.xF - 0.35, s.gF, s.gF - 0.13, s.gR, s.xR + 0.015], nb = XB.length;
  const crete = haut(XB, x => B.sec(x).top);
  const R = XB.map((x, i) => { const c = B.sec(x), ya = c.bot + 0.22 * (c.yc - c.bot), [yb, wb] = beltAt(B, x);
    const P: V3[] = [[x, ya, B.lat(x, ya, false)], [x, c.yc, c.hw], [x, yb, wb], [x, c.top, 0]];
    return { P, N: [gradN(B.Fn, P[0]), gradN(B.Fn, P[1]), gradN(B.Fn, P[2]), crete[i]] }; });
  for (let i = 0; i < nb - 1; i++) {
    const a = R[i], c = R[i + 1];
    for (let j = 0; j < 2; j++) b.quad(a.P[j], c.P[j], c.P[j + 1], a.P[j + 1], a.N[j], c.N[j], c.N[j + 1], a.N[j + 1], PAINT, true);
    // dessus : capot et plage arrière seulement (sous le pavillon, il ne se voit pas)
    if (XB[i + 1] >= s.gF - 1e-6 || XB[i] <= s.gR + 1e-6) b.quad(a.P[2], c.P[2], c.P[3], a.P[3], a.N[2], c.N[2], c.N[3], a.N[3], PAINT, true);
  }
  // bouts : la section fermée, normales entre l'axe et la surface (un bout arrondi, pas une boîte)
  for (const [r, d] of [[R[0], 1], [R[nb - 1], -1]] as const) {
    const ax: V3 = [d, 0, 0], N = r.N.map(n => som(ax, n, 0.7)), axe = (p: V3): V3 => [p[0], p[1], 0];
    for (let j = 0; j < 2; j++) b.quad(r.P[j], r.P[j + 1], axe(r.P[j + 1]), axe(r.P[j]), N[j], N[j + 1], ax, ax, PAINT, true);
    b.tri(r.P[2], r.P[3], axe(r.P[2]), N[2], som(ax, r.N[3], 0.7), ax, PAINT, true);
  }

  // --- pavillon : anneau [pied sur la ceinture, haut du vitrage, arête de toit], posé sur la ceinture du bas de caisse ---
  const XG = [s.gF, s.gF - 0.13, s.aTop, Math.max(s.rTop, s.rearPaint), Math.min(s.rTop, s.rearPaint), s.gR], ng = XG.length;
  const pied = (x: number): V3 => { if (x >= XB[3]) { const [yb, wb] = beltAt(B, x); return [x, yb, wb]; } const t = (x - XB[3]) / (XB[4] - XB[3]), p = R[3].P[2], q = R[4].P[2]; return [x, lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; };
  const toitY = (x: number) => pied(x)[1] + roofAt(roof, x), dessus = haut(XG, toitY);
  const G = XG.map((x, i) => { const p = pied(x), H = roofAt(roof, x), r = clamp01(H / s.roofH), wt = lerp(p[2], s.roofW, r);
    const pt = (u: number): V3 => [x, p[1] + H * u, lerp(p[2], wt, u) + 0.02 * Math.sin(Math.PI * u) * r - (u > 0 ? 0.004 : 0)];
    return { P: [p, pt(0.88), [x, p[1] + H + 0.025 * r, wt - Math.min(0.07, 0.25 * H)] as V3], H, flanc: unit([0, p[2] - wt, Math.max(H, 1e-4)]), dessus: dessus[i] }; });
  // aux deux bouts le pavillon est de hauteur nulle : la normale de flanc est celle de la station voisine
  G[0].flanc = G[1].flanc; G[ng - 1].flanc = G[ng - 2].flanc;
  for (let i = 0; i < ng - 1; i++) {
    const a = G[i], c = G[i + 1], xm = (XG[i] + XG[i + 1]) / 2, ea = som(a.flanc, a.dessus), ec = som(c.flanc, c.dessus);
    const vitre = xm < s.rearPaint ? PAINT : xm > s.sail ? BLACK : vitreCuite(model, 'cote'), epaule = s.paintA || xm < s.aTop ? PAINT : BLACK;
    const toit = xm > s.aTop ? vitreCuite(model, 'avant') : xm < s.rTop ? vitreCuite(model, 'arriere') : s.glassRoof ? vitreCuite(model, 'toit') : PAINT;
    b.quad(a.P[0], c.P[0], c.P[1], a.P[1], a.flanc, c.flanc, c.flanc, a.flanc, vitre, true);
    b.quad(a.P[1], c.P[1], c.P[2], a.P[2], a.flanc, c.flanc, ec, ea, epaule, true);
    b.quad(a.P[2], c.P[2], mir(c.P[2]), mir(a.P[2]), ea, ec, mir(ec), mir(ea), toit, false);
  }

  // --- roues : pneu et jante en hexagones à plat, juste devant le flanc ; pneus vus de face ou de dos ---
  const hex = (ax: number, r: number, z: number) => (k: number): V3 => [ax + r * Math.cos(k * Math.PI / 3), s.wr + r * Math.sin(k * Math.PI / 3), z], dehors: V3 = [0, 0, 1];
  for (const ax of [s.axF, s.axR]) {
    const zr = Math.max(s.wz + s.tw / 2, B.lat(ax, s.wr, false) + 0.012);
    // roue qu'une épave peut perdre (T126)
    b.piece = ax === s.axF ? PIECE_ROUE : PIECE_ROUE + 1;
    for (const [h, col] of [[hex(ax, s.wr, zr), TYRE], [hex(ax, s.wr * JANTE_R[model] * 1.05, zr + 0.004), JANTE_LOIN[model]]] as const)
      for (const k of [0, 3]) b.quad(h(k), h(k + 1), h(k + 2), h(k + 3), dehors, dehors, dehors, dehors, col, true);
    const d = ax > 0 ? 1 : -1, x = ax + d * s.wr * 0.7, y = R[1].P[0][1] + 0.02, n: V3 = [d, 0, 0];
    b.quad([x, 0, zr - s.tw], [x, 0, zr], [x, y, zr], [x, y, zr - s.tw], n, n, n, n, TYRE, true);
  }
  return b.build();
}
