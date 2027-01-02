// Nuages de fumigène (T1434) : l'épaisseur traversée par le regard est calculée (sphère coupée par le sol), sans pas de rayon. Trois tranches par
// nuage, du fond vers l'œil : un corps à l'intérieur disparaît peu à peu. Un seul dessin, deux lectures de texture par point.
import * as THREE from 'three';
import { GLSL_IMAGE, IMAGE, SORTIE_IMAGE } from '../image';
import type { EtatPartie } from '@shared/assaut/types';
import { LUMIERE, uDetail } from './lumiere';

const MAXN = 6, TR = 3;
export interface Fumees { mesh: THREE.Mesh; pas(dt: number, e: EtatPartie, cam: THREE.PerspectiveCamera): void; vider(): void; liberer(): void }
export function creerFumees(): Fumees {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * TR * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * TR * 4), 4); aC.setUsage(THREE.DynamicDrawUsage); aS.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCentre', aC); g.setAttribute('aTranche', aS); g.instanceCount = 0;
  const temps = { value: 0 }, mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...IMAGE, uDetail: uDetail(), uT: temps, uSoleil: LUMIERE.uSoleil, uCouleurSoleil: LUMIERE.uCouleurSoleil, uCiel: LUMIERE.uCiel, uRenvoi: LUMIERE.uRenvoi }, vertexShader: /* glsl */`
attribute vec4 aCentre; attribute vec4 aTranche; varying vec3 vMonde; varying vec4 vCentre; varying vec4 vTranche; varying float vPas;
void main() { vec3 c = ( viewMatrix * vec4( aCentre.xyz, 1.0 ) ).xyz; float z = aTranche.x, d = length( c ), r = aCentre.w, l; vec3 v;
	// à l'intérieur ou tout près, la tranche couvre l'écran
	if ( d < r * 1.35 ) { l = z * 1.5; v = vec3( position.x * l / projectionMatrix[ 0 ][ 0 ] * 0.8, position.y * l / projectionMatrix[ 1 ][ 1 ] * 0.8, - z ); } else { l = r * d / sqrt( d * d - r * r ) * 1.12; vec2 k = c.xy * ( z / - c.z ); v = vec3( k + position.xy * l * z / - c.z * 1.1, - z ); }
	vMonde = ( inverse( viewMatrix ) * vec4( v, 1.0 ) ).xyz; vCentre = aCentre; vTranche = aTranche; vPas = z; gl_Position = projectionMatrix * vec4( v, 1.0 ); }`, fragmentShader: /* glsl */`${GLSL_IMAGE}
uniform sampler2D uDetail; uniform float uT; uniform vec3 uSoleil; uniform vec3 uCouleurSoleil; uniform vec3 uCiel; uniform vec3 uRenvoi; varying vec3 vMonde; varying vec4 vCentre; varying vec4 vTranche; varying float vPas;
void main() {
	vec3 D = vMonde - cameraPosition; float l = length( D ); D /= l; float k = l / vPas, r = vCentre.w; vec3 o = cameraPosition - vCentre.xyz; o.y *= 1.18; vec3 De = vec3( D.x, D.y * 1.18, D.z ); float a = dot( De, De ), b = dot( o, De ), q = b * b - a * ( dot( o, o ) - r * r ); if ( q <= 0.0 ) discard; q = sqrt( q );
	float t0 = max( ( - b - q ) / a, vTranche.x * k ), t1 = min( ( - b + q ) / a, vTranche.y * k ), sol = vTranche.z; if ( D.y < -0.0001 ) t1 = min( t1, ( sol - cameraPosition.y ) / D.y ); if ( t1 <= t0 ) discard;
	float e0 = max( ( - b - q ) / a, 0.0 ); vec3 p = ( o + De * e0 ) / r, m = ( o + De * ( - b / a ) ) / r; vec2 w = vec2( uT * 0.012, - uT * 0.02 );
	float n1 = texture2D( uDetail, ( p.xy + p.zy * 0.7 ) * 0.2 + w + vCentre.x ).g, n2 = texture2D( uDetail, vec2( p.x - p.z, p.y * 1.3 + p.z ) * 0.45 - w * 1.7 ).g, n = n1 * 0.6 + n2 * 0.4, bord = 1.0 - dot( m, m );
	float dens = smoothstep( 0.0, 0.42, bord + ( n - 0.5 ) * 0.85 ), al = ( 1.0 - exp( - ( t1 - t0 ) * dens * 1.9 ) ) * vTranche.w; if ( al < 0.006 ) discard;
	float lu = clamp( dot( normalize( p + vec3( n1, n2, n ) * 1.1 - 0.55 ), uSoleil ) * 0.5 + 0.5 + ( n - 0.5 ) * 0.6, 0.0, 1.0 ); vec3 c = vec3( 0.62, 0.6, 0.57 ) * ( uCouleurSoleil * lu * 0.55 + mix( uRenvoi, uCiel, p.y * 0.4 + 0.5 ) * ( 0.55 + 0.35 * n ) );
	gl_FragColor = vec4( c, al );
	${SORTIE_IMAGE}
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 4; mesh.visible = false; const nums = new Int32Array(MAXN).fill(-1), ages = new Float32Array(MAXN), dist = new Float32Array(MAXN), ordre = new Uint8Array(MAXN);
  return {
    mesh, vider() { nums.fill(-1); mesh.visible = false; }, liberer() { g.dispose(); mat.dispose(); },
    pas(dt, e, cam) {
      temps.value += dt; const nb = Math.min(MAXN, e.fumees.length), c = cam.matrixWorld.elements; let n = 0;
      for (let k = 0; k < nb; k++) { const f = e.fumees[k]; if (nums[k] !== f.num) { let a = 0; for (let j = k + 1; j < MAXN; j++) if (nums[j] === f.num) a = ages[j]; nums[k] = f.num; ages[k] = a; } ages[k] += dt; dist[k] = (f.x - c[12]) * -c[8] + (f.z + f.rayon * 0.4 - c[13]) * -c[9] + (-f.y - c[14]) * -c[10]; let j = k; while (j > 0 && dist[ordre[j - 1]] < dist[k]) { ordre[j] = ordre[j - 1]; j--; } ordre[j] = k; }
      for (let j = nb; j < MAXN; j++) nums[j] = -1;
      for (let j = 0; j < nb; j++) {
        const i = ordre[j], f = e.fumees[i], r = f.rayon * (1 - 0.85 * Math.exp(-ages[i] * 2.6)), d = dist[i]; if (d < -r) continue; const z0 = Math.max(0.3, d - r), z1 = d + r, al = Math.min(1, f.restant / 2.5); if (z1 <= z0) continue;
        for (let t = TR - 1; t >= 0; t--) { const k = n++ * 4, C = aC.array, S = aS.array; C[k] = f.x; C[k + 1] = f.z + r * 0.42; C[k + 2] = -f.y; C[k + 3] = r; S[k] = z0 + (z1 - z0) * t / TR; S[k + 1] = t === TR - 1 ? 1e4 : z0 + (z1 - z0) * (t + 1) / TR; S[k + 2] = f.z; S[k + 3] = al; }
      }
      g.instanceCount = n; mesh.visible = n > 0; if (n) aC.needsUpdate = aS.needsUpdate = true;
    },
  };
}
