// T1399 : la caméra du match, calcul pur (essais : match-camera.test.ts). Repère du match : +x but attaqué par le PSG, +y tribune d'en face,
// z vers le haut. Un seul objet `VUE`, réécrit : rien n'est alloué par image.
import type { PerspectiveCamera } from 'three';
import { PHASE, PSG, SITE, TERRAIN, campDe, type Match, type Trait } from '@shared/match-types';
import { hypot } from '@shared/maths';

/** Vue de jeu : recul et hauteur (m) ballon au centre ; part du recul qui suit le ballon, vers nous puis vers la tribune d'en face ; `demi` : demi-hauteur
 *  de la scène à la distance du ballon (m), la même partout, donc des joueurs de même taille ; `n` : place du ballon dans l'image (-1 bas, 1 haut)
 *  au centre, puis ce qui s'y ajoute sur la ligne proche et sur la ligne d'en face ; `bout` : le regard ne dépasse pas ce x (m) ; `avance` : regard
 *  devant le ballon quand le PSG l'a, puis quand Arsenal l'a (m) ; `w` : vivacité des ressorts en x, en y et pour l'avance (1/s). */
export const REGIE = { recul: 46, haut: 13, pres: 0.18, loin: 0.6, demi: 8.7, n: -0.14, nPres: -0.05, nLoin: 0.25, bout: 39, avance: [5, -3], w: [4.5, 2.6, 1.3] } as const;
export const VUE = { x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, fov: 30 };
type Vue = typeof VUE;

/** La vue de jeu quand le regard est posé au sol en (fx, fy). Ne dépend que d'eux : pas de seuil, pas de saut. */
export function cadrer(fx: number, fy: number, v: Vue = VUE): void {
  const R = REGIE, u = fy / TERRAIN.demil, cy = -R.recul + (fy < 0 ? R.pres : R.loin) * fy, dy = fy - cy, t = R.demi / hypot(dy, R.haut);
  // le ballon à la hauteur d'image voulue : le regard passe un peu au-dessus ou au-dessous de lui
  const a = Math.atan2(R.haut, dy) + Math.atan((R.n + (fy < 0 ? R.nPres : R.nLoin) * Math.abs(u)) * t);
  v.x = v.ax = fx; v.y = cy; v.z = R.haut; v.ay = cy + 50 * Math.cos(a); v.az = R.haut - 50 * Math.sin(a); v.fov = Math.atan(t) * 360 / Math.PI;
}
/** Ressort amorti juste ce qu'il faut, exact quel que soit `dt` : ni dépassement, ni à-coup de vitesse. */
class Ressort {
  x = 0; v = 0;
  vers(but: number, w: number, dt: number): number {
    const d = this.x - but, c = (this.v + w * d) * dt, e = Math.exp(-w * dt); this.x = but + (d + c) * e; this.v = (this.v - w * c) * e; return this.x;
  }
  pose(x: number): void { this.x = x; this.v = 0; }
}
const rx = new Ressort(), ry = new Ressort(), ra = new Ressort();
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Avance voulue : devant l'équipe qui a le ballon ; libre, on garde la dernière. */
let avance = 0;
/** Suit le ballon en (bx, by) ; `coupe` : on y est d'un coup (entrée, engagement, retour d'un gros plan). */
export function suivre(m: Match, bx: number, by: number, dt: number, coupe: boolean): void {
  const R = REGIE, D = TERRAIN.demil, p = m.balle.porteur;
  if (m.phase === PHASE.engagement) avance = 0; else if (p >= 0) avance = R.avance[campDe(p) === PSG ? 0 : 1];
  if (coupe) ra.pose(avance); else ra.vers(avance, R.w[2], dt);
  const x = borne(bx + ra.x, -R.bout, R.bout), y = borne(by, -D, D);
  if (coupe) { rx.pose(x); ry.pose(y); } else { rx.vers(x, R.w[0], dt); ry.vers(y, R.w[1], dt); }
  cadrer(rx.x, borne(ry.x, -D, D));
}

