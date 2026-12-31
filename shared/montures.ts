// Ce qui se monte à pied (Paul, 25 déc. : « ajoute des moto-cross, des rosalies, des vélos et un quad » dans le jardin) : la
// trottinette de T326 et les engins du parc, avec leurs cotes et leur conduite. Règles : trottinette.ts, la même pour tous.
import { poserRonds, SCOOTER_R, type StaticShape } from './world';

export const G_TROTT = 0, G_VELO = 1, G_ROSALIE = 2, G_CROSS = 3, G_QUAD = 4, G_SCOOTER = 5, G_MOTO = 6;
export interface Genre {
  nom: string; article: string;
  /** Pointe (m/s) ; accélération, frein, roue libre (m/s²) ; braquage (rad/s) à l'arrêt et à la pointe ; roulis au plus (rad, < 0 : penche dehors). */
  v: number; acc: number; frein: number; libre: number; lent: number; vite: number; penche: number;
  /** Rond de l'engin posé (m) ; points de la caisse essayés contre les obstacles en roulant : [en avant, de côté] (m). */
  r: number; caisse: readonly (readonly [number, number])[];
  /** Hauteur envoyée à la place de `fy` : les autres téléphones y reconnaissent l'engin ; un ancien dessine quelqu'un debout, quelques cm plus haut. */
  fy: number;
  /** Vitesse perdue d'un coup qui jette à terre (m/s) ; heurter quelqu'un ne fait pas tomber d'un engin `lourd`. */
  choc: number; lourd: boolean;
  /** Boîte de son (audio.ts) : 0 aucun moteur. Recul de la caméra lancé (m). */
  moteur: number; recul: number;
  /** Mètres par tour de pédalier (0 : pas de pédales). */
  tour: number;
}
export const GENRES: readonly Genre[] = [
  { nom: 'trottinette', article: 'la trottinette', v: 7.2, acc: 4.5, frein: 9, libre: 2.6, lent: 4.2, vite: 2, penche: 0.26, r: SCOOTER_R, caisse: [], fy: 0.02, choc: 4.2, lourd: false, moteur: 0, recul: 1.3, tour: 0 },
  { nom: 'velo', article: 'le vélo', v: 9.5, acc: 5, frein: 9, libre: 1.4, lent: 3.6, vite: 1.8, penche: 0.38, r: 0.4, caisse: [[0.45, 0]], fy: 0.03, choc: 5.5, lourd: false, moteur: 0, recul: 1.6, tour: 5 },
  { nom: 'rosalie', article: 'la rosalie', v: 6, acc: 3, frein: 6, libre: 1.6, lent: 1.9, vite: 1.2, penche: -0.03, r: 0.85, caisse: [[0.75, 0.25], [0.75, -0.25], [-0.6, 0.25], [-0.6, -0.25]], fy: 0.04, choc: 99, lourd: true, moteur: 0, recul: 2.2, tour: 2.6 },
  { nom: 'cross', article: 'la moto-cross', v: 17, acc: 9, frein: 13, libre: 3, lent: 3.2, vite: 1.5, penche: 0.55, r: 0.45, caisse: [[0.6, 0]], fy: 0.05, choc: 8, lourd: false, moteur: 3, recul: 2.6, tour: 0 },
  { nom: 'quad', article: 'le quad', v: 14, acc: 7, frein: 12, libre: 3, lent: 2.6, vite: 1.5, penche: -0.05, r: 0.7, caisse: [[0.6, 0.15], [0.6, -0.15], [-0.45, 0.15], [-0.45, -0.15]], fy: 0.06, choc: 99, lourd: true, moteur: 4, recul: 2.6, tour: 0 },
  // les deux-roues garés de la place (deux-roues.ts)
  { nom: 'scooter', article: 'le scooter', v: 14, acc: 6.5, frein: 11, libre: 2.6, lent: 3, vite: 1.5, penche: 0.48, r: 0.45, caisse: [[0.6, 0]], fy: 0.07, choc: 7, lourd: false, moteur: 3, recul: 2.4, tour: 0 },
  { nom: 'moto', article: 'la moto', v: 21, acc: 10, frein: 14, libre: 3, lent: 2.8, vite: 1.25, penche: 0.62, r: 0.45, caisse: [[0.65, 0]], fy: 0.08, choc: 8, lourd: false, moteur: 3, recul: 3, tour: 0 },
];
/** Rang du genre dont la hauteur envoyée est `fy`, -1 : ce n'est pas un engin. */
export const genreDe = (fy: number): number => GENRES.findIndex(g => Math.abs(fy - g.fy) < 0.004);

// Deux rangées dans le jardin des Tuileries, nez vers l'allée : après la grille, et devant la foire. [genre, x, y, cap]
const N = Math.PI / 2;
export const PARC: readonly (readonly [number, number, number, number])[] = [
  [G_CROSS, 146, -6.4, N], [G_CROSS, 147.5, -6.4, N], [G_QUAD, 149.6, -6.4, N], [G_ROSALIE, 152.2, -6.4, N], [G_ROSALIE, 154.7, -6.4, N],
  [G_VELO, 156.8, -6.4, N], [G_VELO, 158, -6.4, N], [G_VELO, 159.2, -6.4, N],
  [G_CROSS, 316, 123, N], [G_CROSS, 317.5, 123, N], [G_QUAD, 319.6, 123, N], [G_ROSALIE, 322.2, 123, N], [G_VELO, 324.4, 123, N], [G_VELO, 325.6, 123, N], [G_VELO, 326.8, 123, N],
];
/** Les ronds d'engins [genre, x, y], rangés hors du monde tant qu'on ne les y a pas posés (`veillerZone`). */
export function rondsDe(liste: readonly (readonly [number, number, number, ...number[]])[]): StaticShape[] {
  const l = liste.map(([g, x, y]): StaticShape => ({ kind: 'circle', x, y, r: GENRES[g].r, tag: 'monture' }));
  poserRonds(l, false);
  return l;
}
