// Dessin des trottinettes (T326) : un maillage instancié (un appel de dessin, seules les trottinettes proches et dans le champ) et une
// tache de contact sous chacune. Posée, elle penche sur sa béquille ; roulée, elle se couche avec son conducteur dans les virages.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { TACHE, taches, teinteTache } from '../contact';
import { GUIDON, PLATEAU_Y } from '../personnages/trottinette';

/** Penchée sur sa béquille (rad, roulis). */
export const BEQUILLE = 0.13;
/** Trottinettes montrées à la fois : celles de la place, et celles des autres joueurs qu'aucune d'ici ne représente. */
export const PLACES_DESSIN = 16;
const TEINTES = [0x35b89a, 0xe8732c, 0x9fce3a];

const paint = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
/** Plateau, colonne, guidon à deux poignées, deux roues. Avant vers +x, origine au sol sous le milieu du plateau ; les parties
 *  blanches prennent la teinte de l'instance. */
export function trottGeo(): THREE.BufferGeometry {
  const haut = GUIDON.y, colonne = haut - 0.11, penche = Math.atan2(GUIDON.x - 0.33, haut - 0.105);
  return mergeGeometries([
    paint(new THREE.BoxGeometry(0.62, 0.045, 0.15).translate(-0.02, PLATEAU_Y - 0.025, 0), 0x3a3d42),
    paint(new THREE.CylinderGeometry(0.022, 0.026, colonne, 6).rotateZ(-penche).translate(0.405, 0.11 + colonne / 2, 0), 0xffffff),
    paint(new THREE.BoxGeometry(0.12, 0.3, 0.07).rotateZ(-penche).translate(0.36, 0.4, 0), 0xffffff),
    paint(new THREE.CylinderGeometry(0.016, 0.016, 2 * GUIDON.z + 0.1, 5).rotateX(Math.PI / 2).translate(GUIDON.x, haut, 0), 0x2b2d31),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 9).rotateX(Math.PI / 2).translate(0.33, 0.105, 0), 0x16171a),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 9).rotateX(Math.PI / 2).translate(-0.33, 0.105, 0), 0x16171a),
    paint(new THREE.BoxGeometry(0.2, 0.04, 0.13).translate(-0.33, 0.235, 0), 0xffffff),
  ])!;
}

export interface Trottinettes {
  debut(cam: THREE.Camera): void;
  /** (x, y) sim, cap h, roulis (0 : droite), hauteur du sol sous elle (absente : celle du sol). */
  poser(x: number, y: number, h: number, roulis: number, sol?: number): void;
  fin(): void;
}
export function buildTrottinettes(scene: THREE.Scene): Trottinettes {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
  const im = new THREE.InstancedMesh(trottGeo(), mat, PLACES_DESSIN), t = taches(PLACES_DESSIN);
  im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const C = new THREE.Color();
  const teinte = teinteTache(null);
  for (let i = 0; i < PLACES_DESSIN; i++) { im.setColorAt(i, C.setHex(TEINTES[i % 3])); t.tuile.setX(i, TACHE.PIEDS); t.im.setColorAt(i, C.setRGB(teinte[0], teinte[1], teinte[2])); }
  t.tuile.needsUpdate = true;
  scene.add(im, t.im);
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), boule = new THREE.Sphere(new THREE.Vector3(), 1.2);
  let n = 0, cx = 0, cy = 0;
  return {
    debut(cam) { n = 0; cx = cam.position.x; cy = -cam.position.z; frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); },
    poser(x, y, h, roulis, sol = groundAt(x, y)) {
      boule.center.set(x, sol + 0.6, -y);
      if (n >= PLACES_DESSIN || Math.abs(x - cx) > 90 || Math.abs(y - cy) > 90 || !frustum.intersectsSphere(boule)) return;
      E.set(roulis, h, 0); im.setMatrixAt(n, M.compose(P.set(x, sol, -y), Q.setFromEuler(E), S.set(1, 1, 1)));
      E.set(0, h, 0); t.im.setMatrixAt(n, M.compose(P, Q.setFromEuler(E), S.set(1.15, 1, 0.5)));
      n++;
    },
    fin() {
      im.count = t.im.count = n; im.visible = t.im.visible = n > 0;
      if (n) { im.instanceMatrix.needsUpdate = true; t.im.instanceMatrix.needsUpdate = true; }
    },
  };
}
