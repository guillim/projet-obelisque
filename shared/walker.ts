// Personnage à pied : cercle 2D, déplacement direct, collisions avec le décor et les voitures.
import * as det from './maths';
import { borner, dansAire } from './zones';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, ecartV, enHauteur, HAUT_AUTO, rayonV, type CarState } from './car';
import { BASSIN, fixesPres, GRID_M, mouillees, boxU, boxV, STATICS, staticGap, staticZ, turnX, turnY, type BoxShape, type SolidShape, type StaticShape } from './world';
import { estMarchable, hauteurPente, volAuDessus } from './pentes';
import { avancerGlisse, type Glisse } from './glisse';

export interface WalkerConfig { speed: number; accel: number; glisse?: Glisse | null; freine?: number }   // glisse : patins ou skis aux pieds (glisse.ts) ; freine : force du freinage de ce pas (0 à 1)
export const DEFAULT_WALKER: WalkerConfig = { speed: 6.2, accel: 34 };

/** `z` (T594) : sa hauteur ; sa présence dit qu'il monte sur les pentes (le joueur), les autres en font le tour. */
export interface WalkerState { x: number; y: number; h: number; vx: number; vy: number; z?: number; /** en l'air : seul cas où les obstacles bas se survolent (T670) */ vol?: boolean; /** il sort d'un bassin à pied, jusqu'à en être dégagé (B1084) */ eau?: boolean }
export const WALKER_R = 0.42;

export function makeWalker(x: number, y: number, h: number): WalkerState { return { x, y, h, vx: 0, vy: 0 }; }

function pushFromCircle(s: WalkerState, cx: number, cy: number, r: number): void {
  const dx = s.x - cx, dy = s.y - cy, rr = r + WALKER_R, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return;
  const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
  s.x += nx * (rr - d); s.y += ny * (rr - d);
  const vn = s.vx * nx + s.vy * ny; if (vn < 0) { s.vx -= vn * nx; s.vy -= vn * ny; }
}

// (mx, my) : direction voulue dans le repère monde, norme ≤ 1.
const CAR_FAR = CAR_CIRCLE_OFF + CAR_CIRCLE_R + WALKER_R + 0.2;
// Vitesse, position et cap d'un pas, sans les collisions (partagé avec l'escalade, qui a les siennes sur un toit).
export function avancer(s: WalkerState, mx: number, my: number, c: WalkerConfig, dt: number): void {
  if (c.glisse) { c.freine = avancerGlisse(s, mx, my, c.speed, c.glisse, dt); return; }
  const m = det.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  const tx = mx * c.speed, ty = my * c.speed;
  let ax = tx - s.vx, ay = ty - s.vy; const al = det.hypot(ax, ay), maxA = c.accel * dt;
  if (al > maxA) { ax *= maxA / al; ay *= maxA / al; }
  s.vx += ax; s.vy += ay;
  s.x += s.vx * dt; s.y += s.vy * dt;
  const sp = det.hypot(s.vx, s.vy);
  if (sp > 0.4) {
    let d = det.atan2(s.vy, s.vx) - s.h; d = det.atan2(det.sin(d), det.cos(d));
    s.h += d * Math.min(1, 14 * dt);
  }
}
export function stepWalker(s: WalkerState, mx: number, my: number, c: WalkerConfig, cars: readonly CarState[], dt: number): void {
  const x0 = s.x, y0 = s.y;
  avancer(s, mx, my, c, dt);
  collideStatics(s, x0, y0);
  horsVoitures(s, cars);
  borner(s, WALKER_R);   // T190 : la place, ou une zone ouverte
}
/** Repousse un corps debout hors des voitures, arrêtées ou non, quel que soit ce qui l'a fait bouger (marche, titubement, pas d'un geste). */
export function horsVoitures(s: WalkerState, cars: readonly CarState[]): void {
  const x0 = s.x, y0 = s.y;
  for (let i = 0; i < cars.length; i++) {
    const k = cars[i];
    if (Math.abs(s.x - k.x) > CAR_FAR || Math.abs(s.y - k.y) > CAR_FAR) continue;      // hors de portée des trois cercles
    if (s.z ? Math.abs((k.z ?? 0) - s.z) > HAUT_AUTO : enHauteur(k)) continue;          // elle passe au-dessus (B221), ou dessous (T594)
    const cx = det.cos(k.h) * ecartV(k), cy = det.sin(k.h) * ecartV(k), r = rayonV(k) - 0.05;
    pushFromCircle(s, k.x + cx, k.y + cy, r);
    pushFromCircle(s, k.x, k.y, r);
    pushFromCircle(s, k.x - cx, k.y - cy, r);
  }
  if (s.x !== x0 || s.y !== y0) collideStatics(s, x0, y0);                                // le décor l'emporte : une voiture n'enfonce personne dans un mur (B257)
}

