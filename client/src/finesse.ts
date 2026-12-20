// Remontée de la finesse en jeu (flou, 20 déc.) : le garde-fou ne faisait que descendre ; après un mauvais moment passager (choc,
// foule, pose des textures photo) la partie restait floue jusqu'au bout. Après HAUT_S secondes de suite à IPS_HAUT i/s ou plus, la
// finesse remonte d'un cran, jusqu'au plafond (la finesse maximale) ; une descente dans les ESSAI_MS qui suivent une remontée fixe le
// plafond sous le niveau essayé, pour le reste de la partie : au plus une tentative manquée par niveau.
export const IPS_HAUT = 56, HAUT_S = 6, ESSAI_MS = 12000, CRAN = 0.125;
export interface Remontee { haut: number; plafond: number; a: number; niveau: number }
export const remontee = (plafond: number): Remontee => ({ haut: 0, plafond, a: -Infinity, niveau: 0 });
/** Une seconde mesurée ; rend la finesse à poser, ou null. */
export function remonter(r: Remontee, ips: number, now: number, finesse: number): number | null {
  r.haut = ips >= IPS_HAUT ? r.haut + 1 : 0;
  if (r.haut < HAUT_S || finesse >= r.plafond - 1e-6) return null;
  r.haut = 0; r.a = now; r.niveau = Math.min(r.plafond, finesse + CRAN); return r.niveau;
}
/** Le garde-fou descend d'un cran depuis `finesse`. */
export function descendre(r: Remontee, now: number, finesse: number): void {
  if (now - r.a < ESSAI_MS && Math.abs(finesse - r.niveau) < 1e-6) { r.plafond = finesse - CRAN; r.a = -Infinity; }
  r.haut = 0;
}
