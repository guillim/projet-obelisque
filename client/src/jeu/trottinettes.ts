// Dessin des trottinettes (T326) et des engins du parc (montures-geo.ts) : un maillage instancié par genre (un appel de dessin, seules les trottinettes dans le champ) et une
// tache de contact sous chacune. Posée, elle penche sur sa béquille ; roulée, elle se couche avec son conducteur dans les virages.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { DR_SCOOTER } from '@shared/deux-roues';
import { G_SCOOTER, G_VELO } from '@shared/montures';
import { gabarits } from '../decor/deux-roues';
import { TACHE, taches, teinteTache } from '../contact';
import { GUIDON, PLATEAU_Y } from '../personnages/trottinette';
import { angleGuidon, montrerGuidons } from '../guidon';
import { nowMs } from './etat';
import { axeGuidon, DESSINS, type Axe } from './montures-geo';

/** Penchée sur sa béquille (rad, roulis). */
export const BEQUILLE = 0.13;
/** Engins d'un même genre montrés à la fois : ceux d'ici, et ceux des autres joueurs qu'aucun d'ici ne représente. */
export const PLACES_DESSIN = 16;
/** T563 : les vélos sont les plus nombreux (place, jardin et deux rues montrées). */
export const PLACES_VELO = 48;
/** Sur les derniers mètres de la portée (m), l'engin et sa tache rapetissent jusqu'à rien : il ne paraît pas d'un coup. */
export const FONDU_M = 8;
const TEINTES = [0x35b89a, 0xe8732c, 0x9fce3a];

const FIXE: Axe = [0, 0, 0, 0];
const paint = (geo: THREE.BufferGeometry, hex: number, axe = FIXE): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3), x = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; x.set(axe, i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aAxe', new THREE.BufferAttribute(x, 4)); g.deleteAttribute('uv'); return g;
};
/** Plateau, colonne, guidon à deux poignées, deux roues. Avant vers +x, origine au sol sous le milieu du plateau ; les parties
 *  blanches prennent la teinte de l'instance. */
export function trottGeo(): THREE.BufferGeometry {
  const haut = GUIDON.y, colonne = haut - 0.11, penche = Math.atan2(GUIDON.x - 0.33, haut - 0.105), A = axeGuidon(0);
  return mergeGeometries([
    paint(new THREE.BoxGeometry(0.62, 0.045, 0.15).translate(-0.02, PLATEAU_Y - 0.025, 0), 0x3a3d42),
    paint(new THREE.CylinderGeometry(0.022, 0.026, colonne, 6).rotateZ(-penche).translate(0.405, 0.11 + colonne / 2, 0), 0xffffff, A),
    paint(new THREE.BoxGeometry(0.12, 0.3, 0.07).rotateZ(-penche).translate(0.36, 0.4, 0), 0xffffff, A),
    paint(new THREE.CylinderGeometry(0.016, 0.016, 2 * GUIDON.z + 0.1, 5).rotateX(Math.PI / 2).translate(GUIDON.x, haut, 0), 0x2b2d31, A),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 9).rotateX(Math.PI / 2).translate(0.33, 0.105, 0), 0x16171a, A),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 9).rotateX(Math.PI / 2).translate(-0.33, 0.105, 0), 0x16171a),
    paint(new THREE.BoxGeometry(0.2, 0.04, 0.13).translate(-0.33, 0.235, 0), 0xffffff),
  ])!;
}

/** T563 : le scooter de la place (decor/deux-roues.ts, niveau proche), pour ceux des zones : sa carrosserie, repérée en magenta, en blanc pour la teinte. */
export function scooterGeo(): THREE.BufferGeometry {
  const [g] = gabarits()[DR_SCOOTER], col = new Float32Array(g.n * 3), axes = new Float32Array(g.n * 4), geo = new THREE.BufferGeometry();
  for (let i = 0; i < g.n; i++) { const r = g.col[i * 4], v = g.col[i * 4 + 1], b = g.col[i * 4 + 2], teinte = r === 1 && v === 0 && b === 1; col.set(teinte ? [1, 1, 1] : [r, v, b], i * 3); }
  for (let i = 0; i < g.nAv; i++) axes.set(axeGuidon(G_SCOOTER), i * 4);
  geo.setAttribute('aAxe', new THREE.BufferAttribute(axes, 4));
  geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(g.idx, 1));
  return geo;
}
const SCOOTER = { geo: scooterGeo, teintes: [0x363a40, 0x962828, 0xd4d0c6], tache: [2, 0.55], boule: 1.2 };