// Repousse un corps hors du décor fixe (monuments, bancs, kiosques…) et annule sa vitesse vers l'obstacle.
// Utilisé aussi par les corps renversés ou plaqués qui glissent au sol : rien ne traverse le décor.
// (ax, ay) : où il était avant le pas. Près d'un bassin, c'est ce qui dit s'il était dans l'eau (il en sort) ou dehors (il n'y entre pas).
export function collideStatics(s: WalkerState, ax = s.x, ay = s.y): void {
  const x0 = s.x, y0 = s.y, vx = s.vx, vy = s.vy; bassin = false;
  pousserHors(s);
  if (!bassin) { if (s.eau) s.eau = false; return; }
  let e = ecartBassin(s.x, s.y); const loin = det.hypot(s.x - x0, s.y - y0) > SAUT;
  if (s.eau || ecartBassin(ax, ay) <= 0) { s.eau = loin || e < WALKER_R - 0.02; if (s.eau) sortirBassin(s, x0, y0, vx, vy); return; }
  if ((loin || e < WALKER_R - 0.02) && place(ax, ay) >= 0) { longer(s, ax, ay, x0 - ax, y0 - ay, vx, vy); e = ecartBassin(s.x, s.y); }
  if (e < WALKER_R - 0.02 && creux(s.x, s.y)) { s.eau = true; sortirBassin(s, s.x, s.y, s.vx, s.vy); }
}
/** Un corps serré (B1091) garde au moins cet écart (m) avec l'eau et avec le reste ; plus serré encore, il ne va que là où il l'est moins. */
const SERRE = 0.2;
/** Écart (m) à l'objet fixe le plus proche, bassins compris ; 0 dedans ou hors de l'aire. */
function aise(x: number, y: number): number {
  const pres = fixesPres(x, y); let g = SERRE;
  for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) g = Math.min(g, staticGap(STATICS[pres ? pres[k] : k], x, y));
  return dansAire(x, y, WALKER_R) ? Math.max(0, g) : 0;
}
/** Serré entre l'eau et autre chose, là où la poussée de l'un mène dans l'autre : le corps parti de (ax, ay) glisse du mieux qu'il peut vers où il
 *  allait, (dx, dy), sans se serrer davantage ; si rien ne va, il reste là. Son élan suit, sans quoi il repartirait de zéro à chaque pas (B1091). */
