// T390 : les pièces immobiles de même matière partent en un seul appel de dessin. Chaque pièce du décor construit ses maillages
// comme avant et les confie à un groupe (`d.fondre`) ; `fusion`, dernière ligne de `PIECES`, remplace chaque groupe par un
// maillage : même matière (donc même programme), mêmes sommets posés dans le monde. Rien ne change à l'écran ; ce qui se paie est
// le tri hors champ, fait pour le groupe entier (quelques centaines de triangles de plus quand une moitié seule était en vue).
//  - une pièce que sa construction montre ou cache (façades lointaines) garde ce droit : le groupe suit la visibilité de ses pièces ;
//  - une pièce dont les couleurs changent de monde (T322) les redonne au groupe à chaque bascule ;
//  - une pièce qui bouge parfois (portes, lisses) reçoit sa place dans le groupe (`pose`) et y réécrit son bloc (`ecrireBloc`) ;
//  - `garde` : la pièce reste dans la scène, invisible (gabarit de matière instanciée des zones, surface lue par les lampes).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from './outils';
import { suivreRenvois } from '../soleil';
import { elargir, fenetrer } from './fenetre';
import type { Decor } from './contexte';
import { surPlat } from './nuages';

export interface AFondre { m: THREE.Mesh; garde: boolean; pose?: (hote: THREE.BufferGeometry, debut: number) => void }

const P = new THREE.Vector3(), N3 = new THREE.Matrix3();
/** Pose `src` par `m` dans `hote` à partir du sommet `debut` (positions, et normales si `src` en a), et demande l'envoi de ce seul morceau. */
export function ecrireBloc(hote: THREE.BufferGeometry, debut: number, src: THREE.BufferGeometry, m: THREE.Matrix4): void {
  N3.getNormalMatrix(m);
  for (const nom of ['position', 'normal']) {
    const a = src.attributes[nom], b = hote.attributes[nom] as THREE.BufferAttribute; if (!a || !b) continue;
    for (let i = 0; i < a.count; i++) { P.fromBufferAttribute(a, i); nom === 'position' ? P.applyMatrix4(m) : P.applyNormalMatrix(N3); b.setXYZ(debut + i, P.x, P.y, P.z); }
    b.addUpdateRange(debut * 3, a.count * 3); b.needsUpdate = true;
  }
  elargir(hote, debut, src.attributes.position.count);
}
/** Pose qui réduit un bloc à un point : un niveau lointain que le proche remplace (`Decor.lodSet`). */
export const VIDE = new THREE.Matrix4().makeScale(0, 0, 0);
/** Les exemplaires d'une forme, dépliés dans une seule géométrie (`cols` : leurs teintes, passées dans les sommets). */
export function depliee(g: THREE.BufferGeometry, ms: readonly THREE.Matrix4[], cols?: readonly THREE.Color[]): THREE.BufferGeometry {
  return mergeGeometries(ms.map((m, i) => { const k = g.clone().applyMatrix4(m), c = k.attributes.color; if (cols) for (let j = 0; j < c.count; j++) c.setXYZ(j, c.getX(j) * cols[i].r, c.getY(j) * cols[i].g, c.getZ(j) * cols[i].b); return k; }))!;
}

