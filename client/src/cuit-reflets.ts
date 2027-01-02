// T1469 (essai) : la rue d'en face dans les vitres et dans quelques flaques, 40 m de la rue Royale, derrière `?reflets` (à mettre avant
// le `#`, éteint par défaut). `tools/cuit/refleter.py` a déroulé à plat les deux façades et le sol dans une seule image ; ici chaque pixel
// de vitre ou d'eau renvoie son rayon, cherche le point qu'il touche sur le plan d'en face ou au sol, et lit l'image là : la parallaxe est
// juste, sans caméra ni cible de rendu. Au-dessus des toits, c'est le ciel de la voûte. Gens et voitures n'y sont pas.
//  - vitrines : le matériau `z-vitrine` du lieu, et les flaques, un maillage de plus dans ce même matériau (un programme, un appel) ;
//  - fenêtres des étages : les murs du lieu, là où leur masque dit « verre » (un programme, à la place du leur).
import * as THREE from 'three';
import { lireCuit } from './cuit';
import { CIEL_VU } from './decor/sol-vivant';
import { deBase64, decompresser, type MailleZone, type PaquetZone } from './zones/paquet';

const FICHIER = 'cuit/royale-reflets-v1.txt', ATTENTE_MS = 4000;
/** Hauteur de l'eau au-dessus du sol, et fondu des vitres aux deux bouts du tronçon (m). */
const LEVEE = 0.012, FONDU = 6;
const voulu = (): boolean => typeof location !== 'undefined' && /[?&]reflets(?:=1)?(?:&|$)/.test(location.search);

/** `bandes` : bas de la façade est, puis de la façade ouest, dans l'image (v) ; `eau` : rectangles [x0, y0, x1, y1, hauteur]. */
export interface PlanReflets { k: number; est: number; ouest: number; y: [number, number]; haut: number; bandes: [number, number]; troncon: [number, number]; l: number; h: number; eau: number[][]; image: [number, number] }

/** Le sol mouillé en un maillage ; `uv.y` = 2 dit « eau » au nuanceur des vitrines, qui n'a que 0 à 1. */
export function mailleEau(eau: number[][]): MailleZone {
  const P = new Float32Array(eau.length * 12), U = new Float32Array(eau.length * 8).fill(2), I = new Uint16Array(eau.length * 6);
  eau.forEach(([x0, y0, x1, y1, h], k) => {
    P.set([x0, h + LEVEE, -y0, x1, h + LEVEE, -y0, x1, h + LEVEE, -y1, x0, h + LEVEE, -y1], 12 * k);
    I.set([0, 1, 2, 0, 2, 3].map(i => i + 4 * k), 6 * k);
  });
  return { modele: false, nom: 'reflets-eau', mat: 'z-vitrine', att: { position: { a: P, t: 3 }, uv: { a: U, t: 2 } }, idx: I, tri: eau.length * 2, ombre: false, ordre: 1 } as MailleZone;
}

