// Le corps allongé est une longueur, pas un point (B410) : projeté contre une balustrade, un mur, un meuble ou un autre solide bas, il
// ne finit ni la poitrine ni la tête dedans, sur le dos comme à plat ventre. Mêmes règles pour tous les corps. Les voitures sont
// traitées à part (contacts.ts), le joueur et le promeneur à pied restent des cercles (walker.ts, pushFromProps).
import * as det from './maths';
import { collideStatics, WALKER_R } from './walker';
import { hauteurPente } from './pentes';
import { fixesPres, boxU, boxV, halfX, halfY, leveesLisses, mobilierPres, propNearest, pushFromProps, staticGap, revSolides, STATICS, turnX, turnY, type Prop, type StaticShape } from './world';
import type { Ped } from './peds';
import { bornerCorps, dansAire } from './zones';

/** Rayon des cercles posés le long du corps couché. */
export const CORPS_R = 0.27;
/** Leurs places (m depuis la racine, le long du cap : tête vers −cap sur le dos). Ils suivent le corps dessiné : l'os de la tête d'une
 *  personne couchée est de 0,77 à 0,86 m de la racine (personnages.md). Les mêmes contre le décor, les voitures (B415) et les éléphants. */
export const LONG = [-0.72, -0.3, 0.05, 0.65];
/** Ce que la pierre dessinée déborde de son emprise à hauteur de tête couchée (decor/monuments.ts) : le socle des balustrades fait
 *  0,9 m de large pour une boîte de 0,6 m, celui des pavillons 7,4 m pour une emprise de 7 m (B414). La margelle des fontaines et les
 *  marches de l'obélisque tiennent dans leur emprise. */
const debord = (s: StaticShape) => s.tag === 'balustrade' ? 0.15 : s.tag === 'pavilion' ? 0.2 : 0;
/** Correction la plus grande par pas (m) : le corps glisse dehors, il ne saute pas. */
const PAS_MAX = 0.1;
/** Sans place pour reculer, le corps pivote au plus de tant (rad/s) pour se ranger le long de l'obstacle. */
const VIRAGE = 4;
/** Sens et ampleur essayés pour pivoter, en pas de VIRAGE. */
const ESSAIS = [1, -1, 8, -8];
/** Rayon de la racine contre le mobilier (celui des promeneurs, peds.ts). */
const RACINE_R = 0.36;
/** Sous CALME (m/s), un corps qui touche quelque chose ne bouge plus que s'il en sort ; sous ARRET, rien ne le touchant, il est posé
 *  (il lui restait 3 mm à glisser). */
