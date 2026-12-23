// Matériaux des personnages (T59b, tiré de people.ts) : déformation par le squelette lue dans la texture des os (une ligne par
// personne), expressions du visage, regard, peau ; matériau sans éclairage par pixel de la foule du concert.
import * as THREE from 'three';
import { NB } from './squelette';
import { planeTexture } from '../ycc';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { SH, T36 } from '../soleil';

// Textures des corps et des visages (T11) : une image en niveaux de gris par carte, plans Y (n × n) puis Cb | Cr (n/2 × n/2) dessous
// (tools/humans/pack.py). Séparés ici en deux textures, luminance R8 et chrominance RG8 à demi-résolution (ycc.ts).
type Planes = { y: THREE.DataTexture; c: THREE.DataTexture };
export type PlaneU = { y: { value: THREE.Texture }; c: { value: THREE.Texture } };
let cv2: CanvasRenderingContext2D | null = null;
export function splitPlanes(im: HTMLImageElement): Planes {
  const n = im.width, h = n / 2;
  if (!cv2) { const c = document.createElement('canvas'); cv2 = c.getContext('2d', { willReadFrequently: true })!; }
  const c = cv2.canvas; if (c.width !== n || c.height !== n + h) { c.width = n; c.height = n + h; }
  cv2.drawImage(im, 0, 0); const px = cv2.getImageData(0, 0, n, n + h).data, Y = new Uint8Array(n * n), C = new Uint8Array(h * h * 2);
  // retournement vertical (ligne 0 = bas, comme une image chargée avec flipY)
  for (let r = 0; r < n; r++) { const s = (n - 1 - r) * n * 4, d = r * n; for (let i = 0; i < n; i++) Y[d + i] = px[s + i * 4]; }
  for (let r = 0; r < h; r++) { const s = (n + h - 1 - r) * n * 4, d = r * h * 2; for (let i = 0; i < h; i++) { C[d + i * 2] = px[s + i * 4]; C[d + i * 2 + 1] = px[s + (h + i) * 4]; } }
  return { y: planeTexture(Y, n, n, THREE.RedFormat), c: planeTexture(C, h, h, THREE.RGFormat, 1) };   // chrominance : sans filtrage anisotrope
}

const SKIN_VERT = `
attribute vec4 aBi; attribute vec4 aBw; attribute vec2 aUv2; attribute float aFw; attribute vec3 aShirt; attribute vec2 aSm;
uniform highp sampler2D uBones; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec2 vSm; mat4 skM;
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3;
	vec4 a = texelFetch( uBones, ivec2( x, gl_InstanceID ), 0 ), b = texelFetch( uBones, ivec2( x + 1, gl_InstanceID ), 0 ), c = texelFetch( uBones, ivec2( x + 2, gl_InstanceID ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	skM = aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) + aBw.z * pBone( aBi.z ) + aBw.w * pBone( aBi.w );
	vUv2 = aUv2; vFw = aFw; vShirt = aShirt; vSm = aSm;`;
