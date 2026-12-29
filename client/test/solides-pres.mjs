// T768 : les solides à moins de `d` mètres d'un point, sans parcourir tout le lieu : des cases de CASE m, chacune avec les solides à portée de l'un
// de ses points, dans l'ordre de la liste. Un essai garde sa condition exacte (`staticGap(s, x, y) < seuil`, seuil au plus `d`) et la pose sur ces solides seuls.
import { halfX, halfY } from '@shared/world';

const CASE = 4, cle = (i, j) => i * 100000 + j;
export function solidesPres(solides, d) {
  const cases = new Map(), RIEN = [];
  for (const s of solides) {
    // l'emprise du solide dans les axes, élargie de `d` et d'un rien pour les arrondis
    const u = (s.kind === 'circle' ? s.r : halfX(s)) + d + 0.01, v = (s.kind === 'circle' ? s.r : halfY(s)) + d + 0.01;
    for (let i = Math.floor((s.x - u) / CASE); i <= Math.floor((s.x + u) / CASE); i++) for (let j = Math.floor((s.y - v) / CASE); j <= Math.floor((s.y + v) / CASE); j++) {
      const l = cases.get(cle(i, j)); if (l) l.push(s); else cases.set(cle(i, j), [s]);
    }
  }
  return (x, y) => cases.get(cle(Math.floor(x / CASE), Math.floor(y / CASE))) ?? RIEN;
}
