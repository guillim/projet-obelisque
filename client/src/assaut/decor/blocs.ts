// Décor de l'Assaut (T1433) : les blocs affichés. Les poses du paquet sont écrites une fois pour toutes dans un tampon par bloc ;
// à chaque image, on ne garde que les blocs visibles depuis la case de la caméra (liste cuite) et dans son champ.
import * as THREE from 'three';
import type { Paquet } from './lecture';
import { souffler } from './textures';

/** `fins` : nombre d'indices dessinés pour chaque rang : gros œuvre, puis voûtes et dos d'arcs, puis petits objets et chants ; `rang` : celui d'à présent. */
export interface Bloc { nom: string; mesh: THREE.Mesh; boite: THREE.Box3; bit: number; fins: [number, number, number]; rang: number }
/** Distance (m) où un bloc perd ses petits objets, et marge pour ne pas hésiter. */
export const LOIN = 28, MARGE = 3, TRAVERS = 45;
/** Rang à dessiner : tout de près ; plus loin les voûtes jusqu'à `portee`, pour qui est sous la galerie et les voit d'enfilade ; au-delà le gros œuvre. */
export const rangDe = (d: number, portee: number, avant: number): number => d < (avant === 2 ? LOIN : LOIN - MARGE) ? 2 : d < (avant === 1 ? portee : portee - MARGE) ? 1 : 0;
/** Portée des voûtes (m) depuis les galeries de la cour, repère du jeu : 0 dehors ; sans fin dans les longues, d'enfilade ; `TRAVERS` dans les courtes, l'autre bout de la cour n'y montre pas ses voûtes. 60 cm de marge. */
export const porteeVoutes = (x: number, y: number, avant: number): number => {
  const e = (v: number) => avant >= v ? 0.3 : -0.3, a = Math.abs(x), b = Math.abs(y); if (b > 41) return 0;
  return a > 26.4 - e(Infinity) ? Infinity : b > 36.4 - e(TRAVERS) ? TRAVERS : 0;
};
const att = (A: Float32Array | Int8Array | Uint8Array | Uint16Array, n: number, norme = false) => new THREE.BufferAttribute(A, n, norme);
export async function monter(P: Paquet, mur: THREE.Material, pochoir: THREE.Material): Promise<Bloc[]> {
  const nb = P.t.blocs.length, V = new Uint32Array(nb), I = new Uint32Array(nb), [lg, hg] = P.t.carte;
  const par = [0, 1, 2].map(() => new Uint32Array(nb));
  for (let p = 0; p < P.t.poses; p++) { const m = P.modeles[P.de[2 * p]], q = P.de[2 * p + 1], b = q & 255; V[b] += m.nv; I[b] += m.ni; par[q >> 8][b] += m.ni; }
  // 36 octets par sommet : position, normale, tangente, matière, place dans la carte de lumière, (matière, vent, clarté)
  const F = Array.from(V, n => ({ p: new Float32Array(3 * n), n: new Int8Array(4 * n), t: new Int8Array(4 * n), uv: new Float32Array(2 * n), c: new Uint16Array(2 * n), m: new Uint8Array(4 * n), i: n < 65536 ? new Uint16Array(0) : new Uint32Array(0) }));
  F.forEach((f, b) => { f.i = V[b] < 65536 ? new Uint16Array(I[b]) : new Uint32Array(I[b]); });
  const v0 = new Uint32Array(nb), i0 = new Uint32Array(nb), i1 = par[0].slice(), i2 = par[1].map((n, b) => n + par[0][b]), suite = [i0, i1, i2];
  let r = 0;
  for (let p = 0; p < P.t.poses; p++) {
    const M = P.modeles[P.de[2 * p]], fin = suite[P.de[2 * p + 1] >> 8], b = P.de[2 * p + 1] & 255, q = 8 * p, [x0, y0, z0, cap, ex, ey, ez, clair] = P.poses.subarray(q, q + 8), c = Math.cos(cap), s = Math.sin(cap), f = F[b]; let nc = 0;
    for (let v = 0; v < M.nv; v++) {
      const k = v0[b] + v, x = M.p[3 * v] * ex, y = M.p[3 * v + 1] * ey, h = M.ch[v]; if (h >= nc) nc = h + 1;
      f.p[3 * k] = x0 + x * c - y * s; f.p[3 * k + 1] = z0 + M.p[3 * v + 2] * ez; f.p[3 * k + 2] = -(y0 + x * s + y * c);
      const a = M.n[3 * v] / ex, d = M.n[3 * v + 1] / ey, e = M.n[3 * v + 2] / ez, l = 127 / (Math.hypot(a, d, e) || 1);
      f.n[4 * k] = (a * c - d * s) * l; f.n[4 * k + 1] = e * l; f.n[4 * k + 2] = -(a * s + d * c) * l;
      const ta = M.t[4 * v], tb = M.t[4 * v + 1]; f.t[4 * k] = ta * c - tb * s; f.t[4 * k + 1] = M.t[4 * v + 2]; f.t[4 * k + 2] = -(ta * s + tb * c); f.t[4 * k + 3] = M.t[4 * v + 3];
      f.uv[2 * k] = M.uv[2 * v]; f.uv[2 * k + 1] = M.uv[2 * v + 1];
      const g = 4 * (r + h); f.c[2 * k] = (P.rects[g] + 0.5 + M.cu[2 * v] / 65535 * P.rects[g + 2]) / lg * 65535; f.c[2 * k + 1] = (P.rects[g + 1] + 0.5 + M.cu[2 * v + 1] / 65535 * P.rects[g + 3]) / hg * 65535;
      f.m[4 * k] = M.m[v]; f.m[4 * k + 1] = M.w[v]; f.m[4 * k + 2] = Math.min(255, clair * 128);
    }
    const a = v0[b]; for (let k = 0; k < M.ni; k++) f.i[fin[b] + k] = M.i[k] + a;
    v0[b] += M.nv; fin[b] += M.ni; r += nc; if (p % 160 === 159) await souffler();
  }
  return P.t.blocs.map((nom, b) => {
    const g = new THREE.BufferGeometry(), f = F[b];
    g.setAttribute('position', att(f.p, 3)); g.setAttribute('normal', att(f.n, 4, true)); g.setAttribute('aTan', att(f.t, 4, true)); g.setAttribute('uv', att(f.uv, 2)); g.setAttribute('aCarte', att(f.c, 2, true)); g.setAttribute('aMat', att(f.m, 4));
    g.setIndex(new THREE.BufferAttribute(f.i, 1));
    const boite = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    g.boundingBox = boite; g.boundingSphere = boite.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, b === nb - 1 ? pochoir : mur); mesh.name = `assaut-${nom}`; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = b === nb - 1 ? 2 : 0; mesh.userData.bloc = nom;
    return { nom, mesh, boite, bit: b, fins: [par[0][b], par[0][b] + par[1][b], I[b]], rang: 2 };
  });
}