const CALME = 0.3, ARRET = 0.02;
/** Pas (m) d'un corps coincé vers la place libre trouvée. */
const RANGE_MAX = 0.02;
/** Correction la plus grande par pas (m) pendant le relevé : plus qu'une voiture qui pousse sans faucher (FAUCHE_V, 2,7 cm par pas). */
const RELEVE_MAX = 0.03;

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
// Ce qui est à portée du corps, relevé une fois par appel (grilles de walker.ts et de world.ts) : rien n'est alloué ensuite
const TOUS = STATICS.map((_, i) => i), autour: Prop[] = [];
let fixes: readonly number[] = TOUS, nAutour = 0;
function releve(x: number, y: number, props: Prop[] | undefined): void {
  const l = fixesPres(x, y);
  if (!l) while (TOUS.length < STATICS.length) TOUS.push(TOUS.length);
  fixes = l ?? TOUS; nAutour = props ? mobilierPres(props, x, y, 3, autour) : 0;
}
/** Le pire enfoncement du corps de racine (x, y), d'axe (ax, ay) (longueur sin(tilt), signe du côté) ; résultat dans `pire`. */
function sonde(x: number, y: number, ax: number, ay: number): number {
  pire.pen = 0;
  for (let i = 0; i < fixes.length; i++) {
    const s = STATICS[fixes[i]]; if (!s) continue;
    const hw = s.kind === 'circle' ? s.r : halfX(s), hh = s.kind === 'circle' ? s.r : halfY(s);
    if (Math.abs(x - s.x) > hw + 1.2 || Math.abs(y - s.y) > hh + 1.2) continue;
    const e = debord(s) + (s.kind === 'circle' ? s.r : 0);
    for (let k = 0; k < LONG.length; k++) cercle(s, e, x, y, ax * LONG[k], ay * LONG[k]);
  }
  for (let i = 0; i < nAutour; i++) {
    const p = autour[i]; if (Math.abs(x - p.x) > p.l + p.r + 1.2 || Math.abs(y - p.y) > p.l + p.r + 1.2) continue;
    for (let k = 0; k < LONG.length; k++) cercle(p, p.r, x, y, ax * LONG[k], ay * LONG[k]);
  }
  return pire.pen;
}
/** Enfoncement de la racine seule, le rond qui arrête une personne debout. */
function racine(x: number, y: number): number {
  let e = 0;
  for (let i = 0; i < fixes.length; i++) { const s = STATICS[fixes[i]]; if (s) e = Math.max(e, WALKER_R - staticGap(s, x, y)); }
  for (let i = 0; i < nAutour; i++) { propNearest(autour[i], x, y, q); e = Math.max(e, RACINE_R + autour[i].r - det.hypot(x - q.x, y - q.y)); }
  return e;
}
/** Ce qu'une place a de mauvais : le corps dessiné d'abord ; la racine, plus large que lui, ne fait que départager. */
const gene = (p: Ped, x: number, y: number, h: number): number => tout(x, y, h, p) + 0.2 * racine(x, y);
/** Enfoncement (m) le plus grand du corps allongé dans le décor et le mobilier, 0 debout. */
export function enfonce(p: Ped, props: Prop[] | undefined): number {
  if (p.tilt <= 0) return 0;
  releve(p.st.x, p.st.y, props);
  return tout(p.st.x, p.st.y, p.st.h, p);
}
const tout = (x: number, y: number, h: number, p: Ped): number => { const k = det.sin(p.tilt) * (p.av ? -1 : 1); return sonde(x, y, det.cos(h) * k, det.sin(h) * k); };

// --- Le repos : un corps couché que rien ne touche ne bouge plus du tout, et ne coûte plus rien ---
/** Départ du pas en cours (x, y, h, vitesse ; `neuf` tant que degage ne l'a pas lu), dernier déplacement (dx, dy), dernière rotation dh et
 *  `tours`, demi-tours faits. `repos` : posé en (x, y, h) ; `lisse` : une barrière levante est à portée, et `levees` leur état alors ; `n` : le
 *  nombre d'objets fixes. `pas` : pas restants vers une place libre, de (mx, my, mh) chacun, attendu en (ax, ay) ; `cherche` : temps au sol
 *  restant à la dernière recherche. */
interface Pose { x: number; y: number; h: number; vx: number; vy: number; neuf: boolean; dx: number; dy: number; dh: number; tours: number; repos: boolean; lisse: boolean; levees: number; n: number; pas: number; mx: number; my: number; mh: number; ax: number; ay: number; cherche: number }
const poses = new WeakMap<Ped, Pose>();
/** À appeler au début du pas d'un corps à terre ou qui se relève, avant de le déplacer. */
export function depart(p: Ped): void {
  let r = poses.get(p); if (!r) poses.set(p, r = { x: 0, y: 0, h: 0, vx: 0, vy: 0, neuf: false, dx: 0, dy: 0, dh: 0, tours: 0, repos: false, lisse: false, levees: 0, n: 0, pas: 0, mx: 0, my: 0, mh: 0, ax: 0, ay: 0, cherche: 1e9 });
  const s = p.st; if (p.tilt <= 0) { r.dx = r.dy = r.dh = r.tours = r.pas = 0; r.cherche = 1e9; }
  // touché en chemin vers sa place : il l'oublie
  if (r.pas > 0 && (s.x !== r.ax || s.y !== r.ay || s.vx !== 0 || s.vy !== 0)) r.pas = 0;
  r.x = s.x; r.y = s.y; r.h = p.down > 0 ? p.spin : s.h; r.vx = s.vx; r.vy = s.vy; r.repos = false; r.neuf = true;
  if (det.hypot(s.vx, s.vy) >= CALME) r.tours = 0;
}
/** Posé, et rien ne l'a touché depuis : ni coup, ni voiture, ni personne, ni barrière qui descend, ni décor qui change. */
export function auRepos(p: Ped): boolean {
  if (p.tilt !== Math.PI / 2 || p.z !== 0) return false;
  const r = poses.get(p), s = p.st;
  return r !== undefined && r.repos && s.vx === 0 && s.vy === 0 && p.vz === 0 && s.x === r.x && s.y === r.y && s.h === r.h && p.spin === r.h
    && r.n === revSolides() && (!r.lisse || r.levees === leveesLisses());
}
function pose(p: Ped, r: Pose): void {
  const s = p.st; r.x = s.x; r.y = s.y; r.h = s.h; r.repos = true; r.n = revSolides(); r.levees = leveesLisses(); r.lisse = false;
  for (let i = 0; i < fixes.length; i++) { const o = STATICS[fixes[i]]; if (o && o.tag === 'ouv-lisse' && staticGap(o, s.x, s.y) < 3) r.lisse = true; }
}

