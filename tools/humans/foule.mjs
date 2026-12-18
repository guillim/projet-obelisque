// Niveau de détail « foule » (T24) : les 150 spectateurs du concert sont dessinés avec un maillage bien plus léger que le niveau
// lointain des promeneurs. On repart du niveau lointain de humans-data.ts (mêmes sommets, mêmes poids, mêmes textures) et on ne
// fait que simplifier ses triangles avec meshoptimizer : le corps une fois pour les profils de la foule (positions moyennes, même
// topologie pour tous), puis les pièces propres à chaque profil (cheveux, globes des yeux retirés). Écrit client/src/crowd-data.ts.
// Usage : node foule.mjs [triangles du corps, 540] [part gardée des cheveux, 0.2] [triangles du corps lointain, 300] (après npm ci dans ce dossier) ; coordonnées de
// texture comptées comme attributs, bords bloqués (sinon les têtes se trouent)
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const PROFILES = [0, 3, 5, 8], BODY = +(process.argv[2] ?? 540), EXTRA = +(process.argv[3] ?? 0.2), FAR = +(process.argv[4] ?? 300), EXTRA_FAR = 0.08;
const src = fs.readFileSync(new URL('../../client/src/humans-data.ts', import.meta.url), 'utf8');
const META = JSON.parse(src.match(/export const META = (\{.*?\});\n/s)[1]);
const BIN = Buffer.from(src.match(/export const BIN = '([^']*)'/)[1], 'base64');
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
const P = PROFILES.map(positions), lo = Uint32Array.from(view(Uint16Array, META.lo));
// Corps : positions moyennes des profils de la foule (topologie commune), simplifié une fois
const mean = new Float32Array(nC * 3); for (const p of P) for (let k = 0; k < nC * 3; k++) mean[k] += p[k] / P.length;
// attributs pris en compte : coordonnées de texture (corps et visage) ; sans elles, la simplification étire la peinture (fentes sombres)
const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), att = new Float32Array(nC * 4), UVW = +(process.env.UVW ?? 1);
for (let i = 0; i < nC; i++) { att[i * 4] = uv[i * 2] / 65535; att[i * 4 + 1] = uv[i * 2 + 1] / 65535; att[i * 4 + 2] = uv2[i * 2] / 65535; att[i * 4 + 3] = uv2[i * 2 + 1] / 65535; }
const [body, err] = MeshoptSimplifier.simplifyWithAttributes(lo, mean, 3, att, 4, [UVW, UVW, UVW * 0.5, UVW * 0.5], null, BODY * 3, 0.2, ['LockBorder']);
console.log('corps', lo.length / 3, '→', body.length / 3, 'erreur', err.toFixed(4));
// Version lointaine (toute la foule à plus de ~25 m de la caméra) : bords libres, une silhouette de ~15 px de haut n'en montre rien
// (regroupement des sommets sur une grille : la simplification fine bute vers 500 triangles sur les coutures de texture)
const [bodyFar, errFar] = MeshoptSimplifier.simplifySloppy(lo, mean, 3, null, FAR * 3, 0.5);
console.log('corps lointain', lo.length / 3, '→', bodyFar.length / 3, 'erreur', errFar.toFixed(4));
const parts = [Uint16Array.from(body)], far = [Uint16Array.from(bodyFar)];
PROFILES.forEach((pf, k) => {
  const pm = META.profiles[pf], e = Uint32Array.from(view(Uint16Array, pm.eidxLo)).filter((_, j, a) => true);
  // pièces propres au profil, sans les globes des yeux (sommets nC .. nC + nEye) : à cette distance, la peinture du visage suffit
  const keep = []; for (let j = 0; j < e.length; j += 3) if (![e[j], e[j + 1], e[j + 2]].some(v => v >= nC && v < nC + pm.nEye)) keep.push(e[j], e[j + 1], e[j + 2]);
  const ex = keep.length ? MeshoptSimplifier.simplifySloppy(Uint32Array.from(keep), P[k], 3, null, Math.floor(keep.length * EXTRA / 3) * 3, 0.05)[0] : new Uint32Array(0);
  console.log('profil', pf, 'pièces', e.length / 3, '→', keep.length / 3, '→', ex.length / 3);
  parts.push(Uint16Array.from(ex));
  far.push(keep.length ? Uint16Array.from(MeshoptSimplifier.simplifySloppy(Uint32Array.from(keep), P[k], 3, null, Math.floor(keep.length * EXTRA_FAR / 3) * 3, 0.1)[0]) : new Uint16Array(0));
});
parts.push(...far);
// Ordre des triangles optimisé pour le cache des sommets (reorderMesh renumérote les sommets : on revient à la numérotation
// d'origine, les sommets étant partagés avec le niveau lointain des promeneurs)
for (let k = 0; k < parts.length; k++) {
  if (!parts[k].length) continue;
  const ix = Uint32Array.from(parts[k]), [remap] = MeshoptEncoder.reorderMesh(ix, true, false), inv = new Map();
  remap.forEach((n, o) => { if (n !== 0xffffffff) inv.set(n, o); });
  parts[k] = Uint16Array.from(ix, n => inv.get(n));
}
let off = 0; const idx = parts.map(p => { const r = [off, p.length]; off += p.byteLength; return r; });
const bin = Buffer.concat(parts.map(p => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
fs.writeFileSync(new URL('../../client/src/crowd-data.ts', import.meta.url), [
  '// Fichier généré par tools/humans/foule.mjs — ne pas modifier à la main.',
  '// Niveau de détail « foule » du concert (T24) : triangles simplifiés du niveau lointain de humans-data.ts (mêmes sommets).',
  `export const CROWD_LOD = ${JSON.stringify({ profiles: PROFILES, body: idx[0], extra: idx.slice(1, 1 + PROFILES.length), bodyFar: idx[1 + PROFILES.length], extraFar: idx.slice(2 + PROFILES.length) })};`,
  `export const CROWD_BIN = '${bin.toString('base64')}';`, ''].join('\n'));
console.log('triangles par profil', PROFILES.map((pf, k) => (parts[0].length + parts[k + 1].length) / 3), 'lointain', PROFILES.map((pf, k) => (far[0].length + far[k + 1].length) / 3), 'octets', bin.length);
