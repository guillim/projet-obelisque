// Décor de l'Assaut (T1433) : le ciel du soir et la poussière dans les rais de soleil. Un appel chacun.
import * as THREE from 'three';
import { GLSL_IMAGE, SORTIE_IMAGE } from '../image';
import { GLSL_CIEL, type Uniformes } from './matiere';
import type { Entete } from './lecture';

/** Un triangle au fond de l'image, dessiné après le décor : seuls les pixels laissés libres coûtent. */
export function ciel(u: Uniformes): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
  const m = new THREE.ShaderMaterial({
    name: 'assaut-ciel', depthWrite: false, uniforms: u,
    vertexShader: /* glsl */`varying vec3 vD; void main() { vec4 v = vec4(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1., 0.); vD = (v * viewMatrix).xyz; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */`uniform sampler2D uNuages; uniform float uTemps; varying vec3 vD; ${GLSL_CIEL} ${GLSL_IMAGE}
void main() {
  vec3 d = normalize(vD); float h = clamp(d.y, 0., 1.), s = max(dot(d, uSoleil), 0.), a = atan(d.z, d.x) / 6.2831853, e = asin(h) / 1.5708;
  vec3 c = cielDe(d) * vec3(.66, .74, .84);
  vec2 q = vec2(a + uTemps * .00012, (1. - clamp(e * 1.15, .004, .996)) * .5);
  float n = texture2D(uNuages, q).r, l = texture2D(uNuages, q + vec2(0., .5)).r, s2 = s * s; s2 *= s2;
  // flanc au soleil presque blanc, ventre gris-bleu, liseré brillant devant le soleil
  vec3 nuage = mix(vec3(.3, .35, .43), vec3(1.02, .98, .92), l * l) + uLueur * s2 * s2 * (.3 + .9 * (1. - n));
  c = mix(c, nuage, n * smoothstep(1., .75, h) * .94);
  c += vec3(1., .86, .66) * (pow(s, 90.) * .5 + pow(s, 1400.) * 14.) * (1. - .8 * n);
  // colonne de fumée, loin derrière les toits : la même image de nuages, étirée et qui monte
  float x = a + .194 - .05 * e * e - .006 * sin(e * 40.), w = .006 + .05 * e;
  if (abs(x) < w && e < .5) {
    float f = texture2D(uNuages, vec2(x * 2.1 + .31, .33 - .1 * fract(e * 1.6 - uTemps * .004))).r, bord = 1. - x * x / (w * w);
    c = mix(c, mix(vec3(.13, .13, .14), vec3(.42, .42, .43), e * 2.), clamp(bord * (.45 + .8 * f), 0., 1.) * smoothstep(.5, .12, e) * .8);
  }
  // voile au ras des toits, puis la ville dans la brume
  c = mix(c, brumeDe(s), exp(-h * 7.) * .75);
  c = mix(c, vec3(.3, .31, .32), smoothstep(.0, -.35, d.y));
  gl_FragColor = vec4(c, 1.);
  ${SORTIE_IMAGE}
}`,
  });
  const o = new THREE.Mesh(g, m); o.name = 'assaut-ciel'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 1;
  return o;
}
const GRAINS = 420, COTE = 15;
/** Grains en suspension autour de la caméra, éclairés seulement là où la grille de soleil dit qu'il passe. */
export function poussiere(u: Uniformes, t: Entete, soleil: Uint8Array): { points: THREE.Points; liberer(): void } {
  const [nx, ny, x0, y0] = t.grille, T = new THREE.DataTexture(soleil, nx, ny * 4, THREE.RedFormat); T.unpackAlignment = 1; T.needsUpdate = true;
  const A = new Float32Array(GRAINS * 3); let g = 1433; for (let i = 0; i < A.length; i++) { g = (g * 16807) % 2147483647; A[i] = g / 2147483647 * COTE; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(A, 3));
  const m = new THREE.ShaderMaterial({
    name: 'assaut-poussiere', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uGrille: { value: T }, uEmprise: { value: new THREE.Vector4(x0, y0, nx, ny) }, uPixels: { value: 1 } },
    vertexShader: /* glsl */`uniform sampler2D uGrille; uniform vec4 uEmprise; uniform float uTemps, uPixels; varying float vA; ${GLSL_CIEL}
void main() {
  vec3 o = cameraPosition - ${(COTE / 2).toFixed(2)}, v = position + vec3(.11, -.03, .07) * uTemps + .25 * sin(uTemps * .31 + position.yzx * 2.1), p = o + mod(v - o, ${COTE.toFixed(1)});
  vec2 q = vec2(p.x, -p.z) - uEmprise.xy; float n = p.y < 1. ? 0. : p.y < 2. ? 1. : p.y < 3.3 ? 2. : 3.;
  float so = all(greaterThan(q, vec2(0.))) && all(lessThan(q, uEmprise.zw)) ? texture2D(uGrille, vec2(q.x / uEmprise.z, (q.y + n * uEmprise.w) / (4. * uEmprise.w))).r : 0.;
  vec4 e = viewMatrix * vec4(p, 1.); float l = -e.z; vec3 d = normalize(p - cameraPosition);
  float s = max(dot(d, uSoleil), 0.);
  vA = so * smoothstep(.5, 1.6, l) * smoothstep(${(COTE / 2).toFixed(2)}, 4., length(p - cameraPosition)) * (.1 + .9 * s * s) * (.55 + .45 * sin(uTemps * 1.3 + position.x * 9.)) * step(0., p.y);
  gl_Position = vA > .004 ? projectionMatrix * e : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPixels * .011 / l, 1.5, 9.);
}`,
    fragmentShader: /* glsl */`varying float vA; void main() { vec2 p = gl_PointCoord * 2. - 1.; float a = 1. - dot(p, p); if (a <= 0.) discard; gl_FragColor = vec4(vec3(1., .9, .74) * vA * a * .5, 1.); }`,
  });
  const points = new THREE.Points(geo, m); points.name = 'assaut-poussiere'; points.frustumCulled = false; points.matrixAutoUpdate = false; points.renderOrder = 3;
  return { points, liberer: () => { T.dispose(); geo.dispose(); m.dispose(); } };
}
/** Rais de soleil sous les arches de la galerie est et à l'entrée du porche : trois voiles par baie, posés dans le sens de la lumière. Un appel, `part` dit si le soleil y entre. */
export function rais(u: Uniformes, part: (x: number, y: number, z: number) => number): THREE.Mesh {
  const P: number[] = [], A: number[] = [], I: number[] = [], S = u.uSoleil.value as THREE.Vector3, L = 7.5;
  const baie = (x: number, y: number, tx: number, ty: number): void => {
    for (const [d, haut] of [[-0.95, 3.1], [0, 3.9], [0.95, 3.1]]) {
      const a = x + tx * d, b = y + ty * d, f = part(a, b, 2.2); if (f < 0.3) continue;
      const n = P.length / 3;
      for (const [s, z] of [[0, 0.4], [L, 0.4], [L, haut], [0, haut]]) { P.push(a - S.x * s, z - S.y * s, -b - S.z * s); A.push(s / L, z === haut ? 1 : 0, f); }
      I.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  };
  for (let k = -9; k < 9; k++) baie(26.4, (k + 0.5) * 3.85, 0, 1);
  baie(-1.6, -46.8, 1, 0); baie(1.2, -46.8, 1, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRai', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({
    name: 'assaut-rais', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: /* glsl */`attribute vec3 aRai; varying vec3 vR, vP; void main() { vR = aRai; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`uniform float uTemps; uniform vec3 uSoleil; varying vec3 vR, vP;
void main() {
  vec3 v = vP - cameraPosition; float l = length(v), t = dot(v, uSoleil) / l;
  // s'efface vu par la tranche, de près, et aux deux bouts ; plus fort face au soleil
  float a = vR.z * smoothstep(0., .1, vR.x) * smoothstep(1., .45, vR.x) * smoothstep(0., .25, vR.y) * smoothstep(1., .7, vR.y) * smoothstep(.8, 3.5, l) * smoothstep(24., 8., l);
  a *= (1. - t * t * t * t) * (.6 + .9 * max(t, 0.)) * (.8 + .2 * sin(vP.x * 2.1 + uTemps * .25) * sin(vP.y * 3.3 - uTemps * .17));
  gl_FragColor = vec4(vec3(1., .91, .76) * a * .1, 1.);
}`,
  });
  const o = new THREE.Mesh(g, m); o.name = 'assaut-rais'; o.matrixAutoUpdate = false; o.renderOrder = 2;
  return o;
}
