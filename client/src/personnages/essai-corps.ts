// T1470 — premier essai, éteint par défaut (« ?corps=1 ») : ombre propre par capsules et réponse lumineuse du tissu, sur le seul modèle
// h1 et au seul niveau proche du corps. `proches.ts` pose l'essai d'une ligne, comme gens-dores.ts ; sans le drapeau rien d'ici n'entre dans un
// nuanceur et la texture des os garde sa largeur. Aucun appel, programme, attribut ni texture de plus.
//   - capsules : bras, jambes, tronc et tête, dix segments dont les bouts suivent les os dans la ligne de la personne ; par sommet, le
//     soleil qu'ils arrêtent (dans `vSoleil`, donc diffus, reflet et liseré doré ensemble) et la part de ciel qu'ils cachent ;
//   - tissu (masques haut et bas) : reflet coupé, lobe de duvet (Charlie et Neubelt, rugosité 0,5 : la puissance disparaît), lumière
//     qui passe le terminateur, creux des plis lus dans la luminance de la photo, relief gardé plus loin.
import * as THREE from 'three';
import { LUM } from './lum';
import { B, NB } from './squelette';

export const ESSAI = typeof location !== 'undefined' && /[?&]corps=1\b/.test(location.search);
/** h1, premier modèle du manifeste. */
export const RANG_ESSAI = 0;
/** penombre : demi-largeur de la pénombre (m) au contact puis par mètre de trajet (bien plus que le vrai soleil : les sommets du torse de h1 sont à 5 cm, un bord plus net y ferait des dents) ;
 *  ciel : part de lumière du ciel ôtée au contact,
 *  puis selon rayon / distance, comme un cylindre. */
export const CAPSULES = { penombre: [0.03, 0.1], ciel: 0.9 } as const;
/** reflet : part gardée du reflet ; duvet : couleur du lobe (part fixe, part de la teinte) ; enveloppe : lumière au-delà du terminateur
 *  (0,1 hors essai) ; creux : luminance du tissu rapportée à sa moyenne, du fond d'un pli au tissu plat, et lumière du ciel qui reste au fond. */
export const TISSU = { reflet: 0.3, duvet: [0.04, 0.35], enveloppe: 0.25, creux: [0.2, 0.8, 0.8] } as const;
/** Distances (m) où l'essai s'efface, relief compris : il n'en reste que 4 % là où le niveau proche commence (`LOD_DIST`, 13 m). Rien n'adoucit l'autre
 *  limite : six corps proches au plus (`NEAR_MAX`, rendu.ts), la personne au-delà du sixième rang perd tout l'essai d'un coup, à toute distance. */
export const FIN_ESSAI = [9.5, 13.5] as const;
/** Bouts des capsules dans la ligne d'os : trois par membre, puis deux pour le tronc et deux pour la tête. */
export const TEXELS_CAPSULES = 16;

/** Rayons des capsules (m). */
const R = { bras: 0.05, avant: 0.042, cuisse: 0.078, mollet: 0.054, tronc: 0.12, tete: 0.09 };
/** Les bouts des capsules au repos : os qui les porte, point, rayon du segment qui en part. Un membre part à un cinquième de sa longueur :
 *  l'épaule et la hanche, à cheval sur le tronc, ne se font pas d'ombre à elles-mêmes. */
export function boutsCapsules(J: readonly THREE.Vector3[]): { os: number; p: THREE.Vector3; r: number }[] {
  const membre = (a: string, b: string, c: string, ra: number, rb: number, plus: number) => { const [A, M, C] = [J[B[a]], J[B[b]], J[B[c]]];
    return [{ os: B[a], p: A.clone().lerp(M, 0.2), r: ra }, { os: B[b], p: M, r: rb }, { os: B[c], p: C.clone().add(C.clone().sub(M).normalize().multiplyScalar(plus)), r: 0 }]; };
  const h = J[B.head];
  return [
    ...membre('upperarm_l', 'lowerarm_l', 'hand_l', R.bras, R.avant, 0.1), ...membre('upperarm_r', 'lowerarm_r', 'hand_r', R.bras, R.avant, 0.1),
    ...membre('thigh_l', 'calf_l', 'foot_l', R.cuisse, R.mollet, 0), ...membre('thigh_r', 'calf_r', 'foot_r', R.cuisse, R.mollet, 0),
    { os: B.spine_01, p: J[B.spine_01], r: R.tronc }, { os: B.spine_03, p: J[B.spine_03], r: 0 },
    { os: B.head, p: h.clone().add(new THREE.Vector3(0.02, 0.05, 0)), r: R.tete }, { os: B.head, p: h.clone().add(new THREE.Vector3(0.02, 0.12, 0)), r: 0 },
  ];
}
/** Écrit les bouts des capsules d'une personne (`src` : ses matrices d'os à partir de `off`) dans sa ligne, à partir de `o`. Sans allocation. */
export function articulations(J: readonly THREE.Vector3[]): (src: Float32Array, off: number, vers: Float32Array, o: number) => void {
  const P = boutsCapsules(J);
  return (src, off, vers, o) => { for (let j = 0; j < P.length; j++) { const { os, p, r } = P[j];
    for (let c = 0; c < 3; c++) { const m = off + os * 12 + c * 4; vers[o + j * 4 + c] = src[m] * p.x + src[m + 1] * p.y + src[m + 2] * p.z + src[m + 3]; }
    vers[o + j * 4 + 3] = r; } };
}

