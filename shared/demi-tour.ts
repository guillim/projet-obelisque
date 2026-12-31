// T788 (B1175) — demi-tour de la circulation au milieu du pont de la Concorde, quand le lieu `bourbon` est ouvert.
// Porte fermée, la file 0 s'efface au bout du pont (y ≈ -302) et saute sur l'autre chaussée (`saut`, world.ts), loin des yeux. Porte
// ouverte, on marche là : la même file y tourne sur un demi-cercle. Il a exactement la longueur des bouts de rue qu'il remplace, donc
// la longueur, le nombre de points et chaque abscisse ne changent pas : une page et un serveur, l'un tournant et l'autre non, comptent
// les mêmes abscisses. `LANES` n'est pas touchée.
import * as det from './maths';
import { LANES, PORTE_MIN, type Lane } from './world';

/** Vitesse (m/s) dans le demi-tour, et freinage (m/s²) qui y mène. */
export const TOUR_V = 4;
const FREIN = 2;
/** Rang de la porte du pont dans `GATES`. */
const PORTE_PONT = 1;

interface Tour { lane: Lane; debut: number; fin: number }
function tourner(l: Lane): Tour | null {
  let i = 0;
  while (i < l.n && !(l.saut[i] && l.y[i] < -250)) i++;
  if (i === l.n) return null;
  const j = (i + 1) % l.n, ds = l.L / l.n, R = det.hypot(l.x[j] - l.x[i], l.y[j] - l.y[i]) / 2, d = Math.PI * R / 2, m = i + 0.5;
  const x = l.x.slice(), y = l.y.slice(), h = l.h.slice(), vmax = l.vmax.slice(), saut = l.saut.slice();
  saut[i] = 0;
  const a = Math.ceil(m - d / ds), b = Math.floor(m + d / ds), x0 = l.x[a - 1], x1 = l.x[b + 1], cx = (x0 + x1) / 2, r = (x1 - x0) / 2, y0 = l.y[a - 1] - (a - 1 - (m - d / ds)) * -ds, y1 = l.y[b + 1] - (b + 1 - (m + d / ds)) * ds;
  for (let k = a; k <= b; k++) {
    const u = (k - m) * ds / d, t = (u + 1) * Math.PI / 2, c = y0 + (y1 - y0) * (u + 1) / 2;
    x[k] = cx - r * det.cos(t); y[k] = c - Math.abs(r) * det.sin(t); h[k] = -Math.PI / 2 + t; vmax[k] = TOUR_V;
  }
  for (let k = a - 1; k >= 0 && vmax[k] > vmax[k + 1]; k--) vmax[k] = Math.min(vmax[k], Math.sqrt(vmax[k + 1] ** 2 + 2 * FREIN * ds));
  return { lane: { ...l, x, y, h, vmax, saut }, debut: (a - 1) * ds, fin: (b + 1) * ds };
}
const TOURS = LANES.map(tourner);

/** La file `lane` avec son demi-tour ; `voie` elle-même si elle n'en a pas (l'autre file, voies d'avant T194). */
export const voieTournee = (voie: Lane, lane: number): Lane => (voie === LANES[lane] && TOURS[lane]?.lane) || voie;
/** L'abscisse s est-elle dans le demi-tour (`marge` m autour) ? */
export function dansTour(lane: number, s: number, marge = 0): boolean { const t = TOURS[lane]; return !!t && s > t.debut - marge && s < t.fin + marge; }
/** Le pont se parcourt-il à pied (sa porte tenue levée par le lieu ouvert) ? */
export const pontOuvert = (): boolean => PORTE_MIN[PORTE_PONT] >= 1;
