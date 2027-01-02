// T1443 : essai de « lieu compilé », derrière `?compile` (éteint par défaut : rien ne change sans lui).
// Ce qu'un compilateur hors ligne ferait du décor fixe d'un lieu est refait ici à l'ouverture du lieu :
// les maillages simples d'une zone qui portent le même matériau sont fondus en un seul, chaque source y
// devient une « partie » que la fenêtre de `decor/fenetre.ts` dessine ou non (le moteur des zones continue
// de décider, image après image, quelles sources sont visibles), et les blocs hors champ ou de dos ne sont
// plus envoyés. `?compile=z` trace en plus l'opaque d'avant en arrière. Mesures : PROGRESS.md, T1443.
import * as THREE from 'three';
import { fenetrer, SUITES } from './decor/fenetre';

const MODE = typeof location !== 'undefined' ? /[?&]compile(?:=(1|z))?(?:&|$)/.exec(location.search) : null;
/** Le drapeau de la page. */
export const COMPILE = MODE !== null;

/** Un groupe fondu : `voulu[k]` dit, pour l'image en cours, si la source `k` aurait été dessinée. */
export interface Lot { fusion: THREE.Mesh; sources: THREE.Mesh[]; voulu: boolean[]; poses: THREE.Matrix4[]; etats: number[] }

/** Combien de fois chaque maillage a été retouché par le jeu (matrice, sommets, plage) après avoir été fondu : au-delà de `TOLERE`
 *  (la pose finale d'un chantier en fait une ou deux), ce n'est pas du décor fixe et on ne le reprend plus. */
const retouches = new WeakMap<THREE.Object3D, number>(), TOLERE = 2;
const NEUTRE = new THREE.Matrix4(), NU = THREE.Object3D.prototype.onBeforeRender, EXCLUS = ['vus', 'secteurs', 'portee', 'haut', 'mobile', 'tue', 'loin'];
const flottant = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined) => !a || (a.array instanceof Float32Array && !a.normalized);

/** Ce maillage peut-il être fondu sans que l'image change ? Un maillage simple d'une zone, opaque, d'un seul matériau,
 *  que le moteur des zones ne fait que montrer ou cacher (ni plage de dessin, ni matrice, ni ordre réglés par image). */
export function fusible(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh, g = m.geometry, mat = m.material as THREE.Material;
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || !o.name.startsWith('zone-') || Array.isArray(m.material)) return false;
  // feuillages à trous (couverture par l'alpha) : la fenêtre range les triangles autrement, et leur ordre se voit (9 pixels sur 1,3 million, surdessin + 5 %)
  if ((retouches.get(o) ?? 0) > TOLERE || mat.transparent || mat.alphaToCoverage || mat.alphaTest > 0 || !mat.depthWrite || o.children.length || m.customDepthMaterial || m.onBeforeRender !== NU || EXCLUS.some(k => o.userData[k])) return false;
  if (!g.attributes.position || g.groups.length || Object.keys(g.morphAttributes).length) return false;
  for (const k in g.attributes) if ((g.attributes[k] as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return false;
  const n = g.index ? g.index.count : g.attributes.position.count;
  if (n < 3 || g.drawRange.start !== 0 || g.drawRange.count < n) return false;
  // la matrice telle qu'elle est posée (certaines le sont à la main, `matrixAutoUpdate` éteint) : jamais recalculée ici
  return o.matrix.equals(NEUTRE) || (o.matrix.determinant() > 0 && flottant(g.attributes.position) && flottant(g.attributes.normal) && !g.attributes.tangent);
}

/** Ce qui, en changeant, trahit un maillage que le jeu retouche (sommets réécrits, plage de dessin déplacée). */
export function etat(m: THREE.Mesh): number {
  const g = m.geometry; let n = g.drawRange.start * 31 + Math.min(g.drawRange.count, 1e9) + (g.index?.version ?? 0);
  for (const k in g.attributes) n += (g.attributes[k] as THREE.BufferAttribute).version;
  return n;
}
/** Ce qui doit être égal pour que deux maillages partagent un appel de dessin : parent, matériau, ordre, couches, ombres, forme des sommets. */
export function cle(m: THREE.Mesh): string {
  const g = m.geometry, forme = Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k]; return `${k}${a.itemSize}${a.array.constructor.name}${a.normalized ? 'n' : ''}`; }).join();
  return [m.parent?.id ?? 0, (m.material as THREE.Material).id, m.renderOrder, m.layers.mask, +m.castShadow, +m.receiveShadow, forme].join('|');
}

