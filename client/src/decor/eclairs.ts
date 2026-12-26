// La lumière des phares sur ce qui se dresse devant eux (T395, B550) : murs, balustrades, socles, voitures, personnes. Pas de lumière de
// Three.js : `ECLAIRS_N` phares au plus dans des uniformes partagés, remplis à chaque image de nuit par decor/phares.ts (les plus proches
// de la caméra), et une somme dans les nuanceurs qui en ont l'usage — par sommet sur les corps et les voitures, par pixel sur la pierre,
// dont les murs ont peu de sommets. Le compte est nul le jour, à Noël et quand aucune voiture n'est allumée : tout est alors sauté.
import * as THREE from 'three';

export const ECLAIRS_N = 3;
/** Hauteur des phares (m), teinte (linéaire), forces : sur une surface de face à quelques mètres (× sa couleur), sur les personnes
 *  (unités des lumières de la scène), portée gagnée après le premier solide pour éclairer sa face (m). */
export const ECLAIRS = { h: 0.65, teinte: [1, 0.84, 0.6], pierre: 5, tole: 2.6, corps: 22, passe: 2.5 } as const;
/** `uPhares` : place dans le repère du rendu (x, hauteur, −y), niveau ; `uPharesD` : direction (x, z), portée. */
export const ECLAIRS_U = { uPhares: { value: Array.from({ length: ECLAIRS_N }, () => new THREE.Vector4()) }, uPharesD: { value: Array.from({ length: ECLAIRS_N }, () => new THREE.Vector4()) }, uPharesN: { value: 0 } };
// p, n : point et normale dans le monde. Le faisceau s'élargit avec la distance, monte peu, et n'éclaire que la face qui lui est tournée.
export const ECLAIRS_GLSL = `uniform vec4 uPhares[ ${ECLAIRS_N} ]; uniform vec4 uPharesD[ ${ECLAIRS_N} ]; uniform int uPharesN;
float phareRecu( vec3 p, vec3 n ) { float e = 0.0;
	for ( int i = 0; i < ${ECLAIRS_N}; i ++ ) { if ( i >= uPharesN ) break;
		vec3 d = p - uPhares[ i ].xyz; vec4 a = uPharesD[ i ]; float x = dot( d.xz, a.xy );
		if ( x > 0.2 && x < a.z ) { float l = dot( d.xz, vec2( - a.y, a.x ) ) / ( 1.1 + 0.27 * x ), h = max( d.y, 0.0 ) / ( 0.5 + 0.1 * x ), q = ( 1.0 + l * l ) * ( 1.0 + h * h );
			e += uPhares[ i ].w * min( ( x - 0.2 ) * 0.7, 1.0 ) * min( a.z - x, 1.0 ) * max( - dot( n, d ), 0.0 ) * inversesqrt( dot( d, d ) + 0.01 ) / ( q * q * ( 1.0 + x * x * 0.004 ) ); } }
	return e; }
`;
export const eclairTeinte = (k: number) => `vec3( ${ECLAIRS.teinte.map(v => (v * k).toFixed(3)).join(', ')} )`;

const D = new Float32Array(ECLAIRS_N + 1), I = new Int16Array(ECLAIRS_N + 1);
/** Garde les `ECLAIRS_N` phares les plus proches de la caméra. Le dernier rang se fond avant d'être remplacé : aucun saut quand deux
 *  voitures échangent leur place. */
export function poserEclairs(l: readonly { x: number; y: number; h: number; nez: number; portee: number; nv: number }[], n: number, cx: number, cz: number): void {
  D.fill(1e9); let vus = 0;
  for (let i = 0; i < n; i++) {
    const dx = l[i].x - cx, dz = -l[i].y - cz, d = Math.sqrt(dx * dx + dz * dz); let r = vus < D.length ? vus++ : d < D[D.length - 1] ? D.length - 1 : -1; if (r < 0) continue;
    for (; r > 0 && D[r - 1] > d; r--) { D[r] = D[r - 1]; I[r] = I[r - 1]; }
    D[r] = d; I[r] = i;
  }
  const m = Math.min(vus, ECLAIRS_N), limite = vus > ECLAIRS_N ? D[ECLAIRS_N] : 1e9;
  for (let r = 0; r < m; r++) { const p = l[I[r]], c = Math.cos(p.h), s = Math.sin(p.h);
    ECLAIRS_U.uPhares.value[r].set(p.x + c * p.nez, ECLAIRS.h, -(p.y + s * p.nez), p.nv * Math.min(1, (limite - D[r]) / 4));
    ECLAIRS_U.uPharesD.value[r].set(c, -s, p.portee - p.nez + ECLAIRS.passe, 0); }
  ECLAIRS_U.uPharesN.value = m;
}
