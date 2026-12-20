// Remontée de la finesse en jeu (flou, 20 déc.) : le garde-fou ne faisait que descendre ; après un mauvais moment passager (choc,
// foule, pose des textures photo) la partie restait floue jusqu'au bout. Après HAUT_S secondes de suite à IPS_HAUT i/s ou plus, la
// finesse remonte d'un cran, jusqu'au plafond (la finesse maximale). Chaque descente depuis un niveau atteint en remontant, quel que
// soit le délai, compte un échec pour ce niveau : l'attente avant de le retenter double à chaque échec, et après ECHECS_MAX le
// plafond passe sous lui pour le reste de la partie (relecture T55 : un niveau qui tenait 12 s puis lâchait était retenté sans fin).
export const IPS_HAUT = 56, HAUT_S = 6, ECHECS_MAX = 2, CRAN = 0.125;
export interface Remontee { haut: number; plafond: number; niveau: number; echecs: Map<number, number> }
export const remontee = (plafond: number): Remontee => ({ haut: 0, plafond, niveau: 0, echecs: new Map() });
const cle = (f: number) => Math.round(f / CRAN);
/** Une seconde mesurée ; rend la finesse à poser, ou null. */
export function remonter(r: Remontee, ips: number, finesse: number): number | null {
  r.haut = ips >= IPS_HAUT ? r.haut + 1 : 0;
  if (finesse >= r.plafond - 1e-6) return null;
  const vise = Math.min(r.plafond, finesse + CRAN);
  if (r.haut < HAUT_S * 2 ** (r.echecs.get(cle(vise)) ?? 0)) return null;
  r.haut = 0; r.niveau = vise; return vise;
}
/** Le garde-fou descend d'un cran depuis `finesse`. */
export function descendre(r: Remontee, finesse: number): void {
  r.haut = 0;
  if (Math.abs(finesse - r.niveau) > 1e-6) return;   // niveau qui n'a pas été atteint en remontant : pas un échec de remontée
  const n = (r.echecs.get(cle(finesse)) ?? 0) + 1; r.echecs.set(cle(finesse), n); r.niveau = 0;
  if (n >= ECHECS_MAX) r.plafond = Math.min(r.plafond, finesse - CRAN);
}
