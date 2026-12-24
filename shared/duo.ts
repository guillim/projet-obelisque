// Plaquage au sol à deux (T28, venu de la tâche T18 de main) : amenée au sol façon MMA, contrôle, étranglement facultatif, la personne tenue
// tape au sol, elle est lâchée, les deux se relèvent. Mêmes règles pour tous (joueur, autres joueurs, promeneurs) : ce fichier
// donne la place nécessaire, le temps dans les clips et la position des deux corps ; pur et déterministe (client et serveur).
// Non violent : la prise se termine toujours par l'abandon (trois tapes au sol) et le relâchement ; personne n'est blessé ni ne perd connaissance.
import * as det from './maths';
import { margeAire } from './zones';
import { ecartV, rayonV, enHauteur } from './car';
import { boxU, boxV, STATICS, type BoxShape } from './world';
import { inTruck } from './camion';

// Repères de la séquence, en images à DUO_SEQ.fps : ils doivent être ceux de ANIM.prise (tools/anim/prise.py) ; un test vitest les compare.
// a0 : départ de l'auteur (m devant la cible, sur l'axe de l'attaque) ; ra : racine de l'auteur pendant l'amenée ; a1 : où il finit debout (x, z, cap en degrés) ;
// b : racine de la cible allongée ; taps : images des trois tapes au sol ; tap : endroit du sol frappé.
export const DUO_SEQ = { fps: 15, sol: 12, ctrl: 21, serre: 26, tape: 71, lache: 75, libre: 79, fin: 103, a0: -0.8, ra: 0.2, a1: [0.7, 1.0, 73.0], b: 0.7858, taps: [61, 66, 71], tap: [1.08, -0.6] } as const;
export const CHOKE_WAIT_S = 2;           // s laissées à l'auteur, une fois au sol, pour enchaîner sur l'étranglement (bouton « ÉTRANGLER »)
export const CHOKE_S = 3;                // s de tenue : la personne tenue tape trois fois au sol pendant la dernière seconde, elle est lâchée à la troisième
export const PK = 1 / DUO_SEQ.fps;
export const DUO_SOL = DUO_SEQ.sol * PK, DUO_CTRL = DUO_SEQ.ctrl * PK, DUO_END = DUO_SEQ.fin * PK, DUO_FREE = DUO_SEQ.libre * PK;
export const DUO_IN = (DUO_SEQ.serre - DUO_SEQ.ctrl) * PK, DUO_TURN = DUO_SEQ.a1[2] * Math.PI / 180, DUO_PIV = DUO_SEQ.ra - DUO_SEQ.a0;
export const DUO_FACE_S = 0.3;           // s : une cible prise de dos ou de côté se retourne sur place, pas d'un coup
// Côté serveur (ms depuis le départ) : fenêtre de l'étranglement (marge réseau), fin sans et avec étranglement, borne absolue
export const DUO_PRESS_MIN_MS = 600, DUO_PRESS_MAX_MS = Math.round((DUO_CTRL + CHOKE_WAIT_S) * 1000) + 300;
export const DUO_END_MS = Math.round((DUO_CTRL + CHOKE_WAIT_S + (DUO_SEQ.fin - DUO_SEQ.lache) * PK) * 1000);
export const DUO_END_PRESS_MS = Math.round((DUO_IN + CHOKE_S + (DUO_SEQ.fin - DUO_SEQ.tape) * PK) * 1000);
export const DUO_MAX_MS = 11000;

export const DUO_BODY_R = 0.42;          // demi-largeur d'un corps (debout ; plus que couché)
export const DUO_MARGIN = 0.1;           // jeu minimal exigé entre un corps et un obstacle
export interface DuoDims { a0: number; a1x: number; a1z: number; b: number }
export const DUO_DIMS: DuoDims = { a0: DUO_SEQ.a0, a1x: DUO_SEQ.a1[0], a1z: DUO_SEQ.a1[1], b: DUO_SEQ.b };
export interface Seg { x0: number; y0: number; x1: number; y1: number }
export interface Disc { x: number; y: number; r: number }
export interface CarLike { fin?: boolean; x: number; y: number; h: number; z?: number }

