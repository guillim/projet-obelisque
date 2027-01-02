// T141 (propriétaire, 23 déc. : « i love version A. please implement it ») — les arbres lointains en images.
// Au-delà d'une cinquantaine de mètres, la couronne pleine (28 triangles et neuf bosses : des « rochers verts » aux arêtes
// droites) laisse la place à une image d'arbre tournée vers la caméra, tirée d'un atlas de quatre arbres cuits hors ligne
// (`tools/arbres/cartes.py`, notre code seul). La découpe est dans l'alpha de l'image (alpha testé, « alpha to coverage »), sur
// un polygone de 24 triangles serré autour d'elle, dessiné après tout l'opaque : du ciel entre les feuilles, au prix de
// fragments tramés que le GPU d'un téléphone ne sait pas éliminer (chiffres dans `docs/domaines/decor.md`).
// Essayée aussi et retirée : la découpe en géométrie (contour de 64 triangles, opaque, sans alpha) ; à la taille du téléphone
// elle se lisait pareil, mais comblait d'un aplat les creux que son contour sautait. Le propriétaire a choisi l'alpha.
// `?feuilles=0` (B171) coupe aussi ces images : rien de ce fichier n'est créé et les couronnes pleines restent.
// Une seule géométrie et un seul draw call pour les quatre arbres : chaque sommet porte ses quatre positions (`aX`, `aY`),
// l'instance choisit la sienne (tirée de sa place, comme sa hauteur de dôme) et se retourne une fois sur deux.
// Lumière : l'image ne contient pas une couleur mais trois réponses (soleil à gauche, soleil à droite, ciel) ; le vertex shader
// les pondère selon le côté d'où vient le soleil pour cette carte et les multiplie par les lumières du feuillage (`LUM`,
// `feuillage.ts`), que la nuit du passage règle déjà. Fragment : une lecture de texture et quatre multiplications.
import { trierInstances } from './fenetre';
import * as THREE from 'three';
import { ATLAS, CADRE, CADRES, ECRANS, ENVELOPPES } from './arbres-loin-data';
import { GLSL_OUVRE, ouvrir, suivreCouronnes } from './ouvre';
import { BAS, CARTE_LOIN, GAIN_LOIN, GIVRE, givreImage, glslClair, HAUT, JOUEUR, LUM, sansFeuilles, VENT_ARBRES, VOUTE } from './feuillage';
import { allure, GLSL_DOME, GLSL_EVASE, GLSL_PORT, poserAllure } from './allure';
import { VENT, ventBloc } from '../saison';
import { SH } from '../soleil';
import { WORLD } from '@shared/world';
import { voileLineaire } from '../pellicule';

/** Liste des cœurs pleins du niveau lointain (m, distance au joueur à la dernière affectation ; `marge` de part et d'autre du
 *  seuil, `pas` : le joueur marche jusqu'à 4 m entre deux affectations). Depuis T233 tout arbre a son image et sa coque, à toute
 *  distance ; le cœur plein ne revient que vu de haut (pente du regard), et un arbre absent de la liste doit y être rétracté en
 *  entier : au sol, au-delà de `coeur` m, la pente est trop faible (`arbres-loin.test.ts`). Un arbre du niveau proche garde
 *  toujours le sien, rétracté par le même shader. `altitude` : caméra au-dessus de 9,5 m
 *  (ballon ; 7,5 m pour redescendre), le shader fait revenir les cœurs arbre par arbre selon la pente du regard : ils sont listés
 *  jusqu'à `ballon` m, et pas plus loin (B354) : de la caméra du ballon (13,9 m au plus), le cœur d'un arbre à plus de 67 m reste
 *  rétracté en entier, il serait dessiné pour rien. `tres` : au-dessus de 14,2 m (12 m pour redescendre), tous sont listés. */