/** Un plan rapproché : la caméra en (x, y, z), le regard en (ax, ay, az), le champ vertical en degrés. */
export function viser(x: number, y: number, z: number, ax: number, ay: number, az: number, fov: number): void {
  VUE.x = x; VUE.y = y; VUE.z = z; VUE.ax = ax; VUE.ay = ay; VUE.az = az; VUE.fov = fov;
}
/** Pose la caméra du jeu sur `VUE`. */
export function poserCamera(c: PerspectiveCamera): void {
  c.position.set(SITE.x + VUE.x, VUE.z, -(SITE.y + VUE.y)); c.lookAt(SITE.x + VUE.ax, VUE.az, -(SITE.y + VUE.ay));
  c.fov = VUE.fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
}

/** Un point de l'écran (-1..1, y vers le haut) : réponse de `versEcran` et de `versSol`. `ok` : devant la caméra, ou sous l'horizon. */
export const P = { x: 0, y: 0, ok: false };
/** Projette le point (x, y, z) du match. */
export function versEcran(c: PerspectiveCamera, x: number, y: number, z: number): void {
  const e = c.matrixWorldInverse.elements, q = c.projectionMatrix.elements, a = SITE.x + x, b = z, d = -(SITE.y + y);
  const vx = e[0] * a + e[4] * b + e[8] * d + e[12], vy = e[1] * a + e[5] * b + e[9] * d + e[13], vz = e[2] * a + e[6] * b + e[10] * d + e[14];
  P.ok = vz < -0.1; P.x = q[0] * vx / -vz; P.y = q[5] * vy / -vz;
}
/** Le sol sous un point de l'écran, en mètres du match ; au-dessus de l'horizon ou trop loin : à 80 m, dans la même direction. */
export function versSol(c: PerspectiveCamera, nx: number, ny: number): void {
  const e = c.matrixWorld.elements, q = c.projectionMatrix.elements, vx = nx / q[0], vy = ny / q[5];
  const dx = e[0] * vx + e[4] * vy - e[8], dy = e[1] * vx + e[5] * vy - e[9], dz = e[2] * vx + e[6] * vy - e[10], h = hypot(dx, dz);
  const k = dy < -1e-4 ? Math.min(-e[13] / dy, 80 / h) : 80 / h;
  P.ok = dy < -1e-4; P.x = e[12] + dx * k - SITE.x; P.y = -(e[14] + dz * k) - SITE.y;
}

/** La pelouse vers l'écran, pour lire un trait tel qu'il est vu (T1490) : voir `Ecran` (match-types.ts). `ratio` : largeur sur hauteur. */
function homographie(c: PerspectiveCamera, ratio: number, h: Float64Array): void {
  const e = c.matrixWorldInverse.elements, q = c.projectionMatrix.elements, kx = q[0] * ratio / 2, ky = q[5] / 2;
  const ox = SITE.x, oz = -SITE.y;
  h[0] = kx * e[0]; h[1] = -kx * e[8]; h[2] = kx * (e[0] * ox + e[8] * oz + e[12]);
  h[3] = ky * e[1]; h[4] = -ky * e[9]; h[5] = ky * (e[1] * ox + e[9] * oz + e[13]);
  h[6] = -e[2]; h[7] = e[10]; h[8] = -(e[2] * ox + e[10] * oz + e[14]);
}
/** Le trait du doigt (`n` points en px CSS dans `pts`, écran de `w` x `h`) donné au match : même dessin à l'écran, mais parti du ballon en (bx, by),
 *  posé sur la pelouse en mètres, et gardé tel quel dans `t.ecran`. Aucune allocation. */
export function ramenerTrait(c: PerspectiveCamera, bx: number, by: number, pts: Float32Array, n: number, w: number, h: number, t: Trait): void {
  versEcran(c, bx, by, 0);
  const ox = P.ok ? borne(P.x, -1, 1) : 0, oy = P.ok ? borne(P.y, -1, 1) : 0; versSol(c, ox, oy); const sx = P.x, sy = P.y, e = t.ecran;
  for (let i = 0; i < n; i++) {
    const dx = pts[2 * i] - pts[0], dy = pts[2 * i + 1] - pts[1];
    versSol(c, ox + dx / w * 2, oy - dy / h * 2); t.p[2 * i] = P.x - sx; t.p[2 * i + 1] = P.y - sy;
    if (e) { e.p[2 * i] = dx / h; e.p[2 * i + 1] = -dy / h; }
  }
  if (e) homographie(c, w / h, e.h);
  t.n = n;
}
