// Nuit du festival : le papillon à balançoire (shared/festival-papillon.ts). Aucun maillage, programme ni texture à lui (T390) :
//  - le portique, le mât et l'âme sombre, immobiles, vont avec les sculptures (`festival-corps`) ;
//  - tout ce qui brille ou bouge va au bout des feux (`festival-feux`, réécrit à chaque image) : anneaux du corps, antennes, deux ailes
//    de 30 rubans rayonnants (réécrites quand elles se replient), et la balançoire elle-même, cordes et assise en cordons de LED ;
//    les couleurs des ailes ondulent, d'autant plus vite que la balançoire est lancée.
// Repère de la pièce : X vers l'avant (u), Y vers le haut, Z vers la droite (−v) ; tout est écrit posé, en coordonnées du monde.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { BAL, elan, PAPILLON, PORTIQUE as P } from '@shared/festival-papillon';
import { colored, type Part } from './outils';

export interface Papillon {
  /** Le portique, posé, aux attributs de `colored` (avec les sculptures). */ corps: THREE.BufferGeometry;
  /** Les lumières, posées : position, normale, couleur à 4 composantes, indices (un morceau des feux). */ lum: THREE.BufferGeometry;
  /** Pour la découpe des feux : centre et rayon de ce qui brille. */ centre: readonly [number, number, number]; rayon: number;
  /** Réécrit ailes, balançoire et couleurs dans les tableaux des feux, à partir du sommet `o`. */ maj(t: number, pos: Float32Array, col: Float32Array, o: number): void;
}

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
const COTES = 8, TRAITS_BAL = 6;