export const LISTES = { sol: [4, 4.5], coeur: 42, ballon: 74, marge: 2, pas: 4, altitude: [7.5, 9.5], tres: [12, 14.2] } as const;
/** Hauteur de la caméra : 0 au sol, 1 au ballon, 2 au-dessus, avec un écart entre monter et redescendre. */
export type Niveau = 0 | 1 | 2;
export const niveau = (y: number, avant: Niveau): Niveau =>
  y > LISTES.tres[1] || avant === 2 && y >= LISTES.tres[0] ? 2 : y > LISTES.altitude[1] || avant > 0 && y >= LISTES.altitude[0] ? 1 : 0;
export interface Listes { coeur: boolean }
/** T233 — caméra au ras du sol (sous 4,5 m ; 4 m pour y revenir) : plus basse que le centre de la plus petite couronne, donc
 *  aucune pente ne fait revenir un cœur plein ; aucun n'est listé (ni cœur, ni cartes de feuilles : deux appels de moins). */
export const auSol = (y: number, avant: boolean): boolean => y < LISTES.sol[0] || avant && y <= LISTES.sol[1];
export function listes(dd: number, avant: Listes, niv: Niveau): Listes {
  const loin = niv === 2 ? Infinity : niv ? LISTES.ballon : LISTES.coeur;
  return { coeur: dd < loin - LISTES.marge ? true : dd > loin + LISTES.marge ? false : avant.coeur };
}
/** Taille de la carte (0 à 1) et part rétractée du cœur (0 à 1) pour une pente du regard `e`
 *  (hauteur de la caméra au-dessus du centre de la couronne, sur la distance) : ce que calculent les deux shaders. */
export function fondus(e = 0): { carte: number; retrait: number } {
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return { carte: 1 - s(CARTE_LOIN.penteCarte[0], CARTE_LOIN.penteCarte[1], e), retrait: 1 - s(CARTE_LOIN.penteCoeur[0], CARTE_LOIN.penteCoeur[1], e) };
}

/** Éventail autour du centre de l'image : un sommet central puis le polygone, les quatre arbres dans `aX` et `aY`.
 *  `pointe` (coque, T233) : part de l'avancée du sommet central vers la caméra, dans `position.z`. */
export function eventail(polys: readonly (readonly number[])[], pointe = 0): THREE.BufferGeometry {
  const n = polys[0].length / 2, pos = new Float32Array((n + 1) * 3), aX = new Float32Array((n + 1) * 4), aY = new Float32Array((n + 1) * 4), idx: number[] = [];
  for (let k = 0; k <= n; k++) {
    for (let v = 0; v < 4; v++) { aX[k * 4 + v] = k ? polys[v][(k - 1) * 2] : 0; aY[k * 4 + v] = k ? polys[v][(k - 1) * 2 + 1] : CADRE.cy; }
    pos.set([aX[k * 4], aY[k * 4], k ? 0 : pointe], k * 3); if (k) idx.push(0, k, k % n + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((n + 1) * 2), 2));
  g.setAttribute('aX', new THREE.BufferAttribute(aX, 4)); g.setAttribute('aY', new THREE.BufferAttribute(aY, 4)); g.setIndex(idx); return g;
}

/** T233 — la coque : l'écran opaque de T212 (`ECRANS`, un polygone inscrit dans la découpe de chaque image) n'est plus un plan
 *  derrière l'image mais un cône très ouvert devant elle, pointe vers la caméra, qui porte la même image (mêmes coordonnées,
 *  mêmes lumières ; là où l'image est trouée, du feuillage à l'ombre). De face on voit l'image, exactement ; de près et par en
 *  dessous l'arbre a un devant et un dessous ; et tout l'intérieur de l'image, derrière la coque, est rejeté par le test de
 *  profondeur : seul le pourtour de feuilles paie l'alpha. `bombe` : avancée de la pointe devant le bord (m, × l'échelle de
 *  l'arbre) ; `serre` : le polygone suit la découpe à `tools/arbres/ecrans.py` MARGE près, de près ; au loin (entre les deux
 *  distances au joueur), où l'image réduite perd ses feuilles de bord, il rentre vers le centre de cette part de son rayon. */
export const COQUE = { bombe: 2.4, serre: { part: 0.06, de: 24, a: 50 } } as const;