function longer(s: WalkerState, ax: number, ay: number, dx: number, dy: number, vx: number, vy: number): void {
  const mini = aise(ax, ay);
  s.x = ax; s.y = ay; s.vx = s.vy = 0;
  // de 0 à 67,5° d'un côté puis de l'autre
  for (let q = 0; q < 7; q++) {
    const a = (q + 1 >> 1) * (q & 1 ? 1 : -1) * Math.PI / 8, k = det.cos(a), c = k * k, n = k * det.sin(a), mx = dx * c - dy * n, my = dy * c + dx * n;
    const g = aise(ax + mx, ay + my); if (g <= 0 || g < mini) continue;
    s.x = ax + mx; s.y = ay + my; s.vx = vx * c - vy * n; s.vy = vy * c + vx * n; return;
  }
}
const CREUX = 5;
/** (x, y) est un creux entre les boîtes d'un bassin : de l'eau à moins de CREUX m dans les seize caps, avant toute autre chose. Il compte comme l'eau. */
function creux(x: number, y: number): boolean {
  for (let q = 0; q < 16; q++) {
    const c = det.cos(q * Math.PI / 8), n = det.sin(q * Math.PI / 8); let d = 0.1;
    while (d <= CREUX && ecartBassin(x + c * d, y + n * d) > 0) { if (place(x + c * d, y + n * d) < 0) return false; d += 0.1; }
    if (d > CREUX) return false;
  }
  return true;
}
/** La seule poussée des boîtes, sans la sortie des bassins : pour sonder une place (les coins d'une caisse, un point de chute), pas pour un corps. */
export function pousserHors(s: WalkerState): void {
  // T62b (tests plus rapides) : seuls les objets de la case du corps sont essayés, dans le même ordre ; résultat identique au
  // parcours complet tant que le corps reste à moins de GRID_M de son point de départ, sinon on refait le parcours complet.
  const list = fixesPres(s.x, s.y);
  if (!list) { pushStatics(s, null); return; }
  const x0 = s.x, y0 = s.y, vx0 = s.vx, vy0 = s.vy;
  pushStatics(s, list);
  if (Math.abs(s.x - x0) > GRID_M || Math.abs(s.y - y0) > GRID_M) { s.x = x0; s.y = y0; s.vx = vx0; s.vy = vy0; pushStatics(s, null); }
}
/** La même pour le coin d'une caisse : dans une grande boîte de bassin, il va d'un pas vers le bord au lieu d'être jeté à l'autre bout. */
export function pousserCoin(s: WalkerState): void {
  const x0 = s.x, y0 = s.y, vx = s.vx, vy = s.vy; bassin = false;
  pousserHors(s);
  if (bassin && det.hypot(s.x - x0, s.y - y0) > SAUT) { s.x = x0; s.y = y0; sortirBassin(s, x0, y0, vx, vy); }
}
// B818 : un bassin est rempli de boîtes qui se recouvrent, et la poussée de l'une ramène dans l'autre : un corps arrivé au milieu y restait debout.
// Qui est encore dans un bassin après la poussée en sort à pied, par le bord le plus proche que rien d'autre ne ferme, quoi que fasse sa commande : la même
// règle pour le joueur, les autres joueurs, les passants et les corps à terre, puisque tous passent par `collideStatics`.
/** Pas de sortie (m) à chaque appel, et vitesse (m/s) donnée au corps ; plus loin que LOIN m, il reste où il est. */
const SORTIE = 0.1, SORTIE_V = 6, LOIN = 40;
/** Une poussée plus longue (m) n'est pas un contact : une grande boîte de bassin jetterait le corps à l'autre bord en un pas (B1084). */
const SAUT = 1;
/** Une boîte de bassin est à portée de la poussée en cours : sans elle, rien de plus n'est calculé. */
let bassin = false;
/** Distance (m) à la boîte de bassin la plus proche, 0 dedans ; Infinity s'il n'y en a pas à moins de 2,42 m. */
export function ecartBassin(x: number, y: number): number {
  const pres = fixesPres(x, y); let e = Infinity; if (pres && !mouillees.has(pres)) return e;
  for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) { const sh = STATICS[pres ? pres[k] : k]; if (sh.tag === BASSIN) e = Math.min(e, staticGap(sh, x, y)); }
  return e;
}
/** Un corps en (x, y) entre-t-il de plus de `tol` (m) dans l'objet fixe de rang `i` ? */
const entame = (i: number, x: number, y: number, tol: number): boolean => WALKER_R - staticGap(STATICS[i], x, y) > tol && !estMarchable(STATICS[i].tag);
let refus = 0;
/** Un corps au sol à l'un des points (x, y à la suite) entre-t-il de plus de `tol` (m) dans un objet fixe ? Arrêté au premier, dont le rang est essayé
 *  d'abord la fois suivante : d'un point au voisin, c'est le plus souvent la même boîte de bassin qui refuse (B1111). */
