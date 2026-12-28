// Nuit du festival : le papillon à balançoire (shared/festival-papillon.ts). Deux appels de dessin, aucun programme ni texture de plus :
//  - le portique, le corps sombre et la balançoire, sur `vcSmooth` (copie unique, comme les sculptures du festival) ; la balançoire
//    y est réécrite à chaque image (ses sommets tournent autour de la traverse) ;
//  - les rubans lumineux sur la matière additive des lumières du festival : anneaux du corps, antennes, et deux ailes de 30 rubans
//    rayonnants, réécrites quand elles se replient ; leurs couleurs ondulent, d'autant plus vite que la balançoire est lancée.
// Repère de la pièce : X vers l'avant (u), Y vers le haut, Z vers la droite (−v) ; le maillage est posé par sa matrice. Environ 900 triangles.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { BAL, elan, PAPILLON, PORTIQUE as P } from '@shared/festival-papillon';
import { colored, vcSmooth, type Part } from './outils';

export interface Papillon { objets: THREE.Object3D[]; maj(t: number): void }

const H = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1);
/** Barre de section carrée `r` de a à b (12 triangles). */
function barre(a: [number, number, number], b: [number, number, number], r: number): THREE.BufferGeometry {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  Q.setFromUnitVectors(Y, d.normalize());
  return new THREE.BoxGeometry(r, l, r).applyMatrix4(new THREE.Matrix4().compose(H.copy(A).add(B).multiplyScalar(0.5), Q, S));
}

// ---- Ailes : 30 rubans par aile, chacun en 4 tronçons (5 sections de 2 sommets)
const RUBANS = 30, SECTIONS = 5, PAR_RUBAN = SECTIONS * 2, CHARNIERE = 0.26, LARGEUR = 0.075;
/** Longueur du ruban à l'angle `al` (rad, 0 : horizontal vers l'extérieur) : grand lobe en haut, petit lobe en bas, creux entre les deux. */
const bosse = (x: number, c: number, l: number) => Math.exp(-(((x - c) / l) ** 2));
export const longueurRuban = (al: number) => 3.6 + 3.2 * bosse(al, 0.55, 0.5) + 1.7 * bosse(al, -0.85, 0.38);
const angleRuban = (i: number) => -1.45 + 2.85 * i / (RUBANS - 1);
// couleurs : [près du corps, au bout] pour le haut et le bas de chaque aile ; gauche vert et turquoise, droite cyan, blanc, rose et violet
const C = (h: number) => new THREE.Color(h);
const TEINTES: [THREE.Color, THREE.Color, THREE.Color, THREE.Color][] = [
  [C(0xc8fff0), C(0x20e0ff), C(0xa8ffd0), C(0x18d870)],   // gauche : haut (dedans, bout), bas (dedans, bout)
  [C(0xf0f4ff), C(0xff6ad0), C(0xe0d4ff), C(0x8a5cff)],   // droite : blanc vers rose en haut, lilas vers violet en bas
];
const ANNEAUX: [number, number][] = [   // corps : hauteur, rayon ; abdomen, thorax, tête
  [5.75, 0.26], [6.15, 0.42], [6.55, 0.52], [6.95, 0.56], [7.35, 0.55], [7.75, 0.5], [8.15, 0.42],
  [8.6, 0.46], [9.0, 0.5], [9.4, 0.47], [9.8, 0.38], [10.35, 0.36], [10.75, 0.42], [11.1, 0.34]];
const TEINTES_CORPS = [0xff5fa8, 0xffe8f4, 0x5ff0ff, 0xb070ff, 0x40e8d0];
const COTES = 8;

