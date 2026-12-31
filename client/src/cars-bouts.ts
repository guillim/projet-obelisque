// T177 (B303) — bouts des rues. Les voitures de la circulation sortent par la rue Royale, le pont et les Champs-Élysées, et sautent
// du bout d'un morceau de leur file au début du suivant (`saut`, shared/world.ts), à LANE_END m de l'aire de jeu (rue Royale : derrière le coin
// Saint-Honoré, T194). Rendu seulement : la voiture rapetisse jusqu'à disparaître sur les derniers mètres avant
// le saut et grandit de même après. La simulation, le serveur et le nombre de voitures ne changent pas.
import { BOUT_COIN, sautCoin, voies } from '../../shared/traffic';
import type { Lane } from '../../shared/world';

/** Longueur (m) sur laquelle la voiture rapetisse avant un saut, et grandit après. */
export const BOUT_FONDU = 14;
/** Vitesse (m/s) sous laquelle une voiture dans une rampe regrandit ; au coin elle roule à 4,7. */
export const BOUT_LENT = 3;
// sauts de chaque file : abscisse (le milieu du segment marqué : avant, la voiture est à son premier point ; après, au second) et rampe
interface Saut { s: number; long: number }
const SAUTS = new Map<Lane, Saut[]>();
function sauts(l: Lane): Saut[] {
  let o = SAUTS.get(l);
  if (o) return o;
  const ds = l.L / l.n; o = [];
  // derrière le coin : le saut part d'une rue transversale, à l'écart de l'axe de la rue Royale et au-delà de la place
  for (let i = 0; i < l.n; i++) if (l.saut[i]) o.push({ s: (i + 0.5) * ds, long: sautCoin(l, i) ? BOUT_COIN : BOUT_FONDU });
  SAUTS.set(l, o);
  return o;
}

/** Taille d'une voiture de la circulation à l'abscisse s de sa file : 1 partout, 0 à moins d'un pas de la file d'un saut (elle y est
 *  arrêtée sur le dernier point de la rue, puis sur le premier de la suivante), et une rampe douce entre les deux (BOUT_FONDU m, BOUT_COIN derrière le coin).
 *  `l` : la file suivie (`voieDe`) : sur le pont ouvert à la marche elle tourne au lieu de sauter (T788), la voiture y reste entière. */
export function fonduBout(lane: number, s: number, v = Infinity, l = voies[lane]): number {
  const J = sauts(l), ds = l.L / l.n;
  let t = 1;
  for (let k = 0; k < J.length; k++) { let e = Math.abs(s - J[k].s) % l.L; if (e > l.L / 2) e = l.L - e; const u = (e - ds) / J[k].long; if (u < t) t = u; }
  // T424 : une voiture qui ralentit dans la rampe reprend sa taille (entière à l'arrêt) : quelqu'un arrivé après elle la voit telle
  t = Math.max(t, 1 - v / BOUT_LENT);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}
