// Flamme de bouche à la première personne (T1434) : trois images croisées dans la projection de l'arme, 50 ms, une forme au hasard par coup.
import * as THREE from 'three';
import { GLSL_IMAGE, IMAGE, SORTIE_IMAGE } from '../image';
import type { ArmeId } from '@shared/assaut/types';
import { CASE, COTE, uAtlas } from './atlas';

const TAILLE: Partial<Record<ArmeId, number>> = { pistolet: 0.7, pistolet_lourd: 1, pm: 0.75, pompe: 1.5, assaut: 1.1, carabine: 0.85, precision: 1.7 };
export function creerFlamme(proj: { value: THREE.Matrix4 }) {
  // quatre plans : face à l'œil, puis deux langues le long du canon ; aCoin.z : plan
  const p: number[] = [], c: number[] = [], ix: number[] = [];
  for (let k = 0; k < 3; k++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { if (k === 0) p.push(x, y, 0); else p.push(k === 1 ? x * 0.42 : 0, k === 2 ? x * 0.42 : 0, -(y + 1) * 1.15); c.push(x * 0.5 + 0.5, y * 0.5 + 0.5, k); } const a = k * 4; ix.push(a, a + 1, a + 2, a, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aCoin', new THREE.BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix);
  const u = { ...IMAGE, uProj: proj, uAtlas: uAtlas(), uVie: { value: 0 }, uTour: { value: 0 }, uCase: { value: 0 }, uTaille: { value: 0.1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: /* glsl */`
attribute vec3 aCoin; uniform mat4 uProj; uniform float uTour; uniform float uTaille; uniform float uCase; varying vec2 vUv2;
void main() {
	float co = cos( uTour ), si = sin( uTour ); vec3 q = position; if ( aCoin.z < 0.5 ) q.xy = mat2( co, si, - si, co ) * q.xy; else q.xy = mat2( co, si, - si, co ) * q.xy;
	vec4 v = modelViewMatrix * vec4( q * uTaille, 1.0 ); float k = aCoin.z < 0.5 ? uCase : float( ${CASE.flamme} ) + mod( uCase + aCoin.z, 4.0 );
	vUv2 = ( vec2( mod( k, ${COTE}.0 ), floor( k / ${COTE}.0 ) ) + aCoin.xy * 0.96 + 0.02 ) / ${COTE}.0; gl_Position = uProj * v; gl_Position.z = gl_Position.z * 0.04 - gl_Position.w * 0.955;
}`, fragmentShader: /* glsl */`${GLSL_IMAGE}
uniform sampler2D uAtlas; uniform float uVie; varying vec2 vUv2;
void main() { vec4 t = texture2D( uAtlas, vUv2 ); gl_FragColor = vec4( mix( vec3( 1.0, 0.24, 0.04 ), vec3( 1.0, 0.86, 0.6 ), t.b ) * ( 1.1 + 4.5 * t.b ) * t.r * uVie, 1.0 );
	${SORTIE_IMAGE}
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = -19; mesh.matrixAutoUpdate = false; mesh.visible = false; let taille = 1, n = 0; const pos = new THREE.Vector3();
  return {
    mesh, eteindre() { mesh.visible = false; }, liberer() { g.dispose(); mat.dispose(); },
    partir(a: ArmeId) { taille = TAILLE[a] ?? 1; n++; u.uTour.value = (n * 2.399) % 6.283; u.uCase.value = CASE.etoile + n % 4; },
    pas(bouche: THREE.Vector3, arme: THREE.Matrix4, t: number, visible: boolean, vise: boolean) { mesh.visible = visible && t < 0.05; if (!mesh.visible) return; const d = t / 0.05; u.uVie.value = (1 - d * d) * (vise ? 0.6 : 1); u.uTaille.value = (vise ? 0.105 : 0.15) * taille * (0.85 + t * 7); mesh.matrix.copy(arme).setPosition(pos.copy(bouche)); mesh.matrixWorldNeedsUpdate = true; },
  };
}
