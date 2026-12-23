// Soleil de la scène (T36) : ce que le décor, les voitures, les personnes et les chantiers partagent, sans dépendre de scene.ts.

/** Direction des ombres au sol (soleil d'ouest-sud-ouest, à 30° au-dessus de l'horizon : ombres longues) et allongement
 *  (longueur d'ombre par mètre de hauteur), en coordonnées de la simulation. */
export const SH = { dx: 0.92, dy: 0.39, k: 1.7 };
/** Teinte des disques d'ombre à l'ancienne (pièces, silhouettes de secours) : gris froid, celle de l'ombre unique sur l'asphalte. */
export const OMBRE_RGB = '52,56,66';
/** L'ombre unique (T81) : ce qu'une ombre garde de la lumière du sol au soleil, par canal, en linéaire. Un gris froid à peine
 *  relevé par le ciel, le même pour l'ombre cuite, l'ombre dynamique et les taches (uniforme partagé : la nuit le change).
 *  Le rouge est tenu près du bleu : le pied de la courbe de tons (Neutral) retire à chaque canal une part du plus faible, ce qui
 *  bleuit et fonce les ombres à l'écran (0,15 / 0,17 / 0,22 donnait bleu / rouge = 1,56 à l'écran sur les pavés). */
export const OMBRE_JOUR = [0.27, 0.285, 0.325], OMBRE_NUIT = [0.5, 0.54, 0.62];
export const OMBRE_SOL = { value: [...OMBRE_JOUR] };
/** Bloc GLSL de l'ombre unique pour un matériau éclairé (`Lambert` ou `Physical`), à poser après ses `lights_*_pars_fragment` :
 *  le soleil éclaire comme s'il n'y avait pas d'ombre, et `solReste` reçoit ce qu'il en reste vraiment, le plus petit de
 *  l'ombre dynamique (relue dans la couleur de lumière que Three.js passe à `RE_Direct`) et de `solCuit` (1 = au soleil, que le
 *  matériau baisse avant l'éclairage s'il lit une ombre cuite). Au matériau de ramener ensuite sa couleur vers × `solOmbre`. */
export const ombreUniquePars = (modele: 'Lambert' | 'Physical'): string => `
uniform vec3 solOmbre;
float solCuit = 1.0, solReste = 1.0;
#if NUM_DIR_LIGHTS > 0
void RE_Direct_Sol( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ${modele}Material material, inout ReflectedLight reflectedLight ) {
	IncidentLight l = directLight;
	l.color = directionalLights[ 0 ].color;
	solReste = min( solCuit, directLight.color.g / max( l.color.g, 1e-5 ) );
	RE_Direct_${modele}( l, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Sol
#endif`;
/** Texture du sol dont le canal V porte la couverture d'ombre cuite (remplie par `sols`), et demi-étendue de la place : les
 *  taches d'ombre portée la lisent pour ne pas assombrir une seconde fois le sol déjà à l'ombre. */
export const OMBRE_CUITE: { value: unknown } = { value: null };
/** Ombre dynamique : son centre (elle suit le joueur, portée ±24 m) et si elle est dessinée (le garde-fou de fluidité la coupe).
 *  Qui n'en reçoit pas (voiture ou personne hors du niveau proche, hors de portée, ombre coupée) allonge sa tache d'ombre. */
export const OMBRE_CENTRE = { x: 0, y: 0, on: true };
