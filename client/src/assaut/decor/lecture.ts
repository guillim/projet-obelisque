// Décor de l'Assaut (T1433) : lecture du paquet écrit par tools/assaut/paquet.mjs (géométrie, poses, cartes de lumière, textures).
import { deBase64, decompresser } from '../../zones/paquet';

/** Nom du paquet : il suit `VERSION` de tools/assaut/faire.mjs ; deploy/publication.mjs le relit ici. */
export const PAQUET = 'zones/assaut-decor-v2.txt';
type V3 = [number, number, number];
export interface Entete {
  v: number; carte: [number, number]; blocs: string[]; cases: [number, number, number, number, number]; grille: [number, number, number, number];
  lumiere: { soleil: V3; eclat: V3; zenith: V3; horizon: V3; lueur: V3; maxg: number };
  /** Teinte sRGB (3), couche, brillance, relief, genre, couche et pas du grain de près. */
  matieres: number[][];
  /** Sommets, indices, origine (3), pas. */
  modeles: [number, number, number, number, number, number][];
  poses: number; sections: Record<string, [number, number]>;
}
export interface Modele { nv: number; ni: number; p: Float32Array; n: Int8Array; t: Int8Array; uv: Float32Array; cu: Uint16Array; ch: Uint16Array; m: Uint8Array; w: Uint8Array; i: Uint16Array }
export interface Paquet { t: Entete; modeles: Modele[]; poses: Float32Array; de: Uint16Array; rects: Uint16Array; vis: Uint32Array; soleil: Uint8Array; image(nom: string): Promise<ImageBitmap> }

/** Inverse de `seize` : écarts de 16 bits, octets bas puis hauts, rang par rang. */
export function seize(o: Uint8Array, rang: number): Uint16Array {
  const n = o.length >> 1, q = n / rang, A = new Uint16Array(n);
  for (let k = 0; k < rang; k++) { let p = 0; for (let i = 0, a = k * q; i < q; i++, a++) { p = (p + o[a] + (o[n + a] << 8)) & 65535; A[i * rang + k] = p; } }
  return A;
}
export function huit(o: Uint8Array, rang: number): Uint8Array {
  const n = o.length, q = n / rang, A = new Uint8Array(n);
  for (let k = 0; k < rang; k++) { let p = 0; for (let i = 0, a = k * q; i < q; i++, a++) { p = (p + o[a]) & 255; A[i * rang + k] = p; } }
  return A;
}
/** Tangentes d'un modèle, tirées de ses coordonnées de matière ; le quatrième octet porte le sens de la bitangente. */
function tangentes(M: Omit<Modele, 't'>): Int8Array {
  const { p, uv, i, n, nv } = M, a = new Float32Array(6 * nv), t = new Int8Array(4 * nv);
  for (let k = 0; k < i.length; k += 3) {
    const A = i[k], B = i[k + 1], C = i[k + 2], u1 = uv[2 * B] - uv[2 * A], v1 = uv[2 * B + 1] - uv[2 * A + 1], u2 = uv[2 * C] - uv[2 * A], v2 = uv[2 * C + 1] - uv[2 * A + 1], d = u1 * v2 - u2 * v1;
    if (Math.abs(d) < 1e-9) continue;
    const r = Math.sign(d);
    for (let q = 0; q < 3; q++) {
      const e1 = p[3 * B + q] - p[3 * A + q], e2 = p[3 * C + q] - p[3 * A + q], T = (e1 * v2 - e2 * v1) * r, W = (e2 * u1 - e1 * u2) * r;
      for (const S of [A, B, C]) { a[6 * S + q] += T; a[6 * S + 3 + q] += W; }
    }
  }
  for (let v = 0; v < nv; v++) {
    const nx = n[3 * v] / 127, ny = n[3 * v + 1] / 127, nz = n[3 * v + 2] / 127; let x = a[6 * v], y = a[6 * v + 1], z = a[6 * v + 2];
    const d = x * nx + y * ny + z * nz; x -= nx * d; y -= ny * d; z -= nz * d; let l = Math.hypot(x, y, z);
    if (l < 1e-9) { x = Math.abs(nz) < 0.9 ? -ny : 1; y = Math.abs(nz) < 0.9 ? nx : 0; z = 0; l = Math.hypot(x, y) || 1; }
    x /= l; y /= l; z /= l;
    const s = (ny * z - nz * y) * a[6 * v + 3] + (nz * x - nx * z) * a[6 * v + 4] + (nx * y - ny * x) * a[6 * v + 5];
    t[4 * v] = x * 127; t[4 * v + 1] = y * 127; t[4 * v + 2] = z * 127; t[4 * v + 3] = s < 0 ? -127 : 127;
  }
  return t;
}
/** Ouvre le fichier déplié. */
export function ouvrir(brut: Uint8Array): Paquet {
  const n = new DataView(brut.buffer, brut.byteOffset, 4).getUint32(0, true), t = JSON.parse(new TextDecoder().decode(brut.subarray(4, 4 + n))) as Entete, o = 4 + n;
  const sec = (k: string) => { const s = t.sections[k]; if (!s) throw new Error(`décor de l'Assaut : section ${k} absente`); return brut.subarray(o + s[0], o + s[0] + s[1]); };
  const P = seize(sec('p'), 3), N = huit(sec('n'), 3), U = seize(sec('uv'), 2), cu = seize(sec('cu'), 2), ch = seize(sec('ch'), 1), m = huit(sec('m'), 1), w = sec('w'), I = seize(sec('i'), 1);
  let v = 0, i = 0;
  const modeles = t.modeles.map(([nv, ni, x, y, z, e]) => {
    const p = new Float32Array(3 * nv), uv = new Float32Array(2 * nv), a = [x, y, z];
    for (let k = 0; k < 3 * nv; k++) p[k] = P[3 * v + k] * e + a[k % 3];
    for (let k = 0; k < 2 * nv; k++) uv[k] = U[2 * v + k] / 1024;
    const M = { nv, ni, p, uv, n: new Int8Array(N.buffer, 3 * v, 3 * nv), cu: cu.subarray(2 * v, 2 * (v + nv)), ch: ch.subarray(v, v + nv), m: m.subarray(v, v + nv), w: w.subarray(v, v + nv), i: I.subarray(i, i + ni) };
    v += nv; i += ni; return { ...M, t: tangentes(M) };
  });
  const copie = (k: string) => sec(k).slice().buffer;
  return {
    t, modeles, poses: new Float32Array(copie('poses')), de: seize(sec('de'), 2), rects: seize(sec('rects'), 4), vis: new Uint32Array(copie('vis')), soleil: sec('gs').slice(),
    image: nom => createImageBitmap(new Blob([sec(nom) as BlobPart], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
  };
}
/** Télécharge et ouvre. Échoue avec un message clair : sans paquet, pas de partie. */
export async function charger(): Promise<Paquet> {
  const r = await fetch(PAQUET); if (!r.ok) throw new Error(`décor de l'Assaut : ${PAQUET} introuvable (${r.status})`);
  return ouvrir(await decompresser(deBase64(await r.text())));
}
