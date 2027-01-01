// Ombres portées des soldats (T1434) : le corps allégé, vu du soleil, dans une case d'une petite image, posée au sol d'un seul quadrilatère par
// soldat. Pas de carte d'ombre : l'ombre suit les jambes, l'arme et les chutes, se floute en s'éloignant des pieds, et s'efface à l'ombre.
import * as THREE from 'three';
import { mondeAssaut, support } from '@shared/assaut/collision';
import type { EtatPartie } from '@shared/assaut/types';
import { SOLEIL } from './lumiere';
import type { Objets } from './objets';
import { MAX, OS_GLSL, type Soldats } from './soldats';

const CL = 128, CH = 96, COL = 5, LIG = 2;
/** Case, en mètres : le long de l'ombre de −1,3 à 2,9, en travers ± 1,55. */
const L0 = -1.3, L1 = 2.9, TR = 1.55;
export interface Ombres { mesh: THREE.Mesh; pas(r: THREE.WebGLRenderer, e: EtatPartie, s: Soldats): void; /** Programmes et géométries envoyés à la carte avant la manche. */ chauffer(r: THREE.WebGLRenderer): void; liberer(): void }
export function creerOmbres(soldats: Soldats, objets: Objets): Ombres {
  const monde = mondeAssaut(), rt = new THREE.WebGLRenderTarget(CL * COL, CH * LIG, { depthBuffer: false, generateMipmaps: false, format: THREE.RedFormat }), n = Math.sqrt(SOLEIL.x * SOLEIL.x + SOLEIL.y * SOLEIL.y);
  const pied = Array.from({ length: MAX }, () => new THREE.Vector4()), uPied = { value: pied }, uDir = { value: new THREE.Vector3(-SOLEIL.x / n, SOLEIL.y / n, n / SOLEIL.z) };
  // du monde à la case : le point glisse le long du soleil jusqu'au sol du soldat
  const PROJ = /* glsl */`
uniform vec4 uPied[ ${MAX} ]; uniform vec3 uDir; varying vec2 vCase;
vec4 caser( vec3 w, int k ) { vec4 p = uPied[ k ]; vec2 d = w.xz - p.xz + uDir.xy * uDir.z * max( 0.0, w.y - p.y ); vec2 c = vec2( ( dot( d, uDir.xy ) - ( ${L0} ) ) / ${(L1 - L0).toFixed(2)}, dot( d, vec2( - uDir.y, uDir.x ) ) / ${(TR * 2).toFixed(2)} + 0.5 ); vCase = c; vec2 o = vec2( float( k % ${COL} ), float( k / ${COL} ) ); return vec4( ( o + c ) / vec2( ${COL}.0, ${LIG}.0 ) * 2.0 - 1.0, 0.0, p.w > 0.0 ? 1.0 : -1.0 ); }`;
  const F = 'varying vec2 vCase; void main() { vec2 a = min( vCase, 1.0 - vCase ); if ( min( a.x, a.y ) < 0.02 ) discard; gl_FragColor = vec4( 1.0 ); }', base = { depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false } as const;
  const mC = new THREE.ShaderMaterial({ ...base, uniforms: { uOs: soldats.uOs, uPied, uDir }, vertexShader: `${OS_GLSL}\n${PROJ}\nvoid main() { gl_Position = caser( ( peau() * vec4( position, 1.0 ) ).xyz, int( aSoldat.x + 0.5 ) ); }`, fragmentShader: F });
  const places = objets.M.length, mO = new THREE.ShaderMaterial({ ...base, uniforms: { uM: { value: objets.M }, uPied, uDir }, vertexShader: `attribute vec2 aPlace; uniform mat4 uM[ ${places} ];\n${PROJ}\nvoid main() { int k = int( aPlace.x + 0.5 ); gl_Position = caser( ( uM[ k ] * vec4( position, 1.0 ) ).xyz, k ); }`, fragmentShader: F });
  const scene = new THREE.Scene(), cam = new THREE.Camera(), rangs = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), rangsD = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), lots = soldats.loins.map((s, k) => { const g = new THREE.InstancedBufferGeometry(); g.index = s.index; g.setAttribute('position', s.attributes.position); g.setAttribute('aOs', s.attributes.aOs); g.setAttribute('aSoldat', k ? rangsD : rangs); const m = new THREE.Mesh(g, mC); m.frustumCulled = false; scene.add(m); return g; });
  // seules les armes tenues font une ombre : elles occupent les premières places, la suite n'est pas envoyée
  const gO = new THREE.BufferGeometry(), gS = objets.mesh.geometry; gO.index = gS.index; gO.setAttribute('position', gS.attributes.position); gO.setAttribute('aPlace', gS.attributes.aPlace);
  const mo = new THREE.Mesh(gO, mO); mo.frustumCulled = false; scene.add(mo);
  // au sol
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const aP = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aR = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aF = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); g.setAttribute('aPied', aP); g.setAttribute('aRect', aR); g.setAttribute('aForce', aF); for (const a of [aP, aR, aF, rangs, rangsD]) a.setUsage(THREE.DynamicDrawUsage);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uImage: { value: rt.texture }, uDir }, vertexShader: /* glsl */`
attribute vec4 aPied; attribute vec4 aRect; attribute vec2 aForce; uniform vec3 uDir; varying vec2 vCase; varying vec2 vO; varying vec2 vSol; varying vec4 vRect; varying vec3 vF;
void main() { float l = mix( ${L0}, ${L1.toFixed(1)}, position.x ), t = ( position.y * 2.0 - 1.0 ) * ${TR}; vec2 q = aPied.xz + uDir.xy * l + vec2( - uDir.y, uDir.x ) * t; vCase = position.xy; vO = vec2( mod( aPied.w, ${COL}.0 ), floor( aPied.w / ${COL}.0 + 0.001 ) ); vSol = q; vRect = aRect; vF = vec3( aForce, length( vec2( l, t ) ) ); gl_Position = projectionMatrix * viewMatrix * vec4( q.x, aPied.y + 0.008, q.y, 1.0 ); }`, fragmentShader: /* glsl */`
uniform sampler2D uImage; uniform vec3 uDir; varying vec2 vCase; varying vec2 vO; varying vec2 vSol; varying vec4 vRect; varying vec3 vF;
float lire( vec2 c ) { return texture2D( uImage, ( vO + clamp( c, 0.015, 0.985 ) ) / vec2( ${COL}.0, ${LIG}.0 ) ).r; }
void main() {
	if ( vSol.x < vRect.x || vSol.y < vRect.y || vSol.x > vRect.z || vSol.y > vRect.w ) discard;
	float r = 0.0035 + 0.011 * clamp( vF.z / 2.4, 0.0, 1.0 ); vec2 e = vec2( r, r * 1.35 );
	float o = ( lire( vCase ) * 2.0 + lire( vCase + e * vec2( 0.9, 0.5 ) ) + lire( vCase + e * vec2( -0.5, 0.9 ) ) + lire( vCase + e * vec2( -0.9, -0.5 ) ) + lire( vCase + e * vec2( 0.5, -0.9 ) ) ) / 6.0;
	float pres = smoothstep( 0.62, 0.0, vF.z ) * vF.y * 0.38, a = 1.0 - ( 1.0 - o * vF.x * 0.62 ) * ( 1.0 - pres ); if ( a < 0.01 ) discard; gl_FragColor = vec4( 0.012, 0.014, 0.026, a );
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1; const blanc = new THREE.Color(0, 0, 0), avant = new THREE.Color();
  return {
    mesh,
    chauffer(r) { lots[0].instanceCount = lots[1].instanceCount = g.instanceCount = 1; const c = r.getRenderTarget(); r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(c); },
    liberer() { rt.dispose(); mC.dispose(); mO.dispose(); mat.dispose(); g.dispose(); gO.dispose(); lots[0].dispose(); lots[1].dispose(); },
    pas(r, e, s) {
      let nq = 0, na = 0, nd = 0; const P = aP.array, R = aR.array, Fo = aF.array;
      for (let i = 0; i < MAX; i++) {
        const q = e.soldats[i], p = pied[i]; p.w = 0; if (!q || !s.vus[i]) continue;
        const b = support(monde, q.x, q.y, q.z + 0.05), sol = b < 0 ? 0 : monde.boites[b].z1, h = q.z - sol; if (h > 2.5) continue;
        p.set(q.x, sol, -q.y, 1); const k = nq++ * 4; P[k] = q.x; P[k + 1] = sol; P[k + 2] = -q.y; P[k + 3] = i; if (b < 0) { R[k] = R[k + 1] = -1e4; R[k + 2] = R[k + 3] = 1e4; } else { const B = monde.boites[b]; R[k] = B.x0; R[k + 1] = -B.y1; R[k + 2] = B.x1; R[k + 3] = -B.y0; }
        Fo[k / 2] = s.jour[i]; Fo[k / 2 + 1] = Math.max(0, 1 - h * 1.2) * (q.vivant ? 1 : 0.4);
        if (s.jour[i] > 0.02) { if (q.camp === 'attaque') rangs.array[na++ * 4] = i; else rangsD.array[nd++ * 4] = i; }
      }
      g.instanceCount = nq; mesh.visible = nq > 0; if (!nq) return; aP.needsUpdate = aR.needsUpdate = aF.needsUpdate = rangs.needsUpdate = rangsD.needsUpdate = true; lots[0].instanceCount = na; lots[1].instanceCount = nd; scene.children[0].visible = na > 0; scene.children[1].visible = nd > 0; gO.setDrawRange(0, objets.avant(MAX)); mo.visible = gO.drawRange.count > 0;
      const cible = r.getRenderTarget(), al = r.getClearAlpha(), xr = r.autoClear; r.getClearColor(avant); r.setRenderTarget(rt); r.setClearColor(blanc, 0); r.autoClear = true; r.render(scene, cam); r.setRenderTarget(cible); r.setClearColor(avant, al); r.autoClear = xr;
    },
  };
}
