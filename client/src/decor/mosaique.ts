// Mosaïque de pixels, premier indice du passage secret (T64e ; disposition et image : shared/mosaique.ts). Un mur de carreaux
// en relief : un carreau = un carré à 1,2 cm devant la dalle grise (les joints sont la dalle vue entre deux carreaux), la dalle
// en bandes pleines par rangée de la silhouette (une arche à gradins), deux pieds d'acier sur des socles
// de pierre. Un seul maillage à couleurs de sommets, matériau commun du mobilier fixe (vcFlat : aucun programme nouveau). Plus une couche de
// carreaux lumineux, additive, pour la séquence qui pointe vers les cabines : invisible au repos (aucun draw call).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { ALLUMES, CARREAU, COLS, EPAIS, eclat, gros, HAUTEUR, LARGEUR, LIGNES, MOSAIQUE, PAS, PIED_H, PIEDS, plein, teinte, TEINTES } from '@shared/mosaique';
import { box, colored, vcFlat, type Part } from './outils';
import type { Decor } from './contexte';

const JOINT = 0x5b5852, ACIER = 0x34373b, SOCLE = 0xc9c0ae;
// T443 : le dos est un mur d'atelier clair, tenu par une ossature d'acier galvanisé, au lieu de la dalle sombre des joints
const ENDUIT = 0xd6cbb6, REPRISE = 0xb3a68e, GALVA = 0x8f979c, BOULON = 0x5d6469;
const COTE = CARREAU - 0.018;   // carreau visible ; le reste est le joint
// repère local : face avant vers +x, colonnes vers −z (la droite de qui regarde), lignes du haut (r = 0) vers le bas
const zCol = (c: number) => -(c + 0.5 - COLS / 2) * CARREAU;
const yLig = (r: number) => PIED_H + (LIGNES - r - 0.5) * CARREAU;

export interface VueMosaique {
  /** Séquence lumineuse au temps t (s) depuis l'appui ; t < 0 : éteinte. */
  lumiere(t: number): void;
}
export let vueMosaique: VueMosaique | null = null;

function carre(c: number, r: number, x: number, cote: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(cote, cote).rotateY(Math.PI / 2).translate(x, yLig(r), zCol(c));
}

/** T443 : au dos, deux montants dans l'axe des pieds, trois traverses et leurs platines boulonnées, une diagonale ; au plus 17 cm derrière l'axe du
 *  mur, dans la largeur de ses cercles solides (shared/mosaique.ts) et dans sa silhouette. */
function ossature(p: Part[]): void {
  const x = -EPAIS / 2, zs = PIEDS.map(zCol), [za, zb] = [Math.min(...zs), Math.max(...zs)], haut = HAUTEUR - 3 * PAS * CARREAU, ys = [PIED_H + 0.35, (PIED_H + haut) / 2 + 0.1, haut - 0.3], L = LARGEUR - 0.5;
  for (const z of zs) { p.push([box(0.09, haut - PIED_H, 0.12, x - 0.045, (haut + PIED_H) / 2, z), GALVA]);
    for (const y of ys) { p.push([new THREE.PlaneGeometry(0.3, 0.24).rotateY(-Math.PI / 2).translate(x - 0.106, y, z), GALVA]); for (const s of [-1, 1]) p.push([new THREE.PlaneGeometry(0.045, 0.045).rotateY(-Math.PI / 2).translate(x - 0.12, y, z + s * 0.1), BOULON]); } }
  for (const y of ys) p.push([box(0.05, 0.08, L, x - 0.025, y, 0), GALVA]);
  const d = zb - za, h = ys[2] - ys[0]; p.push([box(0.02, 0.06, Math.hypot(d, h), x - 0.06, 0, 0).rotateX(Math.atan2(h, d)).translate(0, (ys[0] + ys[2]) / 2, (za + zb) / 2), GALVA]);
}

