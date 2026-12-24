// T184 — une place pleine reste légère : le détail suit le nombre de joueurs et de promeneurs réellement en vue. Règle du
// propriétaire (22 déc.) : quand le téléphone ne peut pas tout faire, le détail au loin cède le premier, le nombre de gens reste.
// Fonctions pures, sans rendu : rendu.ts compte les personnes en vue, en tire un cran (avec marge de retour), le suit à vitesse
// bornée (les corps changent un à un, du plus loin au plus près, jamais tous à la même image) et lit ici ses réglages.
// Au cran 0 (scène ordinaire, concert : les gens des foules ne sont pas comptés) tous les facteurs valent 1 : rien ne change.

/** Rayon (m) autour de la caméra où l'on compte les personnes en vue. */
export const CHARGE_D = 32;
/** Nombre de personnes en vue à partir duquel on entre dans les crans 1, 2 et 3 ; on en ressort MARGE personnes plus bas. */
export const SEUILS = [20, 28, 38], MARGE = 3;
/** Crans par seconde : de 0 à 3 en 1,5 s. */
export const VITESSE = 2;

/** Réglages d'un cran. proches : corps détaillés à la fois (eux seuls portent une ombre réelle) ; tiers : facteur de la distance
 *  où commence le troisième niveau (18 m pour un corps du paquet, 30 m sinon) ; moyen : le même pour les gens tenus aux niveaux
 *  lointains (Pose.loin, 7,5 m) ; places : plafond des gens des foules dessinés en personnages complets (aucun au cran 0 : le
 *  garde-fou de finesse.ts décide seul). */
export interface Reglage { proches: number; tiers: number; moyen: number; places: number }
export const CRANS: readonly Reglage[] = [
  { proches: 6, tiers: 1, moyen: 1, places: Infinity },
  { proches: 4, tiers: 12 / 18, moyen: 5 / 7.5, places: 12 },
  { proches: 3, tiers: 7.5 / 18, moyen: 0, places: 6 },
  { proches: 2, tiers: 0, moyen: 0, places: 6 },
];

/** Cran voulu pour n personnes en vue, depuis le cran d'avant : on monte au seuil, on ne redescend que MARGE personnes plus bas. */
export function cranDe(n: number, avant: number): number {
  let c = 0;
  while (c < SEUILS.length && n >= SEUILS[c] - (c < avant ? MARGE : 0)) c++;
  return c;
}

/** Le niveau montré rejoint le cran à VITESSE crans par seconde. */
export function suivre(niv: number, cran: number, dt: number): number {
  return niv + Math.max(-VITESSE * dt, Math.min(VITESSE * dt, cran - niv));
}

/** Réglages au niveau niv (0 à 3, fractionnaire pendant un passage), écrits dans o : les distances glissent, le nombre de corps
 *  détaillés change d'une unité à la fois, les places des foules sont celles du cran atteint. */
export function reglage(niv: number, o: Reglage): Reglage {
  const a = Math.max(0, Math.min(CRANS.length - 1, Math.floor(niv))), b = Math.min(CRANS.length - 1, a + 1), k = Math.max(0, Math.min(1, niv - a));
  const A = CRANS[a], B = CRANS[b];
  o.proches = Math.round(A.proches + (B.proches - A.proches) * k);
  o.tiers = A.tiers + (B.tiers - A.tiers) * k; o.moyen = A.moyen + (B.moyen - A.moyen) * k;
  o.places = k > 0 ? Math.min(A.places, B.places) : A.places;
  return o;
}
