// Promeneurs que le garde-fou de fluidité retire (T220, B391) : par le dernier rang (les boucles du jeu lisent les `n` premiers), tout
// de suite hors de l'image, un à la fois dans l'image ; un corps proche attend qu'on regarde ailleurs, au plus PATIENCE s en tout.
export const CADENCE = 12, PROCHE = 14, PATIENCE = 3;
export interface Eclaircie { n: number; att: number; depuis: number }
/** Une image. vu : hors de l'image -1, sinon distance à la caméra (m). dt nul (image refaite) ou saut d'horloge : le nombre voulu tout de suite. */
export function eclaircir(e: Eclaircie, cible: number, vu: (i: number) => number, dt: number): void {
  if (cible >= e.n || dt <= 0 || dt > 0.5) { e.n = cible; e.att = e.depuis = 0; return; }
  e.att = Math.min(e.att + dt, 1 / CADENCE + dt); e.depuis += dt;
  while (e.n > cible) {
    const d = vu(e.n - 1);
    if (d >= 0) { if (e.att < 1 / CADENCE || d < PROCHE && e.depuis < PATIENCE) return; e.att -= 1 / CADENCE; }
    e.n--;
  }
  e.att = e.depuis = 0;
}
