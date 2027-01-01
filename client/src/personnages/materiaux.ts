// Matériaux des personnages (T59b, tiré de people.ts) : déformation par le squelette lue dans la texture des os (une ligne par
// personne), expressions du visage, regard, peau ; matériau sans éclairage par pixel de la foule du concert.
import '../elague';
import { sansNeige } from '../neige';
import * as THREE from 'three';
import { NB } from './squelette';
import { planeTexture } from '../ycc';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { NUAGE_PARS, NUAGE_U, nuageEnHaut } from '../decor/nuages';
import { ombrePlateau, ombreStade, SH, T36 } from '../soleil';
import { TEINTE_CHEVEUX } from './meches';
import { LUM } from './lum';
import { MOTIF_GLSL } from './motifs';
import { FEUX, FEUX_GLSL, feuSurCorps } from './feux';
import { suivreGens } from './gens-nuit';
import { HIVER_GLSL, HIVER_U, TASSER_GLSL, uniformesBonnet } from './hiver';
import { YEUX_GLSL, uniformesYeux } from './yeux';
import { FETE_DES, LAMPES_U } from './lampes';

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
/** T220 (B455) — part de soleil (0 à l'ombre, 1 au soleil) lue dans la couche des ombres cuites au point du sol `gs` (x, y de la place).
 *  Hors de la place la couche n'existe pas : la lecture rendrait son dernier texel, étiré à l'infini ; plein soleil, joint sur
 *  OMBRE_BORD m en deçà du bord, comme les voitures (`ombreCuite`, cars.ts). Même texte pour les quatre corps : personne proche,
 *  corps de foule, silhouette lointaine, objet porté. T1403 : au stade, l'ombre du toit prend la place de la couche absente ; nulle ailleurs. */
const OMBRE_BORD = 2;
export const partSoleil = (gs: string) => `1.0 - max( texture2D( uOmbre, vec2( 0.5 + ${gs}.x * uOmbreK.x, 0.5 - ${gs}.y * uOmbreK.y ) ).r * clamp( ( 0.5 - abs( ${gs}.x * uOmbreK.x ) ) * ${(2 * WORLD.halfW / OMBRE_BORD).toFixed(2)}, 0.0, 1.0 ) * clamp( ( 0.5 - abs( ${gs}.y * uOmbreK.y ) ) * ${(2 * WORLD.halfH / OMBRE_BORD).toFixed(2)}, 0.0, 1.0 ), ${ombreStade(gs)} )`;
/** Ombre cuite de la place reçue par une personne (T74) : par sommet, on lit la couche des ombres du sol au point que le même
 *  rayon de soleil atteint (le sommet est en coordonnées du monde après le squelette) ; vSoleil (0 à l'ombre, 1 au soleil) coupe la
 *  lumière directe dans le nuanceur de fragments, qui déclare `varying float vSoleil`. Une lecture de texture par sommet. */
