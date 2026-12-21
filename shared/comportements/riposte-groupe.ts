// Riposte du groupe : quand l'un des membres d'un petit groupe est frappé ou plaqué, les autres peuvent riposter avec lui (3 au plus).
import { A_PUNCH, attacked, chase, M_FLEE, M_HOLD, M_IDLE, type Mind, rand } from './esprit';

export const P_RALLY = 0.6;              // chance qu'un membre du groupe se joigne à la riposte
export const RALLY_RANGE = 10;           // m : distance maximale d'un membre du groupe
// Un membre du groupe vient d'être frappé ou plaqué par `from` : les autres membres proches et libres peuvent venir riposter (tirage chacun).
// near(j) : le membre j est assez près et debout. Renvoie le nombre de membres qui s'y mettent.
export function rally(minds: readonly Mind[], i: number, from: number, near: (j: number) => boolean): number {
  const g = minds[i].g; let k = 0;
  if (g < 0) return 0;
  for (let j = 0; j < minds.length; j++) {
    const m = minds[j]; if (j === i || m.g !== g || m.calm || m.cd > 0 || (m.mode !== M_IDLE && m.mode !== M_FLEE) || !near(j)) continue;
    if (rand(m) >= P_RALLY || attacked(minds, from, m)) continue;
    chase(m, A_PUNCH, from); m.mode = M_HOLD; m.t = 0.3 + 0.4 * rand(m); m.n = -1; k++;   // un temps de réaction, puis il y va
  }
  return k;
}