const f = (v: number) => v.toFixed(3);
/** Une capsule de `a` (rayon en w) à `b`, vue du point `p` de normale `n` : `o.x` soleil qui passe, `o.y` ciel qui reste, `k` part reçue. Écrit en
 *  nombres simples : l'essai t1470 exécute ce texte même. */
export const CAPSULE_GLSL = `void capsule( vec4 a, vec4 b, vec3 p, vec3 n, vec3 l, float k, inout vec2 o ) {
	float ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = p.x - a.x, vy = p.y - a.y, vz = p.z - a.z;
	float uu = ux * ux + uy * uy + uz * uz, ul = ux * l.x + uy * l.y + uz * l.z, vl = vx * l.x + vy * l.y + vz * l.z, uv2 = ux * vx + uy * vy + uz * vz;
	float s = clamp( ( uv2 - vl * ul ) / max( uu - ul * ul, 0.00001 ), 0.0, 1.0 ), t = max( s * ul - vl, 0.0 );
	float dx = ux * s - vx - l.x * t, dy = uy * s - vy - l.y * t, dz = uz * s - vz - l.z * t, q = ${f(CAPSULES.penombre[0])} + ${f(CAPSULES.penombre[1])} * t;
	o.x *= 1.0 - k * ( 1.0 - smoothstep( a.w - q, a.w + q, sqrt( dx * dx + dy * dy + dz * dz ) ) );
	s = clamp( uv2 / uu, 0.0, 1.0 ); dx = ux * s - vx; dy = uy * s - vy; dz = uz * s - vz;
	float d = max( sqrt( dx * dx + dy * dy + dz * dz ), 0.001 );
	o.y *= 1.0 - k * ${f(CAPSULES.ciel)} * clamp( ( n.x * dx + n.y * dy + n.z * dz ) / d, 0.0, 1.0 ) * min( 1.0, a.w / d );
}`;
const D = NB * 3 + 1, lire = (e: string) => `texelFetch( uBones, ivec2( ${e}, gl_InstanceID ), 0 )`, poids = (a: number, b: number) => `poidsOs( ${a}.0, ${b}.0 )`;
const TETE_VS = `uniform float uEssai; uniform vec3 uSoleilE; varying vec2 vPropre;
float poidsOs( float a, float b ) { return dot( aBw, step( a - 0.5, aBi ) * step( aBi, vec4( b + 0.5 ) ) ); }
${CAPSULE_GLSL}
void main() {`;
// Après `vSoleil` (ombreRecue), le sommet étant déjà dans le monde. Un membre ne reçoit rien de lui-même, ni le tronc, ni la tête (`gE`, `bE`).
const SOMMET = `	float kE = uEssai * ( 1.0 - smoothstep( ${f(FIN_ESSAI[0])}, ${f(FIN_ESSAI[1])}, distance( cameraPosition, transformed ) ) ); vPropre = vec2( 1.0, kE );
	if ( kE > 0.0 ) {
		vec3 nE = normalize( objectNormal ); vec2 oE = vec2( 1.0 );
		vec4 gE = 1.0 - vec4( ${poids(B.upperarm_l, B.hand_l)}, ${poids(B.upperarm_r, B.hand_r)}, ${poids(B.thigh_l, B.ball_l)}, ${poids(B.thigh_r, B.ball_r)} );
		vec2 bE = 1.0 - vec2( ${poids(B.pelvis, B.neck_01)} + ${poids(B.clavicle_l, B.clavicle_l)} + ${poids(B.clavicle_r, B.clavicle_r)}, ${poids(B.head, B.head)} );
		for ( int j = 0; j < 4; j ++ ) { vec4 mE = ${lire(`${D + 1} + 3 * j`)};
			capsule( ${lire(`${D} + 3 * j`)}, mE, transformed, nE, uSoleilE, gE[ j ], oE ); capsule( mE, ${lire(`${D + 2} + 3 * j`)}, transformed, nE, uSoleilE, gE[ j ], oE ); }
		for ( int j = 0; j < 2; j ++ ) capsule( ${lire(`${D + 12} + 2 * j`)}, ${lire(`${D + 13} + 2 * j`)}, transformed, nE, uSoleilE, bE[ j ], oE );
		vPropre.x = mix( 1.0, oE.y, kE ); vSoleil *= mix( 1.0, oE.x, kE );
	}
#include <project_vertex>`;
// Le lobe : D de Charlie à la rugosité 0,5, soit 2 sin²h / π, et V de Neubelt.
const DUVET = `vec3 wr = mix( vec3( 0.1 + ${f(TISSU.enveloppe - 0.1)} * gTissu ),`;
const LOBE = `if ( gTissu > 0.0 ) { float nhE = saturate( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) ), nvE = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.directSpecular += ( ${f(TISSU.duvet[0])} + ${f(TISSU.duvet[1])} * material.diffuseColor ) * directLight.color * ( vSoleil * gTissu * gCreux * dotNL * 0.6366 * ( 1.0 - nhE * nhE ) / ( 4.0 * ( dotNL + nvE - dotNL * nvE ) + 0.001 ) ); }
	if ( gChev > 0.0 ) reflectedLight.directDiffuse`;
