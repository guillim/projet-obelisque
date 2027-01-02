// Ombres de contact et occlusion ambiante (T45) : tout doit paraître posé sur le sol, sans passe d'écran ni draw call par objet.
//  - `aoSol` : le pied des maillages du décor s'assombrit selon la hauteur au-dessus du sol (un varying, trois opérations par pixel) ;
//  - `tachesMat` : atlas des taches d'ombre portée (T36) et de contact ; chaque instance choisit sa tuile (`tuiles`).
// L'occlusion du sol lui-même (pied des murs, des bassins, des fûts) est peinte dans la texture du sol : voir scene.ts.
import * as THREE from 'three';
import { NUAGE_PARS, NUAGE_U, nuageSol } from './decor/nuages';
import { OMBRE_CUITE, OMBRE_JOUR, OMBRE_SOL, pierreAuSoleil, srgb, tons } from './soleil';
import { WORLD } from '@shared/world';
import { siPellicule } from './pellicule';

/** Bruit de la playa (26 déc.) : la nuit du festival seulement (1 ; 0 le jour et à Noël), les couleurs unies du décor sont cassées
 *  par un bruit calculé dans le shader, sans texture donc sans motif répété : grandes taches douces (~3,5 m et ~0,9 m) et grain fin
 *  (3,5 cm), le grain s'effaçant au loin avant de scintiller. En repère de l'objet : rien ne glisse sur ce qui se déplace en bloc.
 *  Même programme le jour (test d'uniforme). */
export const BRUIT_U = { value: 0 };
/** Pour `aoSol` : jamais de bruit, sur un maillage dont les sommets sont réécrits à chaque image (le bruit y glisserait). */
export const SANS_BRUIT = { value: 0 };
const BRUIT_GLSL = `uniform float uBruit;
varying vec3 vBrP;
float brH( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float brN( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( brH( i ), brH( i + vec3( 1, 0, 0 ) ), f.x ), mix( brH( i + vec3( 0, 1, 0 ) ), brH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( brH( i + vec3( 0, 0, 1 ) ), brH( i + vec3( 1, 0, 1 ) ), f.x ), mix( brH( i + vec3( 0, 1, 1 ) ), brH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;

/** Hauteur (m) sur laquelle le sol assombrit ce qui y est posé, et part de lumière retirée tout en bas. */
const AO_H = 1.1, AO_K = 0.5;

/**
 * Ajoute à un matériau du décor l'occlusion du sol : faces non tournées vers le ciel, de 0 à `AO_H` m au-dessus du sol
 * (hauteur en repère du monde : vaut aussi pour les instances et le mobilier renversé). Sous le sol (quai, tranchée) : rien.
 * `h` : hauteur de l'assombrissement (plus basse pour les bordures, dont la face entière aurait sinon foncé de 40 %).
 * À appeler après les autres retouches `onBeforeCompile` du matériau.
 */
export function aoSol<T extends THREE.Material>(m: T, h = AO_H, bruit = BRUIT_U): T {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); pierreAuSoleil(sh, false);
    sh.uniforms.uBruit = bruit;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAo;\nvarying vec3 vBrP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	{ vec4 aoP = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
	aoP = instanceMatrix * aoP;
	#endif
	vBrP = aoP.xyz;
	vAo = vec2( ( modelMatrix * aoP ).y, 1.0 - max( normal.y, 0.0 ) ); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAo;\n' + BRUIT_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
	{ float aoU = vAo.x < -0.05 ? 0.0 : 1.0 - clamp( vAo.x / ${h.toFixed(2)}, 0.0, 1.0 ); diffuseColor.rgb *= 1.0 - ${AO_K.toFixed(2)} * vAo.y * aoU * aoU; }
	if ( uBruit > 0.0 ) { float brT = 0.62 * brN( vBrP * 0.28 ) + 0.38 * brN( vBrP * 1.1 + 7.3 ), brG = brH( floor( vBrP * 28.0 ) ) - 0.5;
		float brF = 1.0 - clamp( length( fwidth( vBrP ) ) * 14.0, 0.0, 1.0 );
		diffuseColor.rgb *= 1.0 + uBruit * ( 0.5 * ( brT - 0.5 ) + 0.1 * brG * brF ); }`);
  };
  m.customProgramCacheKey = () => cle + '|ao' + h + '|br';
  return m;
}