/** Voile des images des massifs lointains : celui de la ville lointaine (`lointain.ts`), plus fort que le brouillard de la
 *  scène au-delà de `debut` m. Calculé par sommet ; nul pour les arbres de la place, dont le brouillard ne change pas. */
export const BRUME_LOIN = { debut: 110, longueur: 950 } as const;
const BROUILLARD_CARTE = `#ifdef USE_FOG
	float fogFactor = ${voileLineaire('max( airVoile(), vBrume )')};
	gl_FragColor.rgb = mix( gl_FragColor.rgb, airCouleur(), fogFactor );
#endif`;
/** T212 — écran opaque de chaque image (`ECRANS`, dans la découpe ; en coque depuis T233) : recul de son bord derrière
 *  l'axe de l'arbre (m ; l'image est à `RECUL_CARTE`, juste derrière lui), et ce qu'il garde de la lumière du ciel et du sol là où l'image est
 *  trouée (du feuillage à l'ombre, vu entre les feuilles). */
export const ECRAN = { recul: 0.3, ombre: 0.42, jour: 0.26 } as const;
const RECUL_CARTE = 0.4;
/** T506 — le départ de tronc peint au bas de l'image (sous `sous`, m du modèle), que le vrai bois recouvre : près du joueur il est coupé. Un tronc entre la caméra
 *  et le joueur s'efface (`efface.ts`), pas ce bout-là : il restait en l'air, un bloc noir coupé droit. Entre `de` et `a` m, il revient sans saut. */
export const MOIGNON = { sous: 4.3, de: 14, a: 22 } as const;
/** T392 — dessous sombre et cime claire de chaque couronne, le jour (m) : la cime d'un arbre se détache sur le bas de celui de derrière. */
export const RELIEF = { bas: 0.42, haut: 1.24, de: 5, a: 11, /** part gardée près du joueur, qui n'en voit que le dessous */ pres: 0.4 } as const;
/** T233 — part de la lumière des lampadaires (`LUM.lampes`, la nuit) que prend une image : les arbres proches, qui la recevaient
 *  sur leur couronne pleine (T88), sont des images. Réglée à l'œil sur une vue de nuit, pas mesurée. */
const LAMPES_IMAGE = 0.5;
/** Largeur d'une image, au moins cette part de sa hauteur : une couronne taillée autour d'un lampadaire (jusqu'à 45 % de sa
 *  largeur, `arbres.ts`) donnait une image écrasée, aux feuilles étirées en hauteur ; à plat derrière l'axe, l'image n'avale pas la lanterne. */
export const ETROIT = 0.8;
/** Cadre de chaque image de l'atlas, serré sur sa découpe (T392 ; sur son enveloppe avant, un huitième de surface tramée en plus) :
 *  le carré des images des massifs lointains. */
export const CADRES_MASSIF: number[][] = CADRES.map(([x0, y0, x1, y1]) => [x0, y0, x1, y0, x1, y1, x0, y1]);
/** Matrice d'une image de massif : place, échelles, et le drapeau « lointain » dans un élément de la dernière ligne que
 *  rien d'autre ne lit (la matrice du maillage est l'identité ; le shader ne prend que les colonnes de place et d'échelle). */
export const MASSIF_DRAPEAU = 3;
export function matriceMassif(m: THREE.Matrix4, x: number, y: number, hs: number, hx: number): THREE.Matrix4 {
  m.makeScale(hx, hs, hx).setPosition(x, 0, -y); m.elements[MASSIF_DRAPEAU] = 1; return m;
}

/** Nombres par image dans la liste des massifs (`lointain.ts`) : x, y (simulation), échelle verticale, échelle horizontale, ton. */
export const CARTE_N = 5;
/** Hauteur et largeur (m) qu'aucune image de massif ne dépasse à l'échelle 1. */
const CIME_MASSIF = 16;
/** T392 : part de la largeur donnée par la liste (les images neuves emplissent mieux leur cadre ; moins de surface tramée). */
const ETROIT_MASSIF = 0.82;
let materiau: THREE.Material | null = null;
/** T210 : les images des massifs lointains (`liste`, `CARTE_N` nombres par arbre), fixes, dans un second maillage du matériau
 *  des images de T141 (même programme) : un carré de quatre triangles par arbre au lieu de l'éventail de 24 (à plus de 60 m, la
 *  découpe serrée ne rapporte plus rien). Pièce du décor appelée après `buildLointain`, qui remplit la liste ; rien sous
 *  `?feuilles=0` (liste vide, pas de matériau). */
