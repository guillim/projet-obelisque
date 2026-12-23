// T141 (essai, propriétaire, 23 déc. : « yes, test the new distant trees and show me images ») — les arbres lointains en images.
// Au-delà d'une cinquantaine de mètres, la couronne pleine (28 triangles et neuf bosses : des « rochers verts » aux arêtes
// droites) laisse la place à une image d'arbre tournée vers la caméra, tirée d'un atlas de quatre marronniers cuits hors ligne
// (`tools/arbres/cartes.py`, notre code seul). Deux façons, derrière l'adresse, pour les comparer sur le téléphone :
//   ?arbres=a  la découpe est dans l'alpha de l'image (alpha testé, « alpha to coverage »), sur un polygone à 12 côtés serré
//              autour d'elle : du ciel entre les feuilles, mais des fragments tramés que le GPU d'un téléphone ne sait pas éliminer ;
//   ?arbres=b  la découpe est la géométrie elle-même (contour feuillu de 64 sommets, 64 triangles en éventail), opaque, sans
//              aucun alpha : pas de trous dans le feuillage, mais le coût d'un triangle ordinaire.
// Sans le paramètre, rien de ce fichier n'est créé : les arbres d'aujourd'hui.
// Une seule géométrie et un seul draw call pour les quatre arbres : chaque sommet porte ses quatre positions (`aX`, `aY`),
// l'instance choisit la sienne (tirée de sa place, comme sa hauteur de dôme) et se retourne une fois sur deux.
// Lumière : l'image ne contient pas une couleur mais trois réponses (soleil à gauche, soleil à droite, ciel) ; le vertex shader
// les pondère selon le côté d'où vient le soleil pour cette carte et les multiplie par les lumières du feuillage (`LUM`,
// `feuillage.ts`), que la nuit du passage règle déjà. Fragment : une lecture de texture et quatre multiplications.
import * as THREE from 'three';
import { ATLAS, CADRE, CONTOURS, ENVELOPPES } from './arbres-loin-data';
import { BAS, CARTE_LOIN, JOUEUR, LUM, VENT_ARBRES } from './feuillage';
import { VENT, ventBloc } from '../saison';
import { SH } from '../soleil';

export type ModeArbres = 'a' | 'b' | null;
/** L'essai demandé par l'adresse (`?arbres=a` ou `?arbres=b`) ; toute autre valeur : les arbres d'aujourd'hui. */
export function modeArbres(search: string): ModeArbres { const v = new URLSearchParams(search).get('arbres'); return v === 'a' || v === 'b' ? v : null; }

/** Listes d'un arbre lointain (m, distance au joueur à la dernière affectation ; `marge` de part et d'autre de chaque seuil,
 *  `pas` : le joueur marche jusqu'à 4 m entre deux affectations). Un arbre sans carte est donc à moins de carte + marge + pas
 *  = 49 m, où le shader tient encore la carte à zéro (`CARTE_LOIN.pousse` commence à 50 m) ; un arbre sans cœur à plus de
 *  cœur − marge − pas = 69 m, où le cœur est déjà rétracté (`CARTE_LOIN.retrait` finit à 68 m) : entrer dans une liste ou en
 *  sortir ne se voit pas. `altitude` : caméra au-dessus de 10 m (ballon ; 8 m pour redescendre), tous les cœurs restent listés
 *  et le shader les fait revenir arbre par arbre selon la pente du regard. */
export const LISTES = { carte: 43, coeur: 75, marge: 2, pas: 4, altitude: [8, 10] } as const;
export interface Listes { carte: boolean; coeur: boolean }
export function listes(dd: number, avant: Listes, haut: boolean): Listes {
  return { carte: dd > LISTES.carte + LISTES.marge ? true : dd < LISTES.carte - LISTES.marge ? false : avant.carte,
    coeur: haut || (dd < LISTES.coeur - LISTES.marge ? true : dd > LISTES.coeur + LISTES.marge ? false : avant.coeur) };
}
/** Taille de la carte (0 à 1) et part rétractée du cœur (0 à 1) à la distance `d` du joueur, pour une pente du regard `e`
 *  (hauteur de la caméra au-dessus du centre de la couronne, sur la distance) : ce que calculent les deux shaders. */
export function fondus(d: number, e = 0): { carte: number; retrait: number } {
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return { carte: s(CARTE_LOIN.pousse[0], CARTE_LOIN.pousse[1], d) * (1 - s(CARTE_LOIN.penteCarte[0], CARTE_LOIN.penteCarte[1], e)),
    retrait: s(CARTE_LOIN.retrait[0], CARTE_LOIN.retrait[1], d) * (1 - s(CARTE_LOIN.penteCoeur[0], CARTE_LOIN.penteCoeur[1], e)) };
}