export function mosaique(d: Decor): void {
  const p: Part[] = [];
  // dalle : une bande par suite de gros pixels pleins d'une même rangée
  const G = COLS / PAS;
  for (let gr = 0; gr < LIGNES / PAS; gr++) for (let gc = 0; gc < G;) {
    if (!gros(gc, gr)) { gc++; continue; }
    let f = gc; while (f < G && gros(f, gr)) f++;
    const c0 = gc * PAS, c1 = f * PAS, h = PAS * CARREAU;
    const L = (c1 - c0) * CARREAU, y = PIED_H + (LIGNES - (gr + 1) * PAS) * CARREAU + h / 2, z = (zCol(c0) + zCol(c1 - 1)) / 2, b = box(EPAIS, h, L, 0, y, z);
    // la face avant (deux premiers triangles de la boîte) garde le ton des joints ; tranche et dos sont clairs
    b.setIndex(Array.from(b.index!.array).slice(6)); p.push([b, ENDUIT], [new THREE.PlaneGeometry(L, h).rotateY(Math.PI / 2).translate(EPAIS / 2, y, z), JOINT]);
    if (gr % 2) p.push([new THREE.PlaneGeometry(L, 0.03).rotateY(-Math.PI / 2).translate(-EPAIS / 2 - 0.014, y - h / 2, z), REPRISE]);
    gc = f;
  }
  // carreaux de l'image, en relief sur la face avant
  for (let r = 0; r < LIGNES; r++) for (let c = 0; c < COLS; c++) if (plein(c, r)) p.push([carre(c, r, EPAIS / 2 + 0.012, COTE), TEINTES[teinte(c, r)]]);
  // pieds d'acier et socles de pierre
  for (const c of PIEDS) {
    p.push([box(0.14, PIED_H + 0.3, 0.14, 0, (PIED_H + 0.3) / 2, zCol(c)), ACIER]);
    p.push([box(0.62, 0.34, 0.62, 0, 0.17, zCol(c)), SOCLE]);
    p.push([box(0.5, 0.05, 0.5, 0, 0.365, zCol(c)), SOCLE]);
  }
  ossature(p);
  const g = colored(p);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(MOSAIQUE.h)).translate(MOSAIQUE.x, groundAt(MOSAIQUE.x, MOSAIQUE.y), -MOSAIQUE.y);
  // vcFlat, comme les cabines : sa variante non instanciée existe déjà, aucun programme de plus (boîtes et carreaux plans)
  d.fondre('mobilier-fixe', d.add(g, vcFlat)).name = 't64-mosaique';

  // Carreaux lumineux de la séquence : un chevron = un groupe de sommets dont l'alpha suit eclat()
  // (les normales restent : avec elles, la couche partage le programme de la lueur des cabines au lieu d'en lier un autre)
  const geos: THREE.BufferGeometry[] = [], groupe: number[] = [];
  ALLUMES.forEach((tuiles, i) => tuiles.forEach(([c, r]) => {
    const q = carre(c, r, EPAIS / 2 + 0.02, COTE + 0.01).toNonIndexed(); q.deleteAttribute('uv');
    geos.push(q); for (let k = 0; k < q.attributes.position.count; k++) groupe.push(i);
  }));
  const lg = mergeGeometries(geos)!, n = lg.attributes.position.count, col = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) col.set([1.0, 0.86, 0.5, 0], k * 4);   // blanc chaud
  const ca = new THREE.BufferAttribute(col, 4); ca.setUsage(THREE.DynamicDrawUsage); lg.setAttribute('color', ca);
  const lmat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const lum = new THREE.Mesh(lg, lmat); lum.name = 't64-mosaique-lumiere'; lum.visible = false;
  lum.position.set(MOSAIQUE.x, groundAt(MOSAIQUE.x, MOSAIQUE.y), -MOSAIQUE.y); lum.rotation.y = MOSAIQUE.h;
  lum.matrixAutoUpdate = false; lum.updateMatrix(); d.scene.add(lum);
  vueMosaique = {
    lumiere(t) {
      lum.visible = t >= 0;
      if (t < 0) return;
      for (let k = 0; k < n; k++) col[k * 4 + 3] = eclat(groupe[k], t) * 0.95;
      ca.needsUpdate = true;
    },
  };
}
