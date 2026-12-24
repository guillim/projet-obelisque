// Lumière chaude des épaves qui brûlent (T224, B315), reçue par les personnes autour d'elles. Pas de lumière de Three.js (en changer
// le nombre recompile tous les programmes) : quatre feux au plus dans un uniforme partagé, tenu par explosion.ts, et une somme par
// sommet dans les nuanceurs des corps. Par pixel, rien de plus : les corps éclairés par Three.js additionnaient déjà une lumière
// d'ambiance uniforme, toujours nulle dans ce jeu (aucune AmbientLight) ; elle est remplacée par la valeur du sommet.
import * as THREE from 'three';

/** Feux en même temps ; portée (m) où la lumière s'éteint ; force : éclairement (unités des lumières de la scène), 6,7 à un mètre de face, 1,6 à trois. */
export const FEUX_N = 4, FEUX_PORTEE = 9, FEUX_FORCE = 24;
/** Couleur de la lumière d'un feu, en linéaire. */
export const FEUX_TEINTE = [1, 0.4, 0.1];
// (x, hauteur, −y, force) dans le repère du rendu ; les feux vivants d'abord : uFeuxN dit combien, 0 le plus souvent (la somme est sautée)
export const FEUX = { uFeux: { value: Array.from({ length: FEUX_N }, () => new THREE.Vector4()) }, uFeuxN: { value: 0 } };

/** Vacillement doux des feux, autour de 1 : deux ondes lentes (1,1 et 2,6 battements par seconde), jamais un éclair. Même formule que
 *  `VACILLE_GLSL` : la lueur au sol et les personnes battent ensemble. */
export const vacille = (t: number): number => 1 + 0.1 * Math.sin(t * 6.9) + 0.07 * Math.sin(t * 16.3);
export const VACILLE_GLSL = 'float vacille( float t ) { return 1.0 + 0.1 * sin( t * 6.9 ) + 0.07 * sin( t * 16.3 ); }';

// un corps tourné vers le feu en prend le plus ; le tiers qui reste vient du sol éclairé autour
export const FEUX_GLSL = `uniform vec4 uFeux[ ${FEUX_N} ]; uniform int uFeuxN;
vec3 feuRecu( vec3 p, vec3 n ) { float e = 0.0;
	for ( int i = 0; i < ${FEUX_N}; i ++ ) { if ( i >= uFeuxN ) break;
		vec3 d = uFeux[ i ].xyz - p; float r2 = dot( d, d ), k = max( 0.0, 1.0 - r2 * ${(1 / FEUX_PORTEE ** 2).toFixed(5)} );
		e += uFeux[ i ].w * k * k / ( 2.5 + r2 ) * ( 0.35 + 0.65 * max( dot( n, d ) * inversesqrt( r2 + 1e-4 ), 0.0 ) ); }
	return vec3( ${FEUX_TEINTE.map(v => v.toFixed(2)).join(', ')} ) * e; }
`;
const AMBIANTE = 'getAmbientLightIrradiance( ambientLightColor )';
const LUMIERES = THREE.ShaderChunk.lights_fragment_begin.replace(AMBIANTE, 'getAmbientLightIrradiance( vFeu )');
if (LUMIERES === THREE.ShaderChunk.lights_fragment_begin) throw new Error('feux : morceau de nuanceur introuvable');
/** Pose la lumière des feux sur un matériau éclairé par Three.js. `point` et `normale` : expressions du sommet, dans le monde. */
export function feuSurCorps(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, point: string, normale: string): void {
  Object.assign(sh.uniforms, FEUX);
  sh.vertexShader = `varying vec3 vFeu;\n${FEUX_GLSL}` + sh.vertexShader.replace('#include <project_vertex>', `vFeu = feuRecu( ${point}, ${normale} );\n#include <project_vertex>`);
  sh.fragmentShader = 'varying vec3 vFeu;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', LUMIERES);
  if (!sh.vertexShader.includes('vFeu = feuRecu(') || !sh.fragmentShader.includes('( vFeu )')) throw new Error('feux : nuanceur');
}

// ---- côté processeur : les places des feux ----
interface Place { cle: number; x: number; y: number; z: number; k: number; vu: number }
const PLACES: Place[] = Array.from({ length: FEUX_N }, () => ({ cle: NaN, x: 0, y: 0, z: 0, k: 0, vu: -1 }));
let tPrec = NaN;
/** L'épave `cle` brûle, foyer en (x, y) du jeu à la hauteur z (monde), à la seconde t. Sans place libre, elle n'éclaire pas encore. */
export function feuVivant(cle: number, x: number, y: number, z: number, t: number): void {
  let libre: Place | null = null;
  for (let i = 0; i < FEUX_N; i++) { const p = PLACES[i]; if (p.cle === cle) { libre = p; break; } if (p.k <= 0 && !libre) libre = p; }
  if (!libre) return;
  libre.cle = cle; libre.x = x; libre.y = z; libre.z = -y; libre.vu = t;
}
/** À chaque image : un feu monte en une demi-seconde, s'éteint aussi vite quand son épave n'est plus là, et vacille. */
export function feuxImage(t: number): void {
  const dt = Math.min(0.1, Math.max(0, t - tPrec)) || 0; if (t < tPrec - 0.5) for (let i = 0; i < FEUX_N; i++) { PLACES[i].k = 0; PLACES[i].cle = NaN; } tPrec = t;
  let n = 0;
  for (let i = 0; i < FEUX_N; i++) {
    const p = PLACES[i], vif = p.vu >= t - 0.15 && p.cle === p.cle; p.k = Math.min(1, Math.max(0, p.k + (vif ? 2 : -2) * dt)); if (!vif && p.k <= 0) { p.cle = NaN; continue; }
    if (p.k > 0) FEUX.uFeux.value[n++].set(p.x, p.y, p.z, FEUX_FORCE * p.k * vacille(t));
  }
  FEUX.uFeuxN.value = n;
}
