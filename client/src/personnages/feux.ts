// Lumière chaude des épaves qui brûlent (T224, B315), reçue par les personnes autour d'elles. Pas de lumière de Three.js (en changer
// le nombre recompile tous les programmes) : quatre feux au plus dans un uniforme partagé, tenu par explosion.ts, et une somme par
// sommet dans les nuanceurs des corps. Par pixel, rien de plus : les corps éclairés par Three.js additionnaient déjà une lumière
// d'ambiance uniforme, toujours nulle dans ce jeu (aucune AmbientLight) ; elle est remplacée par la valeur du sommet.
import '../elague';
import * as THREE from 'three';
import { GENS_U } from './gens-nuit';
import { LAMPES_GLSL, LAMPES_U } from './lampes';

/** Feux en même temps ; portée (m) où la lumière s'éteint ; force : éclairement (unités des lumières de la scène), 6,7 à un mètre de face, 1,6 à trois. */
export const FEUX_N = 4, FEUX_PORTEE = 9, FEUX_FORCE = 24;
/** Couleur de la lumière d'un feu, en linéaire. */
export const FEUX_TEINTE = [1, 0.4, 0.1];
// (x, hauteur, −y, force) dans le repère du rendu ; les feux vivants d'abord : uFeuxN dit combien, 0 le plus souvent (la somme est sautée)
// T258 : la carte des réverbères (lampes.ts) voyage avec les feux, dans les mêmes nuanceurs
export const FEUX = { uFeux: { value: Array.from({ length: FEUX_N }, () => new THREE.Vector4()) }, uFeuxN: { value: 0 }, ...LAMPES_U, ...GENS_U };

/** Vacillement doux des feux, autour de 1 : deux ondes lentes (1,1 et 2,6 battements par seconde), jamais un éclair. Même formule que
 *  `VACILLE_GLSL` : la lueur au sol et les personnes battent ensemble. */
export const vacille = (t: number): number => 1 + 0.1 * Math.sin(t * 6.9) + 0.07 * Math.sin(t * 16.3);
export const VACILLE_GLSL = 'float vacille( float t ) { return 1.0 + 0.1 * sin( t * 6.9 ) + 0.07 * sin( t * 16.3 ); }';

// un corps tourné vers le feu en prend le plus ; le tiers qui reste vient du sol éclairé autour
export const FEUX_GLSL = `${LAMPES_GLSL}uniform vec4 uFeux[ ${FEUX_N} ]; uniform int uFeuxN; uniform vec3 uGensCiel; uniform vec3 uGensSol;
vec3 feuRecu( vec3 p, vec3 n ) { float e = 0.0;
	for ( int i = 0; i < ${FEUX_N}; i ++ ) { if ( i >= uFeuxN ) break;
		vec3 d = uFeux[ i ].xyz - p; float r2 = dot( d, d ), k = max( 0.0, 1.0 - r2 * ${(1 / FEUX_PORTEE ** 2).toFixed(5)} );
		e += uFeux[ i ].w * k * k / ( 2.5 + r2 ) * ( 0.35 + 0.65 * max( dot( n, d ) * inversesqrt( r2 + 1e-4 ), 0.0 ) ); }
	return vec3( ${FEUX_TEINTE.map(v => v.toFixed(2)).join(', ')} ) * e; }
`;
const AMBIANTE = 'getAmbientLightIrradiance( ambientLightColor )';
// T393 : l'hémisphère de la scène, avec l'ambiance des personnes à la place de ses deux couleurs (gens-nuit.ts ; le jour, les mêmes valeurs)
const HEMISPHERE = 'getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )';
/** Le bloc des lumières, lu quand un matériau se compile et non au chargement du module : `poserNuages` le modifie entre les deux, et les gens
 *  gardaient le plein soleil sous un nuage (T1124). */
const lumieres = (): string => { const l = THREE.ShaderChunk.lights_fragment_begin.replace(AMBIANTE, 'getAmbientLightIrradiance( vFeu )').replace(HEMISPHERE, 'mix( uGensSol, uGensCiel, 0.5 * dot( geometryNormal, hemisphereLights[ i ].direction ) + 0.5 )');
  if (!l.includes('( vFeu )') || !l.includes('mix( uGensSol')) throw new Error('feux : morceau de nuanceur introuvable'); return l; };
