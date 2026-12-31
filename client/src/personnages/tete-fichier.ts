// Lecture du fichier d'une tête sculptée (T1230) : sans rendu, pour que le chargeur du paquet (paquet.ts) ne tire pas les matériaux.
// Écrit par tools/humans/tete/livrer.py ; le repère est celui du corps au repos (mètres, x devant, y en haut).
export type Couleur = [number, number, number];
/** Une famille de brins : `n` brins de `k` points ; `p` : points (m), `occ` : part de ciel, `alea`, `q` : rang d'apparition (0 : le premier),
 *  `g` : 0 cheveux, 1 barbe, 2 sourcils, 3 cils ; `m` : ligne de la table des expressions que suit le brin (−1 : aucune). */
export interface Brins { n: number; k: number; p: Float32Array; occ: Float32Array; alea: Float32Array; q: Float32Array; g: Uint8Array; m: Int32Array }
export interface Tete3D {
  n: number; pos: Float32Array; nor: Int8Array; part: Uint8Array; uv: Uint16Array; aux: Uint8Array;
  /** Ombre propre : direction (xyz) et seuil (w) d'une courbe en S, en douzièmes ; voir `cache_soleil` de livrer.py. */
  ombre: Int8Array;
  /** Triangles des trois niveaux, sur les mêmes sommets. */
  idx: Uint16Array[];
  /** Expressions (clin, sourire, surprise, peur, colère) : `morphe` 5 × 3 entiers par ligne (× `ech` = m), `morphn` 5 normales sur 3 × 5 bits. */
  lignes: number; ech: number; morphe: Int16Array; morphn: Uint16Array;
  /** x, y, |z| du centre des yeux et leur rayon ; centre du crâne pour l'éclairage des brins. */
  yeux: [number, number, number, number]; centre: Couleur;
  /** Deux coupes du nez (milieu, aile) pour son ombre : par coupe deux droites (arête, dessous) a x + b y + c, positives en dedans, puis l'écart de la coupe au milieu ; mètres. */
  nez: number[][];
  brins: Brins[];
  atlas: { coque: number[]; iris: number[]; blanc: number[] };
  peau: Couleur; chev: [Couleur, Couleur]; barbe: [Couleur, Couleur]; larg: [number, number];
}
interface Entete { v: number; p0: number[]; ps: number[]; bouge: number; ech: number; yeux: number[]; nez: number[][]; centre: number[]; pts: number[]; atlas: Tete3D['atlas']; peau: Couleur; chev: [Couleur, Couleur]; barbe: [Couleur, Couleur]; larg: [number, number]; t: [string, string, number, number, number][] }
/** Points par unité des brins (livrer.py : QB). */
const QB = 6000;
export function lireTete(buf: ArrayBuffer): Tete3D {
  const nj = new DataView(buf).getUint32(0, true), e = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))) as Entete;
  if (e.v !== 1) throw new Error('tête : version inattendue');
  let o = 4 + nj; const T = new Map<string, Int32Array>(), b = new Uint8Array(buf);
  for (const [nom, type, n, c, delta] of e.t) {
    const l = n * c, w = +type[1], a = new Int32Array(l), signe = type[0] === 'i' ? 8 * (4 - w) : 0; if (o + l * w > b.length) throw new Error('tête : fichier tronqué');
    for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { let v = 0; for (let h = 0; h < w; h++) v |= b[o + h * l + k * n + i] << (8 * h); a[i * c + k] = signe ? v << signe >> signe : v; }
    if (delta) for (let i = c; i < l; i++) a[i] += a[i - c];
    T.set(nom, a); o += l * w;
  }
  if (o !== b.length) throw new Error('tête : fichier tronqué');
  const lu = (nom: string): Int32Array => { const a = T.get(nom); if (!a) throw new Error('tête : tableau absent ' + nom); return a; };
  const part = Uint8Array.from(lu('part')), n = part.length, qp = lu('pos'), pos = Float32Array.from(qp, (v, i) => e.p0[i % 3] + v * e.ps[i % 3]);
  const idx = [0, 1, 2].map(k => { const a = lu('i' + k); if (a.some(v => v < 0 || v >= n)) throw new Error('tête : indice'); return Uint16Array.from(a); });
  const cils = e.bouge, brins = ['c', 'b'].map((f, j): Brins => {
    const r = lu(f + 'r'), d = lu(f + 'e'), oc = lu(f + 'o'), k = e.pts[j], nb = r.length / 3, p = new Float32Array(nb * k * 3), g = j ? Uint8Array.from(lu('bg')) : new Uint8Array(nb);
    for (let i = 0; i < nb; i++) for (let x = 0; x < 3; x++) { let a = r[i * 3 + x], v = 0; p[i * k * 3 + x] = a / QB; for (let s = 1; s < k; s++) { v += d[(i * (k - 1) + s - 1) * 3 + x]; a += v; p[(i * k + s) * 3 + x] = a / QB; } }
    return { n: nb, k, p, g, occ: Float32Array.from(oc, v => v / 15), alea: Float32Array.from(lu(f + 'a'), v => v / 255), q: Float32Array.from(lu(f + 'q'), v => v / 65535), m: j ? lu('bm') : new Int32Array(nb).fill(-1) };
  });
  const morphe = Int16Array.from(lu('morphe')), lignes = morphe.length / 15; if (brins[1].m.some((m, i) => m < 0 || m >= lignes || (brins[1].g[i] === 3) !== (m >= cils))) throw new Error('tête : expression');
  return { n, pos, nor: Int8Array.from(lu('nor')), part, uv: Uint16Array.from(lu('uv')), aux: Uint8Array.from(lu('aux')), ombre: Int8Array.from(lu('ombre')), idx, lignes, ech: e.ech, morphe, morphn: Uint16Array.from(lu('morphn')),
    yeux: e.yeux as Tete3D['yeux'], nez: e.nez, centre: e.centre as Couleur, brins, atlas: e.atlas, peau: e.peau, chev: e.chev, barbe: e.barbe, larg: e.larg };
}