/** Le corps allongé (tilt > 0) sort de ce qu'il traverse : il recule, et s'il n'a pas la place, pivote pour se ranger à côté. Coincé entre
 *  deux obstacles qui le renvoient l'un vers l'autre, il s'arrête à la meilleure place trouvée. */
export function degage(p: Ped, props: Prop[] | undefined, dt: number): void {
  // T594 : tombé sur une pente, il y reste : le solide de son pied ne le chasse pas
  if (p.tilt <= 0 || p.duo !== 0 || auRepos(p) || p.st.z !== undefined && hauteurPente(p.st.x, p.st.y) > 0) return;
  const s = p.st, r = poses.get(p); if (!r) return;
  // titube ou se fend en se relevant : le pas n'est pas celui d'un corps à terre, il recule seulement
  if (!r.neuf) { releve(s.x, s.y, props); recule(p, props, dt); return; }
  r.neuf = false;
  if (r.pas > 0) {
    // en route vers une place libre, à pas égaux
    s.x = r.ax = r.x + r.mx; s.y = r.ay = r.y + r.my; s.h = p.spin = r.h + r.mh; s.vx = s.vy = 0;
    if (--r.pas === 0) { releve(s.x, s.y, props); pose(p, r); }
    return;
  }
  releve(s.x, s.y, props);
  recule(p, props, dt);
  // ce que le décor a corrigé pendant ce pas, au-delà de son élan
  const ex = s.x - r.x - r.vx * dt, ey = s.y - r.y - r.vy * dt, e = det.hypot(ex, ey), touche = e > 1e-4;
  if (p.down <= 0) {
    // se relève : la racine, plus large que le corps couché, est ramenée dehors peu à peu
    const cx = s.x - r.x - s.vx * dt, cy = s.y - r.y - s.vy * dt, c = det.hypot(cx, cy);
    if (c > RELEVE_MAX) { s.x -= cx * (1 - RELEVE_MAX / c); s.y -= cy * (1 - RELEVE_MAX / c); }
    return;
  }
  // renvoyé d'où il vient : il est coincé, son élan s'arrête là
  const retour = touche && (s.x - r.x) * r.dx + (s.y - r.y) * r.dy < 0; if (retour) s.vx = s.vy = 0;
  const v = det.hypot(s.vx, s.vy), pleinement = p.tilt === Math.PI / 2 && p.z === 0 && p.vz === 0;
  if (touche && v < CALME) {
    // il ne revient sur ses pas qu'une fois, et ne bouge que s'il y gagne : jamais d'aller-retour entre deux obstacles
    if (retour && ++r.tours > 1) { s.x = r.x; s.y = r.y; }
    if ((s.h - r.h) * r.dh < 0) s.h = p.spin = r.h;
    const ici = gene(p, s.x, s.y, s.h), la = gene(p, r.x, r.y, r.h);
    if (ici > la - 1e-3) { s.x = r.x; s.y = r.y; s.h = p.spin = r.h; s.vx = s.vy = 0; if (pleinement && !range(p, r)) pose(p, r); }
  } else if (pleinement && v < ARRET) { s.vx = s.vy = 0; if (!range(p, r)) pose(p, r); }
  if (s.x !== r.x || s.y !== r.y) { r.dx = s.x - r.x; r.dy = s.y - r.y; }
  if (s.h !== r.h) r.dh = s.h - r.h;
}
/** Coincé là où il s'est arrêté, la tête ou la poitrine encore dans quelque chose : cherche la place libre la plus proche (racine à moins de
 *  0,9 m, tout cap) et l'y mène à petits pas, sans aller-retour. Au plus une recherche par seconde ; faux si rien n'est mieux. */