/** Les sommets d'une pièce, posés dans le monde (instances dépliées). Pierre à appareil (`userData.local`) : `aLocal` garde leur position d'origine. */
function posee(m: THREE.Mesh, teinte: boolean): THREE.BufferGeometry {
  const im = m as THREE.InstancedMesh, mat = m.material as THREE.MeshLambertMaterial;
  if (im.isInstancedMesh) return depliee(m.geometry, Array.from({ length: im.count }, (_, i) => { const k = new THREE.Matrix4(); im.getMatrixAt(i, k); return k; }));
  const g = teinte ? colored([[m.geometry, mat.color.getHex()]]) : m.geometry.clone();
  if (mat.userData.local) g.setAttribute('aLocal', g.attributes.position.clone());
  m.updateWorldMatrix(true, false); return g.applyMatrix4(m.matrixWorld);
}
/** Un maillage pour toutes ces pièces (même matière, mêmes réglages de rendu : vérifié par `t390.test.ts`, sauf `teinte` : leurs couleurs unies passent dans les sommets de `teinte`). */
function fondre(pieces: readonly AFondre[], nom: string, teinte?: THREE.Material): THREE.Mesh {
  const un = pieces[0].m, mat = teinte ?? un.material as THREE.Material;
  const gs = pieces.map(p => { const g = posee(p.m, !!teinte); return g.index ? g.toNonIndexed() : g; });
  const geo = mergeGeometries(gs)!;
  const f = new THREE.Mesh(geo, mat); f.name = nom; f.renderOrder = un.renderOrder; f.matrixAutoUpdate = false;
  // transparent : trié par sa distance, celle du milieu de ses pièces
  if (mat.transparent) { for (const { m } of pieces) f.position.addScaledVector(m.position, 1 / pieces.length); geo.translate(-f.position.x, -f.position.y, -f.position.z); f.updateMatrix(); }
  const debuts: number[] = []; let n = 0; for (const g of gs) { debuts.push(n); n += g.attributes.position.count; }
  pieces.forEach((p, i) => p.pose?.(geo, debuts[i]));
  // la lumière renvoyée suit le monde (jour, nuit) : les couleurs refaites des pièces sont recopiées
  if (geo.attributes.color && !teinte) suivreRenvois(() => { const c = geo.attributes.color; pieces.forEach((p, i) => (c.array as Float32Array).set(p.m.geometry.attributes.color.array, debuts[i] * c.itemSize)); c.needsUpdate = true; });
  return f;
}
/** Une surface transparente à deux faces, pour une matière à une seule (`FrontSide`) : les faces arrière d'abord, leurs normales retournées, puis
 *  les faces avant. C'est l'image même des deux passages que Three.js fait d'une matière `DoubleSide`, en un appel de dessin, et sans
 *  les deux recherches de programme par objet et par image qu'il y ajoute (il bascule `material.side` à chaque passage). */
export function deuxFaces(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.attributes.position.count, ix = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), r = new THREE.BufferGeometry(), dos: number[] = [];
  for (const [nom, a] of Object.entries(g.attributes)) { const t = a.array as Float32Array, d = new (t.constructor as Float32ArrayConstructor)(t.length * 2); d.set(t); d.set(nom === 'normal' ? t.map(v => -v) : t, t.length); r.setAttribute(nom, new THREE.BufferAttribute(d, a.itemSize, a.normalized)); }
  for (let i = 0; i < ix.length; i += 3) dos.push(ix[i] + n, ix[i + 2] + n, ix[i + 1] + n);
  r.setIndex(dos.concat(ix)); return r;
}
/** Sommets identiques à l'octet près réunis sous un index (T1080) : mêmes triangles, dans le même ordre, donc la même image, mais un sommet commun à
 *  plusieurs triangles n'est calculé qu'une fois. Une géométrie déjà indexée revient telle quelle. */
export function soudee(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.index) return g;
  const L = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = g.attributes.position.count, vus = new Map<string, number>(), ix = new Uint32Array(n), garde: number[] = [];
  for (let i = 0; i < n; i++) { let c = ''; for (const [, a] of L) for (let k = 0; k < a.itemSize; k++) c += a.array[i * a.itemSize + k] + ',';
    let v = vus.get(c); if (v === undefined) { v = garde.length; vus.set(c, v); garde.push(i); } ix[i] = v; }
  const r = new THREE.BufferGeometry();
  for (const [nom, a] of L) { const t = a.array as Float32Array, q = a.itemSize, d = new (t.constructor as Float32ArrayConstructor)(garde.length * q); garde.forEach((i, v) => { for (let k = 0; k < q; k++) d[v * q + k] = t[i * q + k]; }); r.setAttribute(nom, new THREE.BufferAttribute(d, q, a.normalized)); }
  r.setIndex(new THREE.BufferAttribute(garde.length < 65536 ? new Uint16Array(ix) : ix, 1)); return r;
}
/** Dernière pièce du décor : chaque groupe confié devient un maillage. `aplats` : des sols seulement ; une pièce dressée y ferait suivre à toute
 *  la feuille la règle de ce qui cache le joueur (`devant.ts`), qui la trouerait devant lui. */
export function fusion(d: Decor): void {
  for (const [nom, pieces] of d.groupes) {
    const f = fondre(pieces, nom, nom === 'aplats' ? surPlat(new THREE.MeshLambertMaterial({ vertexColors: true })) : undefined);
    for (const { m, garde } of pieces) if (garde) m.visible = false; else m.removeFromParent();
    d.scene.add(f); if (f.geometry.attributes.position.count >= 4500 && !(f.material as THREE.Material).transparent) fenetrer(f);   // T391
    const vues = pieces.filter(p => !p.garde).map(p => p.m); d.lods.push(() => { f.visible = vues.some(m => m.visible); });
  }
  d.groupes.clear();
}
