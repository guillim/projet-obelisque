// Particules (T1434) : un anneau de places, un seul dessin. Le processeur n'écrit qu'à la naissance ; la vie entière est calculée au sommet
// (vitesse, frein, poids, taille, fondu). Alpha prémultiplié : la même matière va de la fumée opaque à la lueur additive.
import * as THREE from 'three';
import { GLSL_IMAGE, IMAGE, SORTIE_IMAGE } from '../image';
import { COTE, uAtlas } from './atlas';

const N = 420, CH = 20;
export interface Naissance { x: number; y: number; z: number; vx: number; vy: number; vz: number; vie: number; t0: number; t1: number; image: number; r: number; v: number; b: number; a: number; poids: number; frein: number; /** 0 : matière, 1 : lumière. */ lueur: number; /** Longueur par m/s, 0 : rond. */ trait: number; attente: number }
export interface Particules { mesh: THREE.Mesh; /** Fiche à remplir avant `naitre()` ; remise à zéro après. */ n: Naissance; naitre(): void; pas(dt: number): void; vider(): void; liberer(): void }
const zero = (n: Naissance) => { n.vx = n.vy = n.vz = 0; n.vie = 0.5; n.t0 = 0.1; n.t1 = 0.2; n.image = 0; n.r = n.v = n.b = n.a = 1; n.poids = n.frein = n.lueur = n.trait = n.attente = 0; };
export function creerParticules(): Particules {
  const g = new THREE.InstancedBufferGeometry(), data = new Float32Array(N * CH), ib = new THREE.InstancedInterleavedBuffer(data, CH); ib.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['aOrigine', 'aVitesse', 'aForme', 'aCouleur', 'aLoi'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4)));
  const temps = { value: 0 }, mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...IMAGE, uAtlas: uAtlas(), uT: temps }, vertexShader: /* glsl */`
attribute vec4 aOrigine; attribute vec4 aVitesse; attribute vec4 aForme; attribute vec4 aCouleur; attribute vec4 aLoi; uniform float uT; varying vec2 vUv2; varying vec4 vC; varying vec3 vL;
void main() {
	float t = uT - aOrigine.w, u = t / aVitesse.w; if ( u < 0.0 || u >= 1.0 || aVitesse.w <= 0.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
	float d = max( aLoi.y, 0.001 ), e = exp( - d * t ); vec3 p = aOrigine.xyz + aVitesse.xyz * ( 1.0 - e ) / d, vel = aVitesse.xyz * e; p.y -= aLoi.x * t * t * 0.5; vel.y -= aLoi.x * t;
	float gr = 1.0 - ( 1.0 - u ) * ( 1.0 - u ), s = mix( aForme.x, aForme.y, gr ), h = fract( aForme.w * 7.31 ), a = h * 6.283 + ( h - 0.5 ) * t * 1.6; vec4 v = viewMatrix * vec4( p, 1.0 );
	if ( aLoi.w > 0.0 ) { vec3 q = mat3( viewMatrix ) * vel; float l = length( q.xy ) + 1e-4, lon = min( aLoi.w * length( vel ), 6.0 ); vec2 x = q.xy / l; lon = lon * l / length( q ) + s; s = max( s, - v.z * 0.0011 ); v.xy += x * position.y * lon + vec2( x.y, - x.x ) * position.x * s; }
	else v.xy += mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * position.xy * s;
	vec2 c = vec2( mod( aForme.z, ${COTE}.0 ), floor( aForme.z / ${COTE}.0 ) ); vUv2 = ( c + position.xy * 0.48 + 0.5 ) / ${COTE}.0; vC = vec4( aCouleur.rgb, aCouleur.a * ( 1.0 - u * u ) * ( aLoi.z > 0.5 ? 1.0 : min( 1.0, t / ( 0.02 + 0.07 * aVitesse.w * aVitesse.w ) ) ) ); 
	// grande lueur : elle s'éteint vers la ligne du sol, sinon le sol coupe son carré net
	float pied = aLoi.z > 0.9 && aForme.y > 1.0 ? dot( v.xy - ( viewMatrix * vec4( p, 1.0 ) ).xy, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xy ) / ( aForme.y * 0.14 ) + 1.0 : 4.0; vL = vec3( aLoi.z, u, pied ); gl_Position = projectionMatrix * v;
}`, fragmentShader: /* glsl */`${GLSL_IMAGE}
uniform sampler2D uAtlas; varying vec2 vUv2; varying vec4 vC; varying vec3 vL;
void main() { vec4 t = texture2D( uAtlas, vUv2 ); float a = clamp( t.r * 1.15 - vL.y * 0.25 * ( 1.0 - t.r ), 0.0, 1.0 ) * vC.a * smoothstep( 0.0, 1.6, vL.z ); if ( a < 0.004 ) discard; float k = ( 0.55 + 1.4 * t.b ) * ( 1.0 - 0.35 * vL.y );
	// le feu rougit en refroidissant (le vert puis le bleu tombent plus vite), sans quoi la courbe de film le rend jaune citron
	gl_FragColor = vec4( vC.rgb * ( vL.x > 0.01 ? vec3( k, k * k, k * k * k ) : vec3( 0.5 + 0.9 * clamp( t.g, 0.1, 0.95 ) ) ), 1.0 );
	${SORTIE_IMAGE}
	gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1.0 - vL.x ) );
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 6; mesh.visible = false; g.instanceCount = N; const n = { x: 0, y: 0, z: 0 } as Naissance; zero(n); let k = 0, sale0 = N, sale1 = 0, fin = 0, nb = 0;
  return {
    mesh, n,
    naitre() { const o = k * CH; data[o] = n.x; data[o + 1] = n.y; data[o + 2] = n.z; data[o + 3] = temps.value + n.attente; data[o + 4] = n.vx; data[o + 5] = n.vy; data[o + 6] = n.vz; data[o + 7] = n.vie; data[o + 8] = n.t0; data[o + 9] = n.t1; data[o + 10] = n.image; data[o + 11] = nb++ % 97; data[o + 12] = n.r; data[o + 13] = n.v; data[o + 14] = n.b; data[o + 15] = n.a; data[o + 16] = n.poids; data[o + 17] = n.frein; data[o + 18] = n.lueur; data[o + 19] = n.trait; sale0 = Math.min(sale0, k); sale1 = Math.max(sale1, k + 1); fin = Math.max(fin, temps.value + n.attente + n.vie); k = (k + 1) % N; zero(n); },
    pas(dt) { temps.value += dt; mesh.visible = temps.value < fin; if (sale1 > sale0) { ib.addUpdateRange(sale0 * CH, (sale1 - sale0) * CH); ib.needsUpdate = true; sale0 = N; sale1 = 0; } },
    vider() { data.fill(0); temps.value = 0; fin = 0; sale0 = 0; sale1 = N; k = 0; },
    liberer() { g.dispose(); mat.dispose(); },
  };
}