function range(p: Ped, r: Pose): boolean {
  const s = p.st, e0 = tout(s.x, s.y, s.h, p);
  if (e0 <= 0.02 || r.cherche - p.down < 1 && p.down <= r.cherche) return false;
  r.cherche = p.down;
  let mieux = e0 * 30, bx = 0, by = 0, bh = 0;
  for (let i = 0; i <= 48; i++) {
    const l = i ? 0.15 * (1 + ((i - 1) >> 3)) : 0, x = l * det.cos(i * Math.PI / 4), y = l * det.sin(i * Math.PI / 4);
    if (!dansAire(s.x + x, s.y + y, 1) || !passe(s.x, s.y, x, y)) continue;
    for (let j = -12; j < 12; j++) {
      const w = j * Math.PI / 12, prix = l + Math.abs(w) * 0.3; if (prix >= mieux) continue;
      const c = prix + Math.max(0, tout(s.x + x, s.y + y, s.h + w, p) - 0.01) * 30; if (c < mieux) { mieux = c; bx = x; by = y; bh = w; }
    }
  }
  if (bx === 0 && by === 0 && bh === 0) return false;
  r.pas = Math.ceil(Math.max(det.hypot(bx, by) / RANGE_MAX, Math.abs(bh) * 60 / VIRAGE));
  r.mx = bx / r.pas; r.my = by / r.pas; r.mh = bh / r.pas; r.ax = s.x; r.ay = s.y;
  return true;
}
/** La racine peut-elle aller de (x, y) à (x + dx, y + dy) sans que le tronc traverse quelque chose ? */
function passe(x: number, y: number, dx: number, dy: number): boolean {
  for (let t = 0.25; t <= 1; t += 0.25) {
    const px = x + dx * t, py = y + dy * t;
    for (let i = 0; i < fixes.length; i++) { const o = STATICS[fixes[i]]; if (o && staticGap(o, px, py) < 0.1) return false; }
    for (let i = 0; i < nAutour; i++) { propNearest(autour[i], px, py, q); if (det.hypot(px - q.x, py - q.y) < autour[i].r + 0.1) return false; }
  }
  return true;
}
function recule(p: Ped, props: Prop[] | undefined, dt: number): void {
  const s = p.st, avant = tout(s.x, s.y, s.h, p);
  if (avant <= 0.01) return;
  let reste = PAS_MAX;
  for (let n = 0; n < 3 && reste > 1e-4 && pire.pen > 0.005; n++) {
    const d = Math.min(reste, pire.pen), ux = pire.dx, uy = pire.dy, x0 = s.x, y0 = s.y;
    s.x += ux * d; s.y += uy * d; reste -= d;
    collideStatics(s, x0, y0); if (props) pushFromProps(props, s, RACINE_R);
    // sa vitesse vers l'obstacle s'arrête là
    const vn = s.vx * ux + s.vy * uy; if (vn < 0) { s.vx -= vn * ux; s.vy -= vn * uy; }
    if (det.hypot(s.x - x0, s.y - y0) < d * 0.5) break;
    tout(s.x, s.y, s.h, p);
  }
  bornerCorps(s, 1);
  const apres = tout(s.x, s.y, s.h, p);
  // le recul n'a presque rien donné (dos à un autre obstacle) : il pivote du côté qui l'enfonce le moins
  if (apres <= 0.03 || apres < avant - 0.03) return;
  const v = VIRAGE * dt; let cap = s.h, mieux = apres;
  for (let k = 0; k < ESSAIS.length; k++) { const w = ESSAIS[k] * v, e = tout(s.x, s.y, s.h + w, p); if (e < mieux - 1e-4) { mieux = e; cap = s.h + Math.sign(w) * v; } }
  s.h = p.spin = cap;
}
