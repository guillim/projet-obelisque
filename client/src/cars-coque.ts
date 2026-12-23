// T112 (B108) — coque : quatrième niveau de détail des voitures, pour les voitures garées vues de très loin (au-delà de
// COQUE_DIST, où elles n'étaient plus dessinées du tout depuis la revue du 20 déc. : le niveau lointain coûte ~850 triangles).
// Soixante-six triangles tirés des mêmes courbes que la caisse (sections, ceinture, ligne de toit), donc la même
// silhouette à un pixel près à cette distance : bas de caisse en quatre stations, pavillon en quatre stations (pare-brise, toit,
// lunette, vitres de côté, épaule peinte), quatre roues en hexagone à plat et, sous chaque bout, la bande des deux pneus vus de face.
// Même matériau que le niveau lointain (même programme, peinture par instance, vernis) : aucune teinte ne change à la bascule.
import * as THREE from 'three';
import { Buf, beltAt, roofAt, curve, lerp, clamp01, PAINT, GLASS_FAR, TYRE } from './cars';
import type { Body, V3 } from './cars';

/** Distance (m) au-delà de laquelle une voiture garée passe du niveau lointain à la coque, et marge d'hystérésis. */
export const COQUE_DIST = 75, COQUE_HYST = 5;
/** Une voiture garée à `d` m de la caméra est-elle en coque ? `etait` : son état à l'image d'avant. Elle y passe au-delà de
 *  COQUE_DIST + COQUE_HYST et n'en revient qu'en deçà de COQUE_DIST : aucun clignotement à la limite. */
export const enCoque = (d: number, etait: boolean): boolean => d > COQUE_DIST + (etait ? 0 : COQUE_HYST);

// teinte moyenne d'une roue lointaine (pneu et flasque de jante confondus à cette taille), par modèle
const ROUE = [0x34363a, 0x47494d];

export function coque(B: Body, model: number): THREE.BufferGeometry {
  const s = B.s, b = new Buf(), roof = curve(s.roof);
  // face plane (triangle si deux points sont confondus), normale géométrique tournée vers `vers` ; `fixe` : la normale est `vers`
  const face = (p: V3[], col: number, vers: V3, miroir: boolean, fixe = false) => {
    const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n: V3 = fixe ? vers : [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1, sg = n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0 ? -1 : 1; n = [n[0] / l * sg, n[1] / l * sg, n[2] / l * sg];
    b.quad(p[0], p[1], p[2], p[3], n, n, n, n, col, miroir);
  };
  // --- bas de caisse : flancs, dessus (capot, plage arrière sous le pavillon), bouts ---
  const xs = [s.xR + 0.05, s.gR, s.gF, s.xF - 0.08];
  const bas = xs.map(x => { const c = B.sec(x); return [x, c.bot, c.hw * 0.94] as V3; }), haut = xs.map(x => { const c = B.sec(x), [, wb] = beltAt(B, x); return [x, c.top - 0.025, wb * 0.97] as V3; });
  const m = (p: V3): V3 => [p[0], p[1], -p[2]];
  // Flancs : normale imposée, presque horizontale. Le flanc d'un pavillon penche de ~17° ; d'une seule face plane, il renvoyait le
  // soleil (à 30°) vers un regard à hauteur d'homme et toute la vitre s'allumait d'un coup, là où la caisse courbe n'a qu'un point
  // d'éclat (vu sur les captures à 78 m). Avec ces normales, le reflet d'un regard horizontal reste à moins de 12° de l'horizon.
  const FLANC: V3 = [0, 0.1, 1], VITRE: V3 = [0, 0, 1];
  for (let i = 0; i < 3; i++) {
    face([bas[i], bas[i + 1], haut[i + 1], haut[i]], PAINT, FLANC, true, true);
    face([haut[i], haut[i + 1], m(haut[i + 1]), m(haut[i])], PAINT, [0, 1, 0], false);
  }
  face([bas[0], haut[0], m(haut[0]), m(bas[0])], PAINT, [-1, 0, 0], false);
  face([bas[3], haut[3], m(haut[3]), m(bas[3])], PAINT, [1, 0, 0], false);
  // --- pavillon : pied de pare-brise, haut de pare-brise, haut de lunette, base de lunette ---
  const xg = [s.gF, s.aTop, s.rTop, s.gR];
  const pied = xg.map(x => { const [yb, wb] = beltAt(B, x); return [x, yb, wb * 0.97] as V3; });
  const toit = xg.map(x => { const [yb, wb] = beltAt(B, x), H = roofAt(roof, x); return [x, yb + H, lerp(wb, s.roofW, clamp01(H / s.roofH)) - 0.03] as V3; });
  // flanc : vitres jusqu'à 84 % de la hauteur, puis l'épaule peinte du toit (noire le long du pare-brise quand le montant l'est) ;
  // derrière la dernière vitre, le montant arrière peint
  const ep = [1, 2].map(k => [toit[k][0], lerp(pied[k][1], toit[k][1], 0.84), lerp(pied[k][2], toit[k][2], 0.84)] as V3);
  face([pied[0], pied[1], ep[0], ep[0]], GLASS_FAR, VITRE, true, true); face([pied[0], ep[0], toit[1], toit[1]], s.paintA ? PAINT : GLASS_FAR, VITRE, true, true);
  face([pied[1], pied[2], ep[1], ep[0]], GLASS_FAR, VITRE, true, true); face([ep[0], ep[1], toit[2], toit[1]], PAINT, FLANC, true, true);
  face([pied[2], pied[3], toit[2], toit[2]], PAINT, FLANC, true, true);
  const dessus = [GLASS_FAR, s.glassRoof ? GLASS_FAR : PAINT, GLASS_FAR];
  for (let i = 0; i < 3; i++) face([toit[i], toit[i + 1], m(toit[i + 1]), m(toit[i])], dessus[i], [i === 0 ? 0.5 : i === 2 ? -0.5 : 0, 1, 0], false);
  // --- roues : hexagone à plat sur le flanc ; pneus vus de face ou de dos : un rectangle sombre par pneu sous chaque bout ---
  const zr = Math.max(s.wz + s.tw / 2, B.sec(s.axF).hw * 0.94 + 0.012), hex = (ax: number, k: number): V3 => [ax + s.wr * Math.cos(k * Math.PI / 3), s.wr + s.wr * Math.sin(k * Math.PI / 3), zr];
  for (const ax of [s.axF, s.axR]) { face([hex(ax, 0), hex(ax, 1), hex(ax, 2), hex(ax, 3)], ROUE[model], [0, 0, 1], true); face([hex(ax, 3), hex(ax, 4), hex(ax, 5), hex(ax, 0)], ROUE[model], [0, 0, 1], true); }
  for (const [x, d] of [[s.axF + s.wr * 0.7, 1], [s.axR - s.wr * 0.7, -1]]) face([[x, 0, zr - s.tw], [x, 0, zr], [x, B.sec(x).bot + 0.03, zr], [x, B.sec(x).bot + 0.03, zr - s.tw]], TYRE, [d, 0, 0], true);
  return b.build();
}