/** Tuiles de l'atlas : ombre portée (ellipse à bord franc), contact sous les pieds (disque doux), contact sous une caisse de voiture,
 *  bande de contact au pied d'un mur (estompée en travers, le mur sur son axe), ombre portée d'une personne debout (T83 : silhouette
 *  couchée, les pieds au bord u = −1 du quad, la tête vers u = 1). */
export const TACHE = { OMBRE: 0, PIEDS: 1, CAISSE: 2, BANDE: 3, CORPS: 4, VOITURE: 5 } as const;
/** Tuile `VOITURE` (T185, B138) : ombre portée d'une voiture sans ombre dynamique. L'ellipse de la tuile `OMBRE`, inscrite dans un
 *  rectangle aligné sur la voiture, se lisait comme une tache ovale pâle sur ses bords, sans rapport avec l'ombre nette que la même
 *  voiture projette de près. Ici un rectangle aux coins ronds, plein, au bord adouci, que `ombrePortee` couche vers l'opposé du
 *  soleil. Marge de la tuile autour du bord (en demi-tuile), demi-largeur du bord adouci, rayon des coins. */
export const VOITURE_MARGE = 0.14;
const VOITURE_FLOU = 0.11, VOITURE_COIN = 0.4;
/** Couverture de la tuile `VOITURE` en (u, v) de −1 à 1 : 1 au cœur, 0,5 sur le bord nominal (|u| ou |v| = 1 − marge), 0 au bord de la tuile. */
export function alphaVoiture(u: number, v: number): number {
  const qx = Math.abs(u) - (1 - VOITURE_MARGE) + VOITURE_COIN, qy = Math.abs(v) - (1 - VOITURE_MARGE) + VOITURE_COIN;
  const d = Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2) + Math.min(Math.max(qx, qy), 0) - VOITURE_COIN, t = Math.min(1, Math.max(0, (d + VOITURE_FLOU) / (2 * VOITURE_FLOU)));
  return 1 - t * t * (3 - 2 * t);
}
/**
 * Parallélogramme de l'ombre portée d'une voiture de longueur L et de largeur W (m), pour un déplacement de l'ombre (ex, ey) dans le
 * repère de la voiture (ex vers l'avant, ey vers sa gauche) : écrit dans `o` ses deux côtés [ax, ay, bx, by], marge de la tuile
 * comprise ; son centre est en (ex / 2, ey / 2). Soleil dans l'axe ou en travers : le rectangle exact (L + |ex|) × W ou L × (W + |ey|).
 * Entre les deux, les côtés se couchent vers l'ombre, de façon continue quand la voiture tourne (aucun saut de forme), dans la boîte
 * (L + |ex|) × (W + |ey|) ; les deux coins de l'ombre d'une boîte pleine n'y sont pas, comme sous une vraie voiture, dont le pavillon
 * est plus étroit et plus court que la caisse. Aucune allocation.
 */
