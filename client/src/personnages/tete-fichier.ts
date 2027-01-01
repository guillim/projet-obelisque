// Lecture des têtes sculptées (T1230, T1231) : sans rendu, pour que le chargeur du paquet (paquet.ts) ne tire pas les matériaux.
// Deux fichiers, une seule forme en mémoire : la tête du héros (version 1, un visage, livrer.py) et celles des passants (version 2, plusieurs
// visages sur la même topologie, passants.py). Le repère est celui du corps au repos (mètres, x devant, y en haut).
export type Couleur = [number, number, number];
/** Une famille de brins : `n` brins de `k` points ; `q` : rang d'apparition de chacun (0 : le premier). */
export interface Brins { n: number; k: number; q: Float32Array }
/** Ce qui ne tient pas dans les sommets d'un visage. */
export interface Visage {
  /** Nom du visage (ses cartes) et modèle du paquet qui le porte ; absents du fichier du héros. */
  nom?: string; corps?: string;
  /** x, y, |z| du centre des yeux et leur rayon ; centre du crâne pour l'éclairage des brins. */
  yeux: [number, number, number, number]; centre: Couleur;
  /** Deux coupes du nez (milieu, aile) pour son ombre : par coupe deux droites (arête, dessous) a x + b y + c, positives en dedans, puis l'écart de la coupe au milieu ; mètres. */
  nez: number[][];
  /** Gain de la peau ; teintes sombre et claire des cheveux, puis de la barbe et des sourcils ; largeur d'un cheveu et d'un poil (m) ; taille des expressions (1 : celle de la table). */
  peau: Couleur; chev: [Couleur, Couleur]; barbe: [Couleur, Couleur]; larg: [number, number]; taille: number;
  /** Part du battement de cils qui ferme cet œil (son ouverture contre celle du visage de base) ; un bit par sommet du corps : ceux de ses cheveux, qui restent (proches.ts, `garderCheveux`). */
  clin: number; garde?: Uint8Array;
  /** Passant dont les cheveux sont refaits (T1233) : colonne de ses brins dans le fichier ; −1 : ses cheveux sont encore ceux du corps, et `garde` les marque. */
  coupe?: number;
}
/** Largeur des deux textures de données. */
export const LARGE_FORME = 1024;
export interface Tetes3D {
  /** Sommets d'un visage, et ce que tous partagent : pièce (0 peau, 1 bouche, 2 yeux, 3 coque), place dans la carte, triangles des trois niveaux. */
  n: number; part: Uint8Array; uv: Uint16Array; idx: Uint16Array[];
  /** Quatre entiers de 32 bits par sommet, un visage après l'autre : position (3 × 16 bits, `p0` + v × `ps`), normale (octaèdre, 2 × 8), ombre propre
   *  (direction et seuil d'une courbe en S, en douzièmes : `cache_soleil` de livrer.py, 4 × 8), part de ciel, poids de la tête et du cou, minceur (4 × 8). */
  forme: Uint32Array; p0: number[]; ps: number[];
  /** Points de brins d'un visage (version 2 : ses cheveux s'ils sont refaits, et ses cils), et quatre entiers de 32 bits par point : position (3 × 16 bits, 2 m), place le long du brin (douzièmes, 4 bits),
   *  part de ciel (4), aléa (8), fibre (3 × 8), famille (0 cheveux, 1 barbe, 2 sourcils, 3 cils, 4 rien : la place d'un brin que ce visage n'a pas), rang d'apparition (16), ligne d'expression (16 ; 65535 : aucune). */
  points: number; brin: Uint32Array; brins: Brins[];
  /** Expressions (clin, sourire, surprise, peur, colère, douleur, tristesse), pour les `bouge` premiers sommets puis les cils : `morphe` 7 × 3 entiers par ligne (× `ech` = m), `morphn` 7 normales sur 3 × 5 bits. */
  bouge: number; lignes: number; ech: number; morphe: Int16Array; morphn: Uint16Array;
  atlas: { iris: number[]; blanc: number[] };
  visages: Visage[];
}
interface Entete extends Omit<Visage, 'taille' | 'clin' | 'garde'> { v: number; p0: number[]; ps: number[]; bouge: number; ech: number; pts: number[]; atlas: Tetes3D['atlas']; visages?: (Omit<Visage, 'garde'> & { garde: string })[]; t: [string, string, number, number, number][] }
/** Points par mètre des brins du fichier : 6000 (livrer.py, QB) au premier format, 32767 pour 2 m au second. */
const QB = 6000, Q2 = 32767 / 2;
export function lireTete(buf: ArrayBuffer): Tetes3D {
  const nj = new DataView(buf).getUint32(0, true), e = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))) as Entete;
  if (e.v !== 1 && e.v !== 2) throw new Error('tête : version inattendue');
  let o = 4 + nj; const T = new Map<string, Int32Array>(), b = new Uint8Array(buf);
  for (const [nom, type, n, c, delta] of e.t) {
    const l = n * c, w = +type[1], a = new Int32Array(l), signe = type[0] === 'i' ? 8 * (4 - w) : 0; if (o + l * w > b.length) throw new Error('tête : fichier tronqué');
    for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { let v = 0; for (let h = 0; h < w; h++) v |= b[o + h * l + k * n + i] << (8 * h); a[i * c + k] = signe ? v << signe >> signe : v; }
    if (delta) for (let i = c; i < l; i++) a[i] += a[i - c];
    T.set(nom, a); o += l * w;
  }
  if (o !== b.length) throw new Error('tête : fichier tronqué');
  const lu = (nom: string): Int32Array => { const a = T.get(nom); if (!a) throw new Error('tête : tableau absent ' + nom); return a; };
  const part = Uint8Array.from(lu('part')), n = part.length, visages: Visage[] = e.visages?.map(v => ({ ...v, garde: Uint8Array.from(atob(v.garde), c => c.charCodeAt(0)) })) ?? [{ yeux: e.yeux, centre: e.centre, nez: e.nez, peau: e.peau, chev: e.chev, barbe: e.barbe, larg: e.larg, taille: 1, clin: 1 }], F = visages.length;
  const idx = [0, 1, 2].map(k => { const a = lu('i' + k); if (a.some(v => v < 0 || v >= n)) throw new Error('tête : indice'); return Uint16Array.from(a); });
  // ---- sommets
  const forme = new Uint32Array(Math.ceil(n * F / LARGE_FORME) * LARGE_FORME * 4), f16 = new Uint16Array(forme.buffer), f8 = new Int8Array(forme.buffer), pos = lu('pos'), dpos = F > 1 ? lu('dpos') : null, nor = lu('nor'), om = lu('ombre'), aux = lu('aux');
  if (nor.length !== n * F * (F > 1 ? 2 : 3)) throw new Error('tête : visages');
  for (let v = 0; v < F; v++) for (let i = 0; i < n; i++) {
    const s = v * n + i, r = i * F + v;
    for (let x = 0; x < 3; x++) f16[s * 8 + x] = pos[i * 3 + x] + (dpos ? dpos[r * 3 + x] : 0);
    if (F > 1) { f8[s * 16 + 6] = nor[r * 2]; f8[s * 16 + 7] = nor[r * 2 + 1]; } else octaedre(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], f8, s * 16 + 6);
    for (let x = 0; x < 4; x++) { f8[s * 16 + 8 + x] = om[r * 4 + x]; f8[s * 16 + 12 + x] = aux[r * 4 + x]; }
  }
  // ---- brins
  const morphe = Int16Array.from(lu('morphe')), lignes = morphe.length / 21, brins: Brins[] = []; let points = 0;
  for (const [j, f] of ['c', 'b'].entries()) { const q = Float32Array.from(lu(f + 'q'), v => v / 65535); brins.push({ n: q.length, k: e.pts[j], q }); points += q.length * e.pts[j]; }
  const brin = new Uint32Array(Math.ceil(points * F / LARGE_FORME) * LARGE_FORME * 4), b16 = new Uint16Array(brin.buffer), b8 = new Int8Array(brin.buffer), G = F > 1 ? null : lu('bg'), M = lu('bm');
  // position, part de ciel et aléa d'un point, selon le format
  const P = new Int32Array(points * F * 3), O = new Uint8Array(points * F), A = new Uint8Array(points * F);
  // famille des brins de chaque chevelure refaite : 0, 1 pour ses cheveux fins, 2 pour une barbe et des cheveux gris (h4)
  const Fr = visages.filter(v => v.coupe! >= 0).length, fin = F > 1 ? lu('cg') : [];
  // une famille rangée en racines et écarts seconds : `c`, colonne du visage parmi les `C` du tableau ; `o` : son premier point
  const derouler = (j: number, c: number, C: number, o: number): void => { const f = 'cb'[j], r = lu(f + 'r'), d = lu(f + 'e'), oc = lu(f + 'o'), al = lu(f + 'a'), { n: nb, k } = brins[j], w = (k - 1) * 3; if (r.length !== nb * C * 3) throw new Error('tête : brins');
    for (let i = 0, p = o; i < nb; i++, p += k) for (let y = 0; y < 3; y++) { let a = r[(i * C + c) * 3 + y], v = 0; for (let s = 0; s < k; s++) { if (s) { v += d[(i * C + c) * w + (s - 1) * 3 + y]; a += v; } P[(p + s) * 3 + y] = Math.round(a / QB * Q2); O[p + s] = oc[(i * C + c) * k + s]; A[p + s] = al[i]; } } };
  if (F > 1) { const x = lu('bx'), al = lu('ba'), { k } = brins[1], o = brins[0].n * brins[0].k;
    for (let v = 0; v < F; v++) { if (visages[v].coupe! >= 0) derouler(0, visages[v].coupe!, Fr, v * points);
      for (let p = 0; p < points - o; p++) { const d = v * points + o + p; for (let y = 0; y < 3; y++) P[d * 3 + y] = x[(p * F + v) * 3 + y]; A[d] = al[Math.floor(p / k)]; O[d] = 15; } } }
  else { derouler(0, 0, 1, 0); derouler(1, 0, 1, brins[0].n * brins[0].k); }
  const a = [0, 0, 0];
  for (let v = 0; v < F; v++) for (let j = 0, p = 0; j < 2; j++) { const { n: nb, k, q } = brins[j];
    for (let i = 0; i < nb; i++) { const g = j ? G ? G[i] : 3 : F === 1 ? 0 : visages[v].coupe! < 0 ? 4 : fin[i * Fr + visages[v].coupe!];
      for (let s = 0; s < k; s++, p++) {
        const d = v * points + p, m0 = (d - (s ? 1 : 0)) * 3, m1 = (d + (s < k - 1 ? 1 : 0)) * 3; let l = 0; for (let y = 0; y < 3; y++) { a[y] = P[m1 + y] - P[m0 + y]; l += a[y] * a[y]; } l = 127 / (Math.sqrt(l) || 1);
        for (let y = 0; y < 3; y++) { b16[d * 8 + y] = P[d * 3 + y]; b8[d * 16 + 8 + y] = Math.round(a[y] * l); }
        const m = !j ? 65535 : !G ? M[i * k + s] : M[i] + (g === 3 ? s : 0); if (m !== 65535 && (m >= lignes || (g === 3) !== (m >= e.bouge))) throw new Error('tête : expression');
        b8[d * 16 + 6] = Math.round(s / (k - 1) * 12) | O[d] << 4; b8[d * 16 + 7] = A[d]; b8[d * 16 + 11] = g; b16[d * 8 + 6] = Math.round(q[i] * 65535); b16[d * 8 + 7] = m;
      } } }
  return { n, part, uv: Uint16Array.from(lu('uv')), idx, forme, p0: e.p0, ps: e.ps, points, brin, brins, bouge: e.bouge, lignes, ech: e.ech, morphe, morphn: Uint16Array.from(lu('morphn')), atlas: e.atlas, visages };
}
/** Une normale (entiers signés de 8 bits) rangée sur l'octaèdre, deux octets. */
function octaedre(x: number, y: number, z: number, o: Int8Array, k: number): void {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z < 0) { const c = a; a = (1 - Math.abs(b)) * (c < 0 ? -1 : 1); b = (1 - Math.abs(c)) * (b < 0 ? -1 : 1); }
  o[k] = Math.round(a * 127); o[k + 1] = Math.round(b * 127);
}
