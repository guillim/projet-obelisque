// B1160 : le signe « ASPIRATION ». La part d'aspiration (shared/drs.ts) change à chaque pas avec le volant et le cap : le signe ne la
// suit qu'avec une hystérésis et une durée, pour ne jamais clignoter. Affichage seul : rien n'en revient à la simulation.

/** La part qui allume (sentie pour de bon), celle sous laquelle il s'éteint, et le temps qu'il faut y rester (s). */
export const SIGNE = { allume: 0.3, eteint: 0.1, attente: 0.25, maintien: 1.2 };
export interface Signe { vu: boolean; t: number }
/** Un pas ; `court` faux (pas en course, arrivé) : éteint tout de suite. Rend ce que le signe montre. */
export function pasSigne(s: Signe, part: number, dt: number, court = true): boolean {
  if (!court) { s.vu = false; s.t = 0; return false; }
  s.t = (s.vu ? part < SIGNE.eteint : part >= SIGNE.allume) ? s.t + dt : 0;
  if (s.t >= (s.vu ? SIGNE.maintien : SIGNE.attente)) { s.vu = !s.vu; s.t = 0; }
  return s.vu;
}
