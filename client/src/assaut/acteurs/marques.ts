// Marques posées sur le décor (T1434) : trous de balle, sang, suie. Un seul dessin, un anneau de places ; chaque marque est coupée au bord de la
// face qui la porte, elle ne flotte jamais dans le vide. Lumière figée à la pose (soleil ou ombre, orientation de la face).
import * as THREE from 'three';
import { GLSL_IMAGE, IMAGE, SORTIE_IMAGE } from '../image';
import { mondeAssaut, rayon } from '@shared/assaut/collision';
import { CASE, COTE, uAtlas } from './atlas';
import { LUMIERE, SOLEIL } from './lumiere';

const N = 180, CH = 16;
export interface Marques {
  mesh: THREE.Mesh;
  /** Point et normale du jeu, boîte touchée (−1 : sol) ; `vif` vrai : couleur sans part d'ombre ; `pousse` : durée de croissance (s). */
  poser(x: number, y: number, z: number, nx: number, ny: number, nz: number, boite: number, taille: number, image: number, angle: number, r: number, v: number, b: number, a: number, pousse?: number): void;
  /** Lumière reçue par une face : écrite dans `l`. */
  eclairer(x: number, y: number, z: number, nx: number, ny: number, nz: number): THREE.Color; l: THREE.Color;
  pas(dt: number): void; vider(): void; liberer(): void;
}
export function creerMarques(): Marques {
  const monde = mondeAssaut(), g = new THREE.InstancedBufferGeometry(), data = new Float32Array(N * CH), ib = new THREE.InstancedInterleavedBuffer(data, CH); ib.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['aPos', 'aNorm', 'aTeinte', 'aBord'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4)));
  // aNorm : axe (0 x, 1 y, 2 z, signé par le rang), angle, image, naissance (négative : pousse lentement)
  const temps = { value: 0 }, mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { ...IMAGE, uAtlas: uAtlas(), uT: temps, uSoleil: LUMIERE.uSoleil }, vertexShader: /* glsl */`
attribute vec4 aPos; attribute vec4 aNorm; attribute vec4 aTeinte; attribute vec4 aBord; uniform float uT; varying vec2 vUv2; varying vec2 vP; varying vec4 vC; varying vec4 vBord; varying float vCase;
void main() {
	if ( aPos.w <= 0.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
	float axe = floor( aNorm.x * 0.5 ), sg = mod( aNorm.x, 2.0 ) < 0.5 ? 1.0 : -1.0; vec3 T = axe < 0.5 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ), B = axe < 1.5 && axe > 0.5 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, 1.0, 0.0 ), n = ( axe < 0.5 ? vec3( 1.0, 0.0, 0.0 ) : axe < 1.5 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 0.0, 0.0, 1.0 ) ) * sg;
	float s = aPos.w; if ( aNorm.w < 0.0 ) { float u = clamp( ( uT + aNorm.w ) / 9.0, 0.0, 1.0 ); s *= sqrt( u ) * ( 1.25 - 0.25 * u ); }
	float c = cos( aNorm.y ), q = sin( aNorm.y ); vec2 p = mat2( c, q, - q, c ) * position.xy * s; vP = p; vBord = aBord; vC = aTeinte; vCase = aNorm.z;
	vUv2 = ( vec2( mod( aNorm.z, ${COTE}.0 ), floor( aNorm.z / ${COTE}.0 ) ) + position.xy * 0.48 + 0.5 ) / ${COTE}.0; 
	// le décor dessine ses planches un peu en avant de la boîte de collision : la profondeur, et elle seule, avance de 5 cm vers l'œil
	vec4 v = viewMatrix * vec4( aPos.xyz + T * p.x + B * p.y + n * 0.004, 1.0 ), pres = projectionMatrix * vec4( v.xyz * ( 1.0 - min( 0.05 / length( v.xyz ), 0.5 ) ), 1.0 ); gl_Position = projectionMatrix * v; gl_Position.z = pres.z / pres.w * gl_Position.w;
}`, fragmentShader: /* glsl */`${GLSL_IMAGE}
uniform sampler2D uAtlas; varying vec2 vUv2; varying vec2 vP; varying vec4 vC; varying vec4 vBord; varying float vCase;
void main() {
	if ( vP.x < vBord.x || vP.x > vBord.y || vP.y < vBord.z || vP.y > vBord.w ) discard;
	vec4 t = texture2D( uAtlas, vUv2 ); float a = t.r * vC.a; if ( a < 0.01 ) discard; float trou = step( ${CASE.trou - 0.5}, vCase );
	vec3 c = vC.rgb * mix( 0.62 + 0.55 * t.g, mix( 0.16, 1.45, t.b ) * ( 0.6 + 0.8 * t.g ), trou ); c += ( 1.0 - trou ) * 0.05 * smoothstep( 0.7, 0.35, t.g ) * vC.a; gl_FragColor = vec4( c, a );
	${SORTIE_IMAGE}
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2.5; mesh.visible = false; g.instanceCount = 0; let k = 0, nb = 0, sale0 = N, sale1 = 0; const o = { x: 0, y: 0, z: 0 }, l = new THREE.Color(), S = LUMIERE.uCouleurSoleil.value, C = LUMIERE.uCiel.value, R = LUMIERE.uRenvoi.value;
  const m: Marques = {
    mesh, l,
    eclairer(x, y, z, nx, ny, nz) { const nl = nx * SOLEIL.x + ny * SOLEIL.y + nz * SOLEIL.z; o.x = x + nx * 0.05; o.y = y + ny * 0.05; o.z = z + nz * 0.05; const f = nl > 0.02 && rayon(monde, o, SOLEIL, 70, undefined, false) < 0 ? nl : 0, h = nz * 0.5 + 0.5; l.r = S.r * f + 0.62 * (R.r + (C.r - R.r) * h); l.g = S.g * f + 0.62 * (R.g + (C.g - R.g) * h); l.b = S.b * f + 0.62 * (R.b + (C.b - R.b) * h); return l; },
    poser(x, y, z, nx, ny, nz, boite, taille, image, angle, r, v, b, a, pousse = 0) {
      const q = k * CH, axe = Math.abs(nz) > 0.5 ? 1 : Math.abs(nx) > 0.5 ? 0 : 2, sg = axe === 1 ? nz : axe === 0 ? nx : -ny; m.eclairer(x, y, z, nx, ny, nz); k = (k + 1) % N; nb = Math.min(N, nb + 1);
      data[q] = x; data[q + 1] = z; data[q + 2] = -y; data[q + 3] = taille; data[q + 4] = axe * 2 + (sg < 0 ? 1 : 0); data[q + 5] = angle; data[q + 6] = image; data[q + 7] = pousse > 0 ? -temps.value - 0.001 : temps.value; data[q + 8] = r * l.r; data[q + 9] = v * l.g; data[q + 10] = b * l.b; data[q + 11] = a;
      const d = q + 12; if (boite < 0) { data[d] = -99; data[d + 1] = 99; data[d + 2] = -99; data[d + 3] = 99; } else { const B = monde.boites[boite]; if (axe === 0) { data[d] = y - B.y1; data[d + 1] = y - B.y0; } else { data[d] = B.x0 - x; data[d + 1] = B.x1 - x; } if (axe === 1) { data[d + 2] = y - B.y1; data[d + 3] = y - B.y0; } else { data[d + 2] = B.z0 - z; data[d + 3] = B.z1 - z; } }
      // un mur s'arrête au sol
      if (axe !== 1) data[d + 2] = Math.max(data[d + 2], -z); const i = q / CH; sale0 = Math.min(sale0, i); sale1 = Math.max(sale1, i + 1);
    },
    pas(dt) { temps.value += dt; g.instanceCount = nb; mesh.visible = nb > 0; if (sale1 > sale0) { ib.addUpdateRange(sale0 * CH, (sale1 - sale0) * CH); ib.needsUpdate = true; sale0 = N; sale1 = 0; } },
    vider() { data.fill(0); k = nb = 0; temps.value = 0; sale0 = 0; sale1 = N; },
    liberer() { g.dispose(); mat.dispose(); },
  };
  return m;
}