// Expressions (niveau proche seulement) : quatre jeux de déplacements par sommet du visage, dans une petite texture flottante
// (texel (k % 1024, (k / 1024) * 4 + canal) pour le sommet k du visage), mélangés avec les poids de la personne (aEx) avant le squelette.
const MORPH_VERT = `
#ifdef FACE_MORPH
	if ( aMi > -0.5 && aEx.x + aEx.y + aEx.z + aEx.w > 0.003 ) {
		int mk = int( aMi + 0.5 ), mx = mk - ( mk / 1024 ) * 1024, my = ( mk / 1024 ) * 4;
		transformed += uMs * ( aEx.x * texelFetch( uMorph, ivec2( mx, my ), 0 ).xyz + aEx.y * texelFetch( uMorph, ivec2( mx, my + 1 ), 0 ).xyz
			+ aEx.z * texelFetch( uMorph, ivec2( mx, my + 2 ), 0 ).xyz + aEx.w * texelFetch( uMorph, ivec2( mx, my + 3 ), 0 ).xyz );
	}
#endif`;
// Regard (niveau proche) : les globes (aMi = -2) lisent la pastille de l'iris décalée de (gx, gy), rangés après les os dans la ligne de la personne
const GAZE_VERT = `
#ifdef FACE_MORPH
	if ( aMi < -1.5 ) vMapUv += texelFetch( uBones, ivec2( ${NB * 3}, gl_InstanceID ), 0 ).xy;
#endif`;
// Peau (revue T4) : éclairage diffus « enveloppant » (la lumière passe un peu le terminateur, ombre plus douce) et teinte chaude
// de diffusion sous la surface dans cette zone ; fort sur le visage (gSkin = poids du visage hors lèvres), léger ailleurs (vêtements, mains)
export const SKIN_LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;').replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	float nlR = dot( geometryNormal, directLight.direction ), wr = mix( 0.12, 0.5, gSkin ), wNL = saturate( ( nlR + wr ) / ( 1.0 + wr ) );
	vec3 sss = mix( vec3( 1.0 ), vec3( 1.0, 0.6, 0.48 ), saturate( ( wNL - dotNL ) * 2.2 ) * gSkin );
	reflectedLight.directDiffuse += wNL * sss * directLight.color * vSoleil * diffuseBRDF * ( 1.0 - F );`);
if (!SKIN_LIGHT.includes('directLight.color * vSoleil;') || !SKIN_LIGHT.includes('sss * directLight.color * vSoleil')) throw new Error('people : morceau de nuanceur introuvable');
/** Ombre cuite de la place reçue par une personne (T74) : par sommet, on lit la couche des ombres du sol au point que le même
 *  rayon de soleil atteint (le sommet est en coordonnées du monde après le squelette) ; vSoleil (0 à l'ombre, 1 au soleil) coupe la
 *  lumière directe dans le nuanceur de fragments, qui déclare `varying float vSoleil`. Une lecture de texture par sommet. */
export function ombreRecue(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string }): void {
  sh.uniforms.uOmbre = OMBRE_U; sh.uniforms.uOmbreK = { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) };
  sh.vertexShader = 'uniform sampler2D uOmbre; uniform vec4 uOmbreK; varying float vSoleil;\n' + sh.vertexShader.replace('#include <project_vertex>', `{ vec2 gs = vec2( transformed.x, -transformed.z ) + uOmbreK.zw * max( transformed.y, 0.0 );
	vSoleil = 1.0 - texture2D( uOmbre, vec2( 0.5 + gs.x * uOmbreK.x, 0.5 - gs.y * uOmbreK.y ) ).r; }
#include <project_vertex>`);
  if (!sh.vertexShader.includes('vSoleil = 1.0')) throw new Error('people : ombre reçue');
}
export function patch(m: THREE.Material, bones: THREE.DataTexture, extra?: (sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => void, morph?: { tex: THREE.DataTexture; s: number }): void {
  m.onBeforeCompile = sh => {
    sh.uniforms.uBones = { value: bones };
    if (morph) { sh.uniforms.uMorph = { value: morph.tex }; sh.uniforms.uMs = { value: morph.s }; }
    sh.vertexShader = sh.vertexShader.replace('void main() {', (morph ? '#define FACE_MORPH\nattribute float aMi; attribute vec4 aEx; uniform highp sampler2D uMorph; uniform float uMs;\n' : '') + SKIN_VERT)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = mat3( skM ) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + MORPH_VERT + '\n\ttransformed = ( skM * vec4( transformed, 1.0 ) ).xyz;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>' + GAZE_VERT);
    extra?.(sh);
  };
  m.customProgramCacheKey = () => 'people' + m.type + (extra ? 'c' : 'd') + (morph ? 'm' : '');
}

// Lumière de la scène suivie par les matériaux qui la calculent eux-mêmes (foules, liseré des modèles du paquet) : valeurs
// partagées, relues à chaque image (le passage secret change les lumières sans recompiler). env : lumière d'ambiance du ciel
// rapportée à celle du jour de T36 (0,6 : `ENV_AMB` et les gains de la foule y ont été réglés ; T91 l'a baissée à 0,5, la foule suit).
export const LUM = { uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uEnv: { value: 1 }, uCielBord: { value: new THREE.Vector4(0.5, 0.6, 0.8, 0.5) } };
let lampes: { h?: THREE.HemisphereLight; d?: THREE.DirectionalLight; env: number } | null = null;
export function suivreLumiere(scene: THREE.Scene): void {
  if (!lampes?.h || !lampes.d) { lampes = { env: T36.env }; scene.traverse(o => { if (o instanceof THREE.HemisphereLight) lampes!.h = o; else if (o instanceof THREE.DirectionalLight) lampes!.d = o; }); }
  const { h, d, env } = lampes;
  if (h) { LUM.uSky.value.copy(h.color).multiplyScalar(h.intensity); LUM.uGround.value.copy(h.groundColor).multiplyScalar(h.intensity); const s = LUM.uSky.value; LUM.uCielBord.value.set(s.r, s.g, s.b, LUM.uCielBord.value.w); }
  if (d) { LUM.uSun.value.copy(d.color).multiplyScalar(d.intensity); LUM.uSunDir.value.subVectors(d.position, d.target.position).normalize(); }
  LUM.uEnv.value = scene.environmentIntensity / env;
}

