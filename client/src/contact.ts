// Ombres de contact et occlusion ambiante (T45) : tout doit paraître posé sur le sol, sans passe d'écran ni draw call par objet.
//  - `aoSol` : le pied des maillages du décor s'assombrit selon la hauteur au-dessus du sol (un varying, trois opérations par pixel) ;
//  - `tachesMat` : atlas des taches d'ombre portée (T36) et de contact ; chaque instance choisit sa tuile (`tuiles`).
// L'occlusion du sol lui-même (pied des murs, des bassins, des fûts) est peinte dans la texture du sol : voir scene.ts.
import * as THREE from 'three';
import { OMBRE_RGB } from './soleil';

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
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r);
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
 *  bande de contact au pied d'un mur (estompée en travers, le mur sur son axe). */
export const TACHE = { OMBRE: 0, PIEDS: 1, CAISSE: 2, BANDE: 3 } as const;
/** La tuile `CAISSE` déborde de la caisse de cette marge (m) sur chaque côté : le quad d'une voiture mesure (L + 2 marges) × (l + 2 marges). */
export const CAISSE_MARGE = 0.5;
const TUILES = 4, PX = 64;

let _mat: THREE.MeshBasicMaterial | null = null;
/** Matériau partagé des taches (voitures, personnes, mobilier) : la géométrie instanciée porte `aTuile` (voir `tuiles`). */
export function tachesMat(): THREE.MeshBasicMaterial {
  if (_mat) return _mat;
  const cv = document.createElement('canvas'); cv.width = PX * TUILES; cv.height = PX;
  const g = cv.getContext('2d')!, im = g.createImageData(cv.width, PX), [cr, cg, cb] = OMBRE_RGB.split(',').map(Number);
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const HL = 2.2, HW = 0.92, R = 0.45;   // demi-caisse type et rayon de ses coins (m) : la tuile s'étire un peu d'un modèle à l'autre
  for (let k = 0; k < TUILES; k++) for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
    const u = (i + 0.5) / PX * 2 - 1, v = (j + 0.5) / PX * 2 - 1, d = Math.hypot(u, v);
    let a: number;
    if (k === TACHE.OMBRE) a = 0.8 * (1 - ss(0.625, 0.97, d));          // 0,8 × l'opacité du matériau = 0,6 : la tache de T36
    else if (k === TACHE.PIEDS) a = 1 - ss(0.1, 0.96, d);
    else if (k === TACHE.BANDE) a = 0.8 * (1 - ss(0, 1, Math.abs(v))) * (1 - ss(0.96, 1, Math.abs(u)));
    else { const qx = Math.abs(u) * (HL + CAISSE_MARGE) - HL + R, qy = Math.abs(v) * (HW + CAISSE_MARGE) - HW + R;
      a = 1 - ss(-0.4, CAISSE_MARGE - 0.05, Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R); }
    im.data.set([cr, cg, cb, Math.round(255 * a)], ((k * PX + i) + j * cv.width) * 4);
  }
  g.putImageData(im, 0, 0);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  const m = _mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.75 });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTuile;')
    .replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv.x = ( MAP_UV.x + aTuile ) / ${TUILES.toFixed(1)};`); };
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
