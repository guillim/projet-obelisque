// Ombres de contact et occlusion ambiante (T45) : tout doit paraître posé sur le sol, sans passe d'écran ni draw call par objet.
//  - `aoSol` : le pied des maillages du décor s'assombrit selon la hauteur au-dessus du sol (un varying, trois opérations par pixel) ;
//  - `tachesMat` : atlas des taches d'ombre portée (T36) et de contact ; chaque instance choisit sa tuile (`tuiles`).
// L'occlusion du sol lui-même (pied des murs, des bassins, des fûts) est peinte dans la texture du sol : voir scene.ts.
import * as THREE from 'three';
import { OMBRE_CUITE, OMBRE_JOUR, OMBRE_SOL, pierreAuSoleil, srgb, tons } from './soleil';
import { WORLD } from '@shared/world';

/** Hauteur (m) sur laquelle le sol assombrit ce qui y est posé, et part de lumière retirée tout en bas. */
const AO_H = 1.1, AO_K = 0.5;

/**
 * Ajoute à un matériau du décor l'occlusion du sol : faces non tournées vers le ciel, de 0 à `AO_H` m au-dessus du sol
 * (hauteur en repère du monde : vaut aussi pour les instances et le mobilier renversé). Sous le sol (quai, tranchée) : rien.
 * `h` : hauteur de l'assombrissement (plus basse pour les bordures, dont la face entière aurait sinon foncé de 40 %).
 * À appeler après les autres retouches `onBeforeCompile` du matériau.
 */
export function aoSol<T extends THREE.Material>(m: T, h = AO_H): T {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); pierreAuSoleil(sh, false);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAo;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	{ vec4 aoP = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
	aoP = instanceMatrix * aoP;
	#endif
	vAo = vec2( ( modelMatrix * aoP ).y, 1.0 - max( normal.y, 0.0 ) ); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAo;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	{ float aoU = vAo.x < -0.05 ? 0.0 : 1.0 - clamp( vAo.x / ${h.toFixed(2)}, 0.0, 1.0 ); diffuseColor.rgb *= 1.0 - ${AO_K.toFixed(2)} * vAo.y * aoU * aoU; }`);
  };
  m.customProgramCacheKey = () => cle + '|ao' + h;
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
const TUILES = 6, PX = 64;
// Exposant qui ramène la teinte d'ombre (linéaire) à l'espace de l'écran, où la tache multiplie l'image : celui que la fonction
// de tons (T91, `tons`) donne à l'ombre du jour sur un sol gris moyen (0,64 avec la courbe Neutre seule, avant T91)
const SOL_GRIS = 0.3, ECRAN = (Math.log(srgb(tons(Array(3).fill(SOL_GRIS * OMBRE_JOUR[1]))[1]) / srgb(tons(Array(3).fill(SOL_GRIS))[1])) / Math.log(OMBRE_JOUR[1])).toFixed(3);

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
  const HL = 2.2, HW = 0.92, R = 0.45;   // demi-caisse type et rayon de ses coins (m) : la tuile s'étire un peu d'un modèle à l'autre
  for (let k = 0; k < TUILES; k++) for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
    const u = (i + 0.5) / PX * 2 - 1, v = (j + 0.5) / PX * 2 - 1, d = Math.hypot(u, v);
    let a: number;
    if (k === TACHE.OMBRE) a = 1 - ss(0.5, 0.97, d);                    // 1 au centre : l'ombre unique (T81)
    else if (k === TACHE.PIEDS) a = 0.72 * (1 - ss(0.1, 0.96, d));
    else if (k === TACHE.CORPS) a = corps(u, v);
    else if (k === TACHE.VOITURE) a = alphaVoiture(u, v);
    else if (k === TACHE.BANDE) a = 0.72 * (1 - ss(0, 1, Math.abs(v))) * (1 - ss(0.96, 1, Math.abs(u)));
    else { const qx = Math.abs(u) * (HL + CAISSE_MARGE) - HL + R, qy = Math.abs(v) * (HW + CAISSE_MARGE) - HW + R;
      a = 0.77 * (1 - ss(-0.4, CAISSE_MARGE - 0.05, Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R)); }
    im.data.set([0, 0, 0, Math.round(255 * a)], ((k * PX + i) + j * cv.width) * 4);
  }
  g.putImageData(im, 0, 0);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  // T81 : la tache multiplie le sol (au lieu de le recouvrir d'une teinte) par la couleur de l'ombre unique, ramenée à l'espace
  // de l'écran ; une tache d'ombre portée (tuiles 0, 4 et 5) s'efface là où le sol est déjà dans l'ombre cuite, lue par pixel.
  const m = _mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = sh => { sh.uniforms.solOmbre = OMBRE_SOL; sh.uniforms.solCuit = OMBRE_CUITE;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTuile;\nvarying vec3 vSol;')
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
	vSol = vec3( ( wp.x + ${WORLD.halfW.toFixed(2)} ) / ${(2 * WORLD.halfW).toFixed(2)}, ( ${WORLD.halfH.toFixed(2)} - wp.z ) / ${(2 * WORLD.halfH).toFixed(2)}, tz ); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSol;\nuniform vec3 solOmbre;\nuniform sampler2D solCuit;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
	{ float a = gl_FragColor.a * ( vSol.z < 0.5 || vSol.z > 3.5 ? 1.0 - texture2D( solCuit, vSol.xy ).g : 1.0 );
	  gl_FragColor = vec4( mix( vec3( 1.0 ), pow( solOmbre, vec3( ${ECRAN} ) ), a ), 1.0 ); }`); };
  m.customProgramCacheKey = () => 'taches';
  return m;
}
/** Quad au sol (1 × 1 m, 3 cm au-dessus) d'un maillage de taches de `n` instances, avec l'attribut de tuile par instance. */
export function taches(n: number): { im: THREE.InstancedMesh; tuile: THREE.InstancedBufferAttribute } {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0), tuile = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('aTuile', tuile);
  const im = new THREE.InstancedMesh(geo, tachesMat(), n); im.frustumCulled = false;
  return { im, tuile };
}