/** T1315 : la partie marquée `aAxe` tourne de l'angle de l'instance (`aBraq`) autour de son axe, comme `avecGuidon` (guidon.ts) pour les mains. */
export const GLSL_GUIDON = {
  tete: `attribute vec4 aAxe; attribute float aBraq;
vec3 guidonTourne( vec3 p ) { float a = aBraq * aAxe.w, c = cos( a ), s = sin( a ); vec3 u = vec3( - sin( aAxe.z ), cos( aAxe.z ), 0. ); return p * c + cross( u, p ) * s + u * dot( u, p ) * ( 1. - c ); }`,
  normale: 'if ( aAxe.w != 0. ) objectNormal = guidonTourne( objectNormal );',
  place: 'if ( aAxe.w != 0. ) { vec3 o = vec3( aAxe.x, 0., aAxe.y ); transformed = o + guidonTourne( transformed - o ); }',
};
/** Au-delà, un engin posé ne se dessine plus (m) : il est derrière les arbres. */
export const PORTEE = 90;
export interface Trottinettes {
  debut(cam: THREE.Camera): void;
  /** Genre (rang de GENRES), numéro (sa teinte), (x, y) sim, cap h, roulis (0 : droite), hauteur du sol sous lui (absente : celle du sol). */
  poser(genre: number, id: number, x: number, y: number, h: number, roulis: number, sol?: number, tangage?: number): void;
  /** La seule tache de contact, pour un engin dessiné ailleurs (scooter ou moto de la place : decor/deux-roues.ts). */
  tache(x: number, y: number, h: number, sol?: number): void;
  fin(): void;
}
/** Un maillage instancié par genre (un appel de dessin chacun, seulement s'il y en a un dans le champ) et une tache de contact sous chaque. */
export function buildTrottinettes(scene: THREE.Scene): Trottinettes {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
  // la teinte de l'instance ne va qu'au blanc pur : métal, cuir, rayures et pneus gardent leur couleur
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_GUIDON.tete}`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${GLSL_GUIDON.normale}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_GUIDON.place}`)
    .replace('#include <color_vertex>', '#include <color_vertex>\n\tif ( min( color.r, min( color.g, color.b ) ) < 0.99 ) vColor.rgb = color.rgb;'); };
  mat.customProgramCacheKey = () => 'monture-guidon';
  const C = new THREE.Color(), total = PLACES_DESSIN * 2 + PLACES_VELO, t = taches(total), teinte = teinteTache(null);
  const l = [{ geo: trottGeo, teintes: TEINTES, tache: [1.15, 0.5], boule: 1.2 }, ...DESSINS.slice(1).map(d => d!), SCOOTER].map((d, k) => {
    const max = k === G_VELO ? PLACES_VELO : PLACES_DESSIN;
    const im = new THREE.InstancedMesh(d.geo(), mat, max), braq = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    braq.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('aBraq', braq);
    im.name = `monture-${k}`; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) im.setColorAt(i, C.setHex(d.teintes[0]));
    scene.add(im);
    return { d, im, braq, max, n: 0, ids: new Int16Array(max).fill(-1), couleur: false };
  });
  for (let i = 0; i < total; i++) { t.tuile.setX(i, TACHE.PIEDS); t.im.setColorAt(i, C.setRGB(teinte[0], teinte[1], teinte[2])); }
  t.tuile.needsUpdate = true; scene.add(t.im);
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), oeil = new THREE.Vector3();
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), boule = new THREE.Sphere(new THREE.Vector3(), 1.2);
  let n = 0;
  return {
    debut(cam) { montrerGuidons(nowMs); n = 0; for (const g of l) { g.n = 0; g.couleur = false; } oeil.setFromMatrixPosition(cam.matrixWorld); frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); },
    poser(genre, id, x, y, h, roulis, sol = groundAt(x, y), tangage = 0) {
      const g = l[genre]; boule.center.set(x, sol + 0.6, -y); boule.radius = g.d.boule;
      const loin = boule.center.distanceToSquared(oeil);
      if (g.n >= g.max || n >= total || loin >= PORTEE * PORTEE || !frustum.intersectsSphere(boule)) return;
      const e = Math.min(1, (PORTEE - Math.sqrt(loin)) / FONDU_M);
      E.set(roulis, h, tangage); g.im.setMatrixAt(g.n, M.compose(P.set(x, sol, -y), Q.setFromEuler(E), S.set(e, e, e)));
      if (g.ids[g.n] !== id) { g.ids[g.n] = id; g.im.setColorAt(g.n, C.setHex(g.d.teintes[id % g.d.teintes.length])); g.couleur = true; }
      // l'angle n'est envoyé à la carte graphique que s'il a changé
      const a = Math.fround(angleGuidon(genre, id, x, y)); if (g.braq.array[g.n] !== a) { g.braq.array[g.n] = a; g.braq.needsUpdate = true; }
      E.set(0, h, 0); t.im.setMatrixAt(n, M.compose(P, Q.setFromEuler(E), S.set(g.d.tache[0] * e, 1, g.d.tache[1] * e)));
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