export function ombreRecue(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }): void {
  feuSurCorps(sh, 'transformed', 'objectNormal');   // T224 : lumière d'une épave qui brûle à côté
  sh.uniforms.uOmbre = OMBRE_U; sh.uniforms.uOmbreK = { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) };
  sh.vertexShader = 'uniform sampler2D uOmbre; uniform vec4 uOmbreK; varying float vSoleil;\n' + sh.vertexShader.replace('#include <project_vertex>', `{ vec2 gs = vec2( transformed.x, -transformed.z ) + uOmbreK.zw * max( transformed.y, 0.0 );
	vSoleil = ${partSoleil('gs')};${ombrePlateau('transformed', 'vSoleil')} }
#include <project_vertex>`);
  if (!sh.vertexShader.includes('vSoleil = 1.0')) throw new Error('people : ombre reçue');
}
export function patch(m: THREE.Material, bones: THREE.DataTexture, extra?: (sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => void, morph?: { tex: THREE.DataTexture; s: number }): void {
  m.userData.nue = true;   // pas de variante enneigée (neige.ts)
  m.onBeforeCompile = sh => { sansNeige(sh);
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

export { LUM };   // sa place : lum.ts
let lampes: { h?: THREE.HemisphereLight; d?: THREE.DirectionalLight; env: number } | null = null;
export function suivreLumiere(scene: THREE.Scene): void {
  if (!lampes?.h || !lampes.d) { lampes = { env: T36.env }; scene.traverse(o => { if (o instanceof THREE.HemisphereLight) lampes!.h = o; else if (o instanceof THREE.DirectionalLight) lampes!.d = o; }); }
  const { h, d, env } = lampes;
  if (h) { LUM.uSky.value.copy(h.color).multiplyScalar(h.intensity); LUM.uGround.value.copy(h.groundColor).multiplyScalar(h.intensity); const s = LUM.uSky.value; LUM.uCielBord.value.set(s.r, s.g, s.b, LUM.uCielBord.value.w);
    suivreGens(s, LUM.uGround.value, LAMPES_U.uLampesK.value.z > FETE_DES, HIVER_U.uHiver.value > 0.5); }
  if (d) { LUM.uSun.value.copy(d.color).multiplyScalar(d.intensity); LUM.uSunDir.value.subVectors(d.position, d.target.position).normalize(); }
  LUM.uEnv.value = scene.environmentIntensity / env;
  // T1090 : le jour se reconnaît au signe de `fog.near` (`decor/air.ts`)
  LUM.uJour.value = scene.fog instanceof THREE.Fog && scene.fog.near < 0 ? 1 : 0;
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
// T96 : une fois le modèle du paquet des personnes proches posé, le corps de foule lit par pixel l'atlas de couleur et la
// carte des masques de ce modèle, déjà sur le GPU (texturerFoule), avec la règle de teinte de proches.ts : tissu, visage, peau et
// cheveux peints sont ceux du personnage complet. Même programme avant et après (uTex : part de la texture, de 0 à 1), deux lectures de texture par pixel après ;
// sans le paquet, ou sur un triangle sans UV (mèches, coque de cheveux), la couleur par sommet d'avant.
const VIDE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); VIDE.needsUpdate = true;
/** T262 : contraste des corps de foule au loin. LOIN_FOULE : de zéro à plein entre ces distances à la caméra (m) ; LOIN_OMBRE : exposant
 *  de l'ombre propre cuite ; LOIN_COTE : lumière du ciel gardée du côté opposé au soleil ; LOIN_CLASSE : bas, puis chaussures et le reste (peau et cheveux n'ont pas ce contraste, T1232). */
export const CONTRASTE_LOIN = 'const vec2 LOIN_FOULE = vec2( 14.5, 18.5 ); const float LOIN_OMBRE = 3.0, LOIN_COTE = 0.4; const vec2 LOIN_CLASSE = vec2( 0.78, 0.55 );';
/** T1232 : rang de h4 dans le paquet, teinte linéaire et force de sa barbe, grise comme sur sa tête sculptée ; les autres gardent la leur. */
const BARBE_GRISE = 5, BARBE = new THREE.Vector4(0.4, 0.34, 0.28, 0.9), SANS_BARBE = new THREE.Vector4(0, 0, 0, 0);
/** T1232 : tête des corps de foule et des silhouettes, mesurée contre la tête sculptée au relais de 28 à 32 m : soleil reçu par les cheveux
 *  selon nS (cosinus de la normale au soleil), lumière de la peau du visage. */
export const TETE_LOIN = 'const vec3 PEAU_TETE = vec3( 1.6, 1.45, 1.35 );\n#define POIL_SOLEIL mix( 0.75, 1.0, smoothstep( -0.2, 0.8, nS ) )\n';
export const GAINS = 'const float GAIN_HAUT = 0.08, GAIN_PEAU = 0.08, GAIN_CHEV = 0.05;';
// lumière d'ambiance et reflet constants du ciel (voir crowdMat) ; les silhouettes lointaines (silhouettes.ts, T155) les reprennent
export const ENV_FOULE = 'const vec3 ENV_AMB = vec3( 0.12, 0.135, 0.165 );', REFLET_FOULE = 'const vec3 ENV_REFLET = vec3( 0.0017, 0.0033, 0.0055 );';
/** Donne à un matériau de foule l'atlas de couleur et la carte des masques de son modèle (paquet posé) ; k de 0 à 1 : part de la
 *  texture dans la couleur (fondu d'arrivée quand le modèle se pose en vue, rendu.ts). */
export function texturerFoule(m: THREE.Material, c: THREE.Texture, r: THREE.Texture, k: number): void {
  const u = m.userData.cartes as Record<'uCarte' | 'uMasque' | 'uTex', THREE.IUniform>; u.uCarte.value = c; u.uMasque.value = r; u.uTex.value = k;
}
export function crowdMat(bones: THREE.DataTexture, lum: number[], scene: THREE.Scene, corps: THREE.Vector2, moy: THREE.Vector3, /** mèches découpées du niveau fin (T371) */ coupe = false,
  /** T393 : longueur du bras et relief de la peau (coupeTenue) du modèle */ bras = new THREE.Vector3(0.52, 2, 0), /** T437 : rang du modèle, pour ses yeux et son bonnet */ rang = -1): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial(coupe ? { alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide } : {});
  // éclairé par le nuanceur lui-même : la nuit du passage ne l'assombrit pas une seconde fois (decor/nuit.ts)
  m.userData.eclaire = true;
  const cartes = { uCarte: { value: VIDE as THREE.Texture }, uMasque: { value: VIDE as THREE.Texture }, uTex: { value: 0 } };
  m.userData.cartes = cartes;
  const pli = (l: number) => 0.55 + 0.45 * THREE.MathUtils.smoothstep(l, 0.03, 0.2);
  m.onBeforeCompile = sh => {
    suivreLumiere(scene);
    Object.assign(sh.uniforms, cartes, { uBones: { value: bones }, uVifs: { value: bones.userData.vifs ?? new THREE.Vector2(1e9, 0) }, uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, uOmbre: OMBRE_U, ...NUAGE_U, ...FEUX, ...HIVER_U, ...uniformesYeux(rang), ...uniformesBonnet(rang), uCoupe: { value: bras }, uBarbe: { value: rang === BARBE_GRISE ? BARBE : SANS_BARBE },
      uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) },
      uTissu: { value: new THREE.Vector4(1 / Math.max(lum[0], 0.02), pli(lum[0]), 1 / Math.max(lum[1], 0.02), pli(lum[1])) }, uChev: { value: new THREE.Vector2(1 / Math.max(lum[2], 0.01), pli(lum[2])) }, uCorps: { value: corps }, uMoy: { value: moy } });
    // Les personnages complets reçoivent aussi le ciel de la scène (scene.environment : éclairage diffus et reflet), que ce matériau
    // n'échantillonne pas : une lumière d'ambiance et un reflet bleutés constants, ajustés à la main sur la même personne vue en
    // corps de foule puis en personnage complet au moment de l'échange (T78 : quatre points de mesure, haut, jean et pantalon de
    // deux personnes ; valeur approchée, à reprendre si le ciel de la scène change).
    // T89 : avec 24 places l'échange de corps se voit plus souvent, surtout au concert ; la même personne mesurée dans ses deux corps à
    // la même caméra (dix personnes, par bande : tête, haut, bas) était plus claire en personnage complet : haut × 1,3 (médiane),
    // tête × 1,24, bas × 1,03. D'où GAIN_HAUT, GAIN_PEAU et GAIN_CHEV, ajoutés à la couleur du corps de foule en proportion de la lumière du ciel (uEnv : de nuit
    // les deux corps s'accordaient déjà, le gain entier y rendait les hauts trop clairs) ; le bas reste tel quel.
    // T120 (B166, B238) : refait après T91 (lumières) et T96 (textures du paquet sur les corps de foule), dix personnes isolées vues
    // dans leurs deux corps à la caméra de jeu, à 15 m : de jour le corps de foule était plus clair et plus bleu que le personnage
    // complet (tête −3 / −7 / −11 niveaux sur 255, haut −5 / −9 / −9, bas −3 / −5 / −5 ; un pantalon noir virait au bleu canard).
    // Le reflet constant passe à 0,3 fois sa valeur et les gains à 0,36 fois la leur ; de nuit les deux corps s'accordaient déjà et
    // ces termes, comptés avec uEnv, n'y pèsent presque rien.
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${ENV_FOULE} ${GAINS}
${TETE_LOIN}${CONTRASTE_LOIN} ${TEINTE_CHEVEUX} ${MOTIF_GLSL} ${HIVER_GLSL} ${TASSER_GLSL} ${FEUX_GLSL}
attribute vec2 aUv; varying vec2 vUvF; flat varying vec3 vShirtF; flat varying vec3 vBasF; flat varying vec4 vChevF;
uniform vec2 uCorps; uniform vec3 uMoy; uniform float uTex; varying vec3 vRepos; flat varying vec4 vMotif; flat varying vec3 vBaseM;
attribute vec2 aRow; attribute vec2 aOs; attribute float aPoids; attribute vec3 aCouleur; attribute float aClasse; attribute vec3 aShirt; attribute vec3 aBas; attribute vec4 aChev;
${NUAGE_PARS}uniform highp sampler2D uBones; uniform vec2 uVifs; uniform sampler2D uOmbre; uniform vec4 uOmbreK; uniform vec3 uCoupe; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uEnv; uniform vec4 uTissu; uniform vec2 uChev; varying vec3 vLit; varying vec3 vAlb; flat varying vec3 vAlbF; varying float vK; flat varying float vKF;
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3, r = int( aRow.x + 0.5 );
	vec4 a = texelFetch( uBones, ivec2( x, r ), 0 ), b = texelFetch( uBones, ivec2( x + 1, r ), 0 ), c = texelFetch( uBones, ivec2( x + 2, r ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	mat4 skM = aPoids * pBone( aOs.x ) + ( 1.0 - aPoids ) * pBone( aOs.y );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	vec3 posB = position, norB = normal; if ( uHiver > 0.5 ) tasser( posB, norB, aRow.y );
	transformed = ( skM * vec4( posB, 1.0 ) ).xyz;
	vec3 wn = normalize( mat3( instanceMatrix ) * mat3( skM ) * norB ), wp = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
	vec2 gs = vec2( wp.x, -wp.z ) + uOmbreK.zw * max( wp.y, 0.0 );
	float soleil = ${partSoleil('gs')};
	soleil *= ${nuageEnHaut('wp')};${ombrePlateau('wp', 'soleil')}
	vec3 alb = aCouleur * aCouleur * ( aCouleur * 0.305306011 + 0.682171111 ) + aCouleur * 0.012522878;
	float lumT = dot( alb, vec3( 0.2126, 0.7152, 0.0722 ) ) + 1e-4;
	// le motif voyage avec la ligne des os (aRow.y) : un attribut de plus dépassait les 16 que WebGL garantit (le programme ne se liait plus)
	float aMotif = aRow.y;
	vRepos = posB; vec3 deuxM; vBaseM = motifCouleurs( aShirt, aMotif, uMoy, deuxM ); vMotif = vec4( deuxM, aMotif );
	if ( aClasse > 3.5 ) { alb = mix( alb, vec3( dot( alb, vec3( 0.3, 0.59, 0.11 ) ) ), 0.14 ); alb.r *= 0.95; alb *= aChev.a; }
	else if ( aClasse > 2.5 ) { if ( aChev.r >= 0.0 ) alb = teinteCheveux( aChev.rgb, lumT, uChev ); }
	else if ( aClasse > 1.5 ) { if ( aBas.r >= 0.0 ) alb = min( pow( lumT * uTissu.z, uTissu.w ) * aBas, vec3( 0.94 ) ); }
	// T158 : motif du haut (motifs.ts), seulement avec les textures du paquet (uTex), comme sur les corps proches ; par sommet (triangles
	// sans texture) les raies sont leur teinte moyenne ; sans le paquet, base et seconde couleur mêlées à leur part : la teinte elle-même
	else if ( aClasse > 0.5 ) { if ( aShirt.r >= 0.0 ) alb = min( pow( lumT * uTissu.x, uTissu.y ) * mix( aShirt, motifTeinte( vBaseM, deuxM, motifPart( position, aMotif, uCorps, 0.004, 1.0 ) ), uTex ), vec3( 0.94 ) ); }
	if ( uHiver > 0.5 && aClasse > 2.5 && ( aClasse > 3.5 || uTex < 0.5 ) ) { float peauV = step( 3.5, aClasse ); alb = hiver( alb, posB, aMotif, uCorps, uCoupe.x, 0.004, mix( vBaseM, deuxM, motifPart( position, aMotif, uCorps, 0.004, 1.0 ).x ), aBas, lumT * uCoupe.y, 1.0 - peauV, peauV ); }
	alb *= 1.0 + ( aClasse > 3.5 ? GAIN_PEAU : aClasse > 2.5 ? GAIN_CHEV : aClasse > 0.5 && aClasse < 1.5 ? GAIN_HAUT : 0.0 ) * min( uEnv, 1.0 );
	vAlb = alb; vAlbF = alb; vK = aClasse; vKF = aClasse; vUvF = aUv; vShirtF = aShirt; vBasF = aBas; vChevF = aChev;
	// T258 : ombre propre cuite (foule-ombre.ts), portée par la longueur de la normale ; le soleil n'en prend qu'une part
	float occ = length( normal );
	// T262 : au loin (25 à 50 px de haut) c'est le contraste de valeur qui se lit sur le public debout : l'ombre propre de ses habits creusée, leur
	// côté opposé au soleil assombri, le bas et les chaussures plus foncés ; rien sous 14,5 m (bascule de 14 à 16 m), ni sur les promeneurs (T391,
	// lignes d'os après uVifs.x), qui sortent à 30 m de leur corps du paquet, ni sur la peau et les cheveux (T1232), que la tête sculptée garde clairs
	float vif = step( uVifs.x, aRow.x ), loinF = aClasse > 2.5 ? 0.0 : smoothstep( LOIN_FOULE.x, LOIN_FOULE.y, distance( cameraPosition, instanceMatrix[ 3 ].xyz ) ) * ( 1.0 - vif );
	occ = mix( occ, pow( occ, LOIN_OMBRE ), loinF );
	float cote = mix( 1.0, LOIN_COTE + ( 1.0 - LOIN_COTE ) * smoothstep( -0.6, 0.5, dot( wn, uSunDir ) ), loinF ) * mix( 1.0, aClasse > 1.5 ? LOIN_CLASSE.x : aClasse > 0.5 ? 1.0 : LOIN_CLASSE.y, loinF );
	// T1232 : la tête d'un adulte (uVifs.y) s'éclaire comme sa tête sculptée : les brins laissent passer le soleil de derrière, la peau garde les
	// rebonds et la lumière diffusée sous elle
	float tete = uVifs.y * ( abs( aOs.x - 5.0 ) < 0.5 ? aPoids : abs( aOs.y - 5.0 ) < 0.5 ? 1.0 - aPoids : 0.0 ), nS = dot( wn, uSunDir ), dS = aClasse > 2.5 && aClasse < 3.5 ? mix( max( nS, 0.0 ), POIL_SOLEIL, tete ) : max( nS, 0.0 );
	if ( aClasse > 3.5 ) occ = mix( occ, 1.0, 0.8 * tete );
	vLit = ( mix( uGensSol, uGensCiel, 0.5 + 0.5 * wn.y ) * occ * cote + uSun * dS * mix( 1.0, cote, 0.5 ) * soleil * mix( 1.0, occ, 0.8 ) ) * RECIPROCAL_PI + ENV_AMB * uEnv * occ * cote; vLit += ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI;
	if ( aClasse > 3.5 ) vLit *= mix( vec3( 1.0 ), PEAU_TETE, tete );`);
    // triangle dont les trois sommets sont de la même classe : couleur lissée ; triangle à cheval sur deux classes : celle de son
    // dernier sommet, qui porte sa classe (foule.mjs), donc un bord net entre vêtements, peau et chaussures sans sommet en plus
    // T96 : les lectures de texture sont sous une condition uniforme (uTex), jamais sous une condition par pixel ; un triangle
    // sans UV (vUvF.x < 0) garde la couleur par sommet par le mélange final
    sh.fragmentShader = `uniform float uEnv; uniform sampler2D uCarte; uniform sampler2D uMasque; uniform float uTex; uniform vec4 uTissu; uniform vec2 uChev; uniform vec2 uCorps; uniform vec3 uCoupe; uniform vec4 uBarbe; ${REFLET_FOULE} ${GAINS} ${TEINTE_CHEVEUX} ${MOTIF_GLSL} ${HIVER_GLSL} ${YEUX_GLSL}
varying vec3 vRepos; flat varying vec4 vMotif; flat varying vec3 vBaseM; varying vec3 vLit; varying vec3 vAlb; flat varying vec3 vAlbF; varying float vK; flat varying float vKF; varying vec2 vUvF; flat varying vec3 vShirtF; flat varying vec3 vBasF; flat varying vec4 vChevF;
` + sh.fragmentShader.replace('#include <map_fragment>', `vec3 albF = abs( vK - vKF ) < 0.01 ? vAlb : vAlbF;
	if ( uTex > 0.0 ) {
		vec3 tx = texture2D( uCarte, vUvF ).rgb; vec4 mq = texture2D( uMasque, vUvF );
		float lumT = dot( tx, vec3( 0.2126, 0.7152, 0.0722 ) ) + 1e-4, tete = step( 0.66668, vUvF.y ), mh = mq.r * ( 1.0 - tete ), mc = mq.r * tete;
		float pxM = length( fwidth( vRepos ) ) * 0.6;
		// T437 : les yeux du modèle entier, à tous les niveaux de la foule (yeux.ts)
		float blancV; vec4 yV = yeuxDe( vRepos, pxM, blancV ); yV.a *= tete; tx = mix( tx, yV.rgb, yV.a ); mc *= 1.0 - yV.a; mq.b = mix( mq.b, 1.0 - blancV, yV.a );
		// T1232 : barbe grise de h4, brune dans l'atlas de l'ancien modèle : ses poils sombres, de la moustache au menton, prennent la teinte de la tête sculptée
		float dyB = vRepos.y - uYeuxV.y; tx = mix( tx, uBarbe.rgb, uBarbe.a * tete * ( 1.0 - smoothstep( -0.064, -0.052, dyB ) ) * smoothstep( -0.145, -0.125, dyB ) * ( 1.0 - smoothstep( 0.12, 0.35, lumT ) ) );
		vec3 hautM = motifTeinte( vBaseM, vMotif.rgb, motifPart( vRepos, vMotif.a, uCorps, pxM, pxM ) );
		tx = mix( tx, min( pow( lumT * uTissu.x, uTissu.y ) * hautM, vec3( 0.94 ) ), mh * step( 0.0, vShirtF.r ) );
		tx = mix( tx, teinteCheveux( vChevF.rgb, lumT, uChev ), mc * step( 0.0, vChevF.r ) );
		tx = mix( tx, min( pow( lumT * uTissu.z, uTissu.w ) * vBasF, vec3( 0.94 ) ), mq.a * step( 0.0, vBasF.r ) );
		// T1232 : la coque des cheveux, sans UV, prend son bonnet par pixel aussi : par sommet, la laine coulait jusqu'aux pointes
		float coqueC = uHiver * step( vUvF.x, -0.001 ) * step( 2.5, vK ) * step( vK, 3.5 ); tx = mix( tx, albF, coqueC ); mh *= 1.0 - coqueC; mc *= 1.0 - coqueC; mq *= 1.0 - coqueC;
		if ( uHiver > 0.5 ) { float peauF = mq.b; tx = hiver( tx, vRepos, vMotif.a, uCorps, uCoupe.x, pxM, hautM, vBasF, lumT * uCoupe.y, max( mh, mq.a ), peauF ); mq.b = peauF; }
		tx = mix( tx, vec3( dot( tx, vec3( 0.3, 0.59, 0.11 ) ) ), 0.14 * mq.b ); tx.r *= 1.0 - 0.05 * mq.b; tx *= mix( 1.0, vChevF.a, mq.b );
		tx *= 1.0 + ( GAIN_HAUT * mh + GAIN_CHEV * mc + GAIN_PEAU * mq.b ) * min( uEnv, 1.0 );
		albF = mix( albF, tx, max( step( 0.0, vUvF.x ), coqueC ) * uTex );
	}
	diffuseColor.rgb = diffuseColor.rgb * albF * vLit + ENV_REFLET * uEnv;${coupe ? ' diffuseColor.a = texture2D( uCarte, vUvF ).a; if ( uHiver > 0.5 ) diffuseColor.a *= 1.0 - sousBonnet( vRepos, vMotif.a, 0.004 );' : ''}`);
    if (!sh.vertexShader.includes('aPoids * pBone( aOs.x )') || !sh.vertexShader.includes('* soleil * mix( 1.0, occ, 0.8 ) ) * RECIPROCAL_PI + ENV_AMB * uEnv * occ') || !sh.vertexShader.includes('lampeRecue( wp, wn )') || !sh.fragmentShader.includes('albF = mix( albF, tx, max( step( 0.0, vUvF.x ), coqueC ) * uTex );') || !sh.vertexShader.includes('vUvF = aUv;') || !sh.fragmentShader.includes('* hautM,') || !sh.vertexShader.includes('motifPart( position, aMotif')) throw new Error('people : nuanceur de la foule');
  };
  m.customProgramCacheKey = () => coupe ? 'foule-meches' : 'foule';
  return m;
}
