// T251 : ce qui se dresse entre la caméra et le joueur s'efface en trame (réverbères, candélabres, colonnes rostrales, feux
// tricolores). Un fût à un mètre de la caméra barrait l'écran de haut en bas. Aucune couche transparente : des pixels rejetés,
// comme `matFondu` des personnes. La part effacée est calculée par instance dans le vertex shader, d'après la caméra de l'image et
// la place du joueur : elle est continue dans l'espace, donc dans le temps tant que la caméra et le joueur bougent sans saut ;
// une instance effacée en entier n'est plus tracée du tout. L'ombre cuite, la tache d'ombre et le halo de nuit sont d'autres
// maillages : ils restent. Les collisions ne changent pas.
// Coût : une variante par matériau d'origine (un programme de plus chacun), posée sur le seul niveau proche des familles
// concernées ; une vingtaine d'opérations par sommet, un test par pixel et un rejet quand l'instance s'efface.
// T256 : la même règle pour ce qui avale la caméra. Les corps larges (guérites et leurs statues) sont des boîtes : l'axe de visée
// doit entrer dans la boîte pour qu'elle s'efface, la longer ne suffit pas. Les troncs s'effacent comme les fûts. Le cône est
// élargi plus loin devant la caméra (un fût à 0,9 m de l'axe restait une barre pleine à 30 px du joueur). `effacer` pose la
// règle sur le matériau lui-même quand toute la famille la suit : aucun programme de plus.
import * as THREE from 'three';
import { sansTrame } from './trame';

/** Réglages, en mètres. Le cône va de la caméra au joueur : son rayon vaut `bord` contre la caméra et `bord` + la demi-largeur du
 *  joueur à sa hauteur ; au-delà, l'objet revient sur `rampe` (contre la caméra) à `rampe` + `rampeLoin` (près du joueur). Rien ne
 *  s'efface à moins de `pres` m devant le joueur (ce qui est à côté de lui reste), tout à `fin` m ; ni ce dont le sommet passe
 *  sous la ligne qui va de la caméra aux pieds du joueur (vu d'un ballon), fondu sur `haut` m. Contre la caméra (à moins de
 *  `cam[0]` m, plus rien à `cam[1]`), un fût est une barre sombre de toute la hauteur de l'écran même à côté de la ligne de
 *  visée : le cône y est élargi de `bordCam` et sa rampe de `rampeCam`. Une boîte (T256) s'efface en entier quand l'axe y entre
 *  de `dedans` m, pas du tout quand il passe à `dehors` m de sa face (le joueur qui longe un mur le touche à 0,3 m). */
export const EFFACE = { bord: 0.08, rampe: 0.2, rampeLoin: 0.25, pres: 0.05, fin: 0.9, haut: 0.6, plein: 0.996, cam: [2.5, 5], bordCam: 1, rampeCam: 0.5, dedans: 0.35, dehors: 0.25 };

// Joueur : x, hauteur des pieds, z (repère du rendu) ; w : 1 quand la règle joue. Corps : demi-largeur, demi-longueur.
export const SUJET = { value: new THREE.Vector4(0, 0, 0, 0) }, CORPS = { value: new THREE.Vector2(0.3, 0.3) };

/** À chaque image, après la pose de la caméra : où est le joueur (à pied ou sa voiture), dans le repère du rendu. */
export function viserSujet(x: number, pieds: number, z: number, demiLargeur: number, demiLongueur: number, on = true): void {
  SUJET.value.set(x, pieds, z, on ? 1 : 0); CORPS.value.set(demiLargeur, demiLongueur);
}

const VISE = { sujet: SUJET.value, corps: CORPS.value };
/** Le joueur visé à cette image (T263, decor/devant.ts) : `sujet.w` vaut 1 dès que la règle joue. */
export const sujetVise = (): typeof VISE => VISE;

const lisse = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type P3 = { x: number; y: number; z: number };
/** Jumeau du calcul du vertex shader, pour les tests : part effacée (0 à 1) d'un objet dressé en (x, z), pied à la hauteur `pied`,
 *  de rayon et de hauteur donnés ; `dresse` : 1 debout, 0 couché (feu tricolore renversé). `boite` : demi-côtés d'une boîte selon
 *  ses axes et son angle autour de la verticale (celui de `rotation.y`). */
export function partEffacee(cam: P3, sujet: P3, corps: [number, number], objet: { x: number; z: number; pied?: number; boite?: [number, number, number] }, rayon: number, hauteur: number, dresse = 1): number {
  let ax = sujet.x - cam.x, az = sujet.z - cam.z; const L = Math.max(Math.hypot(ax, az), 0.5); ax /= L; az /= L;
  const px = objet.x - cam.x, pz = objet.z - cam.z, s = px * ax + pz * az, k = Math.max(0, Math.min(1, s / L));
  const w = 1 - lisse(EFFACE.cam[0], EFFACE.cam[1], s), d = Math.abs(px * az - pz * ax), h = (objet.pied ?? 0) + hauteur * Math.abs(dresse);
  // boîte : sa demi-largeur vue le long de l'axe (son appui sur la normale à l'axe), sans l'élargissement fait pour les fûts
  const b = objet.boite, c = b ? Math.cos(b[2]) : 0, sn = b ? Math.sin(b[2]) : 0, q = b ? b[0] * Math.abs(az * c + ax * sn) + b[1] * Math.abs(az * sn - ax * c) : 0;
  const r = rayon + q + (b ? -EFFACE.dedans : EFFACE.bord + corps[0] * k + EFFACE.bordCam * w), rampe = b ? EFFACE.dedans + EFFACE.dehors : EFFACE.rampe + EFFACE.rampeLoin * k + EFFACE.rampeCam * w;
  return (1 - lisse(r, r + rampe, d)) * lisse(corps[1] + EFFACE.pres, corps[1] + EFFACE.fin, L - s)
    * (1 - lisse(h, h + EFFACE.haut, cam.y + (sujet.y - cam.y) * k));
}