export function ombrePortee(L: number, W: number, ex: number, ey: number, o: number[] | Float32Array): void {
  const ax = Math.abs(ex), ay = Math.abs(ey), w = W * ax / (W * ax + L * ay + 1e-9), k = 1 / (1 - VOITURE_MARGE);
  o[0] = (L + w * ax) * k; o[1] = w * Math.sign(ex) * ey * k; o[2] = (1 - w) * Math.sign(ey) * ex * k; o[3] = (W + (1 - w) * ay) * k;
}
/** Quad de la tuile `CORPS` : il commence cette distance (m) derrière les pieds, côté soleil. */
export const CORPS_MARGE = 0.1;
/** La tuile `CAISSE` déborde de la caisse de cette marge (m) sur chaque côté : le quad d'une voiture mesure (L + 2 marges) × (l + 2 marges). */
export const CAISSE_MARGE = 0.5;
/** (T396) Couverture de la tuile `CAISSE` en (u, v) de −1 à 1. Sous le plancher, plein ; au droit du bas de caisse, `BORD` ; rien à 40 cm.
 *  Les quatre pneus y sont peints, pleins, avec 16 cm de fondu : essieux et voies des trois voitures tombent aux mêmes places de la
 *  tuile, à moins de 10 cm en long et 6 cm en travers (testé), donc sans instance ni lecture de plus. */
export const PNEU = { u: 0.515, v: 0.535 };
export function alphaCaisse(u: number, v: number): number {
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const HL = 2.2, HW = 0.92, R = 0.45, x = Math.abs(u) * (HL + CAISSE_MARGE), y = Math.abs(v) * (HW + CAISSE_MARGE);   // demi-caisse type et rayon de ses coins (m)
  const qx = x - HL + R, qy = y - HW + R, d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R;
  const caisse = 0.86 * (1 - ss(-0.5, 0.4, d));
  const px = Math.max(0, Math.abs(x - PNEU.u * (HL + CAISSE_MARGE)) - 0.2), py = Math.max(0, Math.abs(y - PNEU.v * (HW + CAISSE_MARGE)) - 0.2);
  return Math.max(caisse, 1 - ss(0, 0.16, Math.hypot(px, py)));
}
/** (T396) Une tache multiplie l'écran par la teinte de l'ombre, déjà atteinte par l'ombre portée de la voiture : le dessous et les pneus s'y
 *  perdaient. La tuile `CAISSE` élève donc cette teinte à une puissance (par sommet, rien de plus par pixel) : le ciel non plus n'y entre pas. */
export const CAISSE_FORCE = 2.4;
const TUILES = 6, PX = 64;
// Exposant qui ramène la teinte d'ombre (linéaire) à l'espace de l'écran, où la tache multiplie l'image : celui que la fonction
// de tons (T91, `tons`) donne à l'ombre du jour sur un sol gris moyen (0,64 avec la courbe Neutre seule, avant T91)
const SOL_GRIS = 0.3, ECRAN_N = Math.log(srgb(tons(Array(3).fill(SOL_GRIS * OMBRE_JOUR[1]))[1]) / srgb(tons(Array(3).fill(SOL_GRIS))[1])) / Math.log(OMBRE_JOUR[1]), ECRAN = siPellicule(ECRAN_N.toFixed(3), '1.0');

/** (T200, B290) La tache multiplie l'image déjà passée par la fonction de tons : sa part de lumière à l'écran est la même sur
 *  tous les sols, alors que l'ombre cuite et l'ombre dynamique du sol, posées avant la fonction de tons et relevées sur sol
 *  sombre (`OMBRE_FONCE`), gardent 0,335 de la lumière sur les dalles, 0,373 sur les pavés, 0,332 sur l'enrobé sombre, et sont
 *  partout plus bleues que la tache (bleu / rouge 1,26 à 1,30 contre 1,14 à 1,20 ; calculé avec `tons`). La teinte de la tache
 *  est donc multipliée, canal par canal, par `clair` partout et par `pave` au plus fort du relevé, entre les deux selon la
 *  luminance du sol lue dans le texel que la tache d'ombre portée lit déjà (canal R, à côté de l'ombre cuite) : `k` × R² est la
 *  luminance linéaire sur `OMBRE_FONCE.seuil` ; le relevé monte (`monte`) jusqu'aux pavés puis redescend (`descend` : zéro,
 *  pente) vers l'enrobé sombre, comme le fait à l'écran l'ombre du sol. Les deux teintes sont élevées à l'exposant de l'écran
 *  par sommet : le fragment perd son `pow` et gagne un mélange. */