export function cartesMassifs(scene: THREE.Scene, liste: readonly number[]): THREE.InstancedMesh | null {
  if (!materiau || !liste.length) return null;
  const nm = liste.length / CARTE_N, wm = new THREE.InstancedMesh(eventail(CADRES_MASSIF), materiau, nm), mm = new THREE.Matrix4(), c = new THREE.Color();
  for (let k = 0; k < nm; k++) { const [x, y, hs, hx, t] = liste.slice(k * CARTE_N, (k + 1) * CARTE_N); matriceMassif(mm, x, y, hs, hx); c.setScalar(t);
    // T392 : son allure, comme les arbres de la place (pas la verdure du mur, des images d'arbres au tiers de leur taille)
    if (hs > 0.5) { const a = allure(x, y); poserAllure(matriceMassif(mm, x, y, hs, hx * a.large * ETROIT_MASSIF), a); c.setRGB(a.ton[0] * t, a.ton[1] * t, a.ton[2] * t); }
    wm.setMatrixAt(k, mm); wm.setColorAt(k, c); }
  wm.frustumCulled = false; wm.name = 't210-massifs'; wm.renderOrder = 1; scene.add(wm); return wm;
}

/** T192 : les images des massifs du jardin des Tuileries, dans leur maillage : la zone du jardin le cache (`remplace`). */
export function massifsJardin(scene: THREE.Scene, liste: readonly number[], garde = 0): THREE.InstancedMesh | null {
  const wm = cartesMassifs(scene, liste);
  // T283 : les `garde` premières images (terrasses) restent quand la zone remplace ce maillage (zones/zones.ts)
  if (wm) { wm.name = 'tuileries-massifs'; wm.userData.garde = garde; }
  return wm;
}
/** Images d'arbres dans leur propre maillage, que des lieux remplacent. Écartées par le champ ;
 *  leurs bornes sont posées ici : le drapeau `MASSIF_DRAPEAU` de leurs matrices fausserait celles que Three.js calcule. */
function massifsBornes(scene: THREE.Scene, liste: readonly number[]): THREE.InstancedMesh | null {
  const wm = cartesMassifs(scene, liste); if (!wm) return null;
  wm.boundingBox = bornesMassifs(liste); wm.boundingSphere = wm.boundingBox.getBoundingSphere(new THREE.Sphere());
  wm.frustumCulled = true; return wm;
}
/** T490, T618 : ceux de l'avenue des Champs-Élysées, le bas (lieu `champs`) puis le haut (lieu `rondpoint`). Un seul maillage dessiné, `ouest-massifs` (plafond
 *  de t390), et un témoin nommé par lieu, sans dessin, que zones.ts cache et montre (`remplace`). Les copies montrées sont en tête du maillage : celles du haut
 *  n'y sont recopiées que lorsqu'il reste seul, rien n'est écrit tant qu'aucun témoin ne change. */
