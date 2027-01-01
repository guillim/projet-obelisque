// T1398 : numéros et noms au dos des 22 joueurs. Un seul maillage (un appel) : une pièce de tissu par dos, calquée sur la surface du
// corps au repos puis pliée par les mêmes os que lui, et un seul atlas de 1024 pixels peint à l'arrivée au match.
import * as THREE from 'three';
import { desinscrire, inscrire } from '../decor/devant';
import type { People } from '../personnages/rendu';
import { SH, soleilStade } from '../soleil';
import type { Allure } from './allures';

/** Mètres, corps au repos : largeur et hauteurs de la pièce, écart au tissu ; mailles en largeur et en hauteur. */
export const PIECE = { demi: 0.15, bas: 0.98, haut: 1.42, ecart: 0.009, nz: 6, ny: 8 } as const;
const COTE = 1024, COLS = 6, RANGS = 4, NZ = PIECE.nz + 1, NV = NZ * (PIECE.ny + 1);
const POLICE = "'Helvetica Neue', 'Arial Narrow', Arial, sans-serif";

/** Atlas blanc dont seule l'opacité porte le dessin : réduit de loin, le bord d'un chiffre ne tire pas vers le noir. */
function atlas(dos: readonly Allure[]): THREE.DataTexture {
  const c = document.createElement('canvas'), L = COTE / COLS, H = COTE / RANGS; c.width = c.height = COTE;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // `h` : hauteur des capitales en pixels ; le texte trop large est serré, jamais coupé
  const ecrire = (t: string, x: number, y: number, h: number, large: number, epais: number) => {
    g.font = `900 ${h / 0.72}px ${POLICE}`; const k = Math.min(1, large / Math.max(1, g.measureText(t).width));
    g.save(); g.translate(x, y); g.scale(k, 1); g.fillText(t, 0, 0); if (epais) { g.strokeStyle = '#fff'; g.lineWidth = epais; g.strokeText(t, 0, 0); } g.restore();
  };
  dos.forEach((a, k) => {
    const x = (k % COLS + 0.5) * L, y = Math.floor(k / COLS) * H;
    ecrire(a.dos, x, y + 0.155 * H, 0.1 * H, 0.92 * L, 0); ecrire(String(a.numero), x, y + 0.79 * H, 0.57 * H, 0.84 * L, 4);
  });
  const d = g.getImageData(0, 0, COTE, COTE).data, px = new Uint8Array(COTE * COTE * 4).fill(255);
  for (let i = 3; i < px.length; i += 4) px[i] = d[i];
  c.width = c.height = 0;
  const t = new THREE.DataTexture(px, COTE, COTE); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Pièce du corps de la personne `i` : par sommet, place au repos, 4 os et 4 poids. */
interface Patron { pos: Float32Array; nor: Float32Array; bi: Uint8Array; bw: Float32Array; os: number[] }
function patron(people: People, i: number): Patron {
  const m = people.maillage(i), P = m.pos, I = m.idx, x = new Float32Array(NV), v: Patron = { pos: new Float32Array(NV * 3), nor: new Float32Array(NV * 3), bi: new Uint8Array(NV * 4), bw: new Float32Array(NV * 4), os: [] };
  for (let q = 0; q < NV; q++) {
    const z = ((q % NZ) / PIECE.nz * 2 - 1) * PIECE.demi, y = PIECE.bas + Math.floor(q / NZ) / PIECE.ny * (PIECE.haut - PIECE.bas); let dos = 0;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ay = P[a + 1] - y, az = P[a + 2] - z, by = P[b + 1] - y, bz = P[b + 2] - z, cy = P[c + 1] - y, cz = P[c + 2] - z;
      const u = by * cz - bz * cy, w = cy * az - cz * ay, s = ay * bz - az * by, n = u + w + s;
      if (Math.abs(n) < 1e-9 || u * n < 0 || w * n < 0 || s * n < 0) continue;
      dos = Math.min(dos, (u * P[a] + w * P[b] + s * P[c]) / n);
    }
    x[q] = dos; v.pos[q * 3 + 1] = y; v.pos[q * 3 + 2] = z;
    let pres = 1e9, k = 0;
    for (let s = 0; s < P.length / 3; s++) { const e = (P[s * 3] - dos) ** 2 + (P[s * 3 + 1] - y) ** 2 + (P[s * 3 + 2] - z) ** 2; if (e < pres) { pres = e; k = s; } }
    let somme = 0; for (let o = 0; o < 4; o++) somme += m.bw[k * 4 + o];
    for (let o = 0; o < 4; o++) { const b = m.bi[k * 4 + o], p = m.bw[k * 4 + o] / somme; v.bi[q * 4 + o] = b; v.bw[q * 4 + o] = p; if (p > 0 && !v.os.includes(b)) v.os.push(b); }
  }
  // le point le plus en arrière du voisinage : la pièce passe au-dessus des plis, que les niveaux de détail ne gardent pas tous
  for (let q = 0; q < NV; q++) { const a = q % NZ; v.pos[q * 3] = Math.min(x[q], a ? x[q - 1] : 0, a < NZ - 1 ? x[q + 1] : 0, q >= NZ ? x[q - NZ] : 0, q < NV - NZ ? x[q + NZ] : 0) - PIECE.ecart; }
  const X = (q: number) => v.pos[q * 3], dz = 2 * PIECE.demi / PIECE.nz, dy = (PIECE.haut - PIECE.bas) / PIECE.ny;
  for (let q = 0; q < NV; q++) {
    const a = q % NZ, g = a ? q - 1 : q, d = a < NZ - 1 ? q + 1 : q, b = q >= NZ ? q - NZ : q, h = q < NV - NZ ? q + NZ : q;
    const sz = (X(d) - X(g)) / ((d - g) * dz), sy = (X(h) - X(b)) / ((h - b) / NZ * dy), n = Math.sqrt(1 + sz * sz + sy * sy);
    v.nor[q * 3] = -1 / n; v.nor[q * 3 + 1] = sy / n; v.nor[q * 3 + 2] = sz / n;
  }
  return v;
}