/** Pose la lumière des feux sur un matériau éclairé par Three.js. `point` et `normale` : expressions du sommet, dans le monde. */
export function feuSurCorps(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, point: string, normale: string): void {
  Object.assign(sh.uniforms, FEUX);
  sh.vertexShader = `varying vec3 vFeu;\n${FEUX_GLSL}` + sh.vertexShader.replace('#include <project_vertex>', `vFeu = feuRecu( ${point}, ${normale} ) + lampeRecue( ${point}, ${normale} );\n#include <project_vertex>`);
  sh.fragmentShader = 'varying vec3 vFeu; uniform vec3 uGensCiel; uniform vec3 uGensSol;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', lumieres());
  if (!sh.vertexShader.includes('vFeu = feuRecu(') || !sh.fragmentShader.includes('mix( uGensSol')) throw new Error('feux : nuanceur');
}

// ---- côté processeur : les épaves qui brûlent, et les FEUX_N qui éclairent ----
/** Épaves suivies (toutes les voitures du jeu) ; m : avance qu'une épave déjà allumée garde sur une plus proche ; s : fondu. */
const SUIVIS_N = 32, AVANCE = 2, FONDU_S = 0.5;
interface Feu { cle: number; x: number; y: number; z: number; d: number; k: number; vu: number }
const SUIVIS: Feu[] = Array.from({ length: SUIVIS_N }, () => ({ cle: NaN, x: 0, y: 0, z: 0, d: 0, k: 0, vu: -1 }));
let tPrec = NaN;
const vif = (f: Feu, t: number): boolean => f.cle === f.cle && f.vu >= t - 0.15;
/** L'épave `cle` brûle à d mètres du joueur, foyer en (x, y) du jeu à la hauteur z (monde), à la seconde t. */
export function feuVivant(cle: number, x: number, y: number, z: number, d: number, t: number): void {
  let f: Feu | null = null;
  for (let i = 0; i < SUIVIS_N; i++) { const p = SUIVIS[i]; if (p.cle === cle) { f = p; break; } if (!f && p.k <= 0 && !vif(p, t)) f = p; }
  if (!f) return;
  f.cle = cle; f.x = x; f.y = z; f.z = -y; f.d = d; f.vu = t;
}
/** À chaque image : les FEUX_N épaves les plus proches du joueur éclairent. Un feu monte en FONDU_S s, s'éteint aussi vite quand son
 *  épave n'est plus là ou que d'autres sont plus proches, et ne cède sa place qu'une fois éteint : jamais de saut. Il vacille. */
export function feuxImage(t: number): void {
  const dt = Math.min(0.1, Math.max(0, t - tPrec)) || 0; if (t < tPrec - 0.5) for (let i = 0; i < SUIVIS_N; i++) { SUIVIS[i].k = 0; SUIVIS[i].cle = NaN; } tPrec = t;
  let n = 0, allumes = 0;
  for (let i = 0; i < SUIVIS_N; i++) if (SUIVIS[i].k > 0) allumes++;
  for (let i = 0; i < SUIVIS_N; i++) {
    const f = SUIVIS[i]; let voulu = vif(f, t);
    if (voulu) {
      const d = f.d - (f.k > 0 ? AVANCE : 0); let devant = 0;
      for (let j = 0; j < SUIVIS_N; j++) { const g = SUIVIS[j]; if (j === i || !vif(g, t)) continue; const e = g.d - (g.k > 0 ? AVANCE : 0); if (e < d || (e === d && j < i)) devant++; }
      voulu = devant < FEUX_N; if (voulu && f.k <= 0 && ++allumes > FEUX_N) voulu = false;
    }
    f.k = Math.min(1, Math.max(0, f.k + (voulu ? dt : -dt) / FONDU_S));
    if (f.k > 0) FEUX.uFeux.value[n++].set(f.x, f.y, f.z, FEUX_FORCE * f.k * vacille(t));
  }
  FEUX.uFeuxN.value = n;
}
