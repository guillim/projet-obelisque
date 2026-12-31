// Volées de pigeons (T39), partie simulation : placement des volées et décision de s'envoler et de se poser.
// Déplacé de client/src/densite.ts sans changement de comportement (T62b) pour être testé sans navigateur ;
// le dessin (pose des oiseaux, champ de vue) reste dans le client.
import * as det from './maths';
import { groundAt, inWorld, STATICS, surfaceAt, WORLD } from './world';

// FLEE_R : la volée fuit le joueur à cette distance de son centre (plus loin s'il court) ; FLEE_P : elle fuit aussi un promeneur, une
// personne d'ambiance ou un autre joueur (les pigeons sont posés jusqu'à 2,7 m du centre : à 0,8 m du bord de la volée) ; CALME : elle
// ne se pose jamais à moins de 2 m de quelqu'un (2,7 + 2 m du centre).
// Qui court fait fuir de plus loin (propriétaire, 20 déc.) : fleeBonus. Une voiture fait fuir la volée qu'elle atteindrait dans la
// seconde (CAR_R du centre, CAR_T s d'avance) : 6 m à l'arrêt, 18 m devant elle à 12 m/s, rien si elle passe au large sur sa file.
export const FLOCKS = 6, FLEE_R = 4.2, FLEE_P = 3.5, CALME = 4.7, FLIGHT = 3.2, CAR_R = 6, CAR_T = 1;
export interface Mover { x: number; y: number; vx?: number; vy?: number }
/** Qui a fait s'envoler une volée : le joueur (à pied ou au volant), quelqu'un d'autre, une voiture automatique. */
export const PAR_JOUEUR = 0, PAR_PERSONNE = 1, PAR_VOITURE = 2;
export const SUIT_V = 6, SUIT_ECART = 1.5, SUIT_PERDU = 30;   // volée qui suit : m/s au plus, m gardés avec le joueur, m au-delà desquels elle rentre
/** near(x, y, r, vite) : quelqu'un d'autre que le joueur se tient-il à moins de r m du point ? avec vite, le rayon de chacun grandit de fleeBonus(sa vitesse) ; oui : il écrit dans qui, s'il l'a, où est cette personne. */
export type Near = (x: number, y: number, r: number, vite?: boolean, qui?: { x: number; y: number }) => boolean;
/** Marge de fuite (m) devant quelqu'un qui va à v m/s : rien au pas (jusqu'à 1,8 m/s), +1,5 m par m/s au-delà, +6 m au plus (5,8 m/s). */
export function fleeBonus(v: number): number { return Math.min(6, Math.max(0, (v - 1.8) * 1.5)); }
/** Distance (m) du point (x, y) au trajet de la voiture c dans les CAR_T secondes qui viennent. */
function carDist(c: Mover, x: number, y: number): number {
  const ux = (c.vx ?? 0) * CAR_T, uy = (c.vy ?? 0) * CAR_T, l2 = ux * ux + uy * uy, k = l2 > 1e-6 ? Math.min(1, Math.max(0, ((x - c.x) * ux + (y - c.y) * uy) / l2)) : 0;
  return det.hypot(c.x + ux * k - x, c.y + uy * k - y);
}
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// Volée : deux points d'appui a et b (posée sur b si at, sur a sinon), t0 : instant d'envol, i0 et n : ses oiseaux dans off,
// live : encore en vol, ga et gb : hauteur du sol aux deux points, vu : déjà vue une fois (première image traitée).
export interface Flock { a: [number, number]; b: [number, number]; at: 0 | 1; t0: number; i0: number; n: number; live: boolean; ga: number; gb: number; vu: boolean;
  /** Envols depuis le début ; au dernier, qui (PAR_JOUEUR…) et où il était. */ envols: number; par: number; px: number; py: number;
  /** Suivre le joueur (`suivre`) : secondes restantes, 0 : non ; d'où elle est partie ; instant du pas d'avant. */ suit: number; hx: number; hy: number; vt: number;
}
export interface Flocks { flocks: Flock[]; /** par oiseau : décalage x, y au sol, cap, phase */ off: number[] }

