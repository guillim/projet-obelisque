// T393 (B629) : la lumière que reçoivent les personnes, la nuit du festival. L'hémisphère de la nuit (decor/nuit.ts) porte par en dessous
// une forte lumière saumon, posée en décembre pour détacher les façades et les voitures du sol bleu : tout ce qui est debout en recevait la
// moitié, de tous les côtés à la fois. Une personne y prenait 14 fois plus de rouge que l'ambiance du sol sous ses pieds, sans côté sombre :
// peau orange, couleurs vives de jour, silhouettes collées sur le décor. La pierre avait déjà sa correction (T254) ; voici celle des gens.
// L'ambiance de tous les corps (complets, foule à tous ses niveaux, silhouettes, objets portés) se lit donc ici : le jour, la copie
// exacte de l'hémisphère de la scène ; à Noël la même, avec ce que la neige et la glace renvoient (T398) ; la nuit, un ciel froid et un faible renvoi du sol. La lumière vient alors des côtés : la lune, les
// réverbères (lampes.ts), et trois sources du festival, sommées une fois par sommet sous la condition qui saute déjà la carte des lampes.
import * as THREE from 'three';

/** Ambiance de nuit d'une personne (linéaire, unités des lumières de la scène) : du ciel, du sol. */
export const GENS_NUIT = { ciel: [0.36, 0.41, 0.82], sol: [0.38, 0.24, 0.35] } as const;
/** Sources du festival : place (repère du jeu, hauteur en z), teinte linéaire, force à leur pied, distance (m) où il en reste la moitié.
 *  L'écran du concert, le cube arc-en-ciel et le char sonore. */
export const FETE = [
  { x: 71, y: -77, z: 4.5, teinte: [1, 0.55, 0.52], force: 5.5, mi: 13 },
  { x: 40.5, y: -46.5, z: 4, teinte: [0.4, 0.82, 1], force: 5, mi: 9 },
  { x: 40, y: -30, z: 3, teinte: [1, 0.22, 0.85], force: 4, mi: 8 },
] as const;
export const GENS_U = { uGensCiel: { value: new THREE.Color() }, uGensSol: { value: new THREE.Color() } };
/** T398 : à Noël, la place entière est blanche et renvoie la lumière sur les visages ; l'hémisphère de la scène, réglée pour que la neige ne
 *  brûle pas, laissait un visage noir devant une glace claire. Gains sur ce que les personnes reçoivent du ciel et du sol. */
export const GENS_NEIGE = { ciel: 1.25, sol: 1.7 } as const;
/** À chaque image : `ciel` et `sol`, l'hémisphère de la scène (couleur × force) ; `nuit` : la nuit du festival ; `neige` : Noël. */
/** Dans la grande tente (jeu/tente.ts) : la lumière dorée d'une fin d'après-midi, du ciel (la toile) et du sol (les tapis). */
export const GENS_TENTE = { on: false, ciel: [1.05, 0.78, 0.45], sol: [0.6, 0.42, 0.24] };
export function suivreGens(ciel: THREE.Color, sol: THREE.Color, nuit: boolean, neige = false): void {
  if (GENS_TENTE.on) { GENS_U.uGensCiel.value.fromArray(GENS_TENTE.ciel); GENS_U.uGensSol.value.fromArray(GENS_TENTE.sol); return; }
  if (nuit) { GENS_U.uGensCiel.value.setRGB(GENS_NUIT.ciel[0], GENS_NUIT.ciel[1], GENS_NUIT.ciel[2]); GENS_U.uGensSol.value.setRGB(GENS_NUIT.sol[0], GENS_NUIT.sol[1], GENS_NUIT.sol[2]); }
  else { GENS_U.uGensCiel.value.copy(ciel); GENS_U.uGensSol.value.copy(sol); if (neige) { GENS_U.uGensCiel.value.multiplyScalar(GENS_NEIGE.ciel); GENS_U.uGensSol.value.multiplyScalar(GENS_NEIGE.sol); } }
}
/** Contre-jour : part de lumière d'une source prise en liseré par un bord du corps, quand la source est derrière lui pour la caméra. */
const LISERE = 3;
// p, n : point et normale du sommet dans le monde du rendu. La face tournée vers la source en prend la lumière, le dos rien ; le bord
// vu en rase, devant la source, un liseré de sa couleur (le public devant l'écran du concert).
const v3 = (c: readonly number[]) => `vec3( ${c.map(x => x.toFixed(3)).join(', ')} )`;
export const FETE_GLSL = `vec3 feteRecue( vec3 p, vec3 n ) { vec3 e = vec3( 0.0 ), v = normalize( cameraPosition - p ), d; float r2, bord = 1.0 - abs( dot( n, v ) ); bord *= bord * ${LISERE.toFixed(1)};
${FETE.map(s => `	d = ${v3([s.x, s.z, -s.y])} - p; r2 = dot( d, d ); d *= inversesqrt( r2 + 0.01 ); e += ${v3(s.teinte.map(t => t * s.force))} * ( ( max( dot( n, d ) + 0.1, 0.0 ) + bord * max( - dot( v, d ), 0.0 ) ) / ( 1.0 + r2 * ${(1 / s.mi ** 2).toFixed(5)} ) );\n`).join('')}	return e; }
`;