/** Construction par petits morceaux (un `yield` entre deux), au premier passage de la nuit. */
export function* construirePapillon(): Generator<void, Papillon> {
  const g0 = groundAt(PAPILLON.x, PAPILLON.y), M = new THREE.Matrix4().makeRotationY(PAPILLON.h).setPosition(PAPILLON.x, g0, -PAPILLON.y);
  // ---- Le corps : portique, mât, âme sombre du papillon, charnières ; puis la balançoire, à la fin (réécrite)
  const fer = 0x2a2c33, ame = 0x1c1424, parts: Part[] = [];
  for (const z of [-P.large, P.large]) for (const u of [-P.pied, P.pied]) parts.push([barre([u, 0, z], [0, P.haut + 0.1, z], 0.16), fer]);
  parts.push([barre([0, P.haut, -P.large - 0.25], [0, P.haut, P.large + 0.25], 0.2), fer], [barre([0, P.haut, 0], [0, P.bas, 0], 0.24), fer]);
  parts.push([barre([0, P.bas, 0], [0, 11.2, 0], 0.34), ame], [barre([-0.05, 6.6, -CHARNIERE], [-0.05, 10.6, -CHARNIERE], 0.07), fer], [barre([-0.05, 6.6, CHARNIERE], [-0.05, 10.6, CHARNIERE], 0.07), fer]);
  const fixe = colored(parts); yield;
  const siege: Part[] = [[barre([0, 0, -P.demi + 0.06], [0, -P.corde + 0.05, -P.demi + 0.06], 0.045), 0x9a9ca3], [barre([0, 0, P.demi - 0.06], [0, -P.corde + 0.05, P.demi - 0.06], 0.045), 0x9a9ca3],
    [new THREE.BoxGeometry(0.44, 0.07, 2 * P.demi).translate(0, -P.corde, 0), 0x6b4a2e], [barre([0, 0.12, -0.3], [0, 0.12, 0.3], 0.12), fer]];
  const bal = colored(siege), corpsGeo = fusionner(fixe, bal); yield;
  const nFixe = fixe.attributes.position.count, nBal = bal.attributes.position.count, balPos = Float32Array.from(bal.attributes.position.array), balNor = Float32Array.from(bal.attributes.normal.array);
  const cp = corpsGeo.attributes.position as THREE.BufferAttribute, cn = corpsGeo.attributes.normal as THREE.BufferAttribute; cp.setUsage(THREE.DynamicDrawUsage); cn.setUsage(THREE.DynamicDrawUsage);
  const corps = new THREE.InstancedMesh(corpsGeo, vcSmooth, 1); corps.setMatrixAt(0, M); corps.name = 'papillon-corps'; corps.frustumCulled = true;
  corpsGeo.computeBoundingSphere(); corpsGeo.boundingSphere!.radius += P.corde; yield;

  // ---- Les lumières : anneaux du corps et antennes (fixes), puis les ailes
  const nAnneaux = ANNEAUX.length * COTES * 2, nAntennes = 2 * 5 * 2, nAiles = 2 * RUBANS * PAR_RUBAN, n = nAnneaux + nAntennes + nAiles;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), idx: number[] = []; let v = 0;
  const sommet = (x: number, y: number, z: number, c: THREE.Color, a: number) => { pos.set([x, y, z], v * 3); col.set([c.r, c.g, c.b, a], v * 4); return v++; };
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, b, d, c);
  const tc = new THREE.Color();
  ANNEAUX.forEach(([y, r], j) => {
    tc.setHex(TEINTES_CORPS[j % TEINTES_CORPS.length]); const e = 0.065, o = v;
    for (let k = 0; k < COTES; k++) for (const [dy, dr] of [[-e, 0.02], [e, 0]] as const) { const a = 2 * Math.PI * k / COTES; sommet(Math.cos(a) * (r + dr), y + dy, Math.sin(a) * (r + dr), tc, 0.95); }
    // bande : un sommet bas et un haut par côté, 2 triangles par côté
    for (let k = 0; k < COTES; k++) { const a = o + 2 * k, b = o + 2 * ((k + 1) % COTES); quad(a, b, a + 1, b + 1); }
  });
  tc.setHex(0xff7ac0);
  for (const s of [-1, 1]) { const o = v; for (let k = 0; k < 5; k++) { const f = k / 4, x = 0.25 + 0.5 * f * f, y = 11.05 + 1.6 * f, z = s * (0.12 + 0.85 * f * f * f); sommet(x, y, z - 0.035, tc, 0.9); sommet(x, y, z + 0.035, tc, 0.9); if (k) { quad(o + 2 * k - 2, o + 2 * k, o + 2 * k - 1, o + 2 * k + 1); quad(o + 2 * k - 2, o + 2 * k - 1, o + 2 * k, o + 2 * k + 1); } } }
  const oAiles = v, base = new Float32Array(nAiles * 3), poids = new Float32Array(nAiles), teinte = new Float32Array(nAiles * 3);
  for (const [w, s] of [[0, -1], [1, 1]] as const) for (let i = 0; i < RUBANS; i++) {
    const al = angleRuban(i), R = longueurRuban(al), ca = Math.cos(al), sa = Math.sin(al), haut = Math.max(0, Math.min(1, (al + 1.45) / 2.85)), o = v;
    for (let k = 0; k < SECTIONS; k++) {
      const f = k / (SECTIONS - 1), r = 0.45 + (R - 0.45) * f, creux = -0.05 * r - 0.25 * Math.sin(Math.PI * f) * Math.abs(sa) * 0.3;   // l'aile se creuse un peu vers l'arrière
      const lat = CHARNIERE + r * ca, y = P.centreAile + r * sa, nx = -sa * LARGEUR, ny = ca * LARGEUR;
      const [cd, cb] = [TEINTES[w][haut > 0.45 ? 0 : 2], TEINTES[w][haut > 0.45 ? 1 : 3]]; tc.copy(cd).lerp(cb, f);
      for (const e of [-1, 1]) { const q = sommet(creux, y + e * ny, s * (lat + e * nx), tc, 0.9), j = q - oAiles; base.set([creux, y + e * ny, s * (lat + e * nx)], j * 3); poids[j] = f; teinte.set([tc.r, tc.g, tc.b], j * 3); }
      // les deux faces (mêmes sommets, l'ordre inverse) : on voit les ailes de devant comme de derrière, sans matière à deux faces (un programme de plus)
      if (k) { const [a, b, c, d] = [o + 2 * k - 2, o + 2 * k, o + 2 * k - 1, o + 2 * k + 1]; quad(a, b, c, d); quad(a, c, b, d); }
    }
  }
  yield;
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage)); lg.setIndex(idx);
  lg.computeBoundingSphere(); lg.boundingSphere!.radius += 1;
  const lum = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  lum.name = 'papillon-lumieres'; lum.matrixAutoUpdate = false; lum.matrix.copy(M); lum.renderOrder = 2; yield;

  let aileVue = -9, aVue = -9;   // jamais égaux à une vraie valeur : la première image réécrit tout
  /** Les ailes repliées de `phi` (rad) autour de leur charnière, vers l'arrière. */
  const plier = (phi: number) => {
    const c = Math.cos(phi), s = Math.sin(phi);
    for (let j = 0; j < nAiles; j++) {
      const x = base[j * 3], z = base[j * 3 + 2], cote = z < 0 ? -1 : 1, z0 = cote * CHARNIERE, rz = z - z0, o = (oAiles + j) * 3;
      pos[o] = x * c - cote * rz * s; pos[o + 1] = base[j * 3 + 1]; pos[o + 2] = z0 + cote * x * s + rz * c;
    }
    (lg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  };
  /** La balançoire à l'angle `a` autour de la traverse. */
  const balancer = (a: number) => {
    const c = Math.cos(a), s = Math.sin(a), p = cp.array as Float32Array, q = cn.array as Float32Array;
    for (let i = 0; i < nBal; i++) {
      const x = balPos[i * 3], y = balPos[i * 3 + 1], o = (nFixe + i) * 3; p[o] = x * c - y * s; p[o + 1] = P.haut + x * s + y * c; p[o + 2] = balPos[i * 3 + 2];
      const nx = balNor[i * 3], ny = balNor[i * 3 + 1]; q[o] = nx * c - ny * s; q[o + 1] = nx * s + ny * c; q[o + 2] = balNor[i * 3 + 2];
    }
    cp.needsUpdate = cn.needsUpdate = true;
  };
  plier(BAL.aile); balancer(BAL.a);
  return {
    objets: [corps, lum],
    maj(t: number) {
      if (Math.abs(BAL.aile - aileVue) > 1e-4) { aileVue = BAL.aile; plier(aileVue); }
      if (Math.abs(BAL.a - aVue) > 1e-5) { aVue = BAL.a; balancer(aVue); }
      // les rubans : une onde de lumière part du corps vers le bout, plus vive et plus rapide quand la balançoire est lancée
      const e = elan(BAL), vit = 1.2 + 6 * e, fort = 0.55 + 0.45 * e;
      for (let j = 0; j < nAiles; j++) {
        const f = poids[j], ruban = (j / PAR_RUBAN) | 0, k = fort * (0.78 + 0.22 * Math.sin(5.5 * f - t * vit + ruban * 0.37)), o = (oAiles + j) * 4;
        col[o] = teinte[j * 3] * k; col[o + 1] = teinte[j * 3 + 1] * k; col[o + 2] = teinte[j * 3 + 2] * k;
      }
      (lg.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    },
  };
}
/** Le portique et la balançoire en une géométrie (la balançoire à la fin). */
function fusionner(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = a.attributes.position.count + b.attributes.position.count;
  for (const [nom, t] of [['position', 3], ['normal', 3], ['color', 3]] as const) {
    const arr = new Float32Array(n * t); arr.set(a.attributes[nom].array as Float32Array); arr.set(b.attributes[nom].array as Float32Array, a.attributes.position.count * t); g.setAttribute(nom, new THREE.BufferAttribute(arr, t));
  }
  return g;
}
