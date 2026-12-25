// Initiatives spontanées, toujours amicales : rarement, un promeneur câline un voisin (ou le joueur). Aucune attaque ici (les bagarres entre passants : rixe.ts).
import * as det from '../maths';
import { A_HUG, chase, M_IDLE, type Mind, rand } from './esprit';

export const SPONT_RATE = 1 / 20;        // initiatives spontanées par seconde, pour toute la foule (une toutes les 20 s en moyenne)
export const SPONT_ME = 0.3;             // le joueur n'est choisi que dans cette part des cas où il est le plus proche, et seulement pour un câlin
export const SPONT_RANGE = 7;            // m : distance maximale du voisin choisi
export const SPONT_ME_CD = 180;          // s : au plus un câlin spontané sur le joueur par 3 minutes (choix de l'orchestrateur, revue T19)

// --- Initiatives spontanées ---
// cands : corps disponibles (promeneurs visibles et joueur), clé, position et disponibilité ; isMe(clé) vrai pour le joueur.
// Tirage global (g), au plus une initiative par appel ; renvoie l'indice de l'esprit qui s'est lancé, ou -1.
export interface Cand { key: number; x: number; y: number; ok: boolean }
export function spontaneous(g: { r: number; me?: number }, minds: readonly Mind[], cands: readonly Cand[], nPeds: number, isMe: (k: number) => boolean, dt: number): number {
  if (g.me) g.me = Math.max(0, g.me - dt);
  if (rand(g) >= SPONT_RATE * dt) return -1;
  const i = Math.floor(rand(g) * nPeds), m = minds[i], a = cands[i];
  if (!m || !a || m.calm || m.mode !== M_IDLE || m.cd > 0 || !a.ok) return -1;
  let best = -1, bd = SPONT_RANGE;
  for (let j = 0; j < cands.length; j++) {
    const c = cands[j]; if (j === i || !c.ok) continue;
    const d = det.hypot(c.x - a.x, c.y - a.y); if (d < bd) { bd = d; best = j; }
  }
  if (best < 0) return -1;
  const to = cands[best].key, me = isMe(to);
  if (me && (rand(g) >= SPONT_ME || (g.me ?? 0) > 0)) return -1;
  if (me) g.me = SPONT_ME_CD;
  chase(m, A_HUG, to); return i;
}