/** Éventail autour du centre de l'image : un sommet central puis le polygone, les quatre arbres dans `aX` et `aY`. */
export function eventail(polys: readonly (readonly number[])[]): THREE.BufferGeometry {
  const n = polys[0].length / 2, pos = new Float32Array((n + 1) * 3), aX = new Float32Array((n + 1) * 4), aY = new Float32Array((n + 1) * 4), idx: number[] = [];
  for (let k = 0; k <= n; k++) {
    for (let v = 0; v < 4; v++) { aX[k * 4 + v] = k ? polys[v][(k - 1) * 2] : 0; aY[k * 4 + v] = k ? polys[v][(k - 1) * 2 + 1] : CADRE.cy; }
    pos.set([aX[k * 4], aY[k * 4], 0], k * 3); if (k) idx.push(0, k, k % n + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((n + 1) * 2), 2));
  g.setAttribute('aX', new THREE.BufferAttribute(aX, 4)); g.setAttribute('aY', new THREE.BufferAttribute(aY, 4)); g.setIndex(idx); return g;
}

export interface ArbresLoin {
  /** Vrai quand la caméra a changé d'étage (sol ou ballon) : les listes sont à refaire sans attendre 4 m de marche. */
  perime(): boolean;
  debut(): void;
  /** Range l'arbre `i` (distance `dd` au joueur) ; rend vrai s'il garde son cœur plein dans la liste des couronnes lointaines. */
  arbre(i: number, dd: number, proche: boolean, m: THREE.Matrix4, ton: THREE.Color): boolean;
  fin(): void;
}

/** Crée les cartes si l'adresse le demande (sinon rend `null` et ne touche à rien). `opaque` : le matériau des cœurs, qui
 *  apprend à se rétracter ; `temoin` : un maillage dessiné à chaque image (le bois lointain), par lequel on lit la hauteur de la caméra. */
export function arbresLoin(scene: THREE.Scene, opaque: THREE.Material, temoin: THREE.Object3D, n: number): ArbresLoin | null {
  const mode = typeof location === 'undefined' ? null : modeArbres(location.search);
  if (!mode) return null;
  opaque.defines = { ...opaque.defines, T141_CARTES: '' };
  const f = (v: number) => v.toFixed(4), k = Math.hypot(SH.dx * SH.k, SH.dy * SH.k);
  const map = new THREE.TextureLoader().load(ATLAS); map.colorSpace = THREE.NoColorSpace; map.minFilter = THREE.LinearMipmapNearestFilter;
  const mat = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, ...(mode === 'a' ? { alphaTest: 0.5, alphaToCoverage: true } : {}) });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uVent = VENT; sh.uniforms.uJoueur = JOUEUR; sh.uniforms.uLS = LUM.soleil; sh.uniforms.uLC = LUM.ciel; sh.uniforms.uLG = LUM.sol;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uVent; uniform vec2 uJoueur; uniform vec3 uLS; uniform vec3 uLC; uniform vec3 uLG; attribute vec4 aX; attribute vec4 aY;
