// Place nécessaire à la prise au sol à deux (T18) : l'empreinte réelle des deux corps pendant toute la séquence, testée contre tout le décor
// (cercles et boîtes de STATICS, mobilier debout, voitures par leurs trois cercles, bord de la carte). Pur et déterministe.
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R } from './car';
import { STATICS, WORLD } from './world';

export const DUO_BODY_R = 0.42;     // demi-largeur d'un corps (debout ; plus que couché)
export const DUO_MARGIN = 0.1;      // jeu minimal exigé entre un corps et un obstacle
export interface DuoDims { a0: number; a1x: number; a1z: number; b: number }
// Mêmes valeurs que ANIM.prise du client (a0, a1, b) : le serveur juge la place sans connaître les clips ; un test vitest les compare
export const DUO_DIMS: DuoDims = { a0: -0.8, a1x: 0.7, a1z: 1.0, b: 0.7856 };
interface Seg { x0: number; y0: number; x1: number; y1: number }
export interface Disc { x: number; y: number; r: number }
export interface CarLike { x: number; y: number; h: number }

function segPoint(s: Seg, px: number, py: number): number {
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l2 = dx * dx + dy * dy || 1e-9, k = Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / l2));
  return Math.hypot(s.x0 + dx * k - px, s.y0 + dy * k - py);
}
// Distance d'un segment à un rectangle (0 s'ils se coupent)
function segBox(s: Seg, cx: number, cy: number, hw: number, hh: number): number {
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0; let a = 0, b = 1;
  for (const [p, d, c, h] of [[s.x0, dx, cx, hw], [s.y0, dy, cy, hh]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p - c) > h) { a = 2; break; } continue; }
    const t1 = (c - h - p) / d, t2 = (c + h - p) / d; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2));
  }
  if (a <= b) return 0;
  const pd = (px: number, py: number) => Math.hypot(Math.max(0, Math.abs(px - cx) - hw), Math.max(0, Math.abs(py - cy) - hh));
  let m = Math.min(pd(s.x0, s.y0), pd(s.x1, s.y1));
  for (const [kx, ky] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m = Math.min(m, segPoint(s, cx + kx * hw, cy + ky * hh));
  return m;
}
// Les segments occupés (repère monde) : cible allongée, élan et contrôle de l'auteur, cheminement de l'auteur depuis sa position de départ
export function duoSegments(ox: number, oy: number, c: number, s: number, sx: number, sy: number, d: DuoDims): Seg[] {
  const w = (X: number, Z: number) => [ox + c * X + s * Z, oy + s * X - c * Z] as const;
  const seg = (X0: number, Z0: number, X1: number, Z1: number): Seg => { const [x0, y0] = w(X0, Z0), [x1, y1] = w(X1, Z1); return { x0, y0, x1, y1 }; };
  const [ax, ay] = w(d.a0, 0);
  return [
    seg(d.b - 0.5, 0, d.b + 0.9, 0),                  // la cible allongée (jambes devant, tête derrière)
    seg(d.b + 0.3, 0, d.b + 0.3, -0.25),              // son bras libre, qui claque le sol du côté opposé à moi (main à 0,6 m de l'axe)
    seg(d.a0, 0, d.a1x, d.a1z),                       // mon élan puis ma course jusqu'à l'endroit où je finis debout
    seg(0, 0.7, d.a1x + 0.6, 0.7),                    // moi en travers de sa poitrine
    seg(-0.6, 1.1, d.a1x, d.a1z),                     // mes jambes écartées vers l'arrière
    { x0: sx, y0: sy, x1: ax, y1: ay },               // le pas d'élan depuis mon point de départ
  ];
}
// Jeu minimal (m) entre l'empreinte et l'obstacle le plus proche, rayon des corps déjà retiré ; négatif si un corps touche
export function duoClearance(ox: number, oy: number, c: number, s: number, sx: number, sy: number, d: DuoDims, cars: readonly CarLike[], props: readonly Disc[]): number {
  let m = Infinity;
  for (const g of duoSegments(ox, oy, c, s, sx, sy, d)) {
    for (const sh of STATICS) m = Math.min(m, sh.kind === 'circle' ? segPoint(g, sh.x, sh.y) - sh.r : segBox(g, sh.x, sh.y, sh.hw, sh.hh));
    for (const q of props) m = Math.min(m, segPoint(g, q.x, q.y) - q.r);
    for (const k of cars) { const ch = Math.cos(k.h), sh = Math.sin(k.h); for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) m = Math.min(m, segPoint(g, k.x + ch * o, k.y + sh * o) - (CAR_CIRCLE_R - 0.05)); }
    m = Math.min(m, WORLD.halfW - Math.max(Math.abs(g.x0), Math.abs(g.x1)), WORLD.halfH - Math.max(Math.abs(g.y0), Math.abs(g.y1)));
  }
  return m - DUO_BODY_R;
}
export const duoFits = (...a: Parameters<typeof duoClearance>): boolean => duoClearance(...a) >= DUO_MARGIN;
