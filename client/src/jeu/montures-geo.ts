// Maillages des engins du parc (shared/montures.ts), dessins originaux, sans marque : vélo de ville, rosalie à quatre roues et
// dais rayé, moto-cross, quad. Avant vers +x, origine au sol ; le blanc pur prend la teinte de l'instance. Cotes du conducteur :
// personnages/selle.ts.
import * as THREE from 'three';
import { Tas, type V } from '../decor/foire-geo';
import { DIRECTIONS } from '../guidon';
import { SELLES } from '../personnages/selle';

const T = 0xffffff, NOIR = 0x17181b, GRIS = 0x8d939b, SOMBRE = 0x35383e, CUIR = 0x6b4128, OS = 0xe9e4d6;
/** Axe de direction d'un sommet : avant (x) et côté (z) où il coupe le sol, pente (rad), part de l'angle du guidon (0 : il ne tourne pas). */
export type Axe = readonly [number, number, number, number];
export const axeGuidon = (genre: number): Axe => [DIRECTIONS[genre].x, 0, DIRECTIONS[genre].pente, 1];
/** Un engin : ce qui est bâti dans `avant` tourne avec la direction, autour de son axe (attribut `aAxe`, lu par trottinettes.ts). */
class Engin extends Tas {
  private axes: number[] = [];
  avant(axe: Axe, f: () => void): void { this.fixe(); f(); while (this.axes.length < this.p.length / 3 * 4) this.axes.push(...axe); }
  private fixe(): void { while (this.axes.length < this.p.length / 3 * 4) this.axes.push(0, 0, 0, 0); }
  override geo(): THREE.BufferGeometry { this.fixe(); const g = super.geo(); g.setAttribute('aAxe', new THREE.Float32BufferAttribute(this.axes, 4)); return g; }
}
/** Roue dans le plan (x, y) : pneu, jante, moyeu et rayons ; `z` son milieu, `l` sa largeur. */
function roue(g: Tas, x: number, y: number, z: number, r: number, l: number, n: number, rayons: number, jante = GRIS, creux = 0.8): void {
  const at = (k: number, q: number, zz: number): V => { const a = k / n * Math.PI * 2; return [x + Math.cos(a) * q, y + Math.sin(a) * q, zz]; };
  const c = r * creux;
  for (let k = 0; k < n; k++) {
    const a = (k + 0.5) / n * Math.PI * 2, d: V = [Math.cos(a), Math.sin(a), 0];
    g.quad(at(k, r, z - l / 2), at(k + 1, r, z - l / 2), at(k + 1, r, z + l / 2), at(k, r, z + l / 2), NOIR, d);
    for (const s of [-1, 1]) g.quad(at(k, r, z + s * l / 2), at(k + 1, r, z + s * l / 2), at(k + 1, c, z + s * l * 0.4), at(k, c, z + s * l * 0.4), NOIR, [0, 0, s]);
    g.quad(at(k, c, z - l * 0.4), at(k + 1, c, z - l * 0.4), at(k + 1, c, z + l * 0.4), at(k, c, z + l * 0.4), jante, [-d[0], -d[1], 0]);
    if (!rayons) for (const s of [-1, 1]) g.quad(at(k, c, z + s * l * 0.32), at(k + 1, c, z + s * l * 0.32), [x, y, z + s * l * 0.42], [x, y, z + s * l * 0.42], jante, [0, 0, s]);
  }
  for (let k = 0; k < rayons; k++) { const a = k / rayons * Math.PI * 2 + 0.2; g.tube([x, y, z], [x + Math.cos(a) * c, y + Math.sin(a) * c, z], 0.007, OS, 3); }
  if (rayons) g.tube([x, y, z - l * 0.9], [x, y, z + l * 0.9], 0.035, GRIS, 5);
}
/** Prisme : profil (x, y) étendu de -l à +l en z, un peu pincé en haut si `pince` < 1. */
function profil(g: Tas, p: [number, number][], l: number, hex: number, z = 0): void {
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
  for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length];
    g.quad([a[0], a[1], z - l], [b[0], b[1], z - l], [b[0], b[1], z + l], [a[0], a[1], z + l], hex, [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0]);
    for (const s of [-1, 1]) g.quad([a[0], a[1], z + s * l], [b[0], b[1], z + s * l], [cx, cy, z + s * l * 1.12], [cx, cy, z + s * l * 1.12], hex, [0, 0, s]); }
}
const barre2 = (g: Tas, a: V, b: V, r: number, hex: number, seg = 5) => { for (const s of [-1, 1]) g.tube([a[0], a[1], a[2] * s], [b[0], b[1], b[2] * s], r, hex, seg); };