function segPoint(s: Seg, px: number, py: number): number {
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l2 = dx * dx + dy * dy || 1e-9, k = Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / l2));
  return det.hypot(s.x0 + dx * k - px, s.y0 + dy * k - py);
}
// Distance d'un segment à un rectangle (0 s'ils se coupent)
function segBox(s: Seg, cx: number, cy: number, hw: number, hh: number): number {
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0; let a = 0, b = 1;
  for (const [p, d, c, h] of [[s.x0, dx, cx, hw], [s.y0, dy, cy, hh]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p - c) > h) { a = 2; break; } continue; }
    const t1 = (c - h - p) / d, t2 = (c + h - p) / d; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2));
  }
  if (a <= b) return 0;
  const pd = (px: number, py: number) => det.hypot(Math.max(0, Math.abs(px - cx) - hw), Math.max(0, Math.abs(py - cy) - hh));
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
    seg(d.b + 0.3, 0, d.b + 0.3, -0.25),              // son bras libre, qui tape le sol du côté opposé à l'auteur (main à 0,6 m de l'axe)
    seg(d.a0, 0, d.a1x, d.a1z),                       // l'élan de l'auteur puis sa course jusqu'à l'endroit où il finit debout
    seg(0, 0.7, d.a1x + 0.6, 0.7),                    // l'auteur en travers de sa poitrine
    seg(-0.6, 1.1, d.a1x, d.a1z),                     // ses jambes écartées vers l'arrière
    { x0: sx, y0: sy, x1: ax, y1: ay },               // le pas d'élan depuis son point de départ
  ];
}
// Un segment vu dans le repère d'une boîte tournée
const dansBoite = (b: BoxShape, g: { x0: number; y0: number; x1: number; y1: number }) => ({ x0: boxU(b, g.x0, g.y0), y0: boxV(b, g.x0, g.y0), x1: boxU(b, g.x1, g.y1), y1: boxV(b, g.x1, g.y1) });
// Jeu minimal (m) entre l'empreinte et l'obstacle le plus proche, rayon des corps déjà retiré ; négatif si un corps touche
export function duoClearance(ox: number, oy: number, c: number, s: number, sx: number, sy: number, d: DuoDims, cars: readonly CarLike[], props: readonly Disc[]): number {
  let m = Infinity;
  for (const g of duoSegments(ox, oy, c, s, sx, sy, d)) {
    for (const sh of STATICS) m = Math.min(m, sh.kind === 'circle' ? segPoint(g, sh.x, sh.y) - sh.r
      : sh.ca !== undefined ? segBox(dansBoite(sh, g), 0, 0, sh.hw, sh.hh) : segBox(g, sh.x, sh.y, sh.hw, sh.hh));
    for (const q of props) m = Math.min(m, segPoint(g, q.x, q.y) - q.r);
    for (const k of cars) { if (enHauteur(k)) continue; const ch = det.cos(k.h), sh = det.sin(k.h); for (const o of [ecartV(k), 0, -ecartV(k)]) m = Math.min(m, segPoint(g, k.x + ch * o, k.y + sh * o) - (rayonV(k) - 0.05)); }
    m = Math.min(m, margeAire(g.x0, g.y0), margeAire(g.x1, g.y1));
  }
  return m - DUO_BODY_R;
}
export const duoFits = (...a: Parameters<typeof duoClearance>): boolean => duoClearance(...a) >= DUO_MARGIN;

