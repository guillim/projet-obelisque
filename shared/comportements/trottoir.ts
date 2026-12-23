// But « regagner le trottoir » (T51) : jamais choisi, il prend la suite de tout but lâché sur la chaussée (traversée interrompue, coup,
// câlin) et de qui se retrouve seul sur la chaussée sans but (lâché, projeté). Par un chemin libre ; jamais d'attente sur la chaussée.
import * as det from '../maths';
import { PED_ZONES } from '../world';
import { type Ped, type PedGo, zoneAt } from '../peds';
import { type But, GAP, type Goals, K_NONE, type Mover, onRoad, V_HURRY } from './etat';

export const K_RETREAT = 3;

/** Gagne un trottoir : cible = le k-ième point de zone piétonne le plus proche (0 : le plus proche), à 0,5 m du bord de la zone. */
function kerb(g: Goals, i: number, p: Ped, k: number): void {
  let used = 0;
  for (let r = 0; r <= k; r++) {
    let best = 1e9, bi = -1;
    for (let z = 0; z < PED_ZONES.length - 1; z++) {                                  // (la dernière zone est celle du vendeur)
      if (used & (1 << z)) continue; const q = PED_ZONES[z], d = det.hypot(Math.max(q[0] + 0.5, Math.min(q[1] - 0.5, p.st.x)) - p.st.x, Math.max(q[2] + 0.5, Math.min(q[3] - 0.5, p.st.y)) - p.st.y);
      if (d < best) { best = d; bi = z; }
    }
    used |= 1 << bi;
    if (r === k) { const q = PED_ZONES[bi]; g.x[i] = Math.max(q[0] + 0.5, Math.min(q[1] - 0.5, p.st.x)); g.y[i] = Math.max(q[2] + 0.5, Math.min(q[3] - 0.5, p.st.y)); }
  }
}
export function retreat(g: Goals, i: number, p: Ped): void {
  g.kind[i] = K_RETREAT; g.rt[i] = 0; g.stuck[i] = 0; g.hold[i] = 0; kerb(g, i, p, 0);
}
/** Lâche le but en cours (délai cd avant le prochain) ; sur la chaussée, il regagne d'abord un trottoir. */
export function drop(g: Goals, i: number, p: Ped, cd: number): void {
  // Lâché sur la chaussée (traversée interrompue, coup, câlin) : il regagne un trottoir, par un chemin libre (retreat)
  p.wait = 0.4; g.cd[i] = cd;
  if (onRoad(p.st.x, p.st.y)) { retreat(g, i, p); return; }
  p.tx = p.st.x; p.ty = p.st.y; g.kind[i] = K_NONE;
}

/** Retraite vers un trottoir : tout arrêt de plus de 1,5 s (voiture devant, objet) fait viser le trottoir suivant ; jamais d'attente sur la chaussée. */
function stepRetreat(g: Goals, i: number, p: Ped, go: (PedGo | null)[], movers: Mover[], dt: number): void {
  const s = p.st, o = g.gos[i];
  if (!onRoad(s.x, s.y) && zoneAt(s.x, s.y) >= 0) { p.zone = zoneAt(s.x, s.y); p.tx = s.x; p.ty = s.y; p.wait = 0.5; g.kind[i] = K_NONE; g.cd[i] = 8; return; }
  const dx = g.x[i] - s.x, dy = g.y[i] - s.y, d = det.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  let hold = false;
  for (let k = 0; k < movers.length && !hold; k++) { const m = movers[k], rx = m.x - s.x, ry = m.y - s.y, ah = rx * ux + ry * uy; if (ah > -1 && det.hypot(rx, ry) < GAP + (ah > 0 ? 1.2 : 0)) hold = true; }
  if (hold || det.hypot(s.vx, s.vy) < 0.25) g.stuck[i] += dt; else g.stuck[i] = Math.max(0, g.stuck[i] - dt);
  if (g.stuck[i] > 1.5) { g.stuck[i] = 0; g.rt[i] = (g.rt[i] + 1) % 3; kerb(g, i, p, g.rt[i]); }
  o.dx = ux; o.dy = uy; o.speed = hold ? 0 : V_HURRY; o.keep = false; o.fh = hold ? det.atan2(uy, ux) : undefined; go[i] = o;
}

export const TROTTOIR: But = { kind: K_RETREAT, pas: stepRetreat };
