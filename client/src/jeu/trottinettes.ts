// Dessin des trottinettes (T326) et des engins du parc (montures-geo.ts) : un maillage instancié par genre (un appel de dessin, seules les trottinettes dans le champ) et une
// tache de contact sous chacune. Posée, elle penche sur sa béquille ; roulée, elle se couche avec son conducteur dans les virages.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { TACHE, taches, teinteTache } from '../contact';
import { GUIDON, PLATEAU_Y } from '../personnages/trottinette';
import { DESSINS } from './montures-geo';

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

/** Au-delà, un engin posé ne se dessine plus (m) : il est derrière les arbres. */
const PORTEE = 90;
export interface Trottinettes {
  debut(cam: THREE.Camera): void;
  /** Genre (rang de GENRES), numéro (sa teinte), (x, y) sim, cap h, roulis (0 : droite), hauteur du sol sous lui (absente : celle du sol). */
  poser(genre: number, id: number, x: number, y: number, h: number, roulis: number, sol?: number): void;
  /** La seule tache de contact, pour un engin dessiné ailleurs (scooter ou moto de la place : decor/deux-roues.ts). */
  tache(x: number, y: number, h: number, sol?: number): void;
  fin(): void;
}
/** Un maillage instancié par genre (un appel de dessin chacun, seulement s'il y en a un dans le champ) et une tache de contact sous chaque. */
export function buildTrottinettes(scene: THREE.Scene): Trottinettes {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
  // la teinte de l'instance ne va qu'au blanc pur : métal, cuir, rayures et pneus gardent leur couleur
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n\tif ( min( color.r, min( color.g, color.b ) ) < 0.99 ) vColor.rgb = color.rgb;'); };
  mat.customProgramCacheKey = () => 'monture';
  const C = new THREE.Color(), total = PLACES_DESSIN * 3, t = taches(total), teinte = teinteTache(null);
  const l = [{ geo: trottGeo, teintes: TEINTES, tache: [1.15, 0.5], boule: 1.2 }, ...DESSINS.slice(1).map(d => d!)].map((d, k) => {
    const im = new THREE.InstancedMesh(d.geo(), mat, PLACES_DESSIN);
    im.name = `monture-${k}`; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PLACES_DESSIN; i++) im.setColorAt(i, C.setHex(d.teintes[0]));
    scene.add(im);
    return { d, im, n: 0, ids: new Int16Array(PLACES_DESSIN).fill(-1), couleur: false };
  });
  for (let i = 0; i < total; i++) { t.tuile.setX(i, TACHE.PIEDS); t.im.setColorAt(i, C.setRGB(teinte[0], teinte[1], teinte[2])); }
  t.tuile.needsUpdate = true; scene.add(t.im);
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), oeil = new THREE.Vector3();
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), boule = new THREE.Sphere(new THREE.Vector3(), 1.2);
  let n = 0;
  return {
    debut(cam) { n = 0; for (const g of l) { g.n = 0; g.couleur = false; } oeil.setFromMatrixPosition(cam.matrixWorld); frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); },
    poser(genre, id, x, y, h, roulis, sol = groundAt(x, y)) {
      const g = l[genre]; boule.center.set(x, sol + 0.6, -y); boule.radius = g.d.boule;
      if (g.n >= PLACES_DESSIN || n >= total || boule.center.distanceToSquared(oeil) > PORTEE * PORTEE || !frustum.intersectsSphere(boule)) return;
      E.set(roulis, h, 0); g.im.setMatrixAt(g.n, M.compose(P.set(x, sol, -y), Q.setFromEuler(E), S.set(1, 1, 1)));
      if (g.ids[g.n] !== id) { g.ids[g.n] = id; g.im.setColorAt(g.n, C.setHex(g.d.teintes[id % g.d.teintes.length])); g.couleur = true; }
      E.set(0, h, 0); t.im.setMatrixAt(n, M.compose(P, Q.setFromEuler(E), S.set(g.d.tache[0], 1, g.d.tache[1])));
      g.n++; n++;
    },
    tache(x, y, h, sol = groundAt(x, y)) {
      if (n >= total) return; boule.center.set(x, sol + 0.6, -y); boule.radius = 1.5; if (boule.center.distanceToSquared(oeil) > PORTEE * PORTEE || !frustum.intersectsSphere(boule)) return;
      E.set(0, h, 0); t.im.setMatrixAt(n++, M.compose(P.set(x, sol, -y), Q.setFromEuler(E), S.set(2, 1, 0.55)));
    },
    fin() {
      for (const g of l) { g.im.count = g.n; g.im.visible = g.n > 0; if (g.n) g.im.instanceMatrix.needsUpdate = true; if (g.couleur) g.im.instanceColor!.needsUpdate = true; }
      t.im.count = n; t.im.visible = n > 0; if (n) t.im.instanceMatrix.needsUpdate = true;
    },
  };
}