export const TACHE_SOL = { clair: [0.945, 0.997, 1.1], pave: [1.127, 1.149, 1.226], paveJour: [0.987, 1.041, 1.148], k: 1.76, monte: 3, descend: [0.64, 5] };
/** (T295, B622) De jour le sol assombri garde presque la même part de lumière dans l'ombre sur tous les sols
 *  (`OMBRE_FONCE_JOUR`, `soleil.ts` : au plus 2,7 % d'écart, en plus sur les pavés) : la teinte du relevé de la tache n'est plus
 *  que `clair` × 1,044 (3 % de plus à l'écran, `paveJour`). C'est un uniforme lu par sommet (`TACHE_PAVE`, posé par `eclairer`) :
 *  `paveJour` de jour, `pave` la nuit et à Noël, où rien ne change. */
export const tachePave = (jour: boolean): number[] => [...(jour ? TACHE_SOL.paveJour : TACHE_SOL.pave)];
export const TACHE_PAVE = { value: tachePave(true) };
/** Jumelle du GLSL : ce par quoi une tache pleine multiplie l'écran, par canal, sur un sol dont le texel de luminance vaut `r`
 *  (`null` : tache qui ne lit pas le sol, pieds, caisse, bande, ou hors de la place). */
export function teinteTache(r: number | null, ombre: readonly number[] = OMBRE_JOUR, pave: readonly number[] = TACHE_PAVE.value): number[] {
  const f = r === null ? 0 : 1 - r * r * TACHE_SOL.k, t = r === null ? 0 : Math.min(1, Math.max(0, Math.min(f * TACHE_SOL.monte, (TACHE_SOL.descend[0] - f) * TACHE_SOL.descend[1])));
  return ombre.map((o, i) => { const a = Math.pow(o * TACHE_SOL.clair[i], ECRAN_N), b = Math.pow(o * pave[i], ECRAN_N); return a + (b - a) * t; });
}
// numéro de tuile donné au fragment pour une tache hors de la place : entre les seuils du test qui lit l'ombre cuite (0,5 et 3,5)
const SANS_LECTURE = 2;
let _mat: THREE.MeshBasicMaterial | null = null;
/** Matériau partagé des taches (voitures, personnes, mobilier) : la géométrie instanciée porte `aTuile` (voir `tuiles`). */
export function tachesMat(): THREE.MeshBasicMaterial {
  if (_mat) return _mat;
  const cv = document.createElement('canvas'); cv.width = PX * TUILES; cv.height = PX;
  const g = cv.getContext('2d')!, im = g.createImageData(cv.width, PX);
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Tuile CORPS (T83) : l'ellipse d'avant avait son cœur sombre à 45 cm des pieds et la même largeur partout, elle se lisait comme une
  // tache posée à côté de la personne. Ici l'ombre part net des chaussures (s = 0) et va jusqu'à la tête (s = 1) : jambes, hanches,
  // épaules, cou, tête ; demi-largeurs en part de la demi-largeur du quad, bord de plus en plus flou en s'éloignant des pieds.
  const corps = (u: number, v: number) => { const s = (u + 1) / 2, e = 0.1 + 0.14 * s, tete = 0.36 * Math.sqrt(Math.max(0, 1 - ((s - 0.92) / 0.075) ** 2));
    const w = s < 0.47 ? 0.4 + 0.2 * s / 0.47 : s < 0.8 ? 0.6 + 0.22 * (s - 0.47) / 0.33 : Math.max(s < 0.9 ? 0.82 - 0.48 * ss(0.8, 0.86, s) : 0, tete);
    return (1 - ss(w - e, w + e, Math.abs(v))) * ss(0.02, 0.05, s) * (1 - ss(0.985, 1, s)); };
  for (let k = 0; k < TUILES; k++) for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
    const u = (i + 0.5) / PX * 2 - 1, v = (j + 0.5) / PX * 2 - 1, d = Math.hypot(u, v);
    let a: number;
    if (k === TACHE.OMBRE) a = 1 - ss(0.5, 0.97, d);                    // 1 au centre : l'ombre unique (T81)
    else if (k === TACHE.PIEDS) a = 0.72 * (1 - ss(0.1, 0.96, d));
    else if (k === TACHE.CORPS) a = corps(u, v);
    else if (k === TACHE.VOITURE) a = alphaVoiture(u, v);
    else if (k === TACHE.BANDE) a = 0.72 * (1 - ss(0, 1, Math.abs(v))) * (1 - ss(0.96, 1, Math.abs(u)));
    else a = alphaCaisse(u, v);
    im.data.set([0, 0, 0, Math.round(255 * a)], ((k * PX + i) + j * cv.width) * 4);
  }
  g.putImageData(im, 0, 0);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  // T81 : la tache multiplie le sol (au lieu de le recouvrir d'une teinte) par la couleur de l'ombre unique, ramenée à l'espace
  // de l'écran ; une tache d'ombre portée (tuiles 0, 4 et 5) s'efface là où le sol est déjà dans l'ombre cuite, lue par pixel.
  const m = _mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = sh => { sh.uniforms.solOmbre = OMBRE_SOL; sh.uniforms.tachePave = TACHE_PAVE; sh.uniforms.solCuit = OMBRE_CUITE; Object.assign(sh.uniforms, NUAGE_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTuile;\nvarying vec3 vSol;\nvarying vec3 vOmA;\nvarying vec3 vOmB;\nuniform vec3 solOmbre;\nuniform vec3 tachePave;\n' + NUAGE_PARS)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv.x = ( MAP_UV.x + aTuile ) / ${TUILES.toFixed(1)};`)
      .replace('#include <project_vertex>', `#include <project_vertex>
	{ vec4 wp = vec4( transformed, 1.0 ), centre = vec4( 0.0, 0.0, 0.0, 1.0 );
	#ifdef USE_INSTANCING
	wp = instanceMatrix * wp; centre = instanceMatrix[ 3 ];
	#endif
	wp = modelMatrix * wp;
	// Hors de la place la texture du sol n'existe pas (son bord serait lu, étiré à l'infini) : la tache dont le centre est dehors
	// prend un numéro que le test du fragment ne lit pas (${SANS_LECTURE.toFixed(1)}), par sommet, donc sans rien de plus par pixel.
	vec4 oc = modelMatrix * centre;
	float tz = max( abs( oc.x ) - ${WORLD.halfW.toFixed(2)}, abs( oc.z ) - ${WORLD.halfH.toFixed(2)} ) > 0.0 ? ${SANS_LECTURE.toFixed(1)} : aTuile;
	vSol = vec3( ( wp.x + ${WORLD.halfW.toFixed(2)} ) / ${(2 * WORLD.halfW).toFixed(2)}, ( ${WORLD.halfH.toFixed(2)} - wp.z ) / ${(2 * WORLD.halfH).toFixed(2)}, tz );
	// (T200, B290) les deux teintes de la tache à l'écran, sur sol clair et au plus fort du relevé : par sommet
	float force = ${ECRAN} * ( aTuile == ${TACHE.CAISSE.toFixed(1)} ? ${CAISSE_FORCE.toFixed(2)} : 1.0 );
	// (T436) sous un nuage il reste moins de soleil à couper : la tache pâlit d'autant
	float reste = ${nuageSol('oc.xz')}; vec3 oA = solOmbre * vec3( ${TACHE_SOL.clair.join(', ')} ), oB = solOmbre * tachePave;
	vOmA = pow( oA / mix( oA, vec3( 1.0 ), reste ), vec3( force ) ); vOmB = pow( oB / mix( oB, vec3( 1.0 ), reste ), vec3( ${ECRAN} ) ); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSol;\nvarying vec3 vOmA;\nvarying vec3 vOmB;\nuniform sampler2D solCuit;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
	{ // un seul texel, lu par les seules taches d'ombre portée de la place : ombre cuite (G) et luminance du sol (R ; sans
	  // lecture R = 0, où le relevé est nul)
	  vec2 sk = vSol.z < 0.5 || vSol.z > 3.5 ? texture2D( solCuit, vSol.xy ).rg : vec2( 0.0 );
	  float a = gl_FragColor.a * ( vSol.z < 0.5 || vSol.z > 3.5 ? 1.0 - sk.g : 1.0 );
	  float f = 1.0 - sk.r * sk.r * ${TACHE_SOL.k.toFixed(2)};
	  vec3 om = mix( vOmA, vOmB, clamp( min( f * ${TACHE_SOL.monte.toFixed(1)}, ( ${TACHE_SOL.descend[0].toFixed(2)} - f ) * ${TACHE_SOL.descend[1].toFixed(1)} ), 0.0, 1.0 ) );
	  gl_FragColor = vec4( mix( vec3( 1.0 ), om, a ), 1.0 ); }`); };
  m.customProgramCacheKey = () => 'taches';
  return m;
}
/** Quad au sol (1 × 1 m, 3 cm au-dessus) d'un maillage de taches de `n` instances, avec l'attribut de tuile par instance. */
export function taches(n: number): { im: THREE.InstancedMesh; tuile: THREE.InstancedBufferAttribute } {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0), tuile = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('aTuile', tuile);
  const im = new THREE.InstancedMesh(geo, tachesMat(), n); im.frustumCulled = false; im.userData.taches = tuile;
  return { im, tuile };
}
/** T390 : toutes les taches en un appel de dessin. Chaque famille (mobilier, voitures, personnes, trottinettes) garde son maillage, où elle écrit
 *  comme avant, mais il n'est plus dessiné (`isMesh` faux : Three.js le parcourt sans le rendre) ; avant chaque rendu, les places
 *  dessinées de chacun sont recopiées bout à bout dans une nappe commune. Une famille cachée (`visible`, ou hors de la couche dessinée :
 *  voile des zones) n'y est pas. Les taches multiplient le sol : leur ordre entre elles ne change rien. À appeler une fois toutes les
 *  familles dans la scène (`jeu/rendu.ts`), donc après la flotte, qui remplit la sienne dans ce même rappel. */
export function reunirTaches(scene: THREE.Scene): void {
  const familles = scene.children.filter(o => o.userData.taches) as THREE.InstancedMesh[], prev = scene.onBeforeRender;
  const { im: nappe, tuile } = taches(familles.reduce((n, f) => n + f.instanceMatrix.count, 0)); nappe.name = 'ombres-toutes';
  nappe.renderOrder = -0.5;   // juste après les flaques de lumière de la nuit (-0,6), qu'elles assombrissent comme le sol, et avant tout le reste
  for (const f of familles) (f as { isMesh: boolean }).isMesh = false;
  scene.add(nappe);
  const M = nappe.instanceMatrix.array, A = tuile.array;
  scene.onBeforeRender = (...a) => { prev.apply(scene, a);
    let n = 0;
    for (let f = 0; f < familles.length; f++) { const im = familles[f], m = im.instanceMatrix.array, t = im.userData.taches.array;
      if (im.visible && im.layers.mask & 1) for (let i = 0; i < im.count; i++, n++) { A[n] = t[i]; for (let b = 0; b < 16; b++) M[n * 16 + b] = m[i * 16 + b]; } }
    nappe.count = n; nappe.instanceMatrix.needsUpdate = tuile.needsUpdate = true; };
}