/** Fond `sources` (même clé, `SUITES` − 1 au plus) en un maillage : sommets passés par la matrice de chacune, une partie par source. */
export function fondre(sources: readonly THREE.Mesh[], nom: string): THREE.Mesh {
  const g0 = sources[0].geometry, g = new THREE.BufferGeometry(), coupes: number[] = [];
  let sommets = 0, indices = 0; for (const s of sources) { sommets += s.geometry.attributes.position.count; indices += s.geometry.index ? s.geometry.index.count : s.geometry.attributes.position.count; }
  const idx = new Uint32Array(indices), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const k in g0.attributes) {
    const a0 = g0.attributes[k] as THREE.BufferAttribute, t = new (a0.array.constructor as Float32ArrayConstructor)(sommets * a0.itemSize), a = new THREE.BufferAttribute(t, a0.itemSize, a0.normalized);
    let d = 0; for (const s of sources) {
      const b = s.geometry.attributes[k] as THREE.BufferAttribute, n = b.count * b.itemSize; t.set((b.array as Float32Array).subarray(0, n), d * a0.itemSize);
      if (!s.matrix.equals(NEUTRE) && (k === 'position' || k === 'normal')) { nm.getNormalMatrix(s.matrix); for (let i = 0; i < b.count; i++) { v.fromBufferAttribute(a, d + i); if (k === 'position') v.applyMatrix4(s.matrix); else v.applyMatrix3(nm).normalize(); a.setXYZ(d + i, v.x, v.y, v.z); } }
      d += b.count;
    }
    g.setAttribute(k, a);
  }
  let d = 0, i = 0; for (const s of sources) {
    const ix = s.geometry.index, n = ix ? ix.count : s.geometry.attributes.position.count;
    if (i) coupes.push(i);
    for (let j = 0; j < n; j++) idx[i++] = d + (ix ? ix.getX(j) : j);
    d += s.geometry.attributes.position.count;
  }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.Mesh(g, sources[0].material), p = sources[0];
  m.name = nom; m.renderOrder = p.renderOrder; m.layers.mask = p.layers.mask; m.castShadow = p.castShadow; m.receiveShadow = p.receiveShadow; m.frustumCulled = false; m.matrixAutoUpdate = false;
  m.userData.coupes = coupes;
  return m;
}

/** Les lots de `racine` : un par clé et par tranche de `SUITES` − 1 sources ; une source seule de sa clé reste telle quelle. */
export function grouper(racine: THREE.Object3D): Lot[] {
  const par = new Map<string, THREE.Mesh[]>(), lots: Lot[] = [];
  racine.traverse(o => { if (fusible(o)) { const k = cle(o), l = par.get(k); if (l) l.push(o); else par.set(k, [o]); } });
  for (const l of par.values()) for (let a = 0; a < l.length; a += SUITES - 1) {
    const sources = l.slice(a, a + SUITES - 1); if (sources.length < 2) continue;
    const lot: Lot = { fusion: fondre(sources, `compile-${sources[0].name}`), sources, voulu: sources.map(() => false), poses: sources.map(s => s.matrix.clone()), etats: sources.map(etat) };
    fenetrer(lot.fusion, lot.fusion.userData.coupes as number[], Infinity, k => lot.voulu[k]);
    lots.push(lot);
  }
  return lots;
}

let actif = COMPILE, parZ = MODE?.[1] === 'z', lots: Lot[] = [], signature = '', image = 0, pose = false;
const PERIODE = 20, devant = (a: THREE.RenderItem, b: THREE.RenderItem) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id;

function defaire(): void { for (const l of lots) { l.fusion.removeFromParent(); l.fusion.geometry.dispose(); } lots = []; }

function batir(scene: THREE.Scene): void { defaire(); lots = grouper(scene); for (const l of lots) l.sources[0].parent!.add(l.fusion); }

/** Juste avant le rendu (après `cadrerZones`, qui a décidé de la visibilité de chaque source) : les sources cèdent la place aux maillages fondus. */
export function compiler(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  if (!actif) return;
  let bouge = false;
  for (const l of lots) for (let k = 0; k < l.sources.length; k++) if (!l.sources[k].matrix.equals(l.poses[k]) || etat(l.sources[k]) !== l.etats[k]) { retouches.set(l.sources[k], (retouches.get(l.sources[k]) ?? 0) + 1); bouge = true; }
  if (bouge) image = 0;
  if (image++ % PERIODE === 0) {
    let s = ''; scene.traverse(o => { if (fusible(o)) s += o.id + ','; });
    if (s !== signature || bouge) { batir(scene); signature = s; }
    renderer.setOpaqueSort(parZ ? devant : null as unknown as typeof devant);
  }
  for (const l of lots) { let un = false; for (let k = 0; k < l.sources.length; k++) { const s = l.sources[k]; un = (l.voulu[k] = s.visible) || un; s.visible = false; } l.fusion.visible = un; }
  pose = true;
}
/** Juste après le rendu : chaque source retrouve la visibilité que le moteur des zones lui a donnée. */
export function decompiler(): void {
  if (!pose) return; pose = false;
  for (const l of lots) { for (let k = 0; k < l.sources.length; k++) l.sources[k].visible = l.voulu[k]; l.fusion.visible = false; }
}
/** Pour les essais (`window.__game.compile`) : allume ou éteint dans la même page, et rend le compte de ce qui est fondu. */
export function basculerCompile(renderer: THREE.WebGLRenderer, on: boolean, z = false): { lots: number; sources: number; triangles: number; noms: string[] } {
  decompiler(); actif = on; parZ = on && z; image = 0;
  if (!on) { defaire(); signature = ''; renderer.setOpaqueSort(null as unknown as typeof devant); }
  return { lots: lots.length, sources: lots.reduce((n, l) => n + l.sources.length, 0), triangles: lots.reduce((n, l) => n + l.fusion.geometry.index!.count / 3, 0), noms: lots.map(l => l.sources.map(s => s.name).join('+')) };
}