/** Pose l'essai sur le nuanceur du corps proche. `actif` : h1 ; les autres modèles partagent le programme et le traversent sans y entrer (uEssai 0). */
export function essayer(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, actif: boolean): void {
  sh.uniforms.uEssai = { value: actif ? 1 : 0 }; sh.uniforms.uSoleilE = LUM.uSunDir;
  const mettre = (t: string, de: string, par: string): string => { if (t.split(de).length !== 2) throw new Error('essai-corps : repère introuvable : ' + de); return t.replace(de, () => par); };
  sh.vertexShader = mettre(mettre(sh.vertexShader, 'void main() {', TETE_VS), '#include <project_vertex>', SOMMET);
  let t = mettre(sh.fragmentShader, 'vec3 wr = mix( vec3( 0.1 ),', DUVET);
  t = mettre(t, 'if ( gChev > 0.0 ) reflectedLight.directDiffuse', LOBE);
  // le volume peint (T272) des jambes et du flanc laisse la place aux capsules, qui suivent la pose
  t = mettre(t, 'float volume = 1.0 - 0.32 *', 'float volume = 1.0 - 0.32 * ( 1.0 - vPropre.y ) *');
  t = mettre(t, 'volume *= 1.0 - 0.25 * hautW', 'volume *= 1.0 - 0.25 * ( 1.0 - vPropre.y ) * hautW');
  t = mettre(t, 'diffuseColor.rgb *= volume;', `diffuseColor.rgb *= volume;
	gTissu = vPropre.y * saturate( texelRoughness.r * ( 1.0 - tete ) + texelRoughness.a );
	gCreux = mix( 1.0, smoothstep( ${f(TISSU.creux[0])}, ${f(TISSU.creux[1])}, lumT * mix( uTissu.x, uTissu.z, step( texelRoughness.r, texelRoughness.a ) ) ), gTissu );`);
  t = mettre(t, 'smoothstep( 8.5, 12.5, length( vViewPosition ) )', `smoothstep( mix( 8.5, ${f(FIN_ESSAI[0])}, uEssai ), mix( 12.5, ${f(FIN_ESSAI[1])}, uEssai ), length( vViewPosition ) )`);
  t = mettre(t, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\t{ float rE = mix( 1.0, ' + f(TISSU.reflet) + ' * gCreux, gTissu ); material.specularColor *= rE; material.specularF90 *= rE; }');
  t = mettre(t, '#include <aomap_fragment>', `{ float cE = vPropre.x * mix( ${f(TISSU.creux[2])}, 1.0, gCreux ); reflectedLight.indirectDiffuse *= cE; reflectedLight.indirectSpecular *= cE; }`);
  sh.fragmentShader = 'uniform float uEssai; varying vec2 vPropre; float gTissu = 0.0, gCreux = 1.0;\n' + t;
}