export interface Cousu { readonly maille: THREE.Mesh; /** après les poses de l'image ; aucune allocation */ poser(): void; liberer(): void }
/** Les corps `place0`… sont habillés et posés. `people.os` tient compte de la taille et de la carrure de chacun. */
export function coudre(people: People, place0: number, allures: readonly Allure[]): Cousu {
  const N = allures.length, pos = new THREE.BufferAttribute(new Float32Array(N * NV * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(N * NV * 3), 3), uv = new Float32Array(N * NV * 2), idx: number[] = [];
  const parCorps = new Map<number, Patron>(), P: Patron[] = [];
  for (let k = 0; k < N; k++) {
    const e = people.habille(place0 + k); let p = parCorps.get(e); if (!p) parCorps.set(e, p = patron(people, place0 + k)); P.push(p);
    (pos.array as Float32Array).set(p.pos, k * NV * 3); (nor.array as Float32Array).set(p.nor, k * NV * 3);
    for (let q = 0; q < NV; q++) {
      const a = q % NZ, b = Math.floor(q / NZ);
      // vu de dos, z croissant va de gauche à droite ; l'atlas a son haut en v = 0 (texture de données, non retournée)
      uv[(k * NV + q) * 2] = (k % COLS + 0.02 + 0.96 * a / PIECE.nz) / COLS; uv[(k * NV + q) * 2 + 1] = (Math.floor(k / COLS) + 0.01 + 0.98 * (1 - b / PIECE.ny)) / RANGS;
      if (a < NZ - 1 && b < PIECE.ny) { const o = k * NV + q; idx.push(o, o + 1, o + NZ, o + 1, o + NZ + 1, o + NZ); }
    }
  }
  const geo = new THREE.BufferGeometry(); pos.setUsage(THREE.DynamicDrawUsage); nor.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  // hauteur d'un joueur debout, pas celle de la pièce au repos (0,44 m) : sous DEVANT.plat elle ne serait pas inscrite et coûterait un programme
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1));
  // Même matière que les affiches du décor (tags.ts), inscrite à la même règle : elle prend leur programme, aucun n'est ajouté
  const tex = atlas(allures), mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const maille = new THREE.Mesh(geo, mat); maille.name = 'match-dos'; maille.frustumCulled = false; inscrire(maille);
  const M = new THREE.Matrix4(), R = new THREE.Vector3(), E = new Float32Array(22 * 12), S = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize(), pa = pos.array as Float32Array, na = nor.array as Float32Array;
  return {
    maille,
    poser() {
      for (let k = 0; k < N; k++) {
        const p = P[k], o = k * NV * 3; let vu = true;
        for (let b = 0; b < p.os.length && vu; b++) { vu = people.os(place0 + k, p.os[b], M, R); const e = M.elements, w = p.os[b] * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) E[w + r * 4 + c] = e[c * 4 + r]; }
        if (!vu) { pa.fill(0, o, o + NV * 3); continue; }
        // sous le toit du stade, l'encre s'assombrit avec le maillot : sa normale se détourne du soleil
        const ombre = 1 - soleilStade(M.elements[12] + M.elements[4], -M.elements[14] - M.elements[6], 1.2);
        for (let q = 0; q < NV; q++) {
          const s = q * 3, x = p.pos[s], y = p.pos[s + 1], z = p.pos[s + 2], nx = p.nor[s], ny = p.nor[s + 1], nz = p.nor[s + 2];
          for (let r = 0; r < 3; r++) {
            let a = 0, n = 0;
            for (let j = 0; j < 4; j++) { const w = p.bw[q * 4 + j]; if (w === 0) continue; const m = p.bi[q * 4 + j] * 12 + r * 4; a += w * (E[m] * x + E[m + 1] * y + E[m + 2] * z + E[m + 3]); n += w * (E[m] * nx + E[m + 1] * ny + E[m + 2] * nz); }
            pa[o + s + r] = a; na[o + s + r] = n;
          }
          if (ombre > 0) { const g = o + s, l = ombre * Math.max(0, na[g] * S.x + na[g + 1] * S.y + na[g + 2] * S.z); na[g] -= l * S.x; na[g + 1] -= l * S.y; na[g + 2] -= l * S.z; }
        }
      }
      pos.needsUpdate = true; nor.needsUpdate = true;
    },
    liberer() { maille.removeFromParent(); desinscrire(mat); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
