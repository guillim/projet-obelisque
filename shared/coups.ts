// Coups variés (T44) : une bagarre qui n'a pas l'air répétitive. Qui frappe choisit la variante de son geste ; portée, délai et effets
// (titube, tombe) ne changent pas (punch.ts, kick.ts) : seuls le geste et la réaction de la cible varient. Mêmes règles pour tous
// (joueur, autre joueur, promeneur) ; la variante est relayée entre joueurs (champ c des messages punch, kick, npc, guard).
// Jamais deux fois la même de suite ; en appuyant vite (moins de COMBO_GAP s depuis le coup précédent), les coups s'enchaînent en séries
// plausibles (direct puis bras arrière, crochet, uppercut, corps…), un coup de pied après une série de poings part bas ou circulaire.
export const P_JAB = 0, P_CROSS = 1, P_HOOK = 2, P_UPPER = 3, P_BODY = 4, PUNCH_VARIANTS = 5;
export const K_FRONT = 0, K_ROUND = 1, K_LOW = 2, KICK_VARIANTS = 3;
// Sur une personne au sol : le coup part vers le bas (jamais tiré au sort : c'est la cible qui le décide, voir `auSol` dans punch.ts)
export const P_SOL = PUNCH_VARIANTS, K_SOL = KICK_VARIANTS;
export const versSol = (kick: boolean, c: number) => c === (kick ? K_SOL : P_SOL);
// Réactions de la cible : tête en arrière, tête vers sa gauche, vers sa droite, menton levé, buste plié, genou qui cède, recul (buste)
export const R_BACK = 0, R_LEFT = 1, R_RIGHT = 2, R_CHIN = 3, R_BEND = 4, R_LEG = 5, R_CHEST = 6;
export const COMBO_GAP = 1.3;   // s
// Direct (bras avant) : tête en arrière ; bras arrière (frappe la joue gauche) : tête vers la droite ; crochet du bras avant : vers la gauche
export const PUNCH_REACT = [R_BACK, R_RIGHT, R_LEFT, R_CHIN, R_BEND, R_BEND];
export const KICK_REACT = [R_BEND, R_CHEST, R_LEG, R_BEND];
// Suite d'une série : après chaque coup, les suivants possibles ; ouverture (hors série), tirage pondéré par répétition
const NEXT_P = [[P_CROSS, P_BODY, P_HOOK], [P_HOOK, P_UPPER, P_BODY], [P_CROSS, P_UPPER, P_BODY], [P_HOOK, P_JAB], [P_HOOK, P_UPPER, P_CROSS]];
const OPEN_P = [P_JAB, P_JAB, P_JAB, P_CROSS, P_CROSS, P_HOOK, P_HOOK, P_BODY, P_BODY, P_UPPER];
const OPEN_K = [K_FRONT, K_FRONT, K_ROUND, K_ROUND, K_LOW], AFTER_P_K = [K_LOW, K_ROUND];
// Mémoire des coups d'un corps : dernier coup de poing (p), de pied (k), instant du dernier coup (t, s), tirage pseudo-aléatoire (r)
export interface Moves { p: number; k: number; t: number; kick: boolean; r: number }
export const makeMoves = (seed: number): Moves => ({ p: -1, k: -1, t: -1e9, kick: false, r: (seed * 2654435761 >>> 0) || 1 });
const rand = (m: Moves) => { m.r = (Math.imul(m.r, 1664525) + 1013904223) >>> 0; return m.r / 4294967296; };
const pick = (m: Moves, list: readonly number[], not: number) => { const ok = list.filter(v => v !== not); return ok[Math.floor(rand(m) * ok.length)]; };
/** Variante du prochain coup de poing de ce corps (t en secondes) ; jamais la même que le précédent. */
export function nextPunch(m: Moves, t: number): number {
  const combo = t - m.t < COMBO_GAP && !m.kick && m.p >= 0;
  const v = pick(m, combo ? NEXT_P[m.p] : OPEN_P, m.p); m.p = v; m.t = t; m.kick = false; return v;
}
/** Variante du prochain coup de pied (t en secondes) : bas ou circulaire après une série de poings, jamais deux fois le même de suite. */
export function nextKick(m: Moves, t: number): number {
  const afterP = t - m.t < COMBO_GAP && !m.kick && m.p >= 0;
  const v = pick(m, afterP ? AFTER_P_K : OPEN_K, m.k); m.k = v; m.t = t; m.kick = true; return v;
}
/** Variante reçue d'un message : entier dans les bornes, 0 sinon (ancien client, valeur invalide). */
export const variant = (c: unknown, kick: boolean) => typeof c === 'number' && c >= 0 && c <= (kick ? K_SOL : P_SOL) ? c | 0 : 0;
/** Réaction de la cible à un coup de cette variante (poing, ou pied si kick). */
export const reactOf = (kick: boolean, c: number) => (kick ? KICK_REACT : PUNCH_REACT)[variant(c, kick)];
