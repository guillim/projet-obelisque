// T193 — la place vue d'une zone : le petit mobilier fixe et les pièces d'or s'effacent par la distance (règle : zones/recul.ts ;
// personnes : jeu/rendu.ts et concert.ts). Sur la place (`VUE.recul` = 0) ce fichier ne fait rien et les objets sont tels que
// leur domaine les a construits. Hors de la place :
//  - mobilier en instances (bornes, potelets, bancs, guérites…) : chaque instance hors de portée rétrécit vers son pied puis
//    sort du tableau (les instances dessinées sont tassées en tête, `count` baisse : ni triangle ni appel pour les autres) ;
//  - objets entiers nommés (pièces d'or et leurs éclats) : l'objet s'enfonce puis n'est plus dessiné, selon la distance de
//    la caméra à son emprise.
// Les tableaux d'origine sont copiés au moment où mon joueur quitte la place et remis tels quels à son retour.
import * as THREE from 'three';
import { hypot } from '@shared/maths';
import { BANDE, fondu, PORTEE_PLACE, porteeDe, VUE } from '../zones/recul';

/** Objets entiers effacés d'un bloc, par leur nom dans la scène : le premier de chaque groupe, en instances, donne
 *  l'emprise et la taille ; les suivants (ses effets) partent avec lui. */
export const ENTIERS = [['pieces', 'pieces-eclats']];

type Tableau = THREE.TypedArray;
interface Colonne { attr: THREE.BufferAttribute | THREE.InstancedBufferAttribute; pas: number; origine: Tableau | null }
interface Fixe { m: THREE.InstancedMesh; n: number; r: number; colonnes: Colonne[]; k: Float32Array; actif: boolean; ecrit: Float32Array; version: number }
interface Entier { o: THREE.Object3D; r: number; x0: number; x1: number; z0: number; z1: number; haut: number; y0: number; vu: boolean; actif: boolean }

const fixes: Fixe[] = [], entiers: Entier[] = [];
/** Ce que la règle a inscrit (essais, rapport) : mobilier en instances et objets entiers, avec leur portée. */
export const inscrits = (): { nom: string; n: number; portee: number }[] =>
  [...fixes.map(f => ({ nom: f.m.name, n: f.n, portee: f.r })), ...entiers.map(e => ({ nom: e.o.name, n: 1, portee: e.r }))];

const boite = new THREE.Box3(), dim = new THREE.Vector3();
function tailleDe(g: THREE.BufferGeometry): number {
  if (!g.boundingBox) g.computeBoundingBox();
  g.boundingBox!.getSize(dim); return Math.max(dim.x, dim.y, dim.z);
}
/** Inscrit le mobilier fixe de la scène : maillages en instances, immobiles (tableau statique, tri par le champ laissé à
 *  Three.js), posés au sol, et dont la portée est plus courte que la place. Tout le reste (arbres, voitures, personnes,
 *  façades, fontaines, réverbères : plus grands, ou réécrits à chaque image par leur domaine) n'est pas touché. */
export function inscrirePlaceLoin(scene: THREE.Scene): void {
  fixes.length = 0; entiers.length = 0;
  // des essais chargent la boucle avec un monde factice (jeu/zones.ts) : rien à inscrire
  if (!scene.isScene) return;
  scene.updateMatrixWorld();
  scene.traverse(o => {
    const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh || !m.frustumCulled || m.count < 2 || m.instanceMatrix.usage !== THREE.StaticDrawUsage) return;
    const a = m.instanceMatrix.array, e = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), r = porteeDe(tailleDe(m.geometry) * e);
    if (r >= PORTEE_PLACE * (1 - BANDE)) return;
    for (let i = 0; i < m.count; i++) if (Math.abs(a[i * 16 + 13] + m.matrixWorld.elements[13] - 0.25) > 1.25) return;
    const colonnes: Colonne[] = [{ attr: m.instanceMatrix, pas: 16, origine: null }];
    if (m.instanceColor) colonnes.push({ attr: m.instanceColor, pas: m.instanceColor.itemSize, origine: null });
    for (const c of Object.values(m.geometry.attributes)) if ((c as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) colonnes.push({ attr: c as THREE.InstancedBufferAttribute, pas: c.itemSize, origine: null });
    fixes.push({ m, n: m.count, r, colonnes, k: new Float32Array(m.count), actif: false, ecrit: new Float32Array(m.count * 16), version: 0 });
  });
  for (const groupe of ENTIERS) {
    const im = scene.getObjectByName(groupe[0]) as THREE.InstancedMesh | undefined; if (!im || !im.isInstancedMesh) continue;
    const taille = tailleDe(im.geometry), a = im.instanceMatrix.array;
    boite.makeEmpty(); for (let i = 0; i < im.count; i++) boite.expandByPoint(dim.set(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]));
    for (const nom of groupe) { const o = scene.getObjectByName(nom); if (o) entiers.push({ o, r: porteeDe(taille), x0: boite.min.x, x1: boite.max.x, z0: boite.min.z, z1: boite.max.z, haut: boite.max.y + taille, y0: 0, vu: true, actif: false }); }
  }
}

