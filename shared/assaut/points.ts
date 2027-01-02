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
  p('A double caisse', 'tenue', 16.4, 26, 14, 10, 'A'), p('A muret', 'tenue', 21, 30, 20, 10, 'A'), p('A canon', 'tenue', 12.3, 30, 8, 20, 'A'),
  p('A brèche', 'tenue', 10, 25, 5, 20, 'A'), p('A longue', 'tenue', 24, 24, 20, 0, 'A'), p('A galerie', 'tenue', 29, 22, 29, 0, 'A'),
  // Tenues du site B.
  p('B plateau', 'tenue', -29.5, 55, -29, 44, 'B', 3), p('B caisses', 'tenue', -22, 59, -17, 44, 'B'), p('B muret', 'tenue', -19, 64, -17, 44, 'B'),
  p('B porte', 'tenue', -17.5, 52, -17, 44, 'B'), p('B fond', 'tenue', -25, 66, -28, 44, 'B'),
  // Passages disputés.
  p('porche', 'passage', 0, -38.5, 0, -20), p('atelier', 'passage', -11, -14, -5, -12), p('fenêtre atelier', 'passage', -8.5, -12, 0, -12),
  p('passage dépôt', 'passage', 10.5, -12, 20, -12, 'A'), p('milieu', 'passage', 3, -8, 0, 20), p('brèche', 'passage', 5, 20, 14, 22, 'A'),
  p('longue', 'passage', 19, -9, 22, 20, 'A'), p('galerie est', 'passage', 29, 2, 29, 20, 'A'),
  p('porte sud est', 'passage', 17.2, 39, 14, 20, 'A'), p('porte sud ouest', 'passage', -17.2, 39, -17, 20, 'B'),
  p('porte galerie ouest', 'passage', -28.7, 39, -28.7, 10, 'B'), p('porte dôme ouest', 'passage', -21.2, 67, -22, 55, 'B'),
  p('porte dôme est', 'passage', 19.7, 67, 18, 46),
  // Couverts de progression.
  p('couvert porche', 'couvert', 2.5, -29, 0, 0), p('couvert longue', 'couvert', 21.4, -28, 20, 0, 'A'), p('couvert abords A', 'couvert', 20.5, 2, 18, 22, 'A'),
  p('couvert allée', 'couvert', -22, -7, -20, 20), p('couvert B', 'couvert', -17.5, 47.5, -22, 57, 'B'),
  p('couvert échafaudage', 'tenue', -13.5, 11, 5, -5, undefined, 3),
  // Postes du tireur.
  p('tireur nord', 'tireur', -5, -34, -5, 30), p('tireur sud', 'tireur', -5, 33, -5, -30),
];
