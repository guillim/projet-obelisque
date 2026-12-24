// T177 (B303) — bouts des rues. Les voitures de la circulation sortent par la rue Royale, le pont et les Champs-Élysées, et sautent
// du bout d'un morceau de leur file au début du suivant (`saut`, shared/world.ts), à LANE_END m de l'aire de jeu : rien ne cache ces
// bouts, le saut était en ligne de mire. Rendu seulement : la voiture rapetisse jusqu'à disparaître sur les derniers mètres avant
// le saut et grandit de même après. La simulation, le serveur et le nombre de voitures ne changent pas.
import { LANES } from '../../shared/world';

/** Longueur (m) sur laquelle la voiture rapetisse avant un saut, et grandit après. */
export const BOUT_FONDU = 14;
// abscisses des sauts de chaque file : le milieu du segment marqué (avant, la voiture est à son premier point ; après, au second)
const SAUTS: number[][] = LANES.map(l => { const ds = l.L / l.n, o: number[] = []; for (let i = 0; i < l.n; i++) if (l.saut[i]) o.push((i + 0.5) * ds); return o; });

/** Taille d'une voiture de la circulation à l'abscisse s de sa file : 1 partout, 0 à moins d'un pas de la file d'un saut (elle y est
 *  arrêtée sur le dernier point de la rue, puis sur le premier de la suivante), et une rampe douce de BOUT_FONDU m entre les deux. */
export function fonduBout(lane: number, s: number): number {
  const l = LANES[lane], J = SAUTS[lane], ds = l.L / l.n;
  let d = Infinity;
  for (let k = 0; k < J.length; k++) { let e = Math.abs(s - J[k]) % l.L; if (e > l.L / 2) e = l.L - e; if (e < d) d = e; }
  const t = (d - ds) / BOUT_FONDU;
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}