/** Copie d'un matériau de personne qui s'efface en trame (changement de corps en vue, rendu.ts) : l'attribut d'instance aFondu vaut
 *  0 (dessiné en entier), k (le corps qui part) ou −k (celui qui arrive), k de 0 à 1 ; les deux trames se complètent pixel pour
 *  pixel, sans transparence. Le matériau d'origine, sans rejet de pixels, sert tout le reste du temps. */
export function matFondu<T extends THREE.Material>(mat: T): T {
  const f = mat.clone() as T;
  f.onBeforeCompile = (sh, r) => {
    mat.onBeforeCompile(sh, r);
    sh.vertexShader = 'attribute float aFondu; varying float vFondu;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vFondu = aFondu;\n#include <begin_vertex>');
    sh.fragmentShader = 'varying float vFondu;\n' + sh.fragmentShader.replace('void main() {', `void main() {
	if ( vFondu != 0.0 ) { float trame = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		if ( vFondu > 0.0 ? trame < vFondu : trame >= - vFondu ) discard; }`);
  };
  f.customProgramCacheKey = () => mat.customProgramCacheKey() + 'f';
  f.onBeforeRender = (...a) => { mat.onBeforeRender(...a); const src = mat as unknown as { map?: THREE.Texture }, dst = f as unknown as { map?: THREE.Texture }; if (src.map) dst.map = src.map; };
  return f;
}