/** Construction par petits morceaux (un `yield` entre deux), au premier passage de la nuit. */
export function* construirePapillon(): Generator<void, Papillon> {
  const g0 = groundAt(PAPILLON.x, PAPILLON.y), M = new THREE.Matrix4().makeRotationY(PAPILLON.h).setPosition(PAPILLON.x, g0, -PAPILLON.y), m = M.elements;
  // ---- Le portique : pieds, traverse, mât, âme sombre du papillon, charnières
  const fer = 0x2a2c33, ame = 0x1c1424, parts: Part[] = [];
  for (const z of [-P.large, P.large]) for (const u of [-P.pied, P.pied]) parts.push([barre([u, 0, z], [0, P.haut + 0.1, z], 0.16), fer]);
  parts.push([barre([0, P.haut, -P.large - 0.25], [0, P.haut, P.large + 0.25], 0.2), fer], [barre([0, P.haut, 0], [0, P.bas, 0], 0.24), fer], [barre([0, P.haut + 0.12, -0.3], [0, P.haut + 0.12, 0.3], 0.12), fer]);
  parts.push([barre([0, P.bas, 0], [0, 11.2, 0], 0.34), ame], [barre([-0.05, 6.6, -CHARNIERE], [-0.05, 10.6, -CHARNIERE], 0.07), fer], [barre([-0.05, 6.6, CHARNIERE], [-0.05, 10.6, CHARNIERE], 0.07), fer]);
  const corps = colored(parts).applyMatrix4(M); yield;

  // ---- Les lumières : anneaux du corps et antennes (immobiles), ailes, puis la balançoire
  const nAnneaux = ANNEAUX.length * COTES * 2, nAntennes = 2 * 5 * 2, nAiles = 2 * RUBANS * PAR_RUBAN, nBal = TRAITS_BAL * 8, n = nAnneaux + nAntennes + nAiles + nBal;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), idx: number[] = []; let v = 0;
  const sommet = (x: number, y: number, z: number, c: THREE.Color, a: number) => { pos.set([x, y, z], v * 3); col.set([c.r, c.g, c.b, a], v * 4); return v++; };
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, b, d, c);
  /** Les deux faces d'une bande (mêmes sommets, l'ordre inverse) : vue de devant comme de derrière, sans matière à deux faces (un programme de plus). */
  const bande = (a: number, b: number, c: number, d: number) => { quad(a, b, c, d); quad(a, c, b, d); };
  const tc = new THREE.Color();
  ANNEAUX.forEach(([y, r], j) => {
    tc.setHex(TEINTES_CORPS[j % TEINTES_CORPS.length]); const e = 0.065, o = v;
    for (let k = 0; k < COTES; k++) for (const [dy, dr] of [[-e, 0.02], [e, 0]] as const) { const a = 2 * Math.PI * k / COTES; sommet(Math.cos(a) * (r + dr), y + dy, Math.sin(a) * (r + dr), tc, 0.95); }
    for (let k = 0; k < COTES; k++) { const a = o + 2 * k, b = o + 2 * ((k + 1) % COTES); quad(a, b, a + 1, b + 1); }   // un sommet bas et un haut par côté
  });
  tc.setHex(0xff7ac0);
  for (const s of [-1, 1]) { const o = v; for (let k = 0; k < 5; k++) { const f = k / 4, x = 0.25 + 0.5 * f * f, y = 11.05 + 1.6 * f, z = s * (0.12 + 0.85 * f * f * f); sommet(x, y, z - 0.035, tc, 0.9); sommet(x, y, z + 0.035, tc, 0.9); if (k) bande(o + 2 * k - 2, o + 2 * k, o + 2 * k - 1, o + 2 * k + 1); } }
  const oAiles = v, base = new Float32Array((nAiles + nBal) * 3), poids = new Float32Array(nAiles), teinte = new Float32Array(nAiles * 3);
  for (const [w, s] of [[0, -1], [1, 1]] as const) for (let i = 0; i < RUBANS; i++) {
    const al = angleRuban(i), R = longueurRuban(al), ca = Math.cos(al), sa = Math.sin(al), haut = Math.max(0, Math.min(1, (al + 1.45) / 2.85)), o = v;
    for (let k = 0; k < SECTIONS; k++) {
      const f = k / (SECTIONS - 1), r = 0.45 + (R - 0.45) * f, creux = -0.05 * r - 0.25 * Math.sin(Math.PI * f) * Math.abs(sa) * 0.3;   // l'aile se creuse un peu vers l'arrière
      const lat = CHARNIERE + r * ca, y = P.centreAile + r * sa, nx = -sa * LARGEUR, ny = ca * LARGEUR;
      const [cd, cb] = [TEINTES[w][haut > 0.45 ? 0 : 2], TEINTES[w][haut > 0.45 ? 1 : 3]]; tc.copy(cd).lerp(cb, f);
      for (const e of [-1, 1]) { const q = sommet(creux, y + e * ny, s * (lat + e * nx), tc, 0.9), j = q - oAiles; base.set([creux, y + e * ny, s * (lat + e * nx)], j * 3); poids[j] = f; teinte.set([tc.r, tc.g, tc.b], j * 3); }
      if (k) bande(o + 2 * k - 2, o + 2 * k, o + 2 * k - 1, o + 2 * k + 1);
    }
  }
  // la balançoire : deux cordes et le tour de l'assise, en cordons (deux bandes croisées par trait), dans le repère de la traverse
  const oBal = v, cordon = 0.05, y0 = -P.corde, zc = P.demi - 0.06;
  const traits: [number, number, number, number, number, number, number][] = [   // a, b, couleur
    [0, 0, -zc, 0, y0, -zc, 0xffd8a0], [0, 0, zc, 0, y0, zc, 0xffd8a0],
    [-0.22, y0, -P.demi, 0.22, y0, -P.demi, 0xff8ad0], [-0.22, y0, P.demi, 0.22, y0, P.demi, 0xff8ad0],
    [0.22, y0, -P.demi, 0.22, y0, P.demi, 0x7af0ff], [-0.22, y0, -P.demi, -0.22, y0, P.demi, 0x7af0ff]];
  for (const [ax, ay, az, bx, by, bz, c] of traits) {
    tc.setHex(c); const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    // deux directions en travers du trait
    const [p1, p2]: [number, number, number][] = Math.abs(dz) > 0.5 * l ? [[cordon, 0, 0], [0, cordon, 0]] : Math.abs(dy) > 0.5 * l ? [[cordon, 0, 0], [0, 0, cordon]] : [[0, cordon, 0], [0, 0, cordon]];
    for (const d of [p1, p2]) {
      const o = v;
      for (const [x, y, z] of [[ax - d[0], ay - d[1], az - d[2]], [ax + d[0], ay + d[1], az + d[2]], [bx - d[0], by - d[1], bz - d[2]], [bx + d[0], by + d[1], bz + d[2]]]) { const q = sommet(x, y, z, tc, 0.95); base.set([x, y, z], (q - oAiles) * 3); }
      bande(o, o + 2, o + 1, o + 3);
    }
  }
  yield;
  // posé : tout passe dans le repère du monde ; ailes et balançoire seront réécrites depuis `base` (repère de la pièce)
  const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1;
  const lum = new THREE.BufferGeometry(); lum.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lum.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); lum.setAttribute('color', new THREE.BufferAttribute(col, 4)); lum.setIndex(idx);
  lum.applyMatrix4(M);   // un quart de tour autour de la verticale : les normales restent vers le haut
  yield;

  /** Écrit le point (x, y, z) de la pièce, posé, au sommet `i` des feux. */
  const ecrire = (p: Float32Array, i: number, x: number, y: number, z: number) => { p[i * 3] = m[0] * x + m[8] * z + m[12]; p[i * 3 + 1] = y + m[13]; p[i * 3 + 2] = m[2] * x + m[10] * z + m[14]; };
  let aileVue = -9, aVue = -9, oVu = -1;   // jamais égaux à une vraie valeur : la première image réécrit tout
  return {
    corps, lum, centre: [PAPILLON.x, g0 + 7, -PAPILLON.y], rayon: 8.5,
    maj(t, fp, fc, o) {
      if (o !== oVu) { oVu = o; aileVue = aVue = -9; }
      if (Math.abs(BAL.aile - aileVue) > 1e-4) {   // les ailes repliées de `aile` (rad) autour de leur charnière, vers l'arrière
        aileVue = BAL.aile; const c = Math.cos(aileVue), s = Math.sin(aileVue);
        for (let j = 0; j < nAiles; j++) {
          const x = base[j * 3], z = base[j * 3 + 2], cote = z < 0 ? -1 : 1, z0 = cote * CHARNIERE, rz = z - z0;
          ecrire(fp, o + oAiles + j, x * c - cote * rz * s, base[j * 3 + 1], z0 + cote * x * s + rz * c);
        }
      }
      if (Math.abs(BAL.a - aVue) > 1e-5) {   // la balançoire à l'angle `a` autour de la traverse
        aVue = BAL.a; const c = Math.cos(aVue), s = Math.sin(aVue);
        for (let j = oBal - oAiles; j < nAiles + nBal; j++) { const x = base[j * 3], y = base[j * 3 + 1]; ecrire(fp, o + oAiles + j, x * c - y * s, P.haut + x * s + y * c, base[j * 3 + 2]); }
      }
      // les rubans : une onde de lumière part du corps vers le bout, plus vive et plus rapide quand la balançoire est lancée
      const e = elan(BAL), vit = 1.2 + 6 * e, fort = 0.55 + 0.45 * e;
      for (let j = 0; j < nAiles; j++) {
        const f = poids[j], ruban = (j / PAR_RUBAN) | 0, k = fort * (0.78 + 0.22 * Math.sin(5.5 * f - t * vit + ruban * 0.37)), q = (o + oAiles + j) * 4;
        fc[q] = teinte[j * 3] * k; fc[q + 1] = teinte[j * 3 + 1] * k; fc[q + 2] = teinte[j * 3 + 2] * k;
      }
    },
  };
}