export function massifsOuest(scene: THREE.Scene, bas: readonly number[], haut: readonly number[]): void {
  const wm = massifsBornes(scene, [...bas, ...haut]); if (!wm) return;
  const tb = new THREE.Object3D(), th = new THREE.Object3D(), nb = bas.length / CARTE_N, nh = haut.length / CARTE_N, M = wm.instanceMatrix, C = wm.instanceColor!, m0 = M.array.slice(), c0 = C.array.slice(), prev = scene.onBeforeRender;
  wm.name = 'ouest-massifs'; tb.name = 'champs-massifs'; th.name = 'rondpoint-massifs'; scene.add(tb, th);
  let etat = 3;
  scene.onBeforeRender = (...a) => { prev.apply(scene, a);
    const e = +tb.visible | +th.visible << 1; if (e === etat) return;
    if (e === 2) { M.array.set(m0.subarray(nb * 16), 0); C.array.set(c0.subarray(nb * 3), 0); } else if (etat === 2) { M.array.set(m0); C.array.set(c0); }
    if (e === 2 || etat === 2) M.needsUpdate = C.needsUpdate = true;
    etat = e; wm.count = e === 3 ? nb + nh : e === 2 ? nh : e === 1 ? nb : 0; };
}
/** T495 : ceux de la fin du jardin et du Carrousel, que les lieux de l'est remplacent. */
export function massifsLouvre(scene: THREE.Scene, liste: readonly number[]): void { const wm = massifsBornes(scene, liste); if (wm) wm.name = 'louvre-massifs'; }
/** Boîte (repère de rendu) où tiennent toutes les images d'une liste, tournées comme on veut autour de leur axe. */
export function bornesMassifs(liste: readonly number[]): THREE.Box3 {
  const b = new THREE.Box3(), p = new THREE.Vector3();
  for (let k = 0; k < liste.length; k += CARTE_N) { const l = liste[k + 3] * CIME_MASSIF / 2; for (const s of [-1, 1]) b.expandByPoint(p.set(liste[k] + s * l, s < 0 ? 0 : liste[k + 2] * CIME_MASSIF, s * l - liste[k + 1])); }
  return b;
}

export interface ArbresLoin {
  /** Vrai quand la caméra a changé d'étage (sol ou ballon) : les listes sont à refaire sans attendre 4 m de marche. */
  perime(): boolean;
  /** T250 : vrai tant que la caméra est dans sa bande du sol (`auSol`), telle que les listes l'ont lue. */
  auSol(): boolean;
  debut(): void;
  /** Range l'arbre `i` (distance `dd` au joueur) ; rend vrai s'il faut lister sa couronne pleine (cœur, et cartes de feuilles de près). */
  arbre(i: number, dd: number, proche: boolean, m: THREE.Matrix4, ton: THREE.Color): boolean;
  fin(): void;
}

/** Crée les cartes des `n` arbres (rend `null` sous `?feuilles=0`, sans rien créer). `temoin` : un maillage dessiné à chaque
 *  image (le bois lointain), par lequel on lit la hauteur de la caméra. */
