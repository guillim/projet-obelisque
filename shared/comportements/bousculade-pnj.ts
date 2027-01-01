// T1318 : le PNJ qui court et percute quelqu'un le paie comme moi : la règle et ses réglages sont ceux de bousculade.ts (T1316).
// Ici : qui court, qui se touche sans se bousculer, et les contacts avec les passants et les joueurs. La foule : concert.ts (pushOut).
import { croiser, FRAYE, pasBouscule, type Bouscule } from '../bousculade';
import * as det from '../maths';
import { DEFAULT_WALKER, type WalkerConfig } from '../walker';
import { occupe } from '../escalade';
import { type Mind, M_CHASE, M_HOLD, M_LATER } from './esprit';
import type { Autre, Ped } from '../peds';

/** m/s : au-delà, un PNJ court (la marche s'arrête là : poing.ts, V_MARCHE) ; en deçà il contourne et recule, sans rien perdre. */
export const COURSE_PNJ = 2.4;
/** m : centres de deux personnes qui se touchent, deux PNJ (2 x BODY_R) puis un PNJ et un joueur (calins.ts, sepFromPeople). */
const ENTRE_PNJ = 0.72, AU_JOUEUR = 0.8, PNJ_SENTI = ENTRE_PNJ + FRAYE.devant, JOUEUR_SENTI = AU_JOUEUR + FRAYE.devant;

/** Ce que le jeu sait et que la simulation ignore. `coureur` : ses jambes sont à stepPeds (ni policier, qui a sa règle, ni cycliste) ; qui
 *  répond faux pour un autre que le policier doit oublier son geste et son élan : le pas n'y touchera plus (T1332).
 *  `entre` : i et k se touchent sans se bousculer ; k >= 0 : le PNJ k, k < 0 : la personne à éviter de rang -1 - k. */
export interface Heurts { coureur(i: number): boolean; entre(i: number, k: number): boolean }

/** Debout, maître de ses jambes : ni au sol, ni titubant, ni en vol, ni en l'air sur un obstacle, ni dans un geste à deux. */
export const surSesJambes = (p: Ped): boolean => !p.absent && !occupe(p) && p.tilt <= 0.3 && p.sur <= 0 && !p.enSelle;

const DEVIE = { x: 0, y: 0 };
/** Avant la marche d'un coureur : règle `cfg` d'après son élan, et rend la direction voulue, écartée par un choc. Le coup de frein
 *  est celui du joueur (son accélération) ; la reprise suit le plafond de la règle, plus lente que `accel`. */
export function freinerCoureur(cfg: WalkerConfig, b: Bouscule, vx: number, vy: number, dx: number, dy: number, vitesse: number, accel: number, dt: number): { x: number; y: number } {
  pasBouscule(b, dx, dy, DEVIE, dt);
  const m = Math.min(1, det.hypot(dx, dy)), plaf = m > 1e-3 ? b.plaf / m : b.plaf;
  cfg.speed = Math.min(vitesse, plaf);
  cfg.accel = plaf < vitesse && det.hypot(vx, vy) > b.plaf ? Math.max(accel, DEFAULT_WALKER.accel) : accel;
  return DEVIE;
}

/** Ce que le jeu donne aux promeneurs et à la police (jeu/calins.ts) : ni le pas ni la police n'ont à lire ses modules. */
export const BRANCHE: { heurts?: Heurts; police?: Heurts; eviter: readonly Autre[] } = { eviter: [] };

const vise = (m: Mind, k: number) => m.to === k && (m.mode === M_CHASE || m.mode === M_HOLD || m.mode === M_LATER);
/** Liens entre le PNJ i et k (un PNJ, k >= 0, ou la clé d'un joueur, k < 0) : poursuivant et cible, même bagarre, ami, même groupe. */
export function entreEux(i: number, k: number, minds: readonly Mind[], peds: readonly Ped[]): boolean {
  const a = minds[i], b = k >= 0 ? minds[k] : undefined;
  if (vise(a, k) || (b && vise(b, i))) return true;
  if ((a.bg && (a.bg.cible === k || b?.bg === a.bg)) || b?.bg?.cible === i) return true;
  if ((a.fr > 0 && a.fl === k) || (b && b.fr > 0 && (b.fl === i || (a.fr > 0 && a.fl === b.fl)))) return true;
  if (!b) return false;
  const p = peds[i], q = peds[k];
  return (a.g >= 0 && a.g === b.g) || (p.grp >= 0 && p.grp === q.grp) || p.lead === k || q.lead === i;
}

/** Le PNJ i, à l'élan (cvx, cvy), touche-t-il un passant ou un joueur ? Seuls les coureurs passent ici. Personne d'autre n'y change rien. */
export function heurtsCoureur(peds: readonly Ped[], i: number, avoid: readonly Autre[], h: Heurts): void {
  const p = peds[i], s = p.st;
  for (let j = 0; j < peds.length; j++) {
    const o = peds[j], dx = o.st.x - s.x, dy = o.st.y - s.y;
    if (j === i || Math.abs(dx) >= PNJ_SENTI || Math.abs(dy) >= PNJ_SENTI || dx * dx + dy * dy >= PNJ_SENTI * PNJ_SENTI) continue;
    if (!surSesJambes(o) || Math.abs(p.fly.alt - o.fly.alt) >= 1 || h.entre(i, j)) continue;
    croiser(p.bo, p.cvx, p.cvy, dx, dy, o.st.vx, o.st.vy, dx * dx + dy * dy < ENTRE_PNJ * ENTRE_PNJ);
  }
  for (let k = 0; k < avoid.length; k++) {
    const o = avoid[k], dx = o.x - s.x, dy = o.y - s.y;
    if (o.fast || o.gisant || dx * dx + dy * dy >= JOUEUR_SENTI * JOUEUR_SENTI || h.entre(i, -1 - k)) continue;
    croiser(p.bo, p.cvx, p.cvy, dx, dy, o.vx ?? 0, o.vy ?? 0, dx * dx + dy * dy < AU_JOUEUR * AU_JOUEUR);
  }
}
