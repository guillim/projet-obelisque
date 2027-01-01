// L'Assaut des Invalides (T1431) : points tactiques nommés des bots. `yaw` : où regarder (rad), `z` : pieds (m).
import { atan2 } from '../maths';
import type { NomSite } from './types';

export interface PointTactique {
  nom: string;
  genre: 'tenue' | 'passage' | 'couvert' | 'tireur';
  x: number; y: number; z: number;
  yaw: number;
  /** Site défendu ou attaqué. */
  site?: NomSite;
}

// (x, y) : où se tenir ; (vx, vy) : ce qu'on surveille.
function p(nom: string, genre: PointTactique['genre'], x: number, y: number, vx: number, vy: number, site?: NomSite, z = 0): PointTactique {
  const q: PointTactique = { nom, genre, x, y, z, yaw: atan2(vy - y, vx - x) };
  if (site) q.site = site;
  return q;
}

export const POINTS: readonly PointTactique[] = [
  // Tenues du site A.
  p('A canons', 'tenue', 16.2, 37, 21, 23, 'A'), p('A caisses', 'tenue', 23.6, 30, 21, 23, 'A'), p('A sacs', 'tenue', 17, 39.6, 11, 30, 'A'),
  p('A bache', 'tenue', 27, 31, 33, 22, 'A'), p('A arriere', 'tenue', 22, 41, 26, 24, 'A'), p('A galerie', 'tenue', 34, 44, 34.5, 21, 'A'),
  // Tenues du site B.
  p('B plateau', 'tenue', -35, 66, -22, 56, 'B', 3), p('B bloc', 'tenue', -26, 71, -25.4, 56, 'B'), p('B muret', 'tenue', -19.8, 70.5, -25.4, 56, 'B'),
  p('B pile', 'tenue', -28, 73.5, -34, 56, 'B'), p('B fond', 'tenue', -21, 78.5, -25.4, 56, 'B'),
  // Passages disputés.
  p('porche', 'passage', 0, -53, 0, -30), p('milieu ouest', 'passage', -9, -2, -9, 30), p('milieu est', 'passage', 8, 5, 8, 30),
  p('trouee milieu A', 'passage', 9, 28, 20, 30, 'A'), p('longue', 'passage', 21, -2, 22, 25, 'A'), p('entree galerie A', 'passage', 30, 24, 20, 32, 'A'),
  p('porte sud est', 'passage', 21.4, 53, 10, 52, 'A'), p('porte sud ouest', 'passage', -25.4, 53, -25.4, 40, 'B'),
  p('porte galerie ouest', 'passage', -34, 52, -34.5, 40, 'B'), p('porte dome ouest', 'passage', -29.3, 80, -26, 66, 'B'),
  p('porte dome est', 'passage', 17.8, 80, 20, 60),
  // Couverts de progression.
  p('couvert bloc nord', 'couvert', 0, -38.5, -8, 0), p('couvert echafaudage', 'couvert', -18.5, -14, -22, 10),
  p('couvert longue', 'couvert', 17, -14.5, 22, 5, 'A'), p('couvert milieu', 'couvert', 0, -5.5, 0, 20),
  p('couvert A', 'couvert', 16, 21, 20, 32, 'A'), p('couvert B', 'couvert', -27, 57.5, -27, 69, 'B'),
  p('couvert plateau cour', 'tenue', -22.5, 4, -10, -30, undefined, 3),
  // Postes du tireur.
  p('tireur nord', 'tireur', -8, -46, -8, 40), p('tireur sud', 'tireur', -8, 46, -8, -40),
];
