// Décor de l'Assaut (T1433) : la matière unique du décor. La lumière est cuite : soleil (visibilité, fine) et rebond (ciel, murs, lampes).
// Le relief des textures remue le soleil cuit ; brume, reflets du ciel et éclat du soleil sont analytiques.
import * as THREE from 'three';
import type { Entete } from './lecture';

/** Ciel et brume, communs au décor, à la voûte et à la poussière. `d` : direction du monde de Three (y en haut). */
export const GLSL_CIEL = /* glsl */`
uniform vec3 uSoleil, uZenith, uHorizon, uLueur;
vec3 cielDe(vec3 d) {
  float h = 1. - max(d.y, 0.), s = max(dot(d, uSoleil), 0.), s2 = s * s;
  return mix(uZenith, uHorizon, h * h * h) + uLueur * (s2 * s2 * s2 * .6);
}`;
const SOMMET = /* glsl */`
attribute vec4 aTan; attribute vec2 aCarte; attribute vec4 aMat;
uniform vec4 uMat[2 * NB_MAT]; uniform float uTemps, uBrume;
varying vec3 vPos, vN, vT, vB; varying vec2 vUv, vCarte; varying vec4 vTeinte, vBrume; flat varying vec4 vGenre;
${GLSL_CIEL}
void main() {
  int k = 2 * int(aMat.x + .5); vTeinte = uMat[k]; vTeinte.rgb *= aMat.z / 128.; vGenre = uMat[k + 1];
  vec3 p = position;
  float w = aMat.y * .00045;
  p += normal * (sin(uTemps * 1.7 + p.x * 1.3 + p.z * .9) + .5 * sin(uTemps * 3.1 + p.y * 2. - p.x)) * w;
  vPos = p; vN = normal; vT = aTan.xyz; vB = cross(normal, aTan.xyz) * sign(aTan.w); vUv = uv; vCarte = aCarte;
  vec3 d = p - cameraPosition; float l = length(d); d /= l;
  float s = max(dot(d, uSoleil), 0.);
  vBrume = vec4(uHorizon * .78 + uLueur * (.3 * s * s + .8 * s * s * s * s * s * s), 1. - exp(-max(l - 6., 0.) * uBrume));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FOND = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform sampler2D uSol, uReb; uniform vec3 uEclat; uniform float uMaxG;
varying vec3 vPos, vN, vT, vB; varying vec2 vUv, vCarte; varying vec4 vTeinte, vBrume; flat varying vec4 vGenre;
${GLSL_CIEL}
void main() {
  vec4 t = texture(uTex, vec3(vUv, vGenre.x));
  vec3 teinte = vTeinte.rgb; float brille = vTeinte.a, relief = vGenre.y;
  vec4 reb = texture2D(uReb, vCarte); float so = texture2D(uSol, vCarte).r, eau = 0.;
  // bord d'ombre resserré ; au soleil, l'usure cuite (ornières, pieds de mur) reste lisible
  so *= smoothstep(.06, .6, so) * 1.1;
#ifdef POCHOIR
  float alpha = t.b; if (alpha < .03) discard;
  t = vec4(.5, .5, .86, .5);
#else
  // tache large, tirée du grain de pierre à très petite échelle : rompt la répétition
  float large = texture(uTex, vec3(vec2(vPos.x + vPos.y * .37, vPos.z + vPos.y * .61) * .071, 1.)).b;
  if (vGenre.z > .5 && vGenre.z < 1.5) {
    vec4 g = texture(uTex, vec3(vUv * 1.37, 3.));
    float m = min(reb.a * 2., 1.), mouille = max(reb.a * 2. - 1., 0.), k = smoothstep(-.14, .14, m * 1.5 - .25 - t.a * .75 + (g.a - .5) * .45);
    t = mix(t, g, k); relief *= mix(1., .5, k); teinte *= mix(vec3(1.), vec3(.9, .85, .76), k);
    eau = smoothstep(.35, .62, mouille + (.5 - t.a) * .35);
    teinte *= 1. - .34 * min(mouille * 2., 1.); relief *= 1. - .94 * eau; brille = mix(brille + .25 * min(mouille * 2., 1.), 1., eau); t.b = mix(t.b, .55, eau);
  }
  teinte *= .8 + .4 * large;
#endif
  vec3 b = vec3((t.rg * 2. - 1.) * relief, 1.), N0 = normalize(vN), N = normalize(vT * b.x + vB * b.y + N0);
  vec3 alb = teinte * (t.b * 1.18);
  vec3 G = reb.rgb * reb.rgb * uMaxG;
  // pas de trou noir : un fond de ciel partout
  G = max(G, vec3(.045, .05, .06));
  // l'œil s'habitue à l'ombre : elle remonte, et se refroidit un peu face au soleil doré
  G *= (1.25 + 1.1 * exp(-3.5 * dot(G, vec3(.33)))) * vec3(.9, 1.02, 1.12);
  // creux du relief : moins de ciel ; la face penchée vers le haut en prend plus
  float creux = mix(.72, 1.06, smoothstep(.15, .7, t.a)), nl = max(dot(N, uSoleil), 0.) * smoothstep(-.02, .12, dot(N0, uSoleil));
  G *= mix(1., creux, min(relief, 1.)) * (1. + .45 * (N.y - N0.y));
  vec3 V = normalize(cameraPosition - vPos), R = reflect(-V, N), c;
  float f = 1. - max(dot(N, V), 0.); f *= f; f *= f;
  float rs = max(dot(R, uSoleil), 0.), lum = dot(G, vec3(.33));
  // occlusion du reflet : un point sombre ne reflète pas le ciel
  float ouvert = clamp(lum * 2.2, 0., 1.); ouvert = mix(ouvert * ouvert, 1., eau * .8);
  vec3 env = R.y > 0. ? cielDe(R) : vec3(.34, .29, .23); env = mix(env, vec3(.34, .29, .23), smoothstep(.16, -.1, R.y));
  vec3 eclat = uEclat * so;
  if (vGenre.z > 2.5 && vGenre.z < 3.5) {
    float p = mix(10., 90., brille);
    c = alb * (G * .8 + eclat * nl * mix(.2, 1., brille)) + alb * env * ouvert * (.7 + .9 * brille) + (alb + .04) * eclat * pow(rs, p) * p * .05;
  } else if (vGenre.z > 1.5 && vGenre.z < 2.5) c = teinte * 4.2;
  else {
    c = alb * (G + eclat * nl);
    float fr = .035 + (.6 + .5 * eau) * f * brille; c += env * (1. - .35 * eau) * fr * brille * ouvert + eclat * pow(rs, mix(8., 140., brille)) * brille * brille * (.25 + 2. * brille) * step(.001, nl);
    if (vGenre.z > 3.5) c = c * .5 + env * ouvert * (.16 + .7 * f);
  }
  c = mix(c, vBrume.rgb, vBrume.a);
#ifdef POCHOIR
  gl_FragColor = vec4(c, alpha * .93);
#else
  gl_FragColor = vec4(c, 1.);
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export type Uniformes = Record<string, THREE.IUniform>;
/** Valeurs partagées par tous les matériaux du décor. */
export function uniformes(t: Entete): Uniformes {
  const [x, y, z] = t.lumiere.soleil, L = t.lumiere, v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]), c = new THREE.Color();
  return {
    uSoleil: { value: new THREE.Vector3(x, z, -y) }, uZenith: { value: v(L.zenith) }, uHorizon: { value: v(L.horizon) }, uLueur: { value: v(L.lueur) }, uEclat: { value: v(L.eclat) }, uMaxG: { value: L.maxg }, uTemps: { value: 0 }, uBrume: { value: 0.003 },
    uMat: { value: t.matieres.flatMap(m => { c.setRGB(m[0] / 255, m[1] / 255, m[2] / 255, THREE.SRGBColorSpace); return [new THREE.Vector4(c.r, c.g, c.b, m[4]), new THREE.Vector4(m[3], m[5], m[6], 0)]; }) },
  };
}
export function matiere(u: Uniformes, pochoir: boolean): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ name: pochoir ? 'assaut-pochoir' : 'assaut', uniforms: u, vertexShader: SOMMET, fragmentShader: FOND, defines: { NB_MAT: (u.uMat.value as unknown[]).length / 2, ...(pochoir ? { POCHOIR: 1 } : {}) } });
  if (pochoir) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }
  return m;
}