export function arbresLoin(scene: THREE.Scene, temoin: THREE.Object3D, n: number): ArbresLoin | null {
  if (sansFeuilles()) return null;
  const f = (v: number) => v.toFixed(4), k = Math.hypot(SH.dx * SH.k, SH.dy * SH.k);
  // l'atlas est dans la page : décodé en quelques millisecondes, bien avant le préchauffage, qui l'envoie au GPU
  const im = document.createElement('img'), map = new THREE.Texture(im); im.onload = () => { map.needsUpdate = true; }; im.src = ATLAS;
  // T212 : entre deux niveaux de réduction et un demi-niveau plus net (à 32 m le niveau le plus proche était le deuxième, agrandi : flou)
  map.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true });
  // T212, T233 : l'écran en coque, même vertex shader (place, vent, lumière) et même image, opaque, dessiné avec l'opaque
  const matEcran = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
  // Monde de Noël (`#ifdef NEIGE`, neige.ts), T231 : le givre des couronnes pleines (`GIVRE`, feuillage.ts). Un seul blanc à toute
  // distance (pas d'assombrissement près du joueur), plus blanc vers le haut ; le ton propre de l'arbre (un sur six bleuté ou
  // jaune) presque effacé, comme sous le givre des couronnes pleines ; contre-jour de la couleur du givre ; écran éclairci.
  // (Pas de commentaire dans le GLSL : il part dans la page.)
  const shader = (sh: THREE.WebGLProgramParametersWithUniforms) => {
    sh.uniforms.uVent = VENT; sh.uniforms.uJoueur = JOUEUR; sh.uniforms.uLS = LUM.soleil; sh.uniforms.uLC = LUM.ciel; sh.uniforms.uLG = LUM.sol; sh.uniforms.uLL = LUM.lampes; sh.uniforms.uGainLoin = GAIN_LOIN; ouvrir(sh.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uVent; uniform vec2 uJoueur; uniform vec3 uLS; uniform vec3 uLC; uniform vec3 uLG; uniform vec3 uLL; uniform float uGainLoin; attribute vec4 aX; attribute vec4 aY;
varying vec3 vCG; varying vec3 vCD; varying vec3 vCC; varying vec3 vCB; varying float vBrume;${GLSL_OUVRE}`).replace('#include <project_vertex>', `
	mat4 hm = modelMatrix * instanceMatrix; vec2 hj = instanceMatrix[3].xz;
	float hs = length( instanceMatrix[1].xyz ), hx = 0.5 * ( length( instanceMatrix[0].xyz ) + length( instanceMatrix[2].xyz ) ), hdj = distance( hj, uJoueur );
	// propres à chaque arbre, tirés de sa place : hauteur du dôme (la même que celle de sa couronne pleine), image, sens
	${GLSL_DOME}
	${GLSL_PORT}
	vec4 hsel = vec4( equal( vec4( hq ), vec4( 0.0, 1.0, 2.0, 3.0 ) ) );
	vec2 hp = vec2( dot( aX, hsel ), dot( aY, hsel ) );
	#ifdef OMBRE
	  hp = mix( hp, vec2( 0.0, ${f(CADRE.cy)} ), ${f(COQUE.serre.part)} * smoothstep( ${f(COQUE.serre.de)}, ${f(COQUE.serre.a)}, hdj ) );
	#else
	  hp.y = max( hp.y, mix( ${f(MOIGNON.sous)}, 0.0, max( instanceMatrix[0].w, smoothstep( ${f(MOIGNON.de)}, ${f(MOIGNON.a)}, hdj ) ) ) );
	#endif
	#ifdef USE_MAP
	  vMapUv = ( vec2( mod( hq, 2.0 ), floor( hq * 0.5 ) ) + ( hp - vec2( ${f(CADRE.x0)}, ${f(CADRE.y0)} ) ) / ${f(CADRE.cote)} ) * 0.5;
	#endif
	${GLSL_EVASE}
	// la carte : dans le plan vertical qui passe par l'axe de l'arbre, face à la caméra, reculée de 40 cm (un lampadaire planté
	// au ras de la couronne reste devant) ; son écran opaque, 50 cm derrière elle
	vec3 hc = ( hm * vec4( 0.0, ${f(CARTE_LOIN.centre)}, 0.0, 1.0 ) ).xyz, hv = cameraPosition - hc;
	float hd = max( length( hv.xz ), 1.0 ), he = hv.y / hd;
	vec3 hF = vec3( hv.x, 0.0, hv.z ) / hd, hR = vec3( hF.z, 0.0, -hF.x );
	float hk = 1.0 - smoothstep( ${f(CARTE_LOIN.penteCarte[0])}, ${f(CARTE_LOIN.penteCarte[1])}, he );
	// T250 : caméra au sol sous la voûte de l'arbre (qui la cache), l'image et sa coque rentrent dans leur centre : elles n'y
	// seraient qu'un plan qui pivote au-dessus de la tête. Seuils à l'échelle de l'arbre, en deçà du bord de la voûte.
	// T210 : image d'un massif lointain (drapeau dans la matrice) : toujours entière, et voilée comme la ville lointaine
	hk *= mix( 1.0, smoothstep( ${f(VOUTE.image[0])}, ${f(VOUTE.image[1])}, hd / hx ), 1.0 - smoothstep( ${f(VOUTE.hauteur[0])}, ${f(VOUTE.hauteur[1])}, cameraPosition.y ) );
	float hlo = instanceMatrix[0].w; hk = max( hk, hlo );
	vec3 hw = hm[3].xyz + vec3( 0.0, ( ${f(BAS)} + ( hp.y - ${f(BAS)} ) * hh ) * hs, 0.0 ) + hR * ( hp.x * hmi * mix( max( hx, ETROIT * hs * min( hh, 1.0 ) ), hx, hlo ) * LARGEUR );
	hw = mix( hc, hw, hk ) + hF * ( position.z * ${f(COQUE.bombe)} * min( hx, hs ) * hk - RECUL );
	// B874 : entre la caméra et le joueur, la couronne rentre dans sa cime (ouvre.ts), image d'un massif comprise
	hw = hOuvre( hw, hm, vec2( hx, hs ) );
	vec4 mvPosition = viewMatrix * vec4( hw, 1.0 ); mvPosition.xyz += PENTE_VUE( hw.xz ); gl_Position = projectionMatrix * mvPosition;
	vBrume = hlo * ( 1.0 - exp( - max( 0.0, - mvPosition.z - ${f(BRUME_LOIN.debut)} ) / ${f(BRUME_LOIN.longueur)} ) );
	// d'où vient le soleil pour cette carte : de sa droite, de sa gauche, de face (dans le dos de la caméra) ou à contre-jour
	vec2 hso = vec2( ${f(-SH.dx * SH.k / k)}, ${f(SH.dy * SH.k / k)} );
	float hsr = dot( hso, hR.xz ) * hmi, hsf = dot( hso, hF.xz ), hwf = max( hsf, 0.0 );
	vec3 hal = vec3( ALBEDO ), hct = vec3( 0.25, 0.36, 0.07 );
	// T212 : près du joueur l'image a le ton des couronnes pleines, au loin celui de T141 (les massifs : toujours)
	float hcl = ( 1.0 + max( hlo, ${glslClair('hdj')} ) * uGainLoin ) / ( 1.0 + uGainLoin );
	#ifdef NEIGE
	hal = vec3( GIVRE_IMAGE ) * mix( ${f(GIVRE.image.bas)}, 1.0, smoothstep( ${f(BAS)}, ${f(HAUT)}, hp.y ) ); hct = hal * ${f(GIVRE.image.contre)}; hcl = 1.0;
	vColor.rgb = mix( vColor.rgb, vec3( 1.0 ), ${f(GIVRE.image.ton)} );
	#endif
	hal *= hcl;
	#ifndef NEIGE
	hal *= mix( 1.0, mix( ${f(RELIEF.bas)}, ${f(RELIEF.haut)}, smoothstep( ${f(RELIEF.de)}, ${f(RELIEF.a)}, hp.y ) ), uGainLoin * ${f(1 / GAIN_LOIN.value)} * mix( ${f(RELIEF.pres)}, 1.0, max( hlo, ${glslClair('hdj')} ) ) );
	#endif
	vCG = uLS * hal * ( 0.85 * max( -hsr, 0.0 ) + 0.07 * hwf ); vCD = uLS * hal * ( 0.85 * max( hsr, 0.0 ) + 0.07 * hwf );
	// T233 : la lumière chaude des lampadaires de la place (la nuit ; nulle le jour), comme sur les couronnes pleines de T88 : le
	// bas des premiers rangs, quand l'image regarde vers la place (pas les images lointaines ni la verdure du mur : hlo)
	vec3 hla = uLL * ( ( 1.0 - hlo ) * ${f(LAMPES_IMAGE)} * exp( - max( 0.0, max( abs( hj.x ) - ${f(WORLD.halfW)}, abs( hj.y ) - ${f(WORLD.halfH)} ) ) / 9.0 ) * ( 0.25 + 0.75 * max( 0.0, dot( hF.xz, - normalize( hj + 1e-4 ) ) ) ) * ( 1.0 - 0.8 * clamp( ( hp.y - ${f(BAS)} ) / ${f(HAUT - BAS)}, 0.0, 1.0 ) ) );
	vCC = hal * ( uLC * CIEL + uLG * 0.5 + uLS * ( 0.09 * hwf ) + hla ); vCB = uLS * hct * ( CONTRE * hcl * max( -hsf, 0.0 ) );
` + ventBloc(BAS + 0.1, 7, VENT_ARBRES.houle, 0.03, 0.06, VENT_ARBRES.vite, 0));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCG; varying vec3 vCD; varying vec3 vCC; varying vec3 vCB; varying float vBrume;
#ifdef NEIGE
#define OMBRE_ECRAN ${f(ECRAN.ombre * GIVRE.image.ecran)}
#else
uniform float uGainLoin;
#define OMBRE_ECRAN mix( ${f(ECRAN.ombre)}, ${f(ECRAN.jour)}, uGainLoin * ${f(1 / GAIN_LOIN.value)} )
#endif`).replace('#include <fog_fragment>', BROUILLARD_CARTE).replace('#include <map_fragment>', `
	#ifdef USE_MAP
	  vec4 hT = texture2D( map, vMapUv, NETTETE ); vec3 hL = hT.rgb * hT.rgb;
	  diffuseColor = vec4( hL.r * vCG + hL.g * vCD + hL.b * ( vCC + hL.b * vCB ), hT.a );
	  #ifdef OMBRE
	    diffuseColor = vec4( mix( vCC * OMBRE, diffuseColor.rgb, hT.a ), 1.0 );
	  #endif
	#endif`);
  };
  mat.onBeforeCompile = matEcran.onBeforeCompile = shader;
  // albédo des feuilles (linéaire), part du ciel et du contre-jour : le ton des planches montrées au propriétaire le 23 déc. ;
  // largeur : les couronnes voisines se recouvrent pour faire une seule voûte, comme les cœurs pleins
  mat.defines = { ALBEDO: '0.34, 0.50, 0.10', CIEL: '1.45', CONTRE: '1.15', LARGEUR: '1.17', GIVRE_IMAGE: givreImage().map(f).join(', '), RECUL: f(RECUL_CARTE), NETTETE: '-0.5', ETROIT: f(ETROIT) };
  matEcran.defines = { ...mat.defines, RECUL: f(ECRAN.recul), OMBRE: 'OMBRE_ECRAN' };
  mat.customProgramCacheKey = () => 't141-cartes'; matEcran.customProgramCacheKey = () => 't212-ecrans';
  mat.userData.eclaire = mat.userData.givre = matEcran.userData.eclaire = matEcran.userData.givre = true;
  mat.userData.devant = matEcran.userData.devant = false; suivreCouronnes(mat);   // B874 : la couronne s'ouvre d'elle-même (ouvre.ts), pas en trame (devant.ts)
  const w = new THREE.InstancedMesh(eventail(ENVELOPPES), mat, n);
  w.setColorAt(0, new THREE.Color()); w.frustumCulled = false; w.name = 't141-cartes'; w.renderOrder = 1; w.count = 0; scene.add(w);
  // les écrans : mêmes arbres que les images, dans le même ordre (mêmes tampons d'instances)
  const we = new THREE.InstancedMesh(eventail(ECRANS, 1), matEcran, n);
  we.instanceMatrix = w.instanceMatrix; we.instanceColor = w.instanceColor; we.frustumCulled = false; we.name = 't212-ecrans'; we.count = 0; scene.add(we);
  // T432 : images et écrans hors de l'image ne partent pas. La boule vaut pour le plus grand houppier (dôme 1,5, évasé, penché, reculé, au vent)
  trierInstances(w, { boule: [0, CARTE_LOIN.centre, 0, 10], amis: [we], large: 6 });
  materiau = mat;
  const etat: Listes[] = Array.from({ length: n }, () => ({ coeur: true }));
  let nb = 0, niv: Niveau = 0, vu: Niveau = 0, bas = true, vuBas = true;
  temoin.onBeforeRender = (_r, _s, cam) => { niv = niveau(cam.position.y, niv); bas = auSol(cam.position.y, bas); };
  return {
    perime: () => niv !== vu || bas !== vuBas,
    auSol: () => vuBas,
    debut: () => { nb = 0; vu = niv; vuBas = bas; },
    arbre: (i, dd, proche, m, ton) => {
      const e = etat[i] = listes(dd, etat[i], vu);
      w.setMatrixAt(nb, m); w.setColorAt(nb++, ton);
      return !vuBas && (proche || e.coeur);
    },
    fin: () => { w.count = we.count = nb; w.instanceMatrix.needsUpdate = true; w.instanceColor!.needsUpdate = true; },
  };
}
