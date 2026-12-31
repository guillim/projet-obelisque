// Heure commune de ce qui suit un horaire (le train, T1221 ; le funiculaire et le manège de la butte, T1249) : la même chez tous les joueurs.
import { nowMs } from './etat';

// T1221 : une seule heure par image. Chacun lisait la sienne (le dernier pas de simulation, ou Date.now() au moment du tracé) : à 80 km/h, un
// écart de quelques millisecondes séparait la rame, le joueur à bord et la caméra de dizaines de centimètres, jamais les mêmes d'une image à
// l'autre. L'heure du mur sert au départ (le même train pour tous) ; ensuite celle des images, régulière, l'avance.
let ecart = NaN;
/** Secondes, au rythme des images. */
export function heureCommune(): number {
  const e = Date.now() - nowMs; if (!(Math.abs(e - ecart) < 400)) ecart = e;
  return (nowMs + ecart) / 1000;
}
