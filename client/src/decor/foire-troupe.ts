// Les objets répétés de la foire (nacelles, autos, pilotes, passagers) : à chaque image, seuls ceux du champ sont envoyés à la carte
// graphique, de près en entier, plus loin dans leur version légère. Deux maillages au plus, donc un appel de dessin de plus au pire.
import * as THREE from 'three';
import type { Moule } from './foire-moule';

/** Marge du palier (m, de part et d'autre) : un objet qui flotte autour du seuil garde sa version. */
const MARGE = 1.25;
const champ = new THREE.Frustum(), vp = new THREE.Matrix4(), boule = new THREE.Sphere(), oeil = new THREE.Vector3();
export class Troupe {
  pres: THREE.InstancedMesh; loin: THREE.InstancedMesh; private mats: THREE.Matrix4[]; private cols: THREE.Color[]; private proche: boolean[]; private r: number; private c = new THREE.Vector3();
  /** Combien d'objets existent cette image (les premiers). */
  n: number;
  constructor(t: Moule, mat: THREE.Material, max: number, private seuil: number, teinte: (i: number) => number) {
    const g = t.geo(), [, tout, l] = g.userData.parts as number[], gl = new THREE.BufferGeometry();
    // mêmes tampons de sommets, une autre part de l'index
    for (const k of Object.keys(g.attributes)) gl.setAttribute(k, g.attributes[k]); gl.setIndex(g.index); gl.setDrawRange(tout, l); g.setDrawRange(0, tout); gl.boundingBox = g.boundingBox; gl.boundingSphere = g.boundingSphere;
    this.pres = new THREE.InstancedMesh(g, mat, max); this.loin = new THREE.InstancedMesh(gl, mat, max); this.n = max; this.r = g.boundingSphere!.radius; this.c.copy(g.boundingSphere!.center);
    for (const o of [this.pres, this.loin]) { o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, new THREE.Color()); o.instanceColor!.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; }
    this.mats = Array.from({ length: max }, () => new THREE.Matrix4()); this.cols = Array.from({ length: max }, (_, i) => new THREE.Color(teinte(i))); this.proche = Array.from({ length: max }, () => false);
  }
  poser(i: number, m: THREE.Matrix4): void { this.mats[i].copy(m); }
  /** Range chaque objet du champ de `cam` de près ou de loin. À appeler caméra posée, juste avant le tracé ; rien si le manège est caché. */
  trier(cam: THREE.PerspectiveCamera): void {
    let a = 0, b = 0;
    if (this.pres.visible) {
      cam.updateMatrixWorld(); champ.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); oeil.setFromMatrixPosition(cam.matrixWorld);
      for (let i = 0; i < this.n; i++) {
        boule.center.copy(this.c).applyMatrix4(this.mats[i]); boule.radius = this.r; const d = boule.center.distanceTo(oeil); this.proche[i] = d < this.seuil + (this.proche[i] ? MARGE : -MARGE); if (!champ.intersectsSphere(boule)) continue;
        const o = this.proche[i] ? this.pres : this.loin, k = this.proche[i] ? a++ : b++; o.setMatrixAt(k, this.mats[i]); o.setColorAt(k, this.cols[i]);
      }
    }
    for (const [o, n] of [[this.pres, a], [this.loin, b]] as const) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = o.instanceColor!.needsUpdate = true; }
  }
}
