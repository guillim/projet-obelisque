// T560 — flou de route : à grande vitesse le sol file dans le sens où avance le véhicule, comme sur une photo prise obturateur ouvert.
// Aucune passe plein écran : le sol et sa peinture lisent leur détail avec une empreinte allongée le long du mouvement, et le filtre
// anisotrope fait la moyenne dans la même lecture. Règles et coût : docs/domaines/lumiere.md.
import { DETAIL_TILE } from './sol-texture';

/** `pose` : durée d'obturateur (s) ; le flou naît à `de` m/s (29 km/h) et vaut toute la pose à `a` m/s (86 km/h) ;
 *  `filets` : relevé du relief restant par mètre flouté, et son plafond. */
export const FLOU = { pose: 1 / 90, de: 8, a: 24, filets: [6, 2.5] };

/** Le chemin parcouru pendant la pose, en tuiles de détail (x, y de la simulation). (0, 0) : le sol se lit exactement comme sans T560. */
export const FLOU_U = { uFlou: { value: { x: 0, y: 0 } } };

let actif = typeof location === 'undefined' || new URLSearchParams(location.search).get('flou') !== '0';
export const flouActif = (): boolean => actif;
export function setFlou(v: boolean): void { actif = v; if (!v) poserFlou(0, 0); }

/** Chemin flouté, en mètres, pour une vitesse au sol en m/s : même direction ; nul sous `FLOU.de`, puis sans marche jusqu'à v × pose. */
export function flouDe(vx: number, vy: number): [number, number] {
  const t = Math.max(0, Math.min(1, (Math.hypot(vx, vy) - FLOU.de) / (FLOU.a - FLOU.de))), k = t * t * (3 - 2 * t) * FLOU.pose;
  return k > 0 ? [vx * k, vy * k] : [0, 0];
}
/** À chaque image : la vitesse au sol du véhicule conduit, (0, 0) à pied. La caméra suit le véhicule sans glisser : c'est aussi, au signe
 *  près, la vitesse du sol à l'écran. Celle de la caméra n'entre jamais ici (elle tourne autour d'un joueur arrêté). */
export function poserFlou(vx: number, vy: number): void {
  const [x, y] = actif ? flouDe(vx, vy) : [0, 0], u = FLOU_U.uFlou.value;
  u.x = x / DETAIL_TILE; u.y = y / DETAIL_TILE;
}

/** `flouPente` allonge une seule des deux dérivées d'écran, la mieux alignée avec le mouvement : l'autre garde sa finesse en travers
 *  (allonger les deux flouterait le sol dans tous les sens). */
export const FLOU_GLSL = `
uniform vec2 uFlou;
void flouPente( inout vec2 a, inout vec2 b ) {
	float ka = dot( a, uFlou ), kb = dot( b, uFlou );
	if ( abs( ka ) > abs( kb ) ) a += ka < 0.0 ? - uFlou : uFlou; else b += kb < 0.0 ? - uFlou : uFlou;
}`;
