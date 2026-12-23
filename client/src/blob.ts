// Blocs binaires compacts embarqués dans la page (T11) : base64 → deflate brut → transformations inverses par segment.
// Format écrit par tools/blob.py (voir ce fichier pour le détail des segments). Décodage synchrone : la page se construit d'un trait.

/** Décompression deflate brute (RFC 1951), synchrone ; `size` = taille exacte du résultat. */
export function inflateRaw(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let pos = 0, bb = 0, bc = 0, op = 0;   // octet suivant, réserve de bits et leur nombre
  // Entrée abîmée (T120 : fichier tout à zéro, ou dont la fin l'est) : la lecture passait la fin sans jamais s'arrêter. Un flux
  // valide ne lit jamais plus de 3 octets après la fin (decode regarde t.max bits d'avance) : au-delà, erreur.
  const fin = src.length + 4, hors = (): never => { throw new Error('inflate : fin des données dépassée'); };
  const bits = (n: number) => { while (bc < n) { if (pos >= fin) hors(); bb |= src[pos++] << bc; bc += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v; };
  // Table de Huffman canonique en table directe : index = les maxLen bits suivants (ordre du flux), valeur = symbole << 4 | longueur
  const build = (len: Uint8Array) => { let max = 1; for (const l of len) if (l > max) max = l;
    const cnt = new Uint16Array(16), next = new Uint16Array(16), lut = new Uint32Array(1 << max);
    for (const l of len) cnt[l]++; cnt[0] = 0; for (let l = 1, c = 0; l < 16; l++) { c = (c + cnt[l - 1]) << 1; next[l] = c; }
    for (let i = 0; i < len.length; i++) { const l = len[i]; if (!l) continue;
      let c = next[l]++, r = 0; for (let k = 0; k < l; k++) { r = r << 1 | (c & 1); c >>= 1; }   // code inversé : lu bit de poids faible d'abord
      for (let j = r; j < lut.length; j += 1 << l) lut[j] = i << 4 | l; }
    return { lut, max }; };
  const decode = (t: { lut: Uint32Array; max: number }) => { while (bc < t.max) { if (pos >= fin) hors(); bb |= (src[pos++] ?? 0) << bc; bc += 8; }
    const e = t.lut[bb & ((1 << t.max) - 1)], l = e & 15; if (!l) throw new Error('inflate : code invalide'); bb >>>= l; bc -= l; return e >> 4; };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const fl = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280, 288), fixL = build(fl), fixD = build(new Uint8Array(30).fill(5));
  const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2);
    if (type === 0) { bb = bc = 0; if (pos + 4 > src.length) hors(); const n = src[pos] | src[pos + 1] << 8; pos += 4; if (pos + n > src.length || op + n > size) hors(); out.set(src.subarray(pos, pos + n), op); pos += n; op += n; continue; }
    let L = fixL, D = fixD;
    if (type === 2) {
      const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Uint8Array(19);
      for (let i = 0; i < hc; i++) cl[ORD[i]] = bits(3);
      const ct = build(cl), ln = new Uint8Array(hl + hd);
      for (let i = 0; i < hl + hd;) { const s = decode(ct);
        if (s < 16) ln[i++] = s;
        else { const [r, v] = s === 16 ? [3 + bits(2), ln[i - 1]] : s === 17 ? [3 + bits(3), 0] : [11 + bits(7), 0]; ln.fill(v, i, i + r); i += r; } }
      L = build(ln.subarray(0, hl)); D = build(ln.subarray(hl));
    } else if (type !== 1) throw new Error('inflate : bloc invalide');
    for (;;) { const s = decode(L);
      if (s < 256) out[op++] = s;
      else if (s === 256) break;
      else { const l = LB[s - 257] + bits(LE[s - 257]), ds = decode(D), d = DB[ds] + bits(DE[ds]); for (let i = 0; i < l; i++, op++) out[op] = out[op - d]; } }
  }
  if (op !== size) throw new Error('inflate : taille inattendue');
  return out;
}

/** Segment : [octet de début, nombre de valeurs, bits (8 ou 16), composantes k, delta 0/1, octet de la référence ou -1]. */
export type Seg = number[];

/** Texte base64 du bloc → tampon d'origine (même disposition que la sortie des outils). */
export function unpackBlob(b64: string, segs: Seg[], size: number): ArrayBuffer {
  const s = atob(b64), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const raw = inflateRaw(z, size), out = raw.slice();
  for (const [o, n, b, k, delta, ref] of segs) {
    const m = n / k, mask = b === 16 ? 0xffff : 0xff, hi = b === 16 ? n : 0;
    // tampons alignés (décalages multiples de 4 dans les outils) ; plateformes petit-boutistes
    const dst = b === 16 ? new Uint16Array(out.buffer, o, n) : out.subarray(o, o + n), rf = ref < 0 ? null : b === 16 ? new Uint16Array(out.buffer, ref, n) : out.subarray(ref, ref + n);
    for (let c = 0; c < k; c++) {
      let acc = 0;
      for (let i = 0, j = o + c * m, at = c; i < m; i++, j++, at += k) {
        const zz = hi ? raw[j] | raw[j + hi] << 8 : raw[j], d = (zz >>> 1) ^ -(zz & 1);
        const v = delta ? (acc = (acc + d) & mask) : d & mask;
        dst[at] = rf ? (v + rf[at]) & mask : v;
      }
    }
  }
  return out.buffer;
}