// hors chaussée, à 5 m des files au moins par construction des dallages retenus, loin de tout objet fixe
export const pigeonFree = (x: number, y: number) => inWorld(x, y, 6) && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dy]) => { const sf = surfaceAt(x + dx, y + dy); return sf === 'plaza' || sf === 'island' || sf === 'block'; })
  && STATICS.every(s => det.hypot(s.x - x, s.y - y) > (s.kind === 'circle' ? s.r : det.hypot(s.hw, s.hh)) + 3.2);

/** Volées de pigeons : deux points d'appui par volée ; dérangée, la volée s'envole vers l'autre. La même place sur chaque téléphone. */
export function makeFlocks(seed = 4107): Flocks {
  const r = rng(seed), flocks: Flock[] = [], off: number[] = [];
  for (let tries = 0; tries < 4000 && flocks.length < FLOCKS; tries++) {
    const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, a = r() * 2 * Math.PI, d = 13 + r() * 10, bx = x + det.cos(a) * d, by = y + det.sin(a) * d;
    if (!pigeonFree(x, y) || !pigeonFree(bx, by) || flocks.some(f => det.hypot(f.a[0] - x, f.a[1] - y) < 26 || det.hypot(f.b[0] - x, f.b[1] - y) < 14 || det.hypot(f.a[0] - bx, f.a[1] - by) < 14)) continue;
    // dallage plat à 3 m à la ronde : une hauteur par point d'appui
    const n = 11 + Math.floor(r() * 6); flocks.push({ a: [x, y], b: [bx, by], at: 0, t0: -100, i0: off.length / 4, n, live: true, ga: groundAt(x, y), gb: groundAt(bx, by), vu: false, envols: 0, par: PAR_JOUEUR, px: 0, py: 0, suit: 0, hx: x, hy: y, vt: 0 });
    for (let k = 0; k < n; k++) { const rr = 0.4 + Math.sqrt(r()) * 2.3, aa = r() * 2 * Math.PI; off.push(det.cos(aa) * rr, det.sin(aa) * rr, r() * 2 * Math.PI, r()); }
  }
  return { flocks, off };
}

/** La volée suit le joueur à pied pendant `duree` s (T872), puis rentre d'où elle est partie ; dessinée et menée par stepFlocks. */
export function suivre(f: Flock, duree: number): void {
  if (f.suit <= 0) {
    // ses deux points d'appui deviennent les siens seuls : un envol sur place les avait confondus, et la volée les déplace
    f.a = [f.a[0], f.a[1]]; f.b = [f.b[0], f.b[1]];
    const q = f.at ? f.b : f.a; f.hx = q[0]; f.hy = q[1];
  }
  f.suit = duree;
}
const qui = { x: 0, y: 0 };

/** Un pas des volées à l'instant t (s) : foc est le joueur (à pied, ou sa voiture si drive), cars les voitures automatiques (elles font
 *  aussi fuir), near les autres personnes. onTakeoff(dist) : à chaque envol, avec la distance au joueur (le bruit d'ailes). */
