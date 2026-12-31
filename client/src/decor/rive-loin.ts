// T503 : le front de la rive gauche de la ville lointaine (`lointain-ville`), que les lieux `quai` et `galerie` remplacent par le leur. `rive-loin` n'a aucun
// triangle : c'est l'interrupteur que zones.ts cache et montre comme toute pièce remplacée. Quand il change, les triangles de ce front sont
// repliés sur un point, ou rendus, dans la liste d'indices : aucun appel de dessin de plus, et la place garde son lointain tel quel.
import * as THREE from 'three';

/** Ce qui tient en entier dans ce rectangle (repère du jeu : x, y) part : les îlots du quai, pas les arbres ni le parapet devant eux. */
export const RIVE_LOIN = { x: [236, 830], y: [-428, -350.5] } as const;

type Rect = { readonly x: readonly [number, number]; readonly y: readonly [number, number] };
/** Rangs, dans la liste d'indices, des triangles tout entiers dans le rectangle `q` (repère du jeu). */
export function trianglesDans(g: THREE.BufferGeometry, q: Rect): number[] {
  const p = g.attributes.position.array, ix = g.index!.array, out: number[] = [], { x: [x0, x1], y: [y0, y1] } = q;
  const dans = (v: number) => p[v * 3] > x0 && p[v * 3] < x1 && -p[v * 3 + 2] > y0 && -p[v * 3 + 2] < y1;
  for (let i = 0; i < ix.length; i += 3) if (dans(ix[i]) && dans(ix[i + 1]) && dans(ix[i + 2])) out.push(i);
  return out;
}
export const trianglesRive = (g: THREE.BufferGeometry): number[] => trianglesDans(g, RIVE_LOIN);
/** T692 : les pièces sans triangle qui replient une part de `lointain-ville` (nom de l'interrupteur, ses triangles) ; le contrôle des lieux les lit
 *  (test/lieu/monde.mjs), pour ne pas compter ce qu'un lieu a fait replier. */
export const PLIS: Record<string, (g: THREE.BufferGeometry) => number[]> = { 'rive-loin': trianglesRive };

/** Pose un interrupteur, que l'appelant nomme : tant qu'il est caché ou retiré, les triangles `triangles` de la ville lointaine sont repliés sur un point ;
 *  ou, si leurs sommets sont dans `serre` (sommet : son double), dessinés sur ces doubles (T782 : un objet à cheval sur le cadre, resserré dehors). */
export function plierVille(scene: THREE.Scene, triangles: (g: THREE.BufferGeometry) => number[], serre?: ReadonlyMap<number, number>): THREE.Mesh | undefined {
  const ville = scene.getObjectByName('lointain-ville') as THREE.Mesh | undefined; if (!ville) return undefined;
  // matériau en liste et aucun groupe : three.js n'a rien à dessiner (un maillage vide compterait un appel)
  const vide = new THREE.BufferGeometry(); vide.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)); vide.setIndex([]); vide.setDrawRange(0, 0);
  const rive = new THREE.Mesh(vide, [ville.material as THREE.Material]); rive.matrixAutoUpdate = false; rive.frustumCulled = false; scene.add(rive);
  const index = ville.geometry.index!, a = index.array, T = triangles(ville.geometry), garde = T.flatMap(i => [a[i], a[i + 1], a[i + 2]]); let montre = true;
  const avant = ville.onBeforeRender;
  ville.onBeforeRender = function (...q) {
    const v = rive.visible && !rive.userData.zc;
    if (v !== montre) { montre = v; T.forEach((i, k) => { for (let c = 0; c < 3; c++) { const s = garde[k * 3 + c]; a[i + c] = v ? s : serre?.get(s) ?? garde[k * 3]; } }); index.needsUpdate = true; }
    avant.apply(this, q);
  };
  return rive;
}
export function riveLoin(scene: THREE.Scene): void { const rive = plierVille(scene, trianglesRive); if (rive) rive.name = 'rive-loin'; }
