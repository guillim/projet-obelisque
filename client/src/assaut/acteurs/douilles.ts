// Douilles éjectées (T1434) : 24 places, un seul dessin, deux rebonds puis elles restent au sol quelques secondes.
import * as THREE from 'three';
import { dessinerDouille } from './armes-petites';
import { MATIERE, SOMMET, SORTIE, uniformes } from './lumiere';
import { Mailleur } from './mailleur';

const N = 24, VIE = 6;
export interface Douilles { mesh: THREE.Mesh; /** Position et vitesse dans la scène, hauteur du sol, longueur, retard avant la sortie (s). */ jeter(p: THREE.Vector3, vx: number, vy: number, vz: number, sol: number, long: number, jour: number, attente: number): void; pas(dt: number): void; vider(): void; liberer(): void }
export function creerDouilles(): Douilles {
  const m = new Mailleur(false); m.leger = true; dessinerDouille(m); const s = m.geometrie(), g = new THREE.InstancedBufferGeometry(); g.index = s.index; for (const k of ['position', 'normal', 'uv', 'aTeinte', 'aMat']) g.setAttribute(k, s.attributes[k]);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); for (const a of [aP, aQ]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aOu', aP); g.setAttribute('aTour', aQ); g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({ fog: true, defines: { LOIN: '' }, uniforms: uniformes(), vertexShader: /* glsl */`
${SOMMET}
attribute vec4 aOu; attribute vec4 aTour;
#include <fog_pars_vertex>
mat3 tour( float a, float b ) { float c = cos( a ), s = sin( a ), d = cos( b ), t = sin( b ); return mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c ) * mat3( 1.0, 0.0, 0.0, 0.0, d, t, 0.0, - t, d ); }
void main() { mat3 r = tour( aTour.x, aTour.y ); vec4 w = vec4( r * ( position * aOu.w ) + aOu.xyz, 1.0 ); habiller( w.xyz, r * normal, aTour.z ); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
}`, fragmentShader: /* glsl */`
${MATIERE}
#include <fog_pars_fragment>
void main() { gl_FragColor = vec4( matiere( vec3( 0.0 ) ), 1.0 );
	${SORTIE}
}` }), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false;
  // x, y, z, vx, vy, vz, sol, longueur, âge, cap, roulis, vitesse de roulis
  const D = new Float32Array(N * 12).fill(99), P = aP.array, Q = aQ.array; let n = 0;
  return {
    mesh, vider() { D.fill(99); P.fill(0); mesh.visible = false; }, liberer() { g.dispose(); s.dispose(); mat.dispose(); },
    jeter(p, vx, vy, vz, sol, long, jour, attente) { const o = n * 12; D[o] = p.x; D[o + 1] = p.y; D[o + 2] = p.z; D[o + 3] = vx; D[o + 4] = vy; D[o + 5] = vz; D[o + 6] = sol + long * 0.18; D[o + 7] = long; D[o + 8] = -attente; D[o + 9] = n * 2.4; D[o + 10] = n; D[o + 11] = 18 + n % 5 * 4; Q[n * 4 + 2] = jour; n = (n + 1) % N; },
    pas(dt) {
      let vu = false;
      for (let k = 0; k < N; k++) {
        const o = k * 12, q = k * 4; D[o + 8] += dt; const a = D[o + 8]; if (a < 0 || a > VIE) { P[q + 3] = 0; if (a < 0) vu = true; continue; } vu = true;
        D[o + 4] -= 9.8 * dt; D[o] += D[o + 3] * dt; D[o + 1] += D[o + 4] * dt; D[o + 2] += D[o + 5] * dt; D[o + 10] += D[o + 11] * dt;
        if (D[o + 1] < D[o + 6]) { D[o + 1] = D[o + 6]; if (D[o + 4] < -0.6) { D[o + 4] *= -0.34; D[o + 3] *= 0.5; D[o + 5] *= 0.5; D[o + 11] *= 0.5; } else { D[o + 3] = D[o + 4] = D[o + 5] = D[o + 11] = 0; D[o + 10] -= Math.sin(D[o + 10]) * Math.cos(D[o + 10]) * Math.min(1, dt * 20); } }
        P[q] = D[o]; P[q + 1] = D[o + 1]; P[q + 2] = D[o + 2]; P[q + 3] = D[o + 7] * Math.min(1, (VIE - a) * 2); Q[q] = D[o + 9]; Q[q + 1] = D[o + 10];
      }
      mesh.visible = vu; if (vu) aP.needsUpdate = aQ.needsUpdate = true;
    },
  };
}
