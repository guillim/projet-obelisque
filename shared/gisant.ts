// Le corps allongé est une longueur, pas un point (B410) : projeté contre une balustrade, un mur, un meuble ou un autre solide bas, il
// ne finit ni la poitrine ni la tête dedans, sur le dos comme à plat ventre. Mêmes règles pour tous les corps. Les voitures sont
// traitées à part (contacts.ts), le joueur et le promeneur à pied restent des cercles (walker.ts, pushFromProps).
import * as det from './maths';
import { collideStatics } from './walker';
import { boxU, boxV, halfX, halfY, propNearest, pushFromProps, STATICS, turnX, turnY, WORLD, type Prop, type StaticShape } from './world';
import type { Ped } from './peds';

/** Trois cercles de rayon CORPS_R le long du corps (m depuis la racine, le long du cap : tête vers −cap sur le dos). */
export const AXE = [-0.55, 0.05, 0.65];
export const CORPS_R = 0.27;
/** Contre le décor, les cercles suivent le corps dessiné : la tête de la personne couchée est à 0,78 m de la racine (chute-avant.test.ts),
 *  plus loin que le dernier cercle d'AXE, gardé tel quel contre les voitures. */
const LONG = [-0.66, -0.3, 0.05, 0.65];
/** Ce que la pierre dessinée déborde de son emprise : le socle des balustrades fait 0,9 m de large (decor/monuments.ts), la boîte 0,6 m. */
const debord = (s: StaticShape) => s.tag === 'balustrade' ? 0.15 : 0;
/** Correction la plus grande par pas (m) : le corps glisse dehors, il ne saute pas. */
const PAS_MAX = 0.1;
/** Sans place pour reculer, le corps pivote au plus de tant (rad/s) pour se ranger le long de l'obstacle. */
const VIRAGE = 4;

// Ce qu'il faut déplacer la racine pour sortir le cercle le plus enfoncé : (dx, dy), longueur pen
const pire = { pen: 0, dx: 0, dy: 0 };
const q = { x: 0, y: 0 };
/** Point de l'obstacle (axe ou emprise) le plus proche de (x, y). */
function proche(o: StaticShape | Prop, x: number, y: number): void {
  if (o.kind === 'circle') { q.x = o.x; q.y = o.y; return; }
  if (o.kind !== 'box') { propNearest(o, x, y, q); return; }
  const u = Math.max(-o.hw, Math.min(o.hw, boxU(o, x, y))), v = Math.max(-o.hh, Math.min(o.hh, boxV(o, x, y)));
  q.x = o.x + turnX(o, u, v); q.y = o.y + turnY(o, u, v);
}
// Un cercle du corps, au décalage (ex, ey) de la racine (x, y), contre un obstacle d'épaisseur e autour de ses points « proches »
function cercle(o: StaticShape | Prop, e: number, x: number, y: number, ex: number, ey: number): void {
  proche(o, x, y);
  let nx = x - q.x, ny = y - q.y; const nr = det.hypot(nx, ny); if (nr < 1e-6) return;
  nx /= nr; ny /= nr;
  const qx = q.x, qy = q.y, R = CORPS_R + e;
  // le corps touche-t-il, ou passe-t-il au travers, entre la racine et ce cercle ? (le centre peut être de l'autre côté d'un muret)
  let travers = false;
  for (let t = 0.25; t <= 1 && !travers; t += 0.25) { proche(o, x + ex * t, y + ey * t); travers = det.hypot(x + ex * t - q.x, y + ey * t - q.y) < e + 0.03; }
  let pen: number, ux = nx, uy = ny;
  // à travers : on le ramène du côté de la racine, jamais de l'autre
  if (travers) pen = R - ((x + ex - qx) * nx + (y + ey - qy) * ny);
  else {
    proche(o, x + ex, y + ey); const dx = x + ex - q.x, dy = y + ey - q.y, d = det.hypot(dx, dy);
    pen = R - d; if (d > 1e-6) { ux = dx / d; uy = dy / d; }
  }
  if (pen > pire.pen) { pire.pen = pen; pire.dx = ux; pire.dy = uy; }
}
/** Le pire enfoncement du corps de racine (x, y), d'axe (ax, ay) (longueur sin(tilt), signe du côté) ; résultat dans `pire`. */
function sonde(x: number, y: number, ax: number, ay: number, props: Prop[] | undefined): number {
  pire.pen = 0;
  for (const s of STATICS) {
    const hw = s.kind === 'circle' ? s.r : halfX(s), hh = s.kind === 'circle' ? s.r : halfY(s);
    if (Math.abs(x - s.x) > hw + 1.2 || Math.abs(y - s.y) > hh + 1.2) continue;
    for (const a of LONG) cercle(s, debord(s) + (s.kind === 'circle' ? s.r : 0), x, y, ax * a, ay * a);
  }
  if (props) for (const p of props) {
    if (p.down || Math.abs(x - p.x) > p.l + p.r + 1.2 || Math.abs(y - p.y) > p.l + p.r + 1.2) continue;
    for (const a of LONG) cercle(p, p.r, x, y, ax * a, ay * a);
  }
  return pire.pen;
}
/** Enfoncement (m) le plus grand du corps allongé dans le décor et le mobilier, 0 debout. */
export function enfonce(p: Ped, props: Prop[] | undefined): number {
  if (p.tilt <= 0) return 0;
  const k = det.sin(p.tilt) * (p.av ? -1 : 1);
  return sonde(p.st.x, p.st.y, det.cos(p.st.h) * k, det.sin(p.st.h) * k, props);
}
/** Le corps allongé (tilt > 0) sort de ce qu'il traverse : il recule, et s'il n'a pas la place, pivote pour se ranger à côté. */
export function degage(p: Ped, props: Prop[] | undefined, dt: number): void {
  if (p.tilt <= 0 || p.duo !== 0) return;
  const s = p.st, k = det.sin(p.tilt) * (p.av ? -1 : 1);
  const ax = () => det.cos(s.h) * k, ay = () => det.sin(s.h) * k;
  let reste = PAS_MAX, avant = sonde(s.x, s.y, ax(), ay(), props);
  if (avant <= 0.01) return;
  for (let n = 0; n < 3 && reste > 1e-4 && pire.pen > 0.005; n++) {
    const d = Math.min(reste, pire.pen), ux = pire.dx, uy = pire.dy, x0 = s.x, y0 = s.y;
    s.x += ux * d; s.y += uy * d; reste -= d;
    collideStatics(s); if (props) pushFromProps(props, s, 0.36);
    // sa vitesse vers l'obstacle s'arrête là
    const vn = s.vx * ux + s.vy * uy; if (vn < 0) { s.vx -= vn * ux; s.vy -= vn * uy; }
    if (det.hypot(s.x - x0, s.y - y0) < d * 0.5) break;
    sonde(s.x, s.y, ax(), ay(), props);
  }
  s.x = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, s.x)); s.y = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, s.y));
  const apres = sonde(s.x, s.y, ax(), ay(), props);
  // le recul n'a presque rien donné (dos à un autre obstacle) : il pivote du côté qui l'enfonce le moins
  if (apres <= 0.03 || apres < avant - 0.03) return;
  const h = s.h, v = VIRAGE * dt; let cap = h, mieux = apres;
  for (const w of [v, -v, 8 * v, -8 * v]) { s.h = h + w; const e = sonde(s.x, s.y, ax(), ay(), props); if (e < mieux - 1e-4) { mieux = e; cap = h + Math.sign(w) * v; } }
  s.h = p.spin = cap;
}