const f = (v: number): string => v.toFixed(5);
/** `refVoir(p, d, pix, flou)` : ce que voit le rayon (d) parti de p ; `pix` est l'angle d'un pixel, `flou` des niveaux d'image en plus. */
export const refletsGlsl = (q: PlanReflets): string => `
uniform sampler2D refRue; uniform sampler2D vivCiel; uniform vec3 vivCielC;
varying vec3 vRef;
float refPart() { return clamp( min( - vRef.z - ${f(q.troncon[0] - FONDU)}, ${f(q.troncon[1] + FONDU)} + vRef.z ) * ${f(1 / FONDU)}, 0.0, 1.0 ); }
vec3 refVoir( vec3 p, vec3 d, float pix, float flou ) {
	float est = step( 0.0, d.x ), t = ( mix( ${f(q.ouest)}, ${f(q.est)}, est ) - p.x ) / ( d.x + ( est - 0.5 ) * 1e-4 ); vec3 r = p + d * t; float v;
	bool sol = r.y < 0.0;
	if ( sol ) { t = - p.y / d.y; r = p + d * t; v = mix( ${f(q.bandes[1])}, 1.0, clamp( ( ${f(q.est)} - r.x ) / ${f(q.est - q.ouest)}, 0.01, 0.99 ) ); }
	else v = ( 1.0 - est ) * ${f(q.bandes[0])} + ( 1.0 - clamp( r.y / ${f(q.haut)}, 0.005, 0.999 ) ) * ${f(q.bandes[0])};
	float u = ( - r.z - ${f(q.y[0])} ) / ${f(q.y[1] - q.y[0])}, niveau = clamp( log2( pix * ( t + distance( p, cameraPosition ) ) * ${f(q.l / (q.y[1] - q.y[0]))} ), 0.0, 3.0 ) + flou;
	vec4 c = textureLod( refRue, vec2( u, v ), niveau ); c.rgb *= c.rgb * ${f(q.k)};
	if ( sol || c.a > 0.99 ) return c.rgb;
	vec3 ciel = textureLod( vivCiel, vec2( atan( d.z, - d.x ) * 0.1591549, asin( clamp( d.y, 0.0, 1.0 ) ) * 0.6366198 ), 1.0 + flou ).rgb * vivCielC;
	return mix( ciel, c.rgb, c.a ); }
/** Une vitre n'est jamais tout à fait d'aplomb : 0,4° au plus, sans pli, sinon les corniches d'en face ondulent. */
vec3 refVitre( vec3 v ) { return vec3( - sign( v.x ), 0.0, 0.007 * sin( vRef.z * 0.7 + vRef.y * 0.4 ) ); }
float refSchlick( float c, float f0 ) { float a = 1.0 - clamp( c, 0.0, 1.0 ); return f0 + ( 1.0 - f0 ) * a * a * a * a * a; }`;

/** Vitrines et flaques : la couleur sort du reflet, l'alpha dit ce qu'il laisse voir derrière lui. */
const VITRINE_GLSL = `#include <opaque_fragment>
	float refK = 1.0;
	// la dérivée se prend hors de toute condition, sinon elle est indéfinie au bord
	{ vec3 v = normalize( vRef - cameraPosition ); float part = refPart(), pix = length( fwidth( v ) );
	  if ( vMapUv.y > 0.5 && part > 0.0 ) {
	    float F, reste;
	    if ( vMapUv.y > 1.5 ) {
	      // les pavés (pas de 17 cm) percent au bord de l'eau, tant qu'un pixel est plus petit qu'eux
	      float h = texture2D( refRue, REF_SOL ).a; h += 0.13 * sin( vRef.x * 37.0 ) * sin( vRef.z * 35.0 ) * smoothstep( 0.05, 0.3, h ) * ( 1.0 - smoothstep( 0.02, 0.06, pix * distance( vRef, cameraPosition ) ) ) * step( vRef.y, 0.06 );
	      float eau = smoothstep( 0.5, 0.72, h ), hum = smoothstep( 0.02, 0.5, h );
	      vec3 n = normalize( vec3( 0.006 * sin( vRef.z * 3.1 + vRef.x * 1.3 ), 1.0, 0.006 * sin( vRef.x * 3.7 - vRef.z * 1.1 ) ) );
	      F = refSchlick( - v.y, 0.06 ) * mix( 0.3 * hum, 1.0, eau ); reste = 1.0 - 0.5 * hum;
	      gl_FragColor.rgb = refVoir( vRef, reflect( v, n ), pix, 2.5 * ( 1.0 - eau ) );
	    } else {
	      vec3 n = refVitre( v ); F = refSchlick( - dot( v, n ), 0.3 ); reste = 0.9;
	      gl_FragColor.rgb = mix( gl_FragColor.rgb, refVoir( vRef, reflect( v, n ), pix, 0.0 ), part );
	    }
	    float a = 1.0 - ( 1.0 - F ) * reste; refK = mix( 1.0, F / max( a, 1e-4 ), part ); gl_FragColor.a = mix( gl_FragColor.a, a, part );
	  } }`;