export function serre(points: readonly number[], tol: number): boolean {
  if (refus < STATICS.length) for (let p = 0; p < points.length; p += 2) if (entame(refus, points[p], points[p + 1], tol)) return true;
  for (let p = 0; p < points.length; p += 2) {
    const x = points[p], y = points[p + 1], pres = fixesPres(x, y);
    for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) { const i = pres ? pres[k] : k; if (entame(i, x, y, tol)) { refus = i; return true; } }
  }
  return false;
}
/** En (x, y) : 1 libre, 0 trop près de quelque chose, -1 dans un obstacle qui n'est pas un bassin. */
function place(x: number, y: number): number {
  const pres = fixesPres(x, y); let r = 1;
  for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) {
    const sh = STATICS[pres ? pres[k] : k], g = staticGap(sh, x, y);
    if (g < WALKER_R) { if (g <= 0 && sh.tag !== BASSIN) return -1; r = 0; }
  }
  return r && !dansAire(x, y, WALKER_R) ? -1 : r;
}
/** Cap `k` (seizièmes de tour) depuis (x, y) : distance (m) de la première place libre jusqu'à `max`, Infinity s'il n'y en a pas ou si un obstacle la ferme. */
function sortieVers(x: number, y: number, k: number, max: number): number {
  const c = det.cos(k * Math.PI / 8), n = det.sin(k * Math.PI / 8);
  for (let d = 0.25; d <= max; d += 0.25) { const p = place(x + c * d, y + n * d); if (p) return p > 0 ? d : Infinity; }
  return Infinity;
}
/** (x0, y0) et (vx, vy) : là où il était et comment il allait avant la poussée. */
function sortirBassin(s: WalkerState, x0: number, y0: number, vx: number, vy: number): void {
  // déjà en route : il garde son cap, sauf si un autre bord est plus proche de 6 m ; sinon il hésiterait sans fin entre deux bords
  let k = -1, d = LOIN;
  if (det.hypot(vx, vy) > 4) { const q = Math.round(det.atan2(vy, vx) * 8 / Math.PI) & 15, e = sortieVers(x0, y0, q, LOIN); if (e <= LOIN) { k = q; d = e - 6; } }
  // les seize caps avancent ensemble, un bit pour chaque cap fermé : la première place libre est la plus proche, sans traverser tout le bassin (B1111)
  let fermes = 0, trouve = -1;
  for (let e = 0.25; e <= d - 0.25 && trouve < 0 && fermes !== 0xffff; e += 0.25) for (let q = 0; q < 16; q++) {
    if (fermes >> q & 1) continue;
    const p = place(x0 + det.cos(q * Math.PI / 8) * e, y0 + det.sin(q * Math.PI / 8) * e);
    if (p > 0) { trouve = q; break; }
    if (p < 0) fermes |= 1 << q;
  }
  if (trouve >= 0) k = trouve;
  if (k < 0) return;
  const c = det.cos(k * Math.PI / 8), n = det.sin(k * Math.PI / 8);
  s.x = x0 + c * SORTIE; s.y = y0 + n * SORTIE; s.vx = c * SORTIE_V; s.vy = n * SORTIE_V;
}
function pushStatics(s: WalkerState, list: readonly number[] | null): void {
  const n = list ? list.length : STATICS.length;
  for (let k = 0; k < n; k++) {
    const sh = STATICS[list ? list[k] : k];
    if (s.z !== undefined && (estMarchable(sh.tag) || s.vol === true && volAuDessus(s.z, (sh as Partial<SolidShape>).z ?? staticZ(sh)))) continue;
    // rejet rapide, sans effet sur le résultat : au-delà de cette marge, la poussée ci-dessous ne ferait rien
    if (sh.tag === BASSIN) bassin = true;
    if (sh.kind === 'circle') { const rr = sh.r + WALKER_R + 1e-6; if (Math.abs(s.x - sh.x) > rr || Math.abs(s.y - sh.y) > rr) continue; pushFromCircle(s, sh.x, sh.y, sh.r); }
    else if (sh.ca !== undefined) pushFromTurned(s, sh);
    else {
      if (Math.abs(s.x - sh.x) > sh.hw + WALKER_R + 1e-6 || Math.abs(s.y - sh.y) > sh.hh + WALKER_R + 1e-6) continue;
      const cx = Math.max(sh.x - sh.hw, Math.min(s.x, sh.x + sh.hw)), cy = Math.max(sh.y - sh.hh, Math.min(s.y, sh.y + sh.hh));
      if (cx === s.x && cy === s.y) {       // à l'intérieur : sortir par le côté le plus proche
        const ex = sh.hw - Math.abs(s.x - sh.x), ey = sh.hh - Math.abs(s.y - sh.y);
        if (ex < ey) s.x = sh.x + (Math.sign(s.x - sh.x) || 1) * (sh.hw + WALKER_R); else s.y = sh.y + (Math.sign(s.y - sh.y) || 1) * (sh.hh + WALKER_R);
      } else pushFromCircle(s, cx, cy, 0);
    }
  }
}
// La même poussée contre une boîte tournée, faite dans son repère.
function pushFromTurned(s: WalkerState, sh: BoxShape): void {
  const u = boxU(sh, s.x, s.y), v = boxV(sh, s.x, s.y);
  if (Math.abs(u) > sh.hw + WALKER_R + 1e-6 || Math.abs(v) > sh.hh + WALKER_R + 1e-6) return;
  const cu = Math.max(-sh.hw, Math.min(u, sh.hw)), cv = Math.max(-sh.hh, Math.min(v, sh.hh));
  if (cu !== u || cv !== v) { pushFromCircle(s, sh.x + turnX(sh, cu, cv), sh.y + turnY(sh, cu, cv), 0); return; }
  let du = 0, dv = 0;                      // à l'intérieur : sortir par le côté le plus proche
  if (sh.hw - Math.abs(u) < sh.hh - Math.abs(v)) du = (Math.sign(u) || 1) * (sh.hw + WALKER_R) - u; else dv = (Math.sign(v) || 1) * (sh.hh + WALKER_R) - v;
  s.x += turnX(sh, du, dv); s.y += turnY(sh, du, dv);
}