const f = (v: number) => v.toFixed(3);
/** Le même calcul, par instance (le pied de l'objet est l'origine de sa matrice d'instance). */
export const EFFACE_VERT = `
#ifdef USE_INSTANCING
	{ vec4 eO = modelMatrix * instanceMatrix[ 3 ];
	vec2 eA = uEffaceS.xz - cameraPosition.xz; float eL = max( length( eA ), 0.5 ); eA /= eL;
	vec2 eP = eO.xz - cameraPosition.xz; float eS = dot( eP, eA ), eK = clamp( eS / eL, 0.0, 1.0 );
	float eW = 1.0 - smoothstep( ${f(EFFACE.cam[0])}, ${f(EFFACE.cam[1])}, eS );
	vec2 eX = instanceMatrix[ 0 ].xz, eZ = instanceMatrix[ 2 ].xz, eN = vec2( eA.y, - eA.x );
	float eB = step( 0.001, uEffaceB.x + uEffaceB.y ), eQ = dot( abs( vec2( dot( eN, eX ) / max( length( eX ), 0.0001 ), dot( eN, eZ ) / max( length( eZ ), 0.0001 ) ) ), uEffaceB );
	float eD = abs( eP.x * eA.y - eP.y * eA.x ), eR = uEffaceO.x + eQ + mix( ${f(EFFACE.bord)} + uEffaceC.x * eK + ${f(EFFACE.bordCam)} * eW, ${f(-EFFACE.dedans)}, eB );
	float eH = eO.y + uEffaceO.y * abs( instanceMatrix[ 1 ].y );
	vEfface = uEffaceS.w * ( 1.0 - smoothstep( eR, eR + mix( ${f(EFFACE.rampe)} + ${f(EFFACE.rampeLoin)} * eK + ${f(EFFACE.rampeCam)} * eW, ${f(EFFACE.dedans + EFFACE.dehors)}, eB ), eD ) )
		* smoothstep( uEffaceC.y + ${f(EFFACE.pres)}, uEffaceC.y + ${f(EFFACE.fin)}, eL - eS )
		* ( 1.0 - smoothstep( eH, eH + ${f(EFFACE.haut)}, mix( cameraPosition.y, uEffaceS.y, eK ) ) );
	if ( vEfface > ${f(EFFACE.plein)} ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }
#else
	vEfface = 0.0;
#endif`;
/** Trame de `matFondu` (personnages/materiaux.ts) : le pixel est rejeté quand son rang dans la trame est sous la part effacée. */
export const EFFACE_FRAG = `
	if ( vEfface > 0.0 ) { float trame = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ); if ( trame < vEfface ) discard; }`;

/** Pose la règle sur le matériau lui-même (toute sa famille la suit : aucun programme de plus). rayon, hauteur : ceux de l'objet
 *  (m) ; `boite` : demi-côtés d'un corps large selon les axes de l'instance (le rayon vaut alors 0). Le maillage est instancié et
 *  présent dès le chargement : son programme passe par le préchauffage. */
export function effacer<T extends THREE.Material>(mat: T, rayon: number, hauteur: number, boite: [number, number] = [0, 0]): T {
  const objet = { value: new THREE.Vector2(rayon, hauteur) }, cote = { value: new THREE.Vector2(boite[0], boite[1]) }, avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    avant.call(mat, sh, r);
    sh.uniforms.uEffaceS = SUJET; sh.uniforms.uEffaceC = CORPS; sh.uniforms.uEffaceO = objet; sh.uniforms.uEffaceB = cote;
    sh.vertexShader = 'uniform vec4 uEffaceS; uniform vec2 uEffaceC; uniform vec2 uEffaceO; uniform vec2 uEffaceB; varying float vEfface;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + EFFACE_VERT);
    sh.fragmentShader = 'varying float vEfface;\n' + sh.fragmentShader.replace('void main() {', 'void main() {' + EFFACE_FRAG);
  };
  mat.customProgramCacheKey = () => cle.call(mat) + '|efface';
  return mat;
}

/** Variante d'un matériau éclairé (Lambert ou standard) dont les instances s'effacent devant le joueur, quand le matériau
 *  d'origine sert aussi à ce qui ne s'efface pas (un programme de plus). */
export function effacable<T extends THREE.Material>(mat: T, rayon: number, hauteur: number, boite?: [number, number]): T {
  const v = mat.clone() as T;
  // le matériau d'origine est relu à la compilation : ce qu'on lui ajoute après coup (neige de Noël) vaut pour la variante. Sauf la
  // trame du décor (devant.ts) : une famille qui s'efface par instance ne la suit pas (T456 : ses trois programmes tramés étaient demandés
  // au chargement et jamais dessinés). `call( v )` : le drapeau de trame est lu sur la variante, qui ne le porte jamais
  v.onBeforeCompile = (sh, r) => mat.onBeforeCompile.call(v, sh, r); v.customProgramCacheKey = () => sansTrame(mat); v.userData.trame = false;
  // le nom du matériau d'origine sert aux zones à le retrouver (decor.md) : la variante n'y répond pas
  v.name = mat.name ? mat.name + '-efface' : '';
  return effacer(v, rayon, hauteur, boite);
}
