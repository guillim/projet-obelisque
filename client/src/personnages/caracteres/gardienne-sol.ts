// Le seuil que la gardienne vient de laver (T865b) : le trottoir mouillé et les semelles qu'on y laisse. Un seul maillage, un appel, sans
// passe de plus : 17 carrés posés au sol, le mouillé puis les 16 traces, placés par des uniformes. L'eau fonce la pierre et renvoie les
// façades et le ciel, comptés comme les flaques de la place (decor/sol-vivant.ts) ; elle renvoie un peu plus que nature : il faut la voir.
import * as THREE from 'three';
import { MOUILLE, N_TRACES, SECHE, traces } from '@shared/comportements/caracteres/gardienne';
import { hypot } from '@shared/maths';
import { groundAt } from '@shared/world';
import { SOL_NUIT_U } from '../../decor/sol-nuit';
import type { Allure } from './allure';

/** Dessiné jusqu'à `loin` m de la caméra (`marge` : pour ne pas osciller), déjà fondu entre `fondu[0]` et `fondu[1]`. */
export const SOL_LAVE = { nom: 'seuil-lave', loin: 48, marge: 3, fondu: [34, 46], essuie: 0.25 } as const;
export const enVue = (d: number, avant: boolean): boolean => d < SOL_LAVE.loin + (avant ? SOL_LAVE.marge : 0);
/** Ce qui reste d'une trace à cet âge (s) : franche au début, sèche à SECHE. */
export function humide(age: number): number { const t = Math.max(0, Math.min(1, (age - 10) / (SECHE - 10))); return 1 - t * t * (3 - 2 * t); }

const SOMMET = `
attribute vec2 aQ;
uniform vec4 uTrace[ ${N_TRACES} ];
varying vec3 vP;
varying vec4 vL;
void main() {
	vec2 l = position.xy; vec3 p; int i = int( aQ.x + 0.5 );
	if ( i == 0 ) { l *= vec2( ${(MOUILLE.hw + 0.35).toFixed(2)}, ${(MOUILLE.hh + 0.35).toFixed(2)} ); p = vec3( ${MOUILLE.x.toFixed(2)} + l.x, aQ.y, - ${MOUILLE.y.toFixed(2)} - l.y ); vL = vec4( l, 0.0, 1.0 ); }
	else {
		vec4 t = uTrace[ i - 1 ]; float k = abs( t.w ), c = cos( t.z ), s = sin( t.z );
		l *= vec2( 0.19, 0.085 ) * step( 0.004, k ); p = vec3( t.x + l.x * c - l.y * s, aQ.y + 0.002, - ( t.y + l.x * s + l.y * c ) ); vL = vec4( l.x, l.y * sign( t.w ), 1.0, k );
	}
	vP = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const PIXEL = `
