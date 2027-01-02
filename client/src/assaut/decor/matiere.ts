// Décor de l'Assaut (T1433) : la matière unique du décor. La lumière est cuite : soleil (visibilité, fine) et rebond (ciel, murs, lampes).
// Le relief des textures remue le soleil cuit ; brume, reflets du ciel et éclat du soleil sont analytiques.
import * as THREE from 'three';
import { GLSL_IMAGE, IMAGE } from '../image';
import type { Entete } from './lecture';

/** Ciel et brume, communs au décor, à la voûte et à la poussière. `d` : direction du monde de Three (y en haut). */
export const GLSL_CIEL = /* glsl */`
uniform vec3 uSoleil, uZenith, uHorizon, uLueur;
vec3 cielDe(vec3 d) {
  float h = 1. - max(d.y, 0.), s = max(dot(d, uSoleil), 0.), s2 = s * s;
  return mix(uZenith, uHorizon, h * h * h) + uLueur * (s2 * s2 * s2 * .6);
}
// brume : froide à contre-jour tourné, dorée vers le soleil (s : cosinus entre le regard et lui)
vec3 brumeDe(float s) { return uHorizon * .74 + uLueur * (.22 * s * s + .7 * s * s * s * s * s * s); }`;
const SOMMET = /* glsl */`
attribute vec4 aTan; attribute vec2 aCarte; attribute vec4 aMat;
uniform vec4 uMat[2 * NB_MAT]; uniform float uTemps, uBrume;
varying vec3 vPos, vN, vT, vB; varying vec2 vUv, vCarte; varying vec4 vTeinte, vBrume; flat varying vec4 vGenre; flat varying vec2 vDetail;
${GLSL_CIEL}
void main() {
  int k = 2 * int(aMat.x + .5); vTeinte = uMat[k]; vTeinte.rgb *= aMat.z / 128.; vGenre = uMat[k + 1];
  // grain de près : son pas et sa couche voyagent dans un seul nombre
  vDetail = vec2(fract(vGenre.w) * 32., floor(vGenre.w));
  vec3 p = position;
  float w = aMat.y * .00045;
  p += normal * (sin(uTemps * 1.7 + p.x * 1.3 + p.z * .9) + .5 * sin(uTemps * 3.1 + p.y * 2. - p.x)) * w;
  vPos = p; vN = normal; vT = aTan.xyz; vB = cross(normal, aTan.xyz) * sign(aTan.w); vUv = uv; vCarte = aCarte;
  vec3 d = p - cameraPosition; float l = length(d); d /= l;
  float s = max(dot(d, uSoleil), 0.);
  vBrume = vec4(brumeDe(s), 1. - exp(-max(l - 8., 0.) * uBrume));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FOND = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform sampler2D uSol, uReb, uNuages; uniform vec3 uEclat; uniform float uMaxG;
varying vec3 vPos, vN, vT, vB; varying vec2 vUv, vCarte; varying vec4 vTeinte, vBrume; flat varying vec4 vGenre; flat varying vec2 vDetail;
${GLSL_CIEL}
${GLSL_IMAGE}
// ce que voit un reflet : le ciel, ou la façade que le rayon rencontre (boîte de la cour, ou du dehors où l'on est), au soleil ou à l'ombre selon le côté
vec3 entour(vec3 R) {
  vec3 c = cielDe(R); bool cour = abs(vPos.x) < 26.5 && abs(vPos.z) < 36.5, sud = vPos.z > 0.;
  vec4 B = cour ? vec4(0., 0., 26., 36.) : sud ? vec4(0., 52.5, 12., 5.5) : vec4(22. * sign(vPos.x), -57., 9., 12.);
  vec2 m = (B.xy + B.zw * sign(R.xz) - vPos.xz) / (R.xz + vec2(1e-4) * sign(R.xz + 1e-5)); float l = max(min(m.x, m.y), 0.), h = vPos.y + R.y * l, H = cour || sud ? 12. : 6.;
  float cote = m.x < m.y ? step(0., R.x) : step(R.z, 0.), u = (m.x < m.y ? vPos.z + R.z * l : vPos.x + R.x * l) / 3.85;
  float arche = smoothstep(.34, .27, abs(fract(u) - .5)) * (step(h, 3.5) + step(4.8, h) * step(h, 7.6));
  vec3 mur = mix(vec3(.15, .165, .19), vec3(.56, .5, .41), cote) * (1. - .62 * arche) * (.85 + .15 * step(.12, fract(h * 1.3)));
  mur = mix(mur, vec3(.13, .15, .19), step(9., h));
  return mix(mur, c, smoothstep(H - .4, H + .4, h));
}
void main() {
  vec4 t = texture(uTex, vec3(vUv, vGenre.x));
  vec3 teinte = vTeinte.rgb; float brille = vTeinte.a, relief = vGenre.y;
  vec4 reb = texture2D(uReb, vCarte); float so = texture2D(uSol, vCarte).r, eau = 0., sale = 0.;
  // bord d'ombre resserré ; au soleil, l'usure cuite (ornières, pieds de mur) reste lisible
  so *= smoothstep(.06, .6, so) * 1.1;
#ifdef POCHOIR
  float alpha = t.b; if (alpha < .03) discard;
  // le creux d'un impact est sombre, son bord pâle ; une lettre n'a pas de relief
  t = vec4(t.rg, .86 * (.3 + 1.4 * t.a), .5); vec4 fin = vec4(.5);
#else
  // second grain, trois à huit fois plus serré : il prend le relais quand la première échelle devient floue, et s'efface de loin (réductions)
  vec4 fin = texture(uTex, vec3(vUv * vDetail.x, vDetail.y));
  if (vGenre.z > .5 && vGenre.z < 1.5) {
    vec4 g = texture(uTex, vec3(vUv * 1.37, 3.));
    float m = min(reb.a * 2., 1.), mouille = max(reb.a * 2. - 1., 0.), k = smoothstep(-.14, .14, m * 1.5 - .25 - t.a * .75 + (g.a - .5) * .45);
    t = mix(t, g, k); relief *= mix(1., .7, k); teinte *= mix(vec3(1.), vec3(.97, .93, .87), k);
    eau = smoothstep(.35, .62, mouille + (.5 - t.a) * .35);
    float humide = min(mouille * 2.2, 1.);
    teinte *= 1. - .48 * humide - .34 * eau; relief *= 1. - .95 * eau; brille = mix(brille + .4 * humide, 1., eau); t.b = mix(t.b, .5, eau); fin = mix(fin, vec4(.5), eau);
  } else {
    // salissure cuite (pieds de mur, coulures, suie), découpée par le grain
    sale = smoothstep(.1, .9, reb.a * 1.5 + (.62 - t.a) * .55 * min(reb.a * 4., 1.) + (fin.b - .5) * .4 * min(reb.a * 4., 1.)); brille += .07 * sale;
  }
  teinte *= .5 + fin.b;
#endif
  vec3 b = vec3((t.rg * 2. - 1.) * relief + (fin.rg * 2. - 1.) * min(relief, 1.) * .42, 1.), N0 = normalize(vN), N = normalize(vT * b.x + vB * b.y + N0);
  vec3 alb = teinte * (t.b * 1.18); alb = mix(alb, alb * vec3(.42, .4, .365), sale);
  vec3 G = reb.rgb * reb.rgb * uMaxG;
  // le rebond tire au violet ou au vert dans le noir (compression) : on l'y rend presque neutre
  float gris = dot(G, vec3(.33)); G = mix(vec3(gris), G, smoothstep(0., .22, gris) * .8 + .1);
  // pas de trou noir : un fond de ciel partout, et l'ombre remonte un peu (un soldat sombre s'y détache)
  G = max(G, vec3(.035, .04, .048)); G *= (1.02 + .75 * exp(-5. * dot(G, vec3(.33)))) * vec3(.92, 1., 1.13);
  // creux du relief : moins de ciel ; la face penchée vers le haut en prend plus
  float creux = mix(.62, 1.06, smoothstep(.12, .68, t.a)) * (.7 + .6 * fin.a), nl = max(dot(N, uSoleil), 0.) * smoothstep(-.02, .12, dot(N0, uSoleil));
  G *= mix(1., creux, min(relief, 1.)) * (1. + .5 * (N.y - N0.y));
  vec3 V = normalize(cameraPosition - vPos), R = reflect(-V, N), c;
  float f = 1. - max(dot(N, V), 0.); f *= f; f *= f;
  float rs = max(dot(R, uSoleil), 0.), lum = dot(G, vec3(.33));
  // occlusion du reflet : un point sombre ne reflète pas le ciel
  float ouvert = clamp(lum * 2.4, 0., 1.); ouvert = mix(ouvert * ouvert, 1., eau * .85);
  vec3 env = brille > .3 ? entour(R) : mix(vec3(.24, .235, .23), uHorizon * .8, smoothstep(-.1, .5, R.y));
  // dans une flaque, les nuages : une lecture de plus, là seulement
  if (eau > .05) { vec2 q = vec2(atan(R.z, R.x) / 6.2831853, .5 - asin(clamp(R.y, 0., 1.)) * .366); env = mix(env, vec3(.95, .95, .93), textureLod(uNuages, q, 0.).r * .8 * step(.25, env.b - env.r * .8) * eau); }
  vec3 eclat = uEclat * so;
  if (vGenre.z > 2.5 && vGenre.z < 3.5) {
    float p = mix(10., 120., brille);
    c = alb * (G * .6 + eclat * nl * mix(.25, .8, brille)) + alb * env * ouvert * (.7 + .9 * brille) + (alb + .04) * eclat * pow(rs, p) * p * .05;
  } else if (vGenre.z > 1.5 && vGenre.z < 2.5) c = teinte * 4.2;
  else {
    c = alb * (G + eclat * nl);
    float fr = .03 + (.55 + .4 * eau) * f; c += env * fr * brille * ouvert + eclat * pow(rs, mix(8., 220., brille)) * brille * brille * (.25 + 3. * brille) * step(.001, nl);
    if (vGenre.z > 3.5) c = c * .5 + env * ouvert * (.14 + .75 * f);
  }
  c = imageAs(mix(c, vBrume.rgb, vBrume.a));
#ifdef POCHOIR
  gl_FragColor = vec4(c, alpha * .93);
#else
  gl_FragColor = vec4(c, 1.);
#endif
}`;
export type Uniformes = Record<string, THREE.IUniform>;
/** Valeurs partagées par tous les matériaux du décor. */
export function uniformes(t: Entete): Uniformes {
  const [x, y, z] = t.lumiere.soleil, L = t.lumiere, v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]), c = new THREE.Color();
  return {
    uSoleil: { value: new THREE.Vector3(x, z, -y) }, uZenith: { value: v(L.zenith) }, uHorizon: { value: v(L.horizon) }, uLueur: { value: v(L.lueur) }, uEclat: { value: v(L.eclat) }, uMaxG: { value: L.maxg }, uTemps: { value: 0 }, uBrume: { value: 0.0026 }, ...IMAGE,
    uMat: { value: t.matieres.flatMap(m => { c.setRGB(m[0] / 255, m[1] / 255, m[2] / 255, THREE.SRGBColorSpace); return [new THREE.Vector4(c.r, c.g, c.b, m[4]), new THREE.Vector4(m[3], m[5], m[6], m[7] + m[8] / 32)]; }) },
  };
}
export function matiere(u: Uniformes, pochoir: boolean): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ name: pochoir ? 'assaut-pochoir' : 'assaut', uniforms: u, vertexShader: SOMMET, fragmentShader: FOND, defines: { NB_MAT: (u.uMat.value as unknown[]).length / 2, ...(pochoir ? { POCHOIR: 1 } : {}) } });
  if (pochoir) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }
  return m;
}