function velo(): Tas {
  const g = new Engin(), A = axeGuidon(1), s = SELLES[1]!, R = 0.34, AV = 0.58, AR = -0.5, [px, py] = s.pieds, [mx, my, mz] = s.mains;
  g.avant(A, () => roue(g, AV, R, 0, R, 0.045, 14, 7, GRIS, 0.88)); roue(g, AR, R, 0, R, 0.045, 14, 7, GRIS, 0.88);
  const col: V = [0.36, 0.84, 0], tige: V = [-0.17, 0.72, 0], ped: V = [px, py, 0];
  g.tube(col, ped, 0.022, T); g.tube(ped, tige, 0.02, T); g.tube([0.37, 0.8, 0], [-0.14, 0.66, 0], 0.02, T);
  barre2(g, [tige[0], tige[1], 0.02], [AR, R, 0.05], 0.011, T, 4); barre2(g, [px, py, 0.02], [AR, R, 0.05], 0.013, T, 4);
  // fourche, potence, guidon et poignées
  g.avant(A, () => {
    barre2(g, [0.38, 0.78, 0.035], [AV, R, 0.05], 0.014, T, 4); g.tube([0.38, 0.76, 0], [0.33, 1.02, 0], 0.018, GRIS);
    g.tube([0.33, 1.02, -0.1], [0.33, 1.02, 0.1], 0.014, GRIS); barre2(g, [0.33, 1.02, 0.1], [mx - 0.05, my, mz - 0.07], 0.014, GRIS, 5); barre2(g, [mx - 0.05, my, mz - 0.07], [mx - 0.1, my, mz + 0.06], 0.02, CUIR, 5);
  });
  g.tube(tige, [-0.2, 0.88, 0], 0.014, GRIS); profil(g, [[-0.34, 0.93], [-0.32, 0.87], [-0.05, 0.89], [-0.05, 0.92]], 0.07, CUIR);
  // pédalier, chaîne, garde-boue, porte-bagages et panier d'osier
  g.tube([px, py, 0.03], [px, py, 0.05], 0.1, GRIS, 10); g.tube([px, py + 0.1, 0.04], [AR, R + 0.03, 0.04], 0.006, NOIR, 3); g.tube([px, py - 0.1, 0.04], [AR, R - 0.03, 0.04], 0.006, NOIR, 3);
  for (const [cx, a0, a1] of [[AV, 0.5, 2.6], [AR, 0.5, 2.9]]) (cx === AV ? (f: () => void) => g.avant(A, f) : (f: () => void) => f())(() => { for (let k = 0; k < 5; k++) { const B = a0 + (a1 - a0) * k / 5, C = a0 + (a1 - a0) * (k + 1) / 5, q = R + 0.03; g.boite([cx + Math.cos((B + C) / 2) * q, R + Math.sin((B + C) / 2) * q, 0], [(Math.cos(C) - Math.cos(B)) * q / 2, (Math.sin(C) - Math.sin(B)) * q / 2, 0], [Math.cos((B + C) / 2) * 0.004, Math.sin((B + C) / 2) * 0.004, 0], [0, 0, 0.035], T); } });
  g.boite([-0.52, 0.76, 0], [0.17, 0, 0], [0, 0.012, 0], [0, 0, 0.07], SOMBRE); barre2(g, [-0.58, 0.75, 0.06], [AR, R, 0.06], 0.007, SOMBRE, 3);
  // le panier et le phare tiennent au guidon
  g.avant(A, () => { g.boite([0.62, 0.9, 0], [0.12, 0.015, 0], [-0.02, 0.11, 0], [0, 0, 0.16], 0xb98a4e); g.boite([0.62, 1.012, 0], [0.13, 0.016, 0], [0, 0.012, 0], [0, 0, 0.175], 0x8f6533); g.boule([0.47, 0.88, 0], 0.035, 0.045, 0.045, 0xfff3c4, 6, 4); });
  return g;
}
function rosalie(): Tas {
  const g = new Engin(), s = SELLES[2]!, R = 0.27, L = 0.52;
  // roues avant : chacune sur son pivot, au ras du moyeu
  for (const z of [-L, L]) { g.avant([0.72, Math.sign(z) * 0.47, 0, 1], () => roue(g, 0.72, R, z, R, 0.05, 12, 6, GRIS, 0.86)); roue(g, -0.68, R, z, R, 0.05, 12, 6, GRIS, 0.86); }
  for (const x of [0.72, -0.68]) g.tube([x, R, -L], [x, R, L], 0.02, SOMBRE, 4);
  // châssis, banquette à dossier, calandre bombée et phares
  // (longerons pincés devant : les roues braquées passent)
  barre2(g, [0.2, 0.34, 0.4], [-0.85, 0.34, 0.4], 0.028, T); barre2(g, [0.42, 0.34, 0.31], [0.2, 0.34, 0.4], 0.028, T); barre2(g, [0.82, 0.34, 0.31], [0.42, 0.34, 0.31], 0.028, T); for (const [x, z] of [[0.8, 0.31], [0.05, 0.4], [-0.8, 0.4]]) g.tube([x, 0.34, -z], [x, 0.34, z], 0.022, T, 4);
  g.boite([0.35, 0.3, 0], [0.42, 0, 0], [0, 0.012, 0], [0, 0, 0.36], 0x7a5a38); g.boite([-0.45, 0.62, 0], [0.2, 0, 0], [0, 0.045, 0], [0, 0, 0.56], CUIR); g.boite([-0.68, 0.88, 0], [0.03, 0, 0], [-0.06, 0.2, 0], [0, 0, 0.56], CUIR);
  g.boite([-0.45, 0.46, 0], [0.18, 0, 0], [0, 0.12, 0], [0, 0, 0.5], T);
  profil(g, [[0.78, 0.36], [0.95, 0.4], [0.97, 0.58], [0.86, 0.72], [0.7, 0.72]], 0.36, T); for (const z of [-0.27, 0.27]) g.boule([0.98, 0.56, z], 0.05, 0.07, 0.07, 0xfff3c4, 7, 4);
  // un volant et un pédalier par place
  for (const z of [s.cote, -s.cote]) {
    const [mx, my, mz] = s.mains, c: V = [mx, my, z]; g.tube([0.62, 0.6, z], c, 0.016, SOMBRE, 4);
    g.avant([DIRECTIONS[2].x, z, DIRECTIONS[2].pente, DIRECTIONS[2].volant!], () => { for (let k = 0; k < 10; k++) { const P = (q: number): V => { const a = q / 10 * Math.PI * 2; return [mx + Math.sin(a) * mz * 0.45, my + Math.sin(a) * mz * 0.9, z + Math.cos(a) * mz]; }; g.tube(P(k), P(k + 1), 0.014, NOIR, 4); }
      g.tube([mx, my, z - mz], [mx, my, z + mz], 0.01, SOMBRE, 3); });
    g.tube([s.pieds[0], s.pieds[1], z - 0.05], [s.pieds[0], s.pieds[1], z + 0.05], 0.05, GRIS, 7);
  }
  // dais rayé sur quatre montants, lambrequin à festons
  for (const [x, z] of [[0.62, 0.32], [-0.78, 0.5]]) barre2(g, [x, 0.34, z], [x * 0.96, 1.86, 0.52], 0.016, OS, 5);
  const N = 8, dais = (u: number, v: number): V => [-0.95 + u * 1.8, 1.86 + 0.16 * (1 - (2 * v - 1) ** 2), (v - 0.5) * 1.3];
  for (let k = 0; k < N; k++) for (let j = 0; j < 4; j++) for (const h of [1, -1]) g.quad(dais(k / N, j / 4), dais((k + 1) / N, j / 4), dais((k + 1) / N, (j + 1) / 4), dais(k / N, (j + 1) / 4), k % 2 ? OS : T, [0, h, 0]);
  for (let k = 0; k < N; k++) for (const v of [0, 1]) for (const h of [1, -1]) { const a = dais(k / N, v), b = dais((k + 1) / N, v); g.quad(a, b, [b[0] - 0.05, b[1] - 0.13, b[2]], [a[0] + 0.05, a[1] - 0.13, a[2]], k % 2 ? OS : T, [0, 0, h]); }
  return g;
}
function cross(): Tas {
  const g = new Engin(), A = axeGuidon(3), s = SELLES[3]!, AV = 0.74, AR = -0.66, RA = 0.35, RR = 0.33, [mx, my, mz] = s.mains;
  g.avant(A, () => roue(g, AV, RA, 0, RA, 0.085, 14, 8, 0x4b4f57, 0.76)); roue(g, AR, RR, 0, RR, 0.12, 14, 8, 0x4b4f57, 0.72);
  // crampons
  const crampons = (x: number, r: number, l: number): void => { for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); g.boite([x + c * (r + 0.002), r + n * (r + 0.002), 0], [c * 0.016, n * 0.016, 0], [-n * 0.025, c * 0.025, 0], [0, 0, l * (k % 2 ? 0.55 : 0.4)], NOIR); } };
  g.avant(A, () => crampons(AV, RA, 0.07)); crampons(AR, RR, 0.1);
  // fourche inversée, tés, guidon et mousse, plaque de cadre
  g.avant(A, () => {
    barre2(g, [AV, RA, 0.1], [0.56, 0.72, 0.1], 0.024, GRIS); barre2(g, [0.56, 0.72, 0.1], [0.42, 1.04, 0.1], 0.032, 0xd2a33a); g.boite([0.44, 1.0, 0], [0.04, -0.015, 0], [0, 0.016, 0], [0, 0, 0.13], SOMBRE); g.boite([0.55, 0.76, 0], [0.04, -0.015, 0], [0, 0.016, 0], [0, 0, 0.13], SOMBRE);
    barre2(g, [0.4, 1.06, 0.07], [mx, my, 0.2], 0.014, GRIS); barre2(g, [mx, my, 0.2], [mx - 0.02, my, mz - 0.07], 0.014, GRIS); barre2(g, [mx - 0.02, my, mz - 0.07], [mx - 0.03, my, mz + 0.06], 0.022, NOIR); g.tube([mx, my - 0.01, -0.18], [mx, my - 0.01, 0.18], 0.024, T, 6);
    g.boite([0.55, 1.0, 0], [0.012, 0.004, 0], [-0.035, 0.11, 0], [0, 0, 0.1], OS);
    // garde-boue haut, tenu par la fourche
    profil(g, [[1.12, 0.79], [0.9, 0.86], [0.58, 0.87], [0.58, 0.835], [0.9, 0.825]], 0.085, T);
  });
  // ouïes, réservoir, selle plate, coque arrière relevée
  for (const z of [-1, 1]) profil(g, [[0.43, 0.89], [0.4, 0.62], [0.2, 0.52], [0.02, 0.72], [0.1, 0.93]], 0.02, T, z * 0.14);
  profil(g, [[0.3, 0.98], [0.34, 0.75], [0.0, 0.72], [-0.06, 0.93], [0.16, 1.0]], 0.12, NOIR); profil(g, [[0.22, 1.0], [0.12, 0.93], [-0.68, 0.9], [-0.72, 0.96], [-0.3, 0.965]], 0.085, SOMBRE);
  for (const z of [-1, 1]) profil(g, [[-0.08, 0.9], [-0.12, 0.62], [-0.3, 0.6], [-0.66, 0.86], [-0.62, 0.9]], 0.018, OS, z * 0.1);
  profil(g, [[-0.62, 0.92], [-0.66, 0.87], [-1.02, 0.94], [-1.04, 0.97]], 0.08, T);
  // moteur, cadre, bras oscillant, amortisseur, échappement, repose-pieds, chaîne
  profil(g, [[0.24, 0.62], [0.26, 0.34], [0.12, 0.24], [-0.14, 0.26], [-0.16, 0.48], [0.04, 0.64]], 0.1, 0x5b6068); g.tube([-0.02, 0.38, -0.14], [-0.02, 0.38, 0.14], 0.09, SOMBRE, 9); for (let k = 0; k < 3; k++) g.boite([0.15, 0.52 + k * 0.05, 0], [0.09, 0, 0], [0, 0.008, 0], [0, 0, 0.115], GRIS);
  barre2(g, [0.44, 0.9, 0.04], [0.26, 0.3, 0.07], 0.018, T); barre2(g, [0.1, 0.8, 0.07], [-0.14, 0.34, 0.09], 0.02, T); barre2(g, [-0.12, 0.4, 0.09], [AR, RR, 0.1], 0.026, GRIS); g.tube([-0.1, 0.72, 0], [-0.22, 0.42, 0], 0.035, 0xd2a33a, 6);
  g.tube([0.26, 0.5, 0.1], [0.12, 0.62, 0.16], 0.022, 0x9a7b55, 6); g.tube([0.12, 0.62, 0.16], [-0.3, 0.7, 0.16], 0.024, 0x9a7b55, 6); g.tube([-0.3, 0.7, 0.16], [-0.72, 0.84, 0.16], 0.05, GRIS, 8, 0.045); g.tube([-0.72, 0.84, 0.16], [-0.76, 0.855, 0.16], 0.03, NOIR, 6);
  barre2(g, [s.pieds[0], s.pieds[1] - 0.02, 0.09], [s.pieds[0], s.pieds[1] - 0.02, s.pieds[2] + 0.06], 0.016, SOMBRE, 4); g.tube([-0.1, 0.4, -0.12], [AR, RR + 0.06, -0.12], 0.008, NOIR, 3); g.tube([AR, RR, -0.125], [AR, RR, -0.115], 0.09, GRIS, 9);
  return g;
}
function quad(): Tas {
  const g = new Engin(), s = SELLES[4]!, [mx, my, mz] = s.mains;
  const roueQuad = (x: number, z: number): void => { roue(g, x, 0.29, z, 0.29, 0.24, 12, 0, 0xb9bdc4, 0.55);
    for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); g.boite([x + c * 0.292, 0.29 + n * 0.292, z + (k % 2 ? 0.05 : -0.05)], [c * 0.014, n * 0.014, 0], [-n * 0.028, c * 0.028, 0], [0, 0, 0.07], NOIR); } };
  for (const z of [-0.45, 0.45]) { g.avant([0.62, Math.sign(z) * 0.36, 0, 1], () => roueQuad(0.62, z)); roueQuad(-0.58, z); }
  // ailes évasées au-dessus des roues, capot, calandre, phares, selle, marchepieds
  for (const x of [0.62, -0.58]) for (const z of [-1, 1]) { const P: [number, number][] = [[-0.36, 0.56], [-0.22, 0.7], [0.18, 0.7], [0.34, 0.58]];
    for (let k = 0; k < 3; k++) { const a = P[k], b = P[k + 1]; for (const h of [1, -1]) g.quad([x + a[0], a[1], z * 0.2], [x + b[0], b[1], z * 0.2], [x + b[0], b[1] - 0.03, z * 0.58], [x + a[0], a[1] - 0.03, z * 0.58], h > 0 ? T : SOMBRE, [0, h, 0]); } }
  profil(g, [[0.98, 0.52], [0.96, 0.7], [0.7, 0.86], [0.3, 0.9], [0.22, 0.62], [0.5, 0.45]], 0.2, T); g.boite([0.985, 0.6, 0], [0.01, 0, 0], [0, 0.06, 0], [0, 0, 0.13], NOIR); for (const z of [-0.16, 0.16]) g.boule([0.93, 0.72, z], 0.05, 0.045, 0.055, 0xfff3c4, 7, 4);
  profil(g, [[0.3, 0.88], [0.26, 0.76], [-0.72, 0.78], [-0.76, 0.88], [-0.4, 0.87], [-0.1, 0.84]], 0.14, NOIR); profil(g, [[-0.6, 0.76], [-0.66, 0.56], [-0.92, 0.66], [-0.94, 0.76]], 0.18, T);
  g.boite([0.06, 0.42, 0], [0.42, 0, 0], [0, 0.17, 0], [0, 0, 0.16], SOMBRE); for (const z of [-0.33, 0.33]) g.boite([s.pieds[0] - 0.11, s.pieds[1] - 0.02, z], [0.21, 0, 0], [0, 0.015, 0], [0, 0, 0.13], SOMBRE);
  // train avant, amortisseurs, pare-buffles et porte-bagages
  for (const x of [0.62, -0.58]) { barre2(g, [x, 0.36, 0.1], [x, 0.29, 0.36], 0.026, GRIS, 4); barre2(g, [x * 0.92, 0.66, 0.14], [x, 0.32, 0.3], 0.03, 0xd2a33a, 5); }
  barre2(g, [0.8, 0.36, 0.2], [1.08, 0.44, 0.2], 0.018, SOMBRE, 4); barre2(g, [1.08, 0.44, 0.2], [1.04, 0.72, 0.17], 0.018, SOMBRE, 4); g.tube([1.08, 0.46, -0.2], [1.08, 0.46, 0.2], 0.018, SOMBRE, 4); g.tube([1.04, 0.72, -0.17], [1.04, 0.72, 0.17], 0.018, SOMBRE, 4);
  for (const z of [-0.26, 0, 0.26]) g.tube([-0.5, 0.93, z], [-0.96, 0.93, z], 0.012, SOMBRE, 3); for (const x of [-0.52, -0.94]) g.tube([x, 0.93, -0.28], [x, 0.93, 0.28], 0.014, SOMBRE, 4); barre2(g, [-0.72, 0.93, 0.2], [-0.72, 0.72, 0.2], 0.012, SOMBRE, 3);
  g.avant(axeGuidon(4), () => { g.tube([0.52, 0.82, 0], [mx, my - 0.02, 0], 0.022, SOMBRE); barre2(g, [mx, my - 0.02, 0], [mx, my, 0.2], 0.015, GRIS); barre2(g, [mx, my, 0.2], [mx - 0.03, my, mz - 0.07], 0.015, GRIS); barre2(g, [mx - 0.03, my, mz - 0.07], [mx - 0.04, my, mz + 0.06], 0.023, NOIR); });
  g.tube([-0.3, 0.5, 0.2], [-0.84, 0.6, 0.2], 0.05, GRIS, 7);
  return g;
}
/** Par genre (rang de GENRES) : maillage, teintes, demi-taille de la tache d'ombre, rayon de la boule qui l'entoure. */
export interface Dessin { geo: () => THREE.BufferGeometry; teintes: number[]; tache: [number, number]; boule: number }
export const DESSINS: readonly (Dessin | null)[] = [null,
  { geo: () => velo().geo(), teintes: [0x2f8f83, 0xd9573f, 0xe9b23a, 0x4d6fb3], tache: [1.7, 0.5], boule: 1.3 },
  { geo: () => rosalie().geo(), teintes: [0xc8362f, 0x2f7f5a, 0x2c6ea8], tache: [2.2, 1.6], boule: 1.8 },
  { geo: () => cross().geo(), teintes: [0x17b3a3, 0xf0642f, 0x8a4fd0], tache: [2, 0.6], boule: 1.4 },
  { geo: () => quad().geo(), teintes: [0xe0a92a, 0x4f8f3a], tache: [2, 1.4], boule: 1.4 },
];
