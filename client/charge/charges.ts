/* Page de charge (T1100) : ce qu'on ajoute à la vraie scène du jeu. Tout est construit et
   dessiné une fois avant la mesure ; un palier ne fait qu'en montrer plus ou moins, donc
   rien ne se compile ni ne s'alloue pendant qu'on compte les images. */
import * as THREE from 'three';
import { CAR_MODELS } from '../src/cars';
import { groundSmooth } from '@shared/world';
import type { Montee } from './paliers';

export interface Charge {
  /** Ce qu'une unité ajoute : triangles, appels. */
  triangles: number; appels: number;
  /** Au plus autant d'unités (place à l'écran). */
  max: number;
  montrer(k: number): void;
}

/** Mélange toujours pareil : les paliers sont emboîtés, et se ressemblent d'un essai à l'autre. */
function melanger<T>(t: T[]): T[] {
  let s = 0x9e3779b9;
  for (let i = t.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
    const j = s % (i + 1); [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

/** Places au sol à l'écran, entre deux distances de la caméra, sur une grille. */
function places(camera: THREE.PerspectiveCamera, pres: number, loin: number, pas: number, h: number, marge: number): THREE.Vector3[] {
  camera.updateMatrixWorld();
  const c = camera.position, t: THREE.Vector3[] = [], v = new THREE.Vector3(), n = Math.ceil(loin / pas);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = c.x + i * pas, z = c.z + j * pas, d = Math.hypot(x - c.x, z - c.z);
    if (d < pres || d > loin) continue;
    const y = groundSmooth(x, -z);
    if (v.set(x, y + h, z).project(camera).z > 1 || Math.abs(v.x) > marge || Math.abs(v.y) > marge) continue;
    t.push(new THREE.Vector3(x, y, z));
  }
  return t;
}

const trisDe = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** Même forme et même matière que la pièce du jeu ; seuls les tampons par voiture sont à nous (zéro : voiture intacte). */
function copier(im: THREE.InstancedMesh, n: number): THREE.InstancedMesh {
  const de = im.geometry, g = new THREE.BufferGeometry();
  g.setIndex(de.index);
  for (const gr of de.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  for (const [nom, a] of Object.entries(de.attributes)) {
    const parVoiture = a instanceof THREE.InstancedBufferAttribute
      || (a instanceof THREE.InterleavedBufferAttribute && a.data instanceof THREE.InstancedInterleavedBuffer);
    g.setAttribute(nom, parVoiture ? new THREE.InstancedBufferAttribute(new Float32Array(n * a.itemSize), a.itemSize) : a);
  }
  const c = new THREE.InstancedMesh(g, im.material, n);
  c.frustumCulled = false; c.castShadow = false; c.receiveShadow = im.receiveShadow; c.renderOrder = im.renderOrder; c.count = 0;
  return c;
}

/** 1. Triangles : des copies de la voiture proche du jeu, en instances (cinq appels en tout, quel que soit leur nombre). */
function voitures(scene: THREE.Scene, camera: THREE.PerspectiveCamera): Charge {
  const o = scene.children as THREE.InstancedMesh[];
  const i = o.findIndex((x) => (x.material as THREE.Material | undefined)?.name === 't38-peinture');
  const [peinture, vitres, garnitures, feux, roues] = o.slice(i, i + 5);
  if (i < 0 || !roues?.isInstancedMesh || (roues.material as THREE.Material).name !== 'voiture-roues') {
    throw new Error('la voiture proche du jeu a changé de place dans la scène (cars.ts, buildFleet)');
  }
  const pl = melanger(places(camera, 14, 125, 3.4, 0.8, 0.94)), max = pl.length, s = CAR_MODELS[0];
  const corps = [peinture, vitres, garnitures, feux].map((x) => copier(x, max)), roue = copier(roues, max * 4);
  const triangles = corps.reduce((t, m) => t + trisDe(m.geometry), 0) + 4 * trisDe(roue.geometry);
  const teintes = [0xe8e6e1, 0x23262b, 0x8d9299, 0x2c4a7a, 0x7a1f24, 0xd8d2c2].map((c) => new THREE.Color(c).multiplyScalar(0.6));
  const blanc = new THREE.Color(1, 1, 1), tour = roue.geometry.attributes.aTour as THREE.InstancedBufferAttribute;
  // chaque voiture garde sa teinte et son cap d'un palier à l'autre
  const poses = pl.map((p, k) => ({
    p, d: p.distanceTo(camera.position), teinte: teintes[k % teintes.length],
    m: new THREE.Matrix4().makeRotationY((k * 2.399) % 6.283).setPosition(p),
  }));
  const roulettes = [0, 1, 2, 3].map((w) => new THREE.Matrix4().makeRotationY(w % 2 ? Math.PI : 0)
    .setPosition(w < 2 ? s.axF : s.axR, s.wr, (w % 2 ? -1 : 1) * s.wz));
  for (let k = 0; k < max * 4; k++) tour.setXYZ(k, 0, k % 2 ? -1 : 1, 0);
  const m = new THREE.Matrix4();
  scene.add(...corps, roue);
  return {
    triangles, appels: 0, max,
    montrer(k) {
      // de la plus proche à la plus loin, comme le jeu range les siennes
      const vues = poses.slice(0, k).sort((a, b) => a.d - b.d);
      vues.forEach((v, j) => {
        for (const c of corps) c.setMatrixAt(j, v.m);
        corps[0].setColorAt(j, v.teinte); corps[3].setColorAt(j, blanc);
        roulettes.forEach((r, w) => roue.setMatrixAt(j * 4 + w, m.multiplyMatrices(v.m, r)));
      });
      for (const c of [...corps, roue]) {
        c.count = c === roue ? k * 4 : k; c.visible = k > 0; c.instanceMatrix.needsUpdate = true;
        if (c.instanceColor) c.instanceColor.needsUpdate = true;
      }
    },
  };
}

/** Des objets séparés : seuls les k premiers sont dans la scène, les autres ne coûtent rien. */
function separes(scene: THREE.Scene, objets: THREE.Mesh[]): (k: number) => void {
  const groupe = new THREE.Group();
  groupe.matrixAutoUpdate = false;
  scene.add(groupe);
  for (const o of objets) { o.matrixAutoUpdate = false; o.updateMatrix(); }
  let vus = 0;
  return (k) => {
    while (vus < k) groupe.add(objets[vus++]);
    while (vus > k) groupe.remove(objets[--vus]);
  };
}

/** 2. Appels : de petites pyramides de quatre triangles, chacune son maillage. La matière et la
    forme changent d'un appel au suivant, comme entre deux vrais objets du jeu. */
function pyramides(scene: THREE.Scene, camera: THREE.PerspectiveCamera, max: number): Charge {
  const formes = [0.2, 0.24, 0.28, 0.32].map((r) => new THREE.TetrahedronGeometry(r));
  const matieres = Array.from({ length: 24 }, (_, i) => new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(i / 24, 0.35, 0.5) }));
  const pl = melanger(places(camera, 8, 60, 0.75, 0.3, 0.94)).slice(0, max);
  const objets = pl.map((p, i) => {
    const o = new THREE.Mesh(formes[i % 4], matieres[i % 24]);
    o.position.copy(p); o.position.y += 0.25; o.renderOrder = 1 + i;
    return o;
  });
  return { triangles: 4, appels: 1, max: objets.length, montrer: separes(scene, objets) };
}

/** 4. Ombres : des potelets qui projettent chacun la leur ; un dessin dans la carte d'ombre, un à l'image. */
function potelets(scene: THREE.Scene, camera: THREE.PerspectiveCamera, max: number): Charge {
  const forme = new THREE.CylinderGeometry(0.07, 0.09, 0.8, 30, 2).translate(0, 0.4, 0);
  const matiere = new THREE.MeshLambertMaterial({ color: 0x4b5058 });
  // la carte d'ombre du jeu couvre ±24 m autour du joueur : au-delà, un objet n'y serait pas dessiné
  const pl = melanger(places(camera, 5, 23, 0.45, 0.4, 0.96)).slice(0, max);
  const objets = pl.map((p) => {
    const o = new THREE.Mesh(forme, matiere);
    o.position.copy(p); o.castShadow = o.receiveShadow = true;
    return o;
  });
  return { triangles: 2 * trisDe(forme), appels: 2, max: objets.length, montrer: separes(scene, objets) };
}

/** 3. Pixels : la même scène, rendue plus finement. Une unité vaut 1 % des pixels du jeu. */
function pixels(renderer: THREE.WebGLRenderer, resize: () => void): Charge {
  const r0 = renderer.getPixelRatio();
  return {
    triangles: 0, appels: 0, max: Infinity,
    montrer(k) {
      const r = r0 * Math.sqrt(1 + k / 100);
      if (Math.abs(renderer.getPixelRatio() - r) < 1e-6) return;
      renderer.setPixelRatio(r); resize();
    },
  };
}

export function construire(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, resize: () => void, maxAppels: number, maxOmbres: number): Record<Montee, Charge> {
  return {
    triangles: voitures(scene, camera),
    appels: pyramides(scene, camera, maxAppels),
    pixels: pixels(renderer, resize),
    ombres: potelets(scene, camera, Math.ceil(maxOmbres / 2)),
  };
}