varying vec3 vCG; varying vec3 vCD; varying vec3 vCC; varying vec3 vCB;`).replace('#include <project_vertex>', `
	mat4 hm = modelMatrix * instanceMatrix; vec2 hj = instanceMatrix[3].xz;
	float hs = length( instanceMatrix[1].xyz ), hx = 0.5 * ( length( instanceMatrix[0].xyz ) + length( instanceMatrix[2].xyz ) ), hdj = distance( hj, uJoueur );
	// propres à chaque arbre, tirés de sa place : hauteur du dôme (la même que celle de sa couronne pleine), image, sens
	float ha = fract( sin( hj.x * 0.731 + hj.y * 1.137 ) * 437.585 ), hh = 0.84 + 0.4 * ha;
	float hq = floor( fract( ha * 7.31 + 0.13 ) * 4.0 ), hmi = fract( ha * 23.7 ) < 0.5 ? -1.0 : 1.0;
	vec4 hsel = vec4( equal( vec4( hq ), vec4( 0.0, 1.0, 2.0, 3.0 ) ) );
	vec2 hp = vec2( dot( aX, hsel ), dot( aY, hsel ) );
	vMapUv = ( vec2( mod( hq, 2.0 ), floor( hq * 0.5 ) ) + ( hp - vec2( ${f(CADRE.x0)}, ${f(CADRE.y0)} ) ) / ${f(CADRE.cote)} ) * 0.5;
	// la carte : dans le plan vertical qui passe par l'axe de l'arbre, face à la caméra, reculée de 40 cm (les franges de T88 sont dans ce plan)
	vec3 hc = ( hm * vec4( 0.0, ${f(CARTE_LOIN.centre)}, 0.0, 1.0 ) ).xyz, hv = cameraPosition - hc;
	float hd = max( length( hv.xz ), 1.0 ), he = hv.y / hd;
	vec3 hF = vec3( hv.x, 0.0, hv.z ) / hd, hR = vec3( hF.z, 0.0, -hF.x );
	float hk = smoothstep( ${f(CARTE_LOIN.pousse[0])}, ${f(CARTE_LOIN.pousse[1])}, hdj ) * ( 1.0 - smoothstep( ${f(CARTE_LOIN.penteCarte[0])}, ${f(CARTE_LOIN.penteCarte[1])}, he ) );
	vec3 hw = hm[3].xyz + vec3( 0.0, ( ${f(BAS)} + ( hp.y - ${f(BAS)} ) * hh ) * hs, 0.0 ) + hR * ( hp.x * hmi * hx * LARGEUR );
	hw = mix( hc, hw, hk ) - hF * 0.4;
	vec4 mvPosition = viewMatrix * vec4( hw, 1.0 ); gl_Position = projectionMatrix * mvPosition;
	// d'où vient le soleil pour cette carte : de sa droite, de sa gauche, de face (dans le dos de la caméra) ou à contre-jour
	vec2 hso = vec2( ${f(-SH.dx * SH.k / k)}, ${f(SH.dy * SH.k / k)} );
	float hsr = dot( hso, hR.xz ) * hmi, hsf = dot( hso, hF.xz ), hwf = max( hsf, 0.0 );
	vec3 hal = vec3( ALBEDO );
	vCG = uLS * hal * ( 0.85 * max( -hsr, 0.0 ) + 0.07 * hwf ); vCD = uLS * hal * ( 0.85 * max( hsr, 0.0 ) + 0.07 * hwf );
	vCC = hal * ( uLC * CIEL + uLG * 0.5 + uLS * ( 0.09 * hwf ) ); vCB = uLS * vec3( 0.25, 0.36, 0.07 ) * ( CONTRE * max( -hsf, 0.0 ) );
` + ventBloc(BAS + 0.1, 7, VENT_ARBRES.houle, 0.03, 0.06, VENT_ARBRES.vite, 0));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCG; varying vec3 vCD; varying vec3 vCC; varying vec3 vCB;').replace('#include <map_fragment>', `
	vec4 hT = texture2D( map, vMapUv ); vec3 hL = hT.rgb * hT.rgb;
	diffuseColor.rgb = hL.r * vCG + hL.g * vCD + hL.b * ( vCC + hL.b * vCB );
	#ifdef USE_ALPHATEST
	  diffuseColor.a = hT.a;
	#endif`);
  };
  // albédo des feuilles (linéaire), part du ciel et du contre-jour : réglés à l'œil sur les couronnes pleines voisines ;
  // largeur : les couronnes voisines se recouvrent pour faire une seule voûte, comme les cœurs pleins
  mat.defines = { ALBEDO: '0.34, 0.50, 0.10', CIEL: '1.45', CONTRE: '1.15', LARGEUR: '1.17' };
  mat.customProgramCacheKey = () => 't141-' + mode; mat.userData.eclaire = true;
  const w = new THREE.InstancedMesh(eventail(mode === 'a' ? ENVELOPPES : CONTOURS), mat, n);
  w.setColorAt(0, new THREE.Color()); w.frustumCulled = false; w.name = 't141-cartes'; w.renderOrder = mode === 'a' ? 1 : 0; w.count = 0; scene.add(w);
  const etat: Listes[] = Array.from({ length: n }, () => ({ carte: false, coeur: true }));
  let nb = 0, haut = false, vu = false;
  temoin.onBeforeRender = (_r, _s, cam) => { const y = cam.position.y; if (y > LISTES.altitude[1]) haut = true; else if (y < LISTES.altitude[0]) haut = false; };
  return {
    perime: () => haut !== vu,
    debut: () => { nb = 0; vu = haut; },
    arbre: (i, dd, proche, m, ton) => {
      if (proche) { etat[i] = { carte: false, coeur: true }; return true; }
      const e = etat[i] = listes(dd, etat[i], vu);
      if (e.carte) { w.setMatrixAt(nb, m); w.setColorAt(nb++, ton); }
      return e.coeur;
    },
    fin: () => { w.count = nb; w.instanceMatrix.needsUpdate = true; w.instanceColor!.needsUpdate = true; },
  };
}
