// Nuit du passage secret (T64b) : les lasers du festival, sur l'horizon. Pur et sans import du monde : la même disposition sur
// tous les téléphones, testée sans navigateur. Repère de la simulation : (x, y) au sol, z vers le haut.
import * as det from './maths';

export interface Laser {
  x: number; y: number;    // source, au sol, hors de la place (derrière les toits)
  az: number;              // cap moyen du faisceau (0 = est, sens trigonométrique)
  el: number;              // élévation moyenne (rad)
  balai: number;           // amplitude du balayage en cap (rad)
  f: number; ph: number;   // pulsation du balayage (rad/s) et phase
  c: number;               // couleur (0xRRGGBB)
}

/** Longueur d'un faisceau (m) : assez pour monter haut dans le ciel, bien en deçà du plan lointain de la caméra (1 200 m). */
export const LASER_L = 640;
/** Élévation : jamais sous ce minimum (un faisceau ne balaie pas la place), jamais au-delà de ce maximum (pas de verticale pure). */
export const EL_MIN = 0.62, EL_MAX = 1.42;
const VERT = 0x39ff6a, CYAN = 0x2fe4ff, MAGENTA = 0xff3fd2, VIOLET = 0x9b5cff;

// Douze faisceaux : six foyers sur un anneau de 300 à 520 m autour de la place (le festival s'étend au-delà des toits), deux
// faisceaux par foyer qui s'écartent en éventail ; ils penchent vers la place ou s'en écartent, jamais à plat.
const FOYERS: [number, number, number, number][] = [   // [cap du foyer vu du centre (rad), distance (m), couleur 1, couleur 2]
  [0.35, 420, VERT, CYAN], [1.45, 520, MAGENTA, VIOLET], [2.3, 360, CYAN, VERT], [3.3, 470, VIOLET, MAGENTA], [4.35, 300, VERT, MAGENTA], [5.4, 440, CYAN, VIOLET],
];
export const LASERS: Laser[] = FOYERS.flatMap(([cap, d, c1, c2], i) => {
  const x = det.cos(cap) * d, y = det.sin(cap) * d, versPlace = cap + Math.PI;
  return [
    { x, y, az: versPlace + 0.35, el: 1.0 + 0.06 * i % 0.3, balai: 0.42, f: 0.31 + 0.04 * i, ph: i * 1.3, c: c1 },
    { x, y, az: versPlace - 0.35, el: 1.18 - 0.05 * i % 0.25, balai: 0.38, f: 0.27 + 0.05 * i, ph: i * 2.1 + 1, c: c2 },
  ];
});

/** Direction unitaire du faisceau à l'instant t (s), en coordonnées de la simulation (dz > 0 : vers le ciel). */
export function rayon(l: Laser, t: number, dans: { dx: number; dy: number; dz: number } = { dx: 0, dy: 0, dz: 0 }): { dx: number; dy: number; dz: number } {
  const az = l.az + l.balai * det.sin(t * l.f + l.ph);
  const el = Math.min(EL_MAX, Math.max(EL_MIN, l.el + 0.16 * det.sin(t * l.f * 1.7 + l.ph * 2)));
  const ce = det.cos(el);
  dans.dx = det.cos(az) * ce; dans.dy = det.sin(az) * ce; dans.dz = det.sin(el);
  return dans;
}

/** Intensité du faisceau à l'instant t (0 à 1) : pulsation lente, et un faisceau sur trois bat la mesure (2 battements/s). */
export function eclat(i: number, t: number): number {
  const lent = 0.72 + 0.28 * det.sin(t * 0.9 + i * 1.7);
  if (i % 3 !== 1) return lent;
  const b = (t * 2 + i * 0.37) % 1;   // battement : vif puis décroît
  return lent * (0.35 + 0.65 * det.exp(-b * 5));
}
