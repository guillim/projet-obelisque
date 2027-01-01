// Décor de l'Assaut (T1433) : le ciel du soir et la poussière dans les rais de soleil. Un appel chacun.
import * as THREE from 'three';
import { GLSL_CIEL, type Uniformes } from './matiere';
import type { Entete } from './lecture';

/** Un triangle au fond de l'image, dessiné après le décor : seuls les pixels laissés libres coûtent. */
export function ciel(u: Uniformes, nuages: THREE.Texture): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
  const m = new THREE.ShaderMaterial({
    name: 'assaut-ciel', depthWrite: false, uniforms: { ...u, uNuages: { value: nuages } },
    vertexShader: /* glsl */`varying vec3 vD; void main() { vec4 v = vec4(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1., 0.); vD = (v * viewMatrix).xyz; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */`uniform sampler2D uNuages; uniform float uTemps; varying vec3 vD; ${GLSL_CIEL}
void main() {
  vec3 d = normalize(vD); float h = clamp(d.y, 0., 1.), s = max(dot(d, uSoleil), 0.);
  // plus profond que le ciel qui éclaire, pour que l'or du Dôme soit le point le plus clair
  vec3 c = cielDe(d) * vec3(.62, .74, .88);
  vec2 q = vec2(atan(d.z, d.x) / 6.2831853 + uTemps * .00012, (1. - clamp(asin(h) / 1.5708 * 1.15, .004, .996)) * .5);
  // l'angle fait un tour : sans ces pentes écrites, une couture d'un pixel
  float n = texture2D(uNuages, q).r, l = texture2D(uNuages, q + vec2(0., .5)).r, fin = smoothstep(.95, .7, h);
  vec3 nuage = mix(vec3(.42, .48, .6), vec3(.86, .8, .72), l) + uLueur * s * s * s * .5;
  c = mix(c, nuage, n * fin * .75);
  float s2 = s * s; s2 *= s2; s2 *= s2; c += vec3(1., .72, .42) * (pow(s, 90.) * .5 + pow(s, 1400.) * 14.);
  // voile au ras des toits
  c = mix(c, uHorizon * .8 + uLueur * .4 * s2, exp(-h * 9.) * .6);
  // sous l'horizon : la ville dans la brume
  c = mix(c, vec3(.36, .35, .33), smoothstep(.0, -.35, d.y));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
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
    fragmentShader: /* glsl */`varying float vA; void main() { vec2 p = gl_PointCoord * 2. - 1.; float a = 1. - dot(p, p); if (a <= 0.) discard; gl_FragColor = vec4(vec3(1., .8, .52) * vA * a * .55, 1.); }`,
  });
  const points = new THREE.Points(geo, m); points.name = 'assaut-poussiere'; points.frustumCulled = false; points.matrixAutoUpdate = false; points.renderOrder = 3;
  return { points, liberer: () => { T.dispose(); geo.dispose(); m.dispose(); } };
}
