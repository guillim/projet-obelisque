// Registre des buts des promeneurs (T59c). Ajouter un but : un fichier qui exporte un But (etat.ts : identifiant, conditions, poids par
// le tirage commun u, phases), plus une ligne dans BUTS ci-dessous. L'ordre compte : un promeneur seul tente les buts dans cet ordre
// (le premier dont quand(u) est vrai et qui prend la main gagne) ; regarder, qui prend tous les tirages restants, reste le dernier des buts
// choisis seuls. Changer l'ordre ou un poids change la simulation (test doré client/test/comportements.test.ts).
import * as det from '../maths';
import { type Ped, type PedGo } from '../peds';
import type { Prop } from '../world';
import { type But, calm, type Debut, type Goals, K_NONE, leader, MEET, type Mover, onRoad, type Pas, P_GO, P_WAIT, P_WALK, rnd, steady, STUCK_T, V_HURRY, V_STROLL } from './etat';
import { TRAVERSER } from './traverser';
import { REGARDER } from './regarder';
import { SELFIE } from './selfie';
import { drop, K_RETREAT, retreat, TROTTOIR } from './trottoir';
import { CONCERT, interrompu, K_CONCERT, rentre } from './concert-public';

export const BUTS: readonly But[] = [
  CONCERT,
  TRAVERSER,
  REGARDER,
  SELFIE,
  TROTTOIR,
];

const PAR_KIND: But[] = [];
for (const b of BUTS) { if (b.kind === K_NONE || PAR_KIND[b.kind]) throw new Error(`but ${b.kind} : identifiant pris`); PAR_KIND[b.kind] = b; }
const SEULS = BUTS.filter(b => b.quand && !b.aLaPlace && b.debut), GROUPES = BUTS.filter(b => b.groupe && b.debut);
const enGroupe = (g: Goals) => GROUPES.some(b => b.groupe!.actif(g));

const D: Debut = { g: null!, peds: [], i: 0, u: 0, shown: 0, go: [], variante: k => { for (const b of BUTS) if (b.aLaPlace === k && b.quand!(D.u) && b.debut!(D)) return true; return false; } };
function begin(g: Goals, peds: Ped[], i: number, shown: number, go: (PedGo | null)[], busy?: (i: number) => boolean, props?: Prop[]): void {
  const p = peds[i];
  if (leader(p, i) && p.wait > 0) { g.cd[i] = p.wait; return; }                   // un groupe : jamais de but en pleine causette
  const u = rnd(g);
  D.g = g; D.peds = peds; D.i = i; D.u = u; D.props = props; D.shown = shown; D.go = go; D.busy = busy;
  if (leader(p, i)) {                                                              // un groupe : un but de groupe de temps en temps
    for (const b of GROUPES) if (b.groupe!.actif(g) && (b.groupe!.p >= 1 || rnd(g) <= b.groupe!.p) && b.debut!(D)) return;
    g.cd[i] = 10 + rnd(g) * 15; return;
  }
  for (const b of SEULS) if (b.quand!(u) && b.debut!(D)) return;
}

const C: Pas = { g: null!, peds: [], i: 0, p: null!, shown: 0, go: [], movers: [], dt: 0, dx: 0, dy: 0, d: 0 };
/** Un pas. À appeler après la pensée des promeneurs (go déjà rempli pour qui agit) et après la file des crêpes (elle a la priorité). busy(i) : pris ailleurs
 *  (ami qui suit, file du camion). props : mobilier debout, pour n'aller que là où l'on arrive (voie.ts). movers : voitures (toutes : joueur, autres joueurs, circulation). Les promeneurs masqués (i ≥ shown) n'ont pas de but. */
export function stepGoals(g: Goals, peds: Ped[], shown: number, go: (PedGo | null)[], movers: Mover[], dt: number, busy?: (i: number) => boolean, props?: Prop[]): void {
  g.sf.fill(0); g.hd.fill(0); g.au.fill(0);
  for (let i = 0; i < g.n; i++) {
    const p = peds[i], s = p.st;
    if (g.cd[i] > 0) g.cd[i] = Math.max(0, g.cd[i] - dt);
    const libre = i < shown && !go[i] && !busy?.(i) && (calm(p, i) || enGroupe(g) && leader(p, i) && steady(p, i));
    if (g.kind[i] === K_NONE) {
      if (libre && calm(p, i) && onRoad(s.x, s.y)) retreat(g, i, p);                // seul, sur la chaussée sans but (lâché, projeté) : il gagne un trottoir (un groupe suit son meneur)
      else if (!libre) continue;
      // T351 : interrompu près du public, il rentre d'abord en le contournant
      else if (!(g.ret[i] && rentre(g, peds, i))) { if (g.cd[i] > 0) continue; begin(g, peds, i, shown, go, busy, props); if (g.kind[i] === K_NONE) continue; g.ret[i] = 0; }
    } else if (!libre) { if (g.kind[i] === K_CONCERT) interrompu(g, peds, i); if (g.kind[i] !== K_RETREAT) drop(g, i, p, 8 + rnd(g) * 8); continue; }   // interrompu : il agit, tombe, titube, est câliné, pris ailleurs ou masqué
    const b = PAR_KIND[g.kind[i]];
    if (b.pas) { b.pas(g, i, p, go, movers, dt); continue; }
    const o = g.gos[i], ph = g.ph[i];
    const tx = ph === P_GO ? g.ex[i] : g.x[i], ty = ph === P_GO ? g.ey[i] : g.y[i], dx = tx - s.x, dy = ty - s.y, d = det.hypot(dx, dy);
    let v = ph === P_GO ? V_HURRY : V_STROLL, hold = false;
    if (ph === P_WALK && d < MEET) { g.ph[i] = P_WAIT; g.stuck[i] = 0; b.arrive?.(g, i, s); }
    C.g = g; C.peds = peds; C.i = i; C.p = p; C.shown = shown; C.go = go; C.props = props; C.movers = movers; C.dt = dt; C.busy = busy; C.dx = dx; C.dy = dy; C.d = d; C.halte = false;
    if (g.ph[i] === P_WAIT) { v = 0; if (!b.attente!(C)) continue; }
    else if (ph === P_WALK && b.marche) { if (!b.marche(C)) continue; if (C.halte) { hold = true; v = 0; } }
    else if (ph === P_GO) { const r = b.aller!(C); if (r < 0) continue; if (r) { hold = true; v = 0; } }
    if (v > 0) { if (det.hypot(s.vx, s.vy) < 0.25) g.stuck[i] += dt; else g.stuck[i] = Math.max(0, g.stuck[i] - dt); } else if (!hold) g.stuck[i] = 0;
    if (g.stuck[i] > STUCK_T) { drop(g, i, p, 12); continue; }
    o.dx = d > 0.01 ? dx / d : 0; o.dy = d > 0.01 ? dy / d : 0; o.speed = v; o.keep = b.garde ? b.garde(g, i) : true;
    o.fh = v > 0 ? undefined : b.cap ? b.cap(g, i, s) : det.atan2(g.fy[i] - s.y, g.fx[i] - s.x);
    o.sep = b.ecarte ? b.ecarte(g, i) : true;
    go[i] = o;
    if (hold) p.wait = 0;
  }
}