// Foules (T24, T78) : matériau sans éclairage par pixel et sans texture. La ligne de la texture des os vient de l'attribut
// d'instance aRow (une image de boucle partagée par tous) ; deux os par sommet ; tout se calcule par sommet : la couleur (celle du
// sommet, ou la teinte de la personne multipliée par la luminance du tissu rapportée à sa moyenne, même règle que proches.ts, selon
// la classe du sommet : reste, haut, bas, cheveux, peau), l'éclairage (ciel, sol, soleil de la scène, sans reflet) et l'ombre cuite
// de la place (une lecture de texture par sommet, B156). Aucune ombre portée, aucune transparence, aucune lecture de texture par pixel.
// lum : luminances moyennes du haut, du bas et des cheveux du modèle.
export function crowdMat(bones: THREE.DataTexture, lum: number[], scene: THREE.Scene): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial();
  // éclairé par le nuanceur lui-même : la nuit du passage ne l'assombrit pas une seconde fois (decor/nuit.ts)
  m.userData.eclaire = true;
  const pli = (l: number) => 0.55 + 0.45 * THREE.MathUtils.smoothstep(l, 0.03, 0.2);
  m.onBeforeCompile = sh => {
    suivreLumiere(scene);
    Object.assign(sh.uniforms, { uBones: { value: bones }, uSky: LUM.uSky, uGround: LUM.uGround, uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, uOmbre: OMBRE_U,
      uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) },
      uTissu: { value: new THREE.Vector4(1 / Math.max(lum[0], 0.02), pli(lum[0]), 1 / Math.max(lum[1], 0.02), pli(lum[1])) }, uChev: { value: new THREE.Vector2(1 / Math.max(lum[2], 0.01), pli(lum[2])) } });
    // Les personnages complets reçoivent aussi le ciel de la scène (scene.environment : éclairage diffus et reflet), que ce matériau
    // n'échantillonne pas : une lumière d'ambiance et un reflet bleutés constants, ajustés à la main sur la même personne vue en
    // corps de foule puis en personnage complet au moment de l'échange (T78 : quatre points de mesure, haut, jean et pantalon de
    // deux personnes ; valeur approchée, à reprendre si le ciel de la scène change).
    // T89 : avec 24 places l'échange de corps se voit plus souvent, surtout au concert ; la même personne mesurée dans ses deux corps à
    // la même caméra (dix personnes, par bande : tête, haut, bas) était plus claire en personnage complet : haut × 1,3 (médiane),
    // tête × 1,24, bas × 1,03. D'où GAIN_HAUT, GAIN_PEAU et GAIN_CHEV, ajoutés à la couleur du corps de foule en proportion de la lumière du ciel (uEnv : de nuit
    // les deux corps s'accordaient déjà, le gain entier y rendait les hauts trop clairs) ; le bas reste tel quel.
    sh.vertexShader = sh.vertexShader.replace('void main() {', `const vec3 ENV_AMB = vec3( 0.12, 0.135, 0.165 ); const float GAIN_HAUT = 0.22, GAIN_PEAU = 0.22, GAIN_CHEV = 0.15;
attribute float aRow; attribute vec2 aOs; attribute float aPoids; attribute vec3 aCouleur; attribute float aClasse; attribute vec3 aShirt; attribute vec3 aBas; attribute vec4 aChev;
uniform highp sampler2D uBones; uniform sampler2D uOmbre; uniform vec4 uOmbreK; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uEnv; uniform vec4 uTissu; uniform vec2 uChev; varying vec3 vLit; varying vec3 vAlb; flat varying vec3 vAlbF; varying float vK; flat varying float vKF;
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3, r = int( aRow + 0.5 );
	vec4 a = texelFetch( uBones, ivec2( x, r ), 0 ), b = texelFetch( uBones, ivec2( x + 1, r ), 0 ), c = texelFetch( uBones, ivec2( x + 2, r ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	mat4 skM = aPoids * pBone( aOs.x ) + ( 1.0 - aPoids ) * pBone( aOs.y );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	transformed = ( skM * vec4( transformed, 1.0 ) ).xyz;
	vec3 wn = normalize( mat3( instanceMatrix ) * mat3( skM ) * normal ), wp = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
	vec2 gs = vec2( wp.x, -wp.z ) + uOmbreK.zw * max( wp.y, 0.0 );
	float soleil = 1.0 - texture2D( uOmbre, vec2( 0.5 + gs.x * uOmbreK.x, 0.5 - gs.y * uOmbreK.y ) ).r;
	vec3 alb = aCouleur * aCouleur * ( aCouleur * 0.305306011 + 0.682171111 ) + aCouleur * 0.012522878;
	float lumT = dot( alb, vec3( 0.2126, 0.7152, 0.0722 ) ) + 1e-4;
	if ( aClasse > 3.5 ) { alb = mix( alb, vec3( dot( alb, vec3( 0.3, 0.59, 0.11 ) ) ), 0.14 ); alb.r *= 0.95; alb *= aChev.a; }
	else if ( aClasse > 2.5 ) { if ( aChev.r >= 0.0 ) alb = min( pow( lumT * uChev.x, uChev.y ) * aChev.rgb, vec3( 0.94 ) ); }
	else if ( aClasse > 1.5 ) { if ( aBas.r >= 0.0 ) alb = min( pow( lumT * uTissu.z, uTissu.w ) * aBas, vec3( 0.94 ) ); }
	else if ( aClasse > 0.5 ) { if ( aShirt.r >= 0.0 ) alb = min( pow( lumT * uTissu.x, uTissu.y ) * aShirt, vec3( 0.94 ) ); }
	alb *= 1.0 + ( aClasse > 3.5 ? GAIN_PEAU : aClasse > 2.5 ? GAIN_CHEV : aClasse > 0.5 && aClasse < 1.5 ? GAIN_HAUT : 0.0 ) * min( uEnv, 1.0 );
	vAlb = alb; vAlbF = alb; vK = aClasse; vKF = aClasse;
	vLit = ( mix( uGround, uSky, 0.5 + 0.5 * wn.y ) + uSun * max( dot( wn, uSunDir ), 0.0 ) * soleil ) * RECIPROCAL_PI + ENV_AMB * uEnv;`);
    // triangle dont les trois sommets sont de la même classe : couleur lissée ; triangle à cheval sur deux classes : celle de son
    // dernier sommet, qui porte sa classe (foule.mjs), donc un bord net entre vêtements, peau et chaussures sans sommet en plus
    sh.fragmentShader = 'uniform float uEnv; const vec3 ENV_REFLET = vec3( 0.0055, 0.011, 0.0185 );\nvarying vec3 vLit; varying vec3 vAlb; flat varying vec3 vAlbF; varying float vK; flat varying float vKF;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = diffuseColor.rgb * ( abs( vK - vKF ) < 0.01 ? vAlb : vAlbF ) * vLit + ENV_REFLET * uEnv;');
    if (!sh.vertexShader.includes('aPoids * pBone( aOs.x )') || !sh.vertexShader.includes('* soleil ) * RECIPROCAL_PI + ENV_AMB * uEnv') || !sh.fragmentShader.includes('? vAlb : vAlbF ) * vLit + ENV_REFLET * uEnv;')) throw new Error('people : nuanceur de la foule');
  };
  m.customProgramCacheKey = () => 'foule';
  return m;
}