uniform float uA;
uniform vec4 uSolNuit;
varying vec3 vP;
varying vec4 vL;
float gH( vec2 p ) { vec3 q = fract( p.xyx * vec3( 0.1031, 0.103, 0.0973 ) ); q += dot( q, q.yzx + 19.19 ); return fract( ( q.x + q.y ) * q.z ); }
float gN( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( gH( i ), gH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( gH( i + vec2( 0.0, 1.0 ) ), gH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
void main() {
	float nuit = step( 1e-4, uSolNuit.w );
	if ( vL.z > 0.5 ) {
		// semelle et talon : la boue des chaussures sur la pierre propre
		vec2 q = vL.xy; q.y -= 0.012 * smoothstep( 0.0, 0.1, abs( q.x - 0.02 ) );
		float se = length( ( q - vec2( 0.05, 0.0 ) ) / vec2( 0.098, 0.047 ) ), ta = length( ( q - vec2( - 0.098, 0.0 ) ) / vec2( 0.05, 0.036 ) ), pi = min( se, ta ), aa = fwidth( pi ) + 0.08;
		float a = ( 1.0 - smoothstep( 1.0 - aa, 1.0 + aa * 0.4, pi ) ) * ( 0.8 + 0.2 * step( 0.3, fract( q.x * 42.0 ) ) ) * 0.78 * vL.w * uA;
		gl_FragColor = vec4( mix( vec3( 0.2, 0.15, 0.1 ), vec3( 0.05, 0.04, 0.035 ), nuit ) * a, a ); return;
	}
	vec2 l = vL.xy, g = abs( l ) - vec2( ${MOUILLE.hw.toFixed(2)}, ${MOUILLE.hh.toFixed(2)} ) + 0.4; float n = gN( l * 2.3 ), n2 = gN( l * 7.0 );
	float d = length( max( g, 0.0 ) ) + min( max( g.x, g.y ), 0.0 ) - 0.4 + ( n - 0.5 ) * 0.42 + ( n2 - 0.5 ) * 0.14, eau = 1.0 - smoothstep( - 0.05, 0.04, d );
	if ( eau < 0.01 ) discard;
	// les arcs de la serpillière restent dans la pellicule
	float arc = 0.5 + 0.5 * sin( length( l - vec2( 2.1, 0.6 ) ) * 14.0 + n * 1.6 ), film = eau * ( 0.74 + 0.18 * n + 0.08 * arc );
	vec3 v = normalize( vP - cameraPosition ); float c = clamp( - v.y, 0.02, 1.0 ), on = ( n - 0.5 ) * 0.035; vec2 w = normalize( v.xz + vec2( on, - on ) );
	// le rayon renvoyé rencontre une façade de la rue (x = 14,6 ou - 14,6 m), haute de 19 m, ou passe au ciel
	float e = c / sqrt( max( 1.0 - c * c, 1e-3 ) ) + on, t = ( ( w.x > 0.0 ? 14.6 : - 14.6 ) - vP.x ) / ( abs( w.x ) < 1e-3 ? 1e-3 : w.x ), z = t * e, lo = vP.z + w.y * t;
	float baie = smoothstep( 0.18, 0.3, abs( fract( lo * 0.31 ) - 0.5 ) ) * smoothstep( 0.12, 0.25, abs( fract( z * 0.27 ) - 0.5 ) );
	// au loin les fenêtres se fondent : gardées nettes, elles grouillent
	baie = mix( baie, 0.6, smoothstep( 0.08, 0.3, fwidth( lo * 0.31 ) + fwidth( z * 0.27 ) ) );
	vec3 mur = mix( mix( vec3( 0.36, 0.38, 0.4 ), vec3( 0.8, 0.75, 0.66 ), baie ), mix( vec3( 0.52, 0.38, 0.2 ), vec3( 0.2, 0.15, 0.13 ), baie ), nuit );
	vec3 r = mix( mur, mix( vec3( 0.78, 0.88, 0.98 ), vec3( 0.1, 0.11, 0.2 ), nuit ), smoothstep( 17.0, 20.0, z ) );
	// l'eau bombe sur son bord et y prend le ciel : sans ce liseré, le mouillé se lit comme une ombre
	float bord = smoothstep( -0.1, -0.035, d ) * eau, eclat = smoothstep( 0.62, 0.8, n2 ) * smoothstep( 0.4, 0.6, n );
	r += ( bord * 0.55 + eclat * 0.4 ) * mix( vec3( 0.85, 0.93, 1.0 ), vec3( 0.5, 0.36, 0.2 ), nuit );
	float f = 1.0 - c, F = ( 0.2 + 0.8 * f * f * f ) * film * uA, sombre = 0.5 * eau * uA;
	gl_FragColor = vec4( r * F, 1.0 - ( 1.0 - F ) * ( 1.0 - sombre ) );
}`;

export const seuilLave: NonNullable<Allure['sol']> = scene => {
  const n = N_TRACES + 1, pos = new Float32Array(n * 12), q = new Float32Array(n * 8), idx: number[] = [], z = groundAt(MOUILLE.x, MOUILLE.y) + 0.006;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) { pos[i * 12 + k * 3] = k === 0 || k === 3 ? -1 : 1; pos[i * 12 + k * 3 + 1] = k < 2 ? -1 : 1; q[i * 8 + k * 2] = i; q[i * 8 + k * 2 + 1] = z; }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aQ', new THREE.BufferAttribute(q, 2)); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(MOUILLE.x, z, -MOUILLE.y), 6);
  const uTrace = Array.from({ length: N_TRACES }, () => new THREE.Vector4()), uA = { value: 0 };
  const mat = new THREE.ShaderMaterial({ uniforms: { uTrace: { value: uTrace }, uA, uSolNuit: SOL_NUIT_U.uSolNuit }, vertexShader: SOMMET, fragmentShader: PIXEL, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  mat.name = SOL_LAVE.nom; mat.userData.nue = true;
  const mesh = new THREE.Mesh(geo, mat); mesh.name = SOL_LAVE.nom; mesh.renderOrder = -4; mesh.matrixAutoUpdate = false; mesh.visible = false; scene.add(mesh);
  const reste = new Float32Array(N_TRACES);
  return (c, s, la, camera, dt) => {
    const d = hypot(camera.x - MOUILLE.x, camera.z + MOUILLE.y); mesh.visible = la && c.ouvert && enVue(d, mesh.visible);
    if (!mesh.visible) return;
    uA.value = Math.max(0, Math.min(1, (SOL_LAVE.fondu[1] - d) / (SOL_LAVE.fondu[1] - SOL_LAVE.fondu[0])));
    const T = traces(c);
    for (let i = 0; i < N_TRACES; i++) {
      const t = T[i];
      // une semelle neuve marque d'un coup ; sous la serpillière elle part en un quart de seconde
      if (t.vue) { reste[i] = humide(s.t - t.t0); } else reste[i] = Math.max(0, reste[i] - dt / SOL_LAVE.essuie);
      uTrace[i].set(t.x, t.y, t.h, reste[i] * t.pied);
    }
  };
};
