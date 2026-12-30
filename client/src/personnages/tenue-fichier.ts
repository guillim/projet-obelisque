// Lecture du fichier de tenue des joueurs (T1161) : sans rendu, pour que le chargeur du paquet (paquet.ts) ne tire pas les matériaux.
/** Jeux de plis d'un sommet : une pose simulée chacun. */
export const JEUX = 6;
export interface Tenue3D { n: number; base: Float32Array; idx: Uint16Array; plis: Float32Array; bi: Float32Array; bw: Float32Array; bas: Uint8Array; exemples: number[][] }
/** Lit le fichier livré (tools/humans/tenue/livrer.py), déjà décompressé. `plis` : par sommet et par jeu, écart à la base, part de ciel vue, normale. */
export function lireTenue(buf: ArrayBuffer): Tenue3D {
  const d = new DataView(buf), nj = d.getUint32(0, true), t = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))) as { sommets: number; indices: number; jeux: number; p0: number[]; ps: number[]; ds: number[]; exemples: number[][] };
  const n = t.sommets; if (t.jeux !== JEUX || !(n > 0 && n <= 65535) || t.exemples.length !== 7) throw new Error('tenue : fichier inattendu');
  let o = 4 + nj; const prendre = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, l: number, taille: number): T => { const a = new C(buf.slice(o, o + l * taille), 0, l); o += l * taille; return a; };
  const qp = prendre(Uint16Array, n * 3, 2), di = prendre(Int16Array, t.indices, 2), qd = prendre(Int8Array, n * 3 * (JEUX - 1), 1), qn = prendre(Int8Array, n * 3 * JEUX, 1), qa = prendre(Uint8Array, n * JEUX, 1), qi = prendre(Uint8Array, n * 4, 1), qw = prendre(Uint8Array, n * 4, 1), bas = prendre(Uint8Array, n, 1);
  if (o !== buf.byteLength) throw new Error('tenue : fichier tronqué');
  const base = new Float32Array(n * 3), idx = new Uint16Array(t.indices), plis = new Float32Array(n * JEUX * 8), bi = new Float32Array(n * 4), bw = new Float32Array(n * 4);
  for (let i = 0, s = 0; i < t.indices; i++) { s += di[i]; if (s < 0 || s >= n) throw new Error('tenue : indice'); idx[i] = s; }
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) base[i * 3 + c] = t.p0[c] + qp[c * n + i] * t.ps[c];
    for (let k = 0; k < JEUX; k++) { const q = (i * JEUX + k) * 8;
      for (let c = 0; c < 3; c++) { plis[q + c] = k ? qd[((k - 1) * 3 + c) * n + i] * t.ds[k - 1] : 0; plis[q + 4 + c] = qn[(k * 3 + c) * n + i] / 127; }
      plis[q + 3] = qa[k * n + i] / 255; }
    for (let c = 0; c < 4; c++) { bi[i * 4 + c] = qi[c * n + i]; bw[i * 4 + c] = qw[c * n + i] / 255; }
  }
  return { n, base, idx, plis, bi, bw, bas, exemples: t.exemples };
}