/** Le masque brut (`texelMetalness`) et non `metalnessFactor`, que la vie des fenêtres (T1395) rabaisse sur ses vitres. */
const SORTIE_MUR = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
const MUR_GLSL = `${SORTIE_MUR}
	{ vec3 v = normalize( vRef - cameraPosition ); float pix = length( fwidth( v ) );
	  float part = texelMetalness.b > 0.5 && abs( vRef.x ) < 19.0 ? refPart() : 0.0;
	  if ( part > 0.0 ) { vec3 n = refVitre( v ); outgoingLight = mix( outgoingLight, refVoir( vRef, reflect( v, n ), pix, 0.0 ), part * refSchlick( - dot( v, n ), 0.35 ) ); } }`;

/** Pose le reflet sur un matériau du lieu : `z-vitrine` (sans lumière) ou un mur (`t38-vitres`). */
export function crochetReflets(m: THREE.Material, rue: { value: THREE.Texture }, q: PlanReflets, mur: boolean): void {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey, pars = refletsGlsl(q);
  const sol = `vec2( ( - vRef.z - ${f(q.y[0])} ) / ${f(q.y[1] - q.y[0])}, mix( ${f(q.bandes[1])}, 1.0, ( ${f(q.est)} - vRef.x ) / ${f(q.est - q.ouest)} ) )`;
  m.onBeforeCompile = function (this: THREE.Material, sh, r) {
    avant.call(this, sh, r); Object.assign(sh.uniforms, { refRue: rue, vivCiel: CIEL_VU.vivCiel, vivCielC: CIEL_VU.vivCielC });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRef;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvRef = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${pars}`).replace(mur ? SORTIE_MUR : '#include <opaque_fragment>', mur ? MUR_GLSL : VITRINE_GLSL.replace('REF_SOL', sol));
    if (!mur) sh.fragmentShader = sh.fragmentShader.replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n\tgl_FragColor.rgb *= refK;');
  };
  m.customProgramCacheKey = function (this: THREE.Material) { return cle.call(this) + '-reflets'; };
  // recto et verso en un seul dessin : three en fait deux, avec un programme chacun, pour un matériau transparent à deux faces
  if (!mur) { m.forceSinglePass = true; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
}

/** Pendant le chantier d'un lieu : ajoute les flaques au paquet, puis rend ce qu'il reste à faire à ses matériaux. Nul drapeau éteint,
 *  hors de la rue Royale, ou si le fichier manque : le lieu s'ouvre comme avant. */
export function* refleter(nom: string, p: PaquetZone): Generator<void, ((mats: Map<string, THREE.Material | null>, textures: THREE.Texture[], r: THREE.WebGLRenderer) => void) | null, void> {
  if (nom !== 'royale' || !voulu()) return null;
  let plan: PlanReflets | null = null, image: ImageBitmap | null = null, fini = false; const t = performance.now();
  (async () => {
    const c = lireCuit(await decompresser(deBase64(await (await fetch(FICHIER, { credentials: 'same-origin' })).text()))), q = c.plan as unknown as PlanReflets;
    image = await createImageBitmap(new Blob([c.prendre(q.image) as BlobPart], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); plan = q;
  })().catch(e => console.warn('reflets', e)).finally(() => { fini = true; });
  while (!fini && performance.now() - t < ATTENTE_MS) yield;
  const q = plan as PlanReflets | null, im = image as ImageBitmap | null; if (!q || !im) return null;
  if (!p.mailles.some(m => m.nom === 'reflets-eau')) p.mailles.push(mailleEau(q.eau));
  return (mats, textures, r) => {
    // au-delà de l'image la rue continue en miroir ; un seul niveau lu par pixel, c'est le premier poste d'une vitrine de près
    const x = new THREE.Texture(im); x.flipY = false; x.wrapS = THREE.MirroredRepeatWrapping; x.minFilter = THREE.LinearMipmapNearestFilter; x.needsUpdate = true; x.onUpdate = () => { im.close(); };
    textures.push(x); r.initTexture(x);
    for (const d of p.mats) { const m = mats.get(d.nom), mur = d.base === 't38-vitres'; if (m && (mur || d.nom === 'z-vitrine')) crochetReflets(m, { value: x }, q, mur); }
  };
}
