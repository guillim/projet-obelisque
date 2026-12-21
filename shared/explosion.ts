// Explosion quand une voiture en heurte une autre : règles communes au client et au serveur, sans rendu.
// Même règle pour toutes les voitures (la mienne, une libre poussée, une automatique, une garée, celle d'un autre joueur).
// Les voitures sautent, noircissent un moment puis redeviennent propres ; au bout de IMPACTS_HS chocs, ou d'un seul à très haute
// vitesse, la voiture est une épave : inutilisable, remplacée HS_S secondes plus tard. Les personnes proches (et le conducteur
// éjecté) sont renversées et se relèvent, comme après tout choc.

export const BOOM_V = 3;          // m/s : vitesse de rapprochement à partir de laquelle un choc fait exploser (≈ 11 km/h ; en dessous, simple contact)
export const BOOM_CD = 2.5;       // s : une paire de voitures qui viennent toutes deux d'exploser ne recommence pas avant (elles restent en contact)
export const BOOM_CD_NET = 0.25;  // s : délai minimal entre deux explosions annoncées par un joueur (serveur)
export const BOOM_R = 6.5;        // m : portée du souffle sur les personnes
export const BOOM_CAR_V = 3.5;    // m/s : élan donné à chaque voiture, en s'écartant de l'explosion
export const BOOM_HOLD = 2.5;     // s : une voiture automatique touchée reste arrêtée
const HOP_V = 4.4, HOP_G = 11;    // saut de la voiture (rendu seulement) : 0,88 m de haut, 0,8 s
export const HOP_S = 2 * HOP_V / HOP_G;
export const SOOT_S = 9, SOOT_FADE = 4;   // s : carrosserie noircie, puis retour à sa teinte

/** Hauteur (m) de la voiture `t` secondes après l'explosion. */
export const hopAt = (t: number) => (t <= 0 || t >= HOP_S ? 0 : HOP_V * t - HOP_G / 2 * t * t);
/** Noircissement (0 à 1) `t` secondes après l'explosion. */
export const sootAt = (t: number) => (t < 0 || t >= SOOT_S + SOOT_FADE ? 0 : Math.min(1, t / 0.12) * Math.min(1, (SOOT_S + SOOT_FADE - t) / SOOT_FADE));
/** Vitesse (m/s) donnée par le souffle en (x, y) à une personne en (px, py) ; null hors de portée. */
export function blastAt(x: number, y: number, px: number, py: number): [number, number] | null {
  const dx = px - x, dy = py - y, d = Math.hypot(dx, dy);
  if (d >= BOOM_R) return null;
  const v = 4 + 5 * (1 - d / BOOM_R);
  return d > 1e-3 ? [dx / d * v, dy / d * v] : [v, 0];
}
/** Fin du délai de chaque voiture (s). Vrai si la paire (a, b) explose à l'instant t : au moins l'une des deux n'explosait pas déjà. */
export function boomPair(until: Map<number, number>, a: number, b: number, t: number): boolean {
  if (t < (until.get(a) ?? -Infinity) && t < (until.get(b) ?? -Infinity)) return false;
  until.set(a, t + BOOM_CD); until.set(b, t + BOOM_CD); return true;
}

// --- Dégâts : chocs reçus par chaque voiture (rang dans la flotte), puis épave ---
export const IMPACTS_HS = 3;      // explosions encaissées avant l'épave
export const BOOM_HS_V = 28;      // m/s (≈ 100 km/h) : vitesse de rapprochement qui fait une épave d'un seul coup
export const HS_S = 20;           // s : durée de l'épave avant qu'une voiture neuve la remplace
export type Degats = Map<number, { n: number; fin: number }>;   // n : chocs reçus ; fin (s) : remplacement de l'épave (Infinity avant)
export const estHS = (d: Degats, i: number) => (d.get(i)?.n ?? 0) >= IMPACTS_HS;
/** La voiture i encaisse une explosion à la vitesse v (m/s), à l'instant t (s). Vrai si elle devient une épave. */
export function abime(d: Degats, i: number, v: number, t: number): boolean {
  if (estHS(d, i)) return false;
  const n = v >= BOOM_HS_V ? IMPACTS_HS : (d.get(i)?.n ?? 0) + 1, hs = n >= IMPACTS_HS;
  d.set(i, { n, fin: hs ? t + HS_S : Infinity }); return hs;
}
/** Voiture prise à la circulation : ses dégâts la suivent sur sa place de réserve (et ceux de l'ancienne occupante disparaissent). */
export function suitDegats(d: Degats, de: number, vers: number): void {
  const e = d.get(de); d.delete(de); if (e) d.set(vers, e); else d.delete(vers);
}