function rendre(f: Fixe): void {
  for (const c of f.colonnes) { (c.attr.array as Tableau).set(c.origine!); c.attr.needsUpdate = true; c.origine = null; }
  f.m.count = f.n; f.actif = false;
}
/** Une image, avant le rendu : `camera` celle du jeu (seule sa position est lue). */
export function imagePlaceLoin(camera: { position: { x: number; z: number } }): void {
  if (!fixes.length && !entiers.length) return;
  const recul = VUE.recul, cx = camera.position.x, cz = camera.position.z;
  for (let q = 0; q < fixes.length; q++) {
    const f = fixes[q];
    if (recul <= 0) { if (f.actif) rendre(f); continue; }
    const im = f.m.instanceMatrix, vif = im.array as Float32Array;
    let change = false;
    if (!f.actif) { for (const c of f.colonnes) c.origine = (c.attr.array as Tableau).slice(0, f.n * c.pas); f.k.fill(1); f.actif = true; }
    // Un potelet renversé pendant ce temps (decor/mobilier.ts écrit sa place d'origine dans le tableau vivant) : sa nouvelle
    // pose est reprise dans la copie d'origine, puis le tableau est refait.
    else if (im.version !== f.version) { const o = f.colonnes[0].origine!;
      for (let i = 0; i < f.n; i++) { let autre = false; for (let b = 0; b < 16 && !autre; b++) autre = vif[i * 16 + b] !== f.ecrit[i * 16 + b];
        if (autre) for (let b = 0; b < 16; b++) o[i * 16 + b] = vif[i * 16 + b]; }
      change = true; }
    const m0 = f.colonnes[0].origine!, w = f.m.matrixWorld.elements;
    for (let i = 0; i < f.n; i++) { const k = fondu(hypot(m0[i * 16 + 12] + w[12] - cx, m0[i * 16 + 14] + w[14] - cz), f.r, recul); if (k !== f.k[i]) { f.k[i] = k; change = true; } }
    if (!change) { f.version = im.version; continue; }
    let j = 0;
    for (let i = 0; i < f.n; i++) {
      const k = f.k[i]; if (k <= 0) continue;
      for (let c = 0; c < f.colonnes.length; c++) { const col = f.colonnes[c], t = col.attr.array as Tableau, o = col.origine!, p = col.pas; for (let b = 0; b < p; b++) t[j * p + b] = o[i * p + b]; }
      if (k < 1) { const t = f.m.instanceMatrix.array; for (let b = 0; b < 12; b++) t[j * 16 + b] *= k; }
      j++;
    }
    f.m.count = j; for (let c = 0; c < f.colonnes.length; c++) f.colonnes[c].attr.needsUpdate = true;
    f.ecrit.set(vif.subarray(0, f.n * 16)); f.version = im.version;
  }
  for (let q = 0; q < entiers.length; q++) {
    const e = entiers[q];
    if (recul <= 0) { if (e.actif) { e.o.position.y = e.y0; e.o.visible = e.vu; e.o.updateMatrix(); e.actif = false; } continue; }
    if (!e.actif) { e.y0 = e.o.position.y; e.vu = e.o.visible; e.actif = true; }
    const w = e.o.matrixWorld.elements, dx = Math.max(e.x0 + w[12] - cx, 0, cx - e.x1 - w[12]), dz = Math.max(e.z0 + w[14] - cz, 0, cz - e.z1 - w[14]);
    const k = fondu(hypot(dx, dz), e.r, recul);
    e.o.visible = e.vu && k > 0; e.o.position.y = e.y0 - (1 - k) * e.haut; e.o.updateMatrix();
  }
}