// Ancrage d'une prise : l'auteur en (sx, sy), la cible en (tx, ty) tournée de th. Dans l'axe de l'attaque s'il y a la place d'aller au sol, sinon
// en tournant autour de la cible (jusqu'à 1 rad) ; h0 : cap proposé (serveur : celui du client, gardé s'il reste à moins de 1,2 rad de l'axe).
// tient (B247) : sur un dessus, la place se mesure là-haut (escalade.ts, placeDuo), pas contre le décor au sol.
// null s'il n'y a de place nulle part. dh : écart de cap que la cible rattrape en DUO_FACE_S (prise de dos ou de côté).
export interface DuoAnchor { ox: number; oy: number; h: number; c: number; s: number; sx: number; sy: number; dh: number }
const wrap = (v: number) => det.atan2(det.sin(v), det.cos(v));
export function duoAim(sx: number, sy: number, tx: number, ty: number, th: number, cars: readonly CarLike[], props: readonly Disc[], h0?: number, tient?: (segs: readonly Seg[]) => boolean): DuoAnchor | null {
  const a0 = det.atan2(ty - sy, tx - sx), cands: number[] = h0 !== undefined && Math.abs(wrap(h0 - a0)) <= 1.2 ? [h0] : [];
  for (const da of [0, 0.5, -0.5, 1, -1]) cands.push(a0 + da);
  for (const h of cands) {
    const c = det.cos(h), s = det.sin(h);
    if (tient ? tient(duoSegments(tx, ty, c, s, sx, sy, DUO_DIMS)) : duoFits(tx, ty, c, s, sx, sy, DUO_DIMS, cars, props)) return { ox: tx, oy: ty, h, c, s, sx, sy, dh: wrap(th - (h + Math.PI)) };
  }
  return null;
}
// Ancrage d'une prise lancée en jeu, pour tout corps : refusée dans le camion à crêpes (T26, pas la place d'aller au sol), sinon duoAim.
export function takeAnchor(sx: number, sy: number, tx: number, ty: number, th: number, cars: readonly CarLike[], props: readonly Disc[], tient?: (segs: readonly Seg[]) => boolean): DuoAnchor | null {
  if (inTruck(tx, ty) || inTruck(sx, sy)) return null;
  return duoAim(sx, sy, tx, ty, th, cars, props, undefined, tient);
}
// Un promeneur auteur d'une prise étrangle une fois sur deux, à un instant tiré dans la fenêtre au sol ; -1 : il n'étrangle pas.
// rng : état du tirage, propre au téléphone (local, comme les esprits).
export function npcChoke(rng: { r: number }): number {
  const rnd = () => { rng.r = (rng.r * 1664525 + 1013904223) >>> 0; return rng.r / 4294967296; };
  return rnd() < 0.5 ? DUO_SOL + 0.3 + rnd() * 1.2 : -1;
}
// Mobilier en disques pour duoFits (une barrière : des disques le long de son segment) ; renversé : ignoré
export function propDiscs(props: readonly { x: number; y: number; r: number; l: number; h: number; down: boolean }[], out: Disc[]): Disc[] {
  out.length = 0;
  for (const q of props) {
    if (q.down) continue;
    if (q.l <= 0) { out.push(q); continue; }
    const n = Math.max(1, Math.ceil(q.l / q.r)), ux = det.cos(q.h), uy = det.sin(q.h);
    for (let k = -n; k <= n; k++) out.push({ x: q.x + ux * q.l * k / n, y: q.y + uy * q.l * k / n, r: q.r });
  }
  return out;
}

