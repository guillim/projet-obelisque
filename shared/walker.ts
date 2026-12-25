// Personnage à pied : cercle 2D, déplacement direct, collisions avec le décor et les voitures.
import * as det from './maths';
import { AIRES, borner, revAires } from './zones';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, ecartV, enHauteur, rayonV, type CarState } from './car';
import { boxU, boxV, halfX, halfY, revSolides, STATICS, turnX, turnY, WORLD, type BoxShape, type StaticShape } from './world';
import { avancerGlisse, type Glisse } from './glisse';

export interface WalkerConfig { speed: number; accel: number; glisse?: Glisse | null; freine?: number }   // glisse : patins ou skis aux pieds (glisse.ts) ; freine : force du freinage de ce pas (0 à 1)
export const DEFAULT_WALKER: WalkerConfig = { speed: 6.2, accel: 34 };

export interface WalkerState { x: number; y: number; h: number; vx: number; vy: number }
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
  avancer(s, mx, my, c, dt);
  collideStatics(s);
  horsVoitures(s, cars);
  borner(s, WALKER_R);   // T190 : la place, ou une zone ouverte
}
/** Repousse un corps debout hors des voitures, arrêtées ou non, quel que soit ce qui l'a fait bouger (marche, titubement, pas d'un geste). */
export function horsVoitures(s: WalkerState, cars: readonly CarState[]): void {
  const x0 = s.x, y0 = s.y;
  for (let i = 0; i < cars.length; i++) {
    const k = cars[i];
    if (Math.abs(s.x - k.x) > CAR_FAR || Math.abs(s.y - k.y) > CAR_FAR) continue;      // hors de portée des trois cercles
    if (enHauteur(k)) continue;                                                        // elle passe au-dessus (B221)
    const cx = det.cos(k.h) * ecartV(k), cy = det.sin(k.h) * ecartV(k), r = rayonV(k) - 0.05;
    pushFromCircle(s, k.x + cx, k.y + cy, r);
    pushFromCircle(s, k.x, k.y, r);
    pushFromCircle(s, k.x - cx, k.y - cy, r);
  }
  if (s.x !== x0 || s.y !== y0) collideStatics(s);                                // le décor l'emporte : une voiture n'enfonce personne dans un mur (B257)
}

// Repousse un corps hors du décor fixe (monuments, bancs, kiosques…) et annule sa vitesse vers l'obstacle.
// Utilisé aussi par les corps renversés ou plaqués qui glissent au sol : rien ne traverse le décor.
export function collideStatics(s: WalkerState): void {
  // T62b (tests plus rapides) : seuls les objets de la case du corps sont essayés, dans le même ordre ; résultat identique au
  // parcours complet tant que le corps reste à moins de GRID_M de son point de départ, sinon on refait le parcours complet.
  const list = fixesPres(s.x, s.y);
  if (!list) { pushStatics(s, null); return; }
  const x0 = s.x, y0 = s.y, vx0 = s.vx, vy0 = s.vy;
  pushStatics(s, list);
  if (Math.abs(s.x - x0) > GRID_M || Math.abs(s.y - y0) > GRID_M) { s.x = x0; s.y = y0; s.vx = vx0; s.vy = vy0; pushStatics(s, null); }
}
function pushStatics(s: WalkerState, list: readonly number[] | null): void {
  const n = list ? list.length : STATICS.length;
  for (let k = 0; k < n; k++) {
    const sh = STATICS[list ? list[k] : k];
    // rejet rapide, sans effet sur le résultat : au-delà de cette marge, la poussée ci-dessous ne ferait rien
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
/** Rangs dans STATICS des objets à moins de GRID_M + WALKER_R (2,42 m) de (x, y), et d'autres un peu plus loin ; null hors de la grille : tous. */
export function fixesPres(x: number, y: number): readonly number[] | null {
  if (gridN !== revSolides() || gridA !== revAires()) buildGrid();
  const gx = Math.floor((x + GRID_OX) / GRID_C) + gridI, gy = Math.floor((y + GRID_OY) / GRID_C) + gridJ;
  return gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H ? grid[gy * GRID_W + gx] : null;
}
// Grille des objets fixes : cases de GRID_C m ; un objet est dans chaque case que touche sa boîte élargie de WALKER_R + GRID_M.
// Les lisses de la rue Royale (tag ouv-lisse) changent de taille en jeu : elles sont dans toutes les cases. Reconstruite si STATICS grandit.
// T195, T381 : la grille couvre aussi les zones ouvertes (shared/zones.ts `AIRES`), par rangées de cases ajoutées de chaque côté de
// celle de la place (`gridI`, `gridJ` : cases ajoutées à l'ouest et au sud), dont les cases ne bougent pas ; refaite quand une zone s'ouvre ou se ferme (dans le pas de
// simulation qui suit, pas dans le chantier de la zone : durée dans docs/lieux/moteur.md).
const GRID_C = 4, GRID_M = 2, GRID_OX = WORLD.halfW + 40, GRID_OY = WORLD.halfH + 40, GRID_W0 = Math.ceil(2 * GRID_OX / GRID_C), GRID_H0 = Math.ceil(2 * GRID_OY / GRID_C);
/** Case sans rien, la même partout : loin de la place la grille en a des dizaines de milliers. */
const VIDE: number[] = [];
let grid: number[][] = [], gridN = -1, gridA = -1, GRID_W = GRID_W0, GRID_H = GRID_H0, gridI = 0, gridJ = 0;
function buildGrid(): void {
  GRID_W = GRID_W0; GRID_H = GRID_H0; gridI = gridJ = 0;
  for (let i = 0; i < AIRES.length; i++) {
    const b = AIRES[i];
    GRID_W = Math.max(GRID_W, Math.ceil((b.x + halfX(b) + 40 + GRID_OX) / GRID_C)); GRID_H = Math.max(GRID_H, Math.ceil((b.y + halfY(b) + 40 + GRID_OY) / GRID_C));
    gridI = Math.max(gridI, Math.ceil((halfX(b) + 40 - b.x - GRID_OX) / GRID_C)); gridJ = Math.max(gridJ, Math.ceil((halfY(b) + 40 - b.y - GRID_OY) / GRID_C));
  }
  GRID_W += gridI; GRID_H += gridJ; const ox = GRID_OX + gridI * GRID_C, oy = GRID_OY + gridJ * GRID_C;
  grid = new Array<number[]>(GRID_W * GRID_H).fill(VIDE); gridN = revSolides(); gridA = revAires();
  for (let i = 0; i < STATICS.length; i++) {
    const sh = STATICS[i], all = sh.tag === 'ouv-lisse', e = WALKER_R + GRID_M + 1e-3;
    const hw = sh.kind === 'circle' ? sh.r : halfX(sh), hh = sh.kind === 'circle' ? sh.r : halfY(sh);
    const ax = all ? 0 : Math.max(0, Math.floor((sh.x - hw - e + ox) / GRID_C)), bx = all ? GRID_W - 1 : Math.min(GRID_W - 1, Math.floor((sh.x + hw + e + ox) / GRID_C));
    const ay = all ? 0 : Math.max(0, Math.floor((sh.y - hh - e + oy) / GRID_C)), by = all ? GRID_H - 1 : Math.min(GRID_H - 1, Math.floor((sh.y + hh + e + oy) / GRID_C));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { const k = y * GRID_W + x; if (grid[k] === VIDE) grid[k] = [i]; else grid[k].push(i); }
  }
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
  for (let i = 0; i < STATICS.length; i++) if (crosses(STATICS[i], x0, y0, x1, y1)) return true;
  return false;
}
