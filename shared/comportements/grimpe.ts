// T56b — les piétons franchissent les obstacles avec la règle commune (shared/escalade.ts). Seuls ceux qui fuient, poursuivent
// ou suivent (PedGo.grimpe) ; un piéton calme n'y touche pas, sauf pour revenir dans sa zone après avoir franchi quelque chose.
// Personne ne reste debout là-haut : il traverse et redescend, sauf un ami qui attend à côté de la personne suivie (PedGo.attend).
// Coût : la règle n'est consultée que si le corps n'avance plus (bloqué), et se tait PAUSE s après un refus.
import * as det from '../maths';
import { AUCUN, lacher, makeGrimpe, stepEscalade, type Entour, type Grimpe } from '../escalade';
import type { Ped, PedGo } from '../peds';

const BLOQUE = 0.6;        // part de l'allure demandée sous laquelle le corps est tenu pour arrêté par quelque chose
const PAUSE = 0.5;         // s sans redemander après un refus (mur, mât…)
const TOURNE = 1.5;        // s là-haut sans redescendre avant d'essayer une autre direction
const LASSE = 8;           // s là-haut : on se laisse tomber à la place libre la plus proche
const CFG = { speed: 1.4, accel: 7 };

export interface Grimpeurs {
  g: Grimpe[]; e: Entour;
  // position au pas d'avant, direction tenue là-haut, attente après refus, temps là-haut ; passe : a franchi, doit pouvoir revenir
  x: number[]; y: number[]; dx: number[]; dy: number[]; pause: number[]; haut: number[]; passe: boolean[];
}
export function makeGrimpeurs(n: number, e: Entour): Grimpeurs {
  const z = () => new Array<number>(n).fill(0);
  return { g: Array.from({ length: n }, makeGrimpe), e, x: z(), y: z(), dx: z(), dy: z(), pause: z(), haut: z(), passe: new Array<boolean>(n).fill(false) };
}
/** Le corps i est en plein geste ou debout sur un obstacle (hors ballon). */
export const enHauteur = (G: Grimpeurs, i: number, p: Ped) => G.g[i].mv !== AUCUN || (p.fly.alt > 0 && p.fly.ph === 0);

function joue(p: Ped, dt: number): void {
  const v = det.hypot(p.st.vx, p.st.vy);
  p.phase += v * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (v - 2.2) / 3))); p.amp = v;
}

/** Geste en cours ou debout là-haut. true : le corps est conduit ici, le promeneur ne marche pas. */
export function conduitGrimpe(G: Grimpeurs, i: number, p: Ped, go: PedGo | null, dt: number): boolean {
  if (!enHauteur(G, i, p)) { G.haut[i] = 0; return false; }
  const g = G.g[i];
  let mx = 0, my = 0;
  CFG.speed = Math.max(1.4, go?.speed ?? p.speed);
  if (go?.attend) G.haut[i] = 0;
  else if (g.mv === AUCUN) {
    const t = (G.haut[i] += dt);
    if (t > LASSE) { G.haut[i] = 0; lacher(g, p, G.e); return false; }
    if (go?.grimpe && go.speed > 0) { G.dx[i] = go.dx; G.dy[i] = go.dy; }
    else if (!G.dx[i] && !G.dy[i]) { G.dx[i] = det.cos(p.st.h); G.dy[i] = det.sin(p.st.h); }
    const d = det.hypot(G.dx[i], G.dy[i]) || 1, q = Math.floor(t / TOURNE) % 4, c = [1, 0, 0, -1][q], s = [0, 1, -1, 0][q];
    mx = (G.dx[i] * c - G.dy[i] * s) / d; my = (G.dx[i] * s + G.dy[i] * c) / d;
  }
  G.e.moi = p.st;
  const conduit = stepEscalade(g, p, mx, my, CFG, G.e, p.lull > 0 || p.tilt > 0.28, dt);
  G.x[i] = p.st.x; G.y[i] = p.st.y;
  if (conduit) joue(p, dt);
  return conduit;
}

/** Au sol, avant de marcher vers (dx, dy) : arrêté par un obstacle qu'il peut franchir, il le fait. true : le geste conduit le corps. */
export function tenteGrimpe(G: Grimpeurs, i: number, p: Ped, dx: number, dy: number, speed: number, permis: boolean, dt: number): boolean {
  const g = G.g[i], s = p.st, m = det.hypot(dx, dy);
  const avance = m > 0.01 ? ((s.x - G.x[i]) * dx + (s.y - G.y[i]) * dy) / m / dt : 0;
  G.x[i] = s.x; G.y[i] = s.y;
  if (G.pause[i] > 0) G.pause[i] -= dt;
  if (!permis || G.pause[i] > 0 || m < 0.6 || speed <= 0 || avance >= BLOQUE * speed) { g.pousse = 0; return false; }
  G.dx[i] = dx / m; G.dy[i] = dy / m;
  CFG.speed = speed;
  G.e.moi = s;
  if (stepEscalade(g, p, G.dx[i], G.dy[i], CFG, G.e, p.lull > 0 || p.tilt > 0.28, dt)) { G.passe[i] = true; G.haut[i] = 0; joue(p, dt); return true; }
  if (g.pousse === 0) G.pause[i] = PAUSE;
  return false;
}