const sm = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
// Temps dans les clips (s), el secondes après le départ ; pe : instant de l'étranglement (s depuis le départ, < 0 : pas d'étranglement).
// Amenée et contrôle au rythme réel ; puis attente sur la pose de contrôle ; sans étranglement, relevé (à partir du repère « lache ») ;
// avec, serrage, tenue de CHOKE_S secondes écrite en entier dans les clips (trois tapes au sol à la fin), relâchement et relevé.
export function duoTime(el: number, pe: number): number {
  if (el < DUO_CTRL) return el;
  if (pe < 0) return el < DUO_CTRL + CHOKE_WAIT_S ? DUO_CTRL : DUO_SEQ.lache * PK + (el - DUO_CTRL - CHOKE_WAIT_S);
  let ph = el - Math.max(DUO_CTRL, pe);
  if (ph < DUO_IN) return DUO_CTRL + ph;
  ph -= DUO_IN;
  if (ph < CHOKE_S) return DUO_SEQ.serre * PK + ph / CHOKE_S * (DUO_SEQ.tape - DUO_SEQ.serre) * PK;
  return DUO_SEQ.tape * PK + (ph - CHOKE_S);
}
// L'étranglement est encore possible (une fois au sol, tant que l'attente n'est pas écoulée)
export const chokeOpen = (el: number) => el >= DUO_SOL && el < DUO_CTRL + CHOKE_WAIT_S;
// Instant (s depuis le départ) où la personne tenue est lâchée, et où l'auteur est debout (fin de la séquence)
export const duoFreeAt = (pe: number) => pe < 0 ? DUO_CTRL + CHOKE_WAIT_S + (DUO_SEQ.libre - DUO_SEQ.lache) * PK : Math.max(DUO_CTRL, pe) + DUO_IN + CHOKE_S + (DUO_SEQ.libre - DUO_SEQ.tape) * PK;
export const duoEndAt = (pe: number) => pe < 0 ? DUO_END_MS / 1000 : Math.max(DUO_CTRL, pe) + DUO_END_PRESS_MS / 1000;
// Position (simulation) de l'auteur : un pas d'élan jusqu'à portée de bras, puis son repère glisse vers l'endroit où il finira debout
export function duoAtkPos(a: DuoAnchor, el: number): [number, number] {
  const A1 = DUO_SEQ.a1, x0 = a.ox + a.c * DUO_SEQ.a0, y0 = a.oy + a.s * DUO_SEQ.a0, x1 = a.ox + a.c * A1[0] + a.s * A1[1], y1 = a.oy + a.s * A1[0] - a.c * A1[1];
  const u = sm(el / 0.25), v = sm((el - 0.25) / (DUO_CTRL - 0.25));
  return [a.sx + (x0 - a.sx) * u + (x1 - x0) * v, a.sy + (y0 - a.sy) * u + (y1 - y0) * v];
}
// Racine du clip de l'auteur (x, y, cap) : pendant l'amenée en avant de son point de départ, puis l'endroit où il finit debout
export function duoAtkRoot(a: DuoAnchor, ct: number, el: number): [number, number, number] {
  const A1 = DUO_SEQ.a1;
  if (ct < DUO_CTRL) { const u = sm(el / 0.25), k = DUO_SEQ.ra - DUO_SEQ.a0; return [a.sx + (a.ox + a.c * DUO_SEQ.a0 - a.sx) * u + a.c * k, a.sy + (a.oy + a.s * DUO_SEQ.a0 - a.sy) * u + a.s * k, a.h]; }
  return [a.ox + a.c * A1[0] + a.s * A1[1], a.oy + a.s * A1[0] - a.c * A1[1], a.h + DUO_TURN];
}
// Position (simulation) de la personne tenue : glisse en 0,5 s vers l'endroit où elle s'allonge
export function duoTgtPos(a: DuoAnchor, el: number): [number, number] { const e = sm(el / 0.5); return [a.ox + a.c * DUO_SEQ.b * e, a.oy + a.s * DUO_SEQ.b * e]; }
// Racine du clip de la personne tenue : tourne autour de l'endroit où elle se tenait, le temps de faire face
export function duoTgtRoot(a: DuoAnchor, el: number): [number, number, number] {
  const h = a.h + a.dh * (1 - sm(el / DUO_FACE_S)); return [a.ox + det.cos(h) * DUO_SEQ.b, a.oy + det.sin(h) * DUO_SEQ.b, h + Math.PI];
}
// Point où l'auteur finit debout, et endroit frappé par la main libre (sons, poussière)
export const duoAtkEnd = (a: DuoAnchor): [number, number] => [a.ox + a.c * DUO_SEQ.a1[0] + a.s * DUO_SEQ.a1[1], a.oy + a.s * DUO_SEQ.a1[0] - a.c * DUO_SEQ.a1[1]];
export const duoTapAt = (a: DuoAnchor): [number, number] => [a.ox + a.c * DUO_SEQ.tap[0] + a.s * DUO_SEQ.tap[1], a.oy + a.s * DUO_SEQ.tap[0] - a.c * DUO_SEQ.tap[1]];
