// Troisième niveau de détail des promeneurs (T33d) : au-delà de FAR_DIST (client/src/people.ts), le niveau lointain de
// humans-data.ts est re-simplifié sur les mêmes sommets (aucune donnée de sommet en plus, seulement des listes de triangles).
// Usage : node loin.mjs [triangles du corps] [part gardée des pièces] → client/src/far-data.ts
// (pas de bake ni de clone MPFB2 : tout part du fichier engagé ; à relancer après pack.py, comme foule.mjs)
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
import zlib from 'zlib';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const BODY = +(process.argv[2] ?? 1100), EXTRA = +(process.argv[3] ?? 0.3);
const src = fs.readFileSync(new URL('../../client/src/humans-data.ts', import.meta.url), 'utf8');
const META = JSON.parse(src.match(/export const META = (\{.*?\});\n/s)[1]);
// bloc compact (T11, tools/blob.py) : deflate brut puis, par segment, zigzag, delta et référence (même décodage que client/src/blob.ts)
function unpackBlob(b64, segs, size) {
  const raw = new Uint8Array(zlib.inflateRawSync(Buffer.from(b64, 'base64'))), out = raw.slice();
  if (raw.length !== size) throw new Error('bloc : taille inattendue');
  for (const [o, n, b, k, delta, ref] of segs) {
    const m = n / k, mask = b === 16 ? 0xffff : 0xff, hi = b === 16 ? n : 0;
    const dst = b === 16 ? new Uint16Array(out.buffer, o, n) : out.subarray(o, o + n), rf = ref < 0 ? null : b === 16 ? new Uint16Array(out.buffer, ref, n) : out.subarray(ref, ref + n);
    for (let c = 0; c < k; c++) { let acc = 0;
      for (let i = 0, j = o + c * m, at = c; i < m; i++, j++, at += k) {
        const zz = hi ? raw[j] | raw[j + hi] << 8 : raw[j], d = (zz >>> 1) ^ -(zz & 1), v = delta ? (acc = (acc + d) & mask) : d & mask;
        dst[at] = rf ? (v + rf[at]) & mask : v; } }
  }
  return Buffer.from(out.buffer);
}
const BIN = unpackBlob(src.match(/export const BIN = '([^']*)'/)[1], META.blob.segs, META.blob.size);
const view = (C, [o, l]) => new C(BIN.buffer.slice(BIN.byteOffset + o, BIN.byteOffset + o + l * C.BYTES_PER_ELEMENT));
const { nC, nS } = META, ds = view(Uint16Array, META.ds);
function positions(pf) {
  const pm = META.profiles[pf], nV = nC + pm.nE, pq = view(Int16Array, pm.pos), pos = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    if (i >= nS && i < nC) continue;
    const si = i < nS ? i : i - (nC - nS);
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = pq[si * 3 + k] / 32767 * 1.25 + (k === 1 ? 1 : 0);
  }
  for (let i = nS; i < nC; i++) pos.copyWithin(i * 3, ds[i - nS] * 3, ds[i - nS] * 3 + 3);
  return pos;
}
const NP = META.profiles.length, P = META.profiles.map((_, pf) => positions(pf)), lo = Uint32Array.from(view(Uint16Array, META.lo));
// Corps : une seule liste pour les dix profils (topologie commune), simplifiée sur leurs positions moyennes ; les coordonnées de
// texture (corps et visage) comptent comme attributs, sinon la peinture s'étire en fentes sombres. Les bords ne sont pas bloqués
// et les coutures restent : à cette taille la simplification n'a pas besoin de les traverser.
const mean = new Float32Array(nC * 3); for (const p of P) for (let k = 0; k < nC * 3; k++) mean[k] += p[k] / NP;
const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), att = new Float32Array(nC * 4);
for (let i = 0; i < nC; i++) { att[i * 4] = uv[i * 2] / 65535; att[i * 4 + 1] = uv[i * 2 + 1] / 65535; att[i * 4 + 2] = uv2[i * 2] / 65535; att[i * 4 + 3] = uv2[i * 2 + 1] / 65535; }
// (essayé et écarté : verrouiller la bande de mélange visage/corps ou peser plus lourd le visage ; à nombre de triangles égal le
// corps y perd et l'écart d'image au changement de niveau passe de 1,4 à 2,4 % des pixels du cadre de test/cast.mjs)
const [body, err] = MeshoptSimplifier.simplifyWithAttributes(lo, mean, 3, att, 4, [1, 1, 0.5, 0.5], null, BODY * 3, 0.2, []);
// Pièces de chaque profil (cheveux, lunettes, chaussures…) : globes des yeux retirés (sous le pixel à cette distance, la peinture
// du visage suffit), le reste réduit sans souci de topologie.
const parts = [Uint16Array.from(body)], counts = [];
META.profiles.forEach((pm, pf) => {
  const e = view(Uint16Array, pm.eidxLo), keep = [];
  for (let j = 0; j < e.length; j += 3) if (![e[j], e[j + 1], e[j + 2]].some(v => v >= nC && v < nC + pm.nEye)) keep.push(e[j], e[j + 1], e[j + 2]);
  // simplification ordinaire (arêtes repliées sur des sommets existants, coordonnées de texture en attribut) : la version « sloppy »
  // regroupe sur une grille et vidait les petites pièces (lunettes) ou trouait les chevelures
  const eu = view(Uint16Array, pm.euv), ea = new Float32Array((nC + pm.nE) * 2); for (let i = 0; i < pm.nE; i++) { ea[(nC + i) * 2] = eu[i * 2] / 65535; ea[(nC + i) * 2 + 1] = eu[i * 2 + 1] / 65535; }
  const out = keep.length ? MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(keep), P[pf], 3, ea, 2, [0.5, 0.5], null, Math.floor(keep.length * EXTRA / 3) * 3, 0.05, [])[0] : [];
  parts.push(Uint16Array.from(out)); counts.push([e.length / 3, out.length / 3]);
});
// Ordre des triangles optimisé pour le cache des sommets, en gardant la numérotation d'origine (sommets partagés avec les autres niveaux)
for (let k = 0; k < parts.length; k++) {
  if (!parts[k].length) continue;
  const ix = Uint32Array.from(parts[k]), [remap] = MeshoptEncoder.reorderMesh(ix, true, false), inv = new Map();
  remap.forEach((n, o) => { if (n !== 0xffffffff) inv.set(n, o); });
  parts[k] = Uint16Array.from(ix, n => inv.get(n));
}
console.log('corps', lo.length / 3, '→', body.length / 3, 'triangles, erreur', err.toFixed(4), '; pièces par profil (lointain → très lointain)', counts.map(c => c.join('→')).join(' '));
console.log('total par profil', counts.map(c => body.length / 3 + c[1]).join(' '), '(lointain :', counts.map(c => lo.length / 3 + c[0]).join(' ') + ')');
let off = 0; const idx = parts.map(p => { const r = [off, p.length]; off += p.byteLength; return r; });
// même bloc compact que humans-data.ts (client/src/blob.ts) : un segment 16 bits en delta, zigzag, octets bas puis octets hauts, deflate brut
const all = new Uint16Array(off / 2); { let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } }
const planes = Buffer.alloc(off); for (let i = 0, prev = 0; i < all.length; i++) { const d = (all[i] - prev) << 16 >> 16, zz = ((d << 1) ^ (d >> 15)) & 0xffff; prev = all[i]; planes[i] = zz & 255; planes[all.length + i] = zz >> 8; }
const bin = zlib.deflateRawSync(planes, { level: 9 });
fs.writeFileSync(new URL('../../client/src/far-data.ts', import.meta.url), [
  '// Fichier généré par tools/humans/loin.mjs — ne pas modifier à la main.',
  '// Troisième niveau de détail des promeneurs (T33d) : triangles re-simplifiés du niveau lointain de humans-data.ts (mêmes sommets).',
  '// src : CRC du bloc de humans-data.ts dont ces triangles sont tirés (test/blob.test.ts échoue si pack.py a été relancé sans loin.mjs).',
  '// FAR_BIN : bloc compact (client/src/blob.ts) d\'indices 16 bits ; body et extra (un par profil) : [décalage en octets, nombre d\'indices].',
  `export const FAR_LOD = ${JSON.stringify({ src: META.blob.crc, size: off, segs: [[0, all.length, 16, 1, 1, -1]], body: idx[0], extra: idx.slice(1) })};`,
  `export const FAR_BIN = '${bin.toString('base64')}';`, ''].join('\n'));
console.log('far-data.ts :', bin.toString('base64').length, 'caractères');
