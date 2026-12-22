// Matériaux des personnages (T59b, tiré de people.ts) : déformation par le squelette lue dans la texture des os (une ligne par
// personne), expressions du visage, regard, peau ; matériau sans éclairage par pixel de la foule du concert.
import * as THREE from 'three';
import { NB } from './squelette';
import { planeTexture, YCC_GLSL } from '../ycc';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { SH } from '../soleil';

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

// Foule du concert (T24) : matériau sans éclairage par pixel. La ligne de la texture des os vient de l'attribut d'instance aRow
// (une image de boucle partagée par tous) et non du rang de l'instance ; deux os par sommet (les deux plus lourds, renormalisés) ;
// l'éclairage (ciel, sol, soleil de la scène, sans reflet) est calculé par sommet ; aucune ombre reçue ni portée, aucune transparence.
// Le haut garde la teinte de la personne ; là où un triangle simplifié déborde de la peinture du t-shirt sur le fond sombre de la
// texture (fentes au dos), on relève la valeur peinte.
// body, face : cartes en plans Y + CbCr (T11), posées dans les uniformes une fois décodées ; gray : luminance neutre en attendant
export function crowdMat(body: PlaneU, face: PlaneU, gray: THREE.Texture, mask: THREE.Texture, bones: THREE.DataTexture, sel: THREE.Vector2, scene: THREE.Scene): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: gray });
  m.onBeforeRender = () => { m.map = body.y.value; };
  const sky = new THREE.Color(), ground = new THREE.Color(), sun = new THREE.Color(), sunDir = new THREE.Vector3(0, 1, 0);
  m.onBeforeCompile = sh => {
    scene.traverse(o => {
      if (o instanceof THREE.HemisphereLight) { sky.copy(o.color).multiplyScalar(o.intensity); ground.copy(o.groundColor).multiplyScalar(o.intensity); }
      else if (o instanceof THREE.DirectionalLight) { sun.copy(o.color).multiplyScalar(o.intensity); sunDir.subVectors(o.position, o.target.position).normalize(); }
    });
    Object.assign(sh.uniforms, { uBones: { value: bones }, uFace: face.y, uFaceC: face.c, uBodyC: body.c, uMask: { value: mask }, uSel: { value: sel }, uSky: { value: sky }, uGround: { value: ground }, uSun: { value: sun }, uSunDir: { value: sunDir } });
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aRow; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSun; uniform vec3 uSunDir; varying vec3 vLit;\n'
      + SKIN_VERT.replace(/gl_InstanceID/g, 'int( aRow + 0.5 )').replace(/skM = aBw\.x \* pBone\( aBi\.x \) \+ aBw\.y \* pBone\( aBi\.y \) \+ aBw\.z \* pBone\( aBi\.z \) \+ aBw\.w \* pBone\( aBi\.w \);/,
        'skM = ( aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) ) / max( aBw.x + aBw.y, 1e-4 );'))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	transformed = ( skM * vec4( transformed, 1.0 ) ).xyz;
	vec3 wn = normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * mat3( skM ) * normal );
	vLit = ( mix( uGround, uSky, 0.5 + 0.5 * wn.y ) + uSun * max( dot( wn, uSunDir ), 0.0 ) ) * RECIPROCAL_PI;`);
    sh.fragmentShader = 'uniform sampler2D uFace; uniform sampler2D uFaceC; uniform sampler2D uBodyC; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec2 vSm; varying vec3 vLit;\n' + YCC_GLSL + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
	vec3 pc = yccLin( mix( vec3( texture2D( map, vMapUv ).r, texture2D( uBodyC, vMapUv ).rg ), vec3( texture2D( uFace, vUv2 ).r, texture2D( uFaceC, vUv2 ).rg ), vFw ) );
	float fs = dot( vSm, uSel );
	float sm = ( fs > 0.01 && fs < 0.99 ? smoothstep( 0.05, 0.4, dot( texture2D( uMask, vMapUv ).rg, uSel ) ) : fs ) * ( 1.0 - vFw );
	pc = mix( pc, max( pc, vec3( 0.5 ) ), sm );
	diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm ) * vLit;`);
    if (!sh.vertexShader.includes('/ max( aBw.x + aBw.y') || !sh.fragmentShader.includes('max( pc, vec3( 0.5 ) )')) throw new Error('people : nuanceur de la foule');
  };
  m.customProgramCacheKey = () => 'foule';
  return m;
}