// Vrai si l'objet fixe sh coupe le segment (x0, y0) → (x1, y1), ou le contient (rien n'est alloué : débris et coups l'appellent souvent).
export function crosses(sh: StaticShape, x0: number, y0: number, x1: number, y1: number): boolean {
  if (sh.kind === 'circle') {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((sh.x - x0) * dx + (sh.y - y0) * dy) / l2));
    return det.hypot(x0 + dx * t - sh.x, y0 + dy * t - sh.y) < sh.r;
  }
  // rectangle : intersection par tranches, dans son repère s'il est tourné
  const u0 = boxU(sh, x0, y0), v0 = boxV(sh, x0, y0), du = boxU(sh, x1, y1) - u0, dv = boxV(sh, x1, y1) - v0;
  let a = 0, b = 1;
  if (Math.abs(du) < 1e-9) { if (Math.abs(u0) > sh.hw) return false; }
  else { const t1 = (-sh.hw - u0) / du, t2 = (sh.hw - u0) / du; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); }
  if (Math.abs(dv) < 1e-9) { if (Math.abs(v0) > sh.hh) return false; }
  else { const t1 = (-sh.hh - v0) / dv, t2 = (sh.hh - v0) / dv; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); }
  return a <= b;
}
// Vrai si un élément fixe du décor coupe le segment (x0, y0) → (x1, y1) : on ne frappe pas quelqu'un à travers un obstacle.
export function sightBlocked(x0: number, y0: number, x1: number, y1: number): boolean {
  // on se voit d'un point à l'autre d'une même pyramide : son solide n'est pas un mur pour qui est dessus (T594)
  const dessus = hauteurPente(x0, y0) > 0 || hauteurPente(x1, y1) > 0;
  for (let i = 0; i < STATICS.length; i++) if (!(dessus && estMarchable(STATICS[i].tag)) && crosses(STATICS[i], x0, y0, x1, y1)) return true;
  return false;
}