export function stepFlocks(flocks: Flock[], t: number, foc: Mover, cars: readonly { st: Mover }[], near?: Near, drive = false, onTakeoff?: ((dist: number) => void) | null): void {
  // Où se poser : l'autre point d'appui, sinon un point à 7 m autour de lui, sinon à 9 m autour du point quitté ; jamais près de
  // quelqu'un (CALME), du joueur, d'une autre volée, d'un objet fixe ou d'une chaussée. Aucun : null.
  const rMoi = drive ? CAR_R : FLEE_R + fleeBonus(det.hypot(foc.vx ?? 0, foc.vy ?? 0));   // portée de fuite devant le joueur
  const landing = (f: Flock): [number, number] | null => {
    const cur = f.at ? f.b : f.a, other = f.at ? f.a : f.b;
    for (let k = 0; k < 17; k++) {
      const c = k < 9 ? other : cur, d = k === 0 ? 0 : k < 9 ? 7 : 9, a = k * Math.PI / 4 + 0.4, x = c[0] + det.cos(a) * d, y = c[1] + det.sin(a) * d;
      if ((k && !pigeonFree(x, y)) || (near && near(x, y, CALME, true)) || (drive ? carDist(foc, x, y) : det.hypot(foc.x - x, foc.y - y)) < rMoi + 2) continue;
      if (flocks.some(o => o !== f && (det.hypot(o.a[0] - x, o.a[1] - y) < 10 || det.hypot(o.b[0] - x, o.b[1] - y) < 10))) continue;
      return [x, y];
    }
    return null;
  };
  const moveTo = (f: Flock, d: [number, number], fly: boolean) => {
    if (fly) { f.envols++; const q = f.at ? f.b : f.a; f.at = f.at ? 0 : 1; f.t0 = t; onTakeoff?.(det.hypot(foc.x - q[0], foc.y - q[1])); }
    if (f.at) { f.b = d; f.gb = groundAt(d[0], d[1]); } else { f.a = d; f.ga = groundAt(d[0], d[1]); }
  };
  for (const f of flocks) {
    const q = f.at ? f.b : f.a, flying = t - f.t0 < FLIGHT * 1.1 + 0.5, dt = Math.min(0.1, Math.max(0, t - f.vt)); f.vt = t;
    if (f.suit > 0) {
      // elle ne fuit plus rien ; en vol, elle finit d'abord de se poser
      f.suit -= dt;
      const d = det.hypot(foc.x - q[0], foc.y - q[1]);
      if (flying) f.suit = Math.max(f.suit, 1e-3);
      else if (f.suit <= 0 || d > SUIT_PERDU) { f.suit = 0; const o = f.at ? f.a : f.b; o[0] = f.hx; o[1] = f.hy; moveTo(f, o, true); }
      else if (d > SUIT_ECART) {
        const k = Math.min(SUIT_V * dt, d - SUIT_ECART) / d, x = q[0] + (foc.x - q[0]) * k, y = q[1] + (foc.y - q[1]) * k;
        if (inWorld(x, y, 3)) { q[0] = x; q[1] = y; if (f.at) f.gb = groundAt(x, y); else f.ga = groundAt(x, y); }
      }
    } else if (!flying) {
      let scare = (drive ? carDist(foc, q[0], q[1]) : det.hypot(foc.x - q[0], foc.y - q[1])) < rMoi, par = PAR_JOUEUR, cx = foc.x, cy = foc.y;
      if (!scare) for (const c of cars) if (Math.abs(c.st.x - q[0]) < 24 && carDist(c.st, q[0], q[1]) < CAR_R) { scare = true; par = PAR_VOITURE; cx = c.st.x; cy = c.st.y; break; }
      qui.x = q[0]; qui.y = q[1];
      if (!f.vu) {
        // première image : une volée créée à côté de quelqu'un qui se tient là change de place, sans vol
        f.vu = true; if (near && near(q[0], q[1], CALME)) { const d = landing(f); if (d) moveTo(f, d, false); }
      } else if (scare || (near && near(q[0], q[1], FLEE_P, true, qui))) {
        if (!scare) { par = PAR_PERSONNE; cx = qui.x; cy = qui.y; }
        // dérangée par le joueur ou une voiture, elle part toujours ; par un passant, seulement si elle a où se poser
        const d = landing(f), n = f.envols; if (d) moveTo(f, d, true); else if (scare) moveTo(f, f.at ? f.a : f.b, true);
        if (f.envols !== n) { f.par = par; f.px = cx; f.py = cy; }
      }
    }
    f.live = t - f.t0 < FLIGHT * 1.1 + 0.5;
  }
}
