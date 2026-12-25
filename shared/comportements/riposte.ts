// Réactions d'un promeneur à un geste reçu (provoqué) : frappé, plaqué, câliné. Mêmes règles pour tous (voir esprit.ts).
import { quitter } from './bagarre';
import { aCaractere, agresse, auteurDe, paix } from './caractere';
import { retenirCalin } from './memoire';
import { A_HUG, A_KICK, A_NONE, A_PUNCH, A_TAKE, attacked, chase, flee, later, M_CHASE, M_HOLD, M_LATER, type Mind, NPC_LATER_T, rand, rest } from './esprit';

// Probabilités (sur un tirage).
// Quand il rend un coup : P_KICK des ripostes sont un coup de pied (sur le second tirage, qui choisit aussi 1 ou 2 coups de poing)
export const P_HIT_BACK = 0.35, P_FLEE = 0.4, P_TAKE_BACK = 0.4, P_HUG_BACK = 0.6, P_KICK = 0.25;

// --- Réactions (appelées par le jeu quand le geste porte sur ce personnage) ---
// Frappé par `from` (coup de poing ou coup de pied, même réaction) ; (dx, dy) : direction de l'attaquant vers lui ; floored : troisième coup, il tombe.
export function onPunched(m: Mind, minds: readonly Mind[], from: number, dx: number, dy: number, floored: boolean): void {
  if (m.calm) return;
  if (aCaractere(m)) { agresse(m, minds, from, dx, dy, floored); return; }
  if ((m.mode === M_CHASE || m.mode === M_LATER) && m.to === from && m.act !== A_HUG) { if (floored) m.mode = M_LATER, m.t = NPC_LATER_T; return; }   // déjà décidé à rendre
  const r = rand(m), mayHit = m.cd <= 0 && !attacked(minds, from, m);
  if (floored) {                                                                 // au sol : il décidera en se relevant
    if (mayHit && r < P_TAKE_BACK) { const r2 = rand(m); later(m, r2 < 0.5 ? A_TAKE : r2 >= 1 - P_KICK ? A_KICK : A_PUNCH, from); }
    else { later(m, A_NONE, from); m.fx = dx; m.fy = dy; }
    return;
  }
  if (mayHit && r < P_HIT_BACK) { const r2 = rand(m); chase(m, r2 >= 1 - P_KICK ? A_KICK : A_PUNCH, from, r2 < 0.3 ? 2 : 1); m.mode = M_HOLD; m.t = 0.5; m.n = -m.n; return; }   // reprend ses esprits 0,5 s puis rend (poing, ou pied)
  if (r < P_HIT_BACK + P_FLEE) flee(m, dx, dy);
}
// Plaqué par `from` : une fois relevé, se venge parfois, sinon s'éloigne
export function onTaken(m: Mind, minds: readonly Mind[], from: number, dx: number, dy: number): void {
  if (m.calm) return;
  if (aCaractere(m)) { agresse(m, minds, from, dx, dy, true); return; }
  if (m.cd <= 0 && !attacked(minds, from, m) && rand(m) < P_TAKE_BACK) { const r2 = rand(m); later(m, r2 < 0.6 - P_KICK ? A_PUNCH : r2 < 0.6 ? A_KICK : A_TAKE, from); }
  else { later(m, A_NONE, from); m.fx = dx; m.fy = dy; }
}
// Câliné par `from` : rend souvent le câlin quand sa léthargie se termine
export function onHugged(m: Mind, from: number, minds: readonly Mind[] = []): void {
  if (m.calm) return;
  // T314 : un câlin laisse un bon souvenir, et fait la paix avec qui l'on avait frappé
  retenirCalin(m.pers, auteurDe(minds, from)); paix(minds, m, from); quitter(m);
  if (m.cd <= 0 && rand(m) < P_HUG_BACK) later(m, A_HUG, from); else rest(m);
}
