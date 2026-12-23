// Téléphone en main (T125, B4) : de temps en temps un promeneur sort son téléphone et le regarde, à l'arrêt comme en marchant.
// Ce n'est pas un but : rien n'est écrit dans la simulation (ni tirage, ni état), donc l'ordre des buts et leurs empreintes ne
// bougent pas. C'est une fonction pure du rang de la personne et de l'heure ; le rendu décide seul si le corps est libre.
// Entiers seulement (pas de sinus ni de puissance) : mêmes bits sur toutes les machines.

/** Durée d'une case de tirage (s), part des cases où le téléphone sort, attente au plus avant de le sortir (s), durée de 9 à 19 s. */
export const TEL_CASE = 26, TEL_PART = 0.3, TEL_ATTENTE = 4, TEL_MIN = 9, TEL_PLUS = 10;
/** Le téléphone n'apparaît dans la main qu'une fois le bras à mi-course, et y reste le temps que le bras redescende à la poche. */
export const TEL_SORT = 0.3, TEL_RANGE = 0.3;

/** Tirage stable dans [0, 1) pour la personne i, la case c et le canal k. */
function tirage(i: number, c: number, k: number): number {
  let h = (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(c + 7, 0x85ebca6b) ^ Math.imul(k + 3, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Début et fin (s) de la sortie du téléphone de la personne i dans la case qui contient l'instant t, ou null. */
export function telCreneau(i: number, t: number): { a: number; b: number } | null {
  const dec = tirage(i, 0, 0) * TEL_CASE, c = Math.floor((t + dec) / TEL_CASE);
  if (tirage(i, c, 1) >= TEL_PART) return null;
  const a = c * TEL_CASE - dec + 1 + tirage(i, c, 2) * TEL_ATTENTE;
  return { a, b: a + TEL_MIN + tirage(i, c, 3) * TEL_PLUS };
}
/** Le bras de la personne i tient-il le téléphone devant elle à l'instant t (s) ? */
export function telPose(i: number, t: number): boolean { const k = telCreneau(i, t); return !!k && t >= k.a && t < k.b; }
/** Le téléphone est-il dessiné dans sa main ? (un peu après le début du geste, un peu après sa fin) */
export function telVu(i: number, t: number): boolean { const k = telCreneau(i, t); return !!k && t >= k.a + TEL_SORT && t < k.b + TEL_RANGE; }
