// Niveau de détail « foule » (T24) : les 150 spectateurs du concert sont dessinés avec un maillage bien plus léger que le niveau
// lointain des promeneurs. On repart du niveau lointain de humans-data.ts (mêmes sommets, mêmes poids, mêmes textures) et on ne
// fait que simplifier ses triangles avec meshoptimizer : le corps une fois pour les profils de la foule (positions moyennes, même
// topologie pour tous), puis les pièces propres à chaque profil (cheveux, globes des yeux retirés). Écrit client/src/crowd-data.ts.
// Usage : node foule.mjs [niveau 0 : triangles du corps hors tête, pieds et mains, 300] [part gardée des cheveux, 0.12] [corps du milieu, 300] [corps du fond, 110]
// (après npm ci dans ce dossier)
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
import zlib from 'zlib';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const PROFILES = [0, 3, 5, 8], BODY = +(process.argv[2] ?? 300), EXTRA = +(process.argv[3] ?? 0.12), MID = +(process.argv[4] ?? 300), BACK = +(process.argv[5] ?? 110);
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
const P = PROFILES.map(positions), lo = Uint32Array.from(view(Uint16Array, META.lo));
// Corps : positions moyennes des profils de la foule (topologie commune), simplifié une fois
const mean = new Float32Array(nC * 3); for (const p of P) for (let k = 0; k < nC * 3; k++) mean[k] += p[k] / P.length;
// attributs pris en compte : coordonnées de texture (corps et visage) ; sans elles, la simplification étire la peinture (fentes sombres)
const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), att = new Float32Array(nC * 4), UVW = +(process.env.UVW ?? 1);
for (let i = 0; i < nC; i++) { att[i * 4] = uv[i * 2] / 65535; att[i * 4 + 1] = uv[i * 2 + 1] / 65535; att[i * 4 + 2] = uv2[i * 2] / 65535; att[i * 4 + 3] = uv2[i * 2 + 1] / 65535; }
// Trois niveaux, choisis par personne selon sa distance à la caméra (client/src/concert.ts) :
// 0 premiers rangs et gens proches de la foule d'ambiance (T39, vus isolés et en entier) : le corps est simplifié par régions (tête,
//   pieds, mains, reste), chacune avec son budget, les sommets des coutures entre régions étant bloqués. Simplifié d'un seul bloc à
//   bords bloqués, le budget partait dans le torse : pieds et doigts finissaient en pointes, le visage en facettes, et les chaussures
//   « apparaissaient » en passant au niveau 1. Tête, pieds et mains gardent leurs bords de texture (sinon les têtes se trouent).
// 1 rangs du milieu (~300) et 2 rangs du fond (~110, un corps avec ses bras ; 96 essayé le 20 déc. : une jambe s'effondrait en lame, sans gain mesurable) : d'un seul bloc, simplification autorisée à traverser
//   les coutures de texture (« Permissive » ; sans elle, elle bute vers 500 triangles ; le regroupement sur grille déchirait têtes et pieds).
const bi = view(Uint8Array, [META.bi[0], nC * 4]), bw = view(Uint8Array, [META.bw[0], nC * 4]), BN = META.bones;
const HEAD = BN.indexOf('head'), FEET = ['foot_l', 'ball_l', 'foot_r', 'ball_r'].map(n => BN.indexOf(n)), HANDS = ['hand_l', 'hand_r'].map(n => BN.indexOf(n));
const reg = Uint8Array.from({ length: nC }, (_, i) => { let k = 0; for (let j = 1; j < 4; j++) if (bw[i * 4 + j] > bw[i * 4 + k]) k = j; const b = bi[i * 4 + k]; return b === HEAD ? 1 : FEET.includes(b) ? 2 : HANDS.includes(b) ? 3 : 0; });
const tris = [[], [], [], []], at = v => `${mean[v * 3]},${mean[v * 3 + 1]},${mean[v * 3 + 2]}`, seen = new Map();
for (let j = 0; j < lo.length; j += 3) {
  const r = [reg[lo[j]], reg[lo[j + 1]], reg[lo[j + 2]]], t = r[0] === r[1] || r[0] === r[2] ? r[0] : r[1] === r[2] ? r[1] : 0;
  tris[t].push(lo[j], lo[j + 1], lo[j + 2]);
  for (let k = 0; k < 3; k++) { const q = at(lo[j + k]); seen.set(q, (seen.get(q) ?? 0) | 1 << t); }
}
const lock = Uint8Array.from({ length: nC }, (_, i) => { const m = seen.get(at(i)) ?? 0; return m & (m - 1) ? 1 : 0; });
// budgets (triangles) du niveau 0 : [reste, tête, pieds, mains]
const BUDGET = [BODY, +(process.env.TETE ?? 210), +(process.env.PIEDS ?? 150), +(process.env.MAINS ?? 96)], W = [UVW, UVW, UVW * 0.5, UVW * 0.5];
const regs = [0, 1, 2, 3].map(r => MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(tris[r]), mean, 3, att, 4, W, lock, BUDGET[r] * 3, 0.2, r ? ['LockBorder'] : ['Permissive'])[0]);
const fine = n => MeshoptSimplifier.simplifyWithAttributes(lo, mean, 3, att, 4, W, null, n * 3, 1, ['Permissive', 'Prune']);
const bodies = [Uint32Array.from(regs.flatMap(p => Array.from(p))), fine(MID)[0], fine(BACK)[0]];
console.log('régions du niveau lointain [reste, tête, pieds, mains]', tris.map(x => x.length / 3), 'sommets bloqués', lock.reduce((a, b) => a + b, 0), '→ niveau 0', regs.map(p => p.length / 3));
const RATIO = [EXTRA, 0, 0];   // cartes de cheveux : au milieu et au fond, aucune (la peinture du crâne suffit, et sans transparence elles feraient des taches)
console.log('corps', lo.length / 3, '→', bodies.map(b => b.length / 3));
// parts[t * 5] : corps du niveau t ; parts[t * 5 + 1 + k] : pièces du profil k (cheveux ; globes des yeux retirés : la peinture du visage suffit)
const parts = [];
for (let t = 0; t < 3; t++) {
  parts.push(Uint16Array.from(bodies[t]));
  PROFILES.forEach((pf, k) => {
    const pm = META.profiles[pf], e = view(Uint16Array, pm.eidxLo);
    const keep = []; for (let j = 0; j < e.length; j += 3) if (![e[j], e[j + 1], e[j + 2]].some(v => v >= nC && v < nC + pm.nEye)) keep.push(e[j], e[j + 1], e[j + 2]);
    parts.push(keep.length && RATIO[t] ? Uint16Array.from(MeshoptSimplifier.simplifySloppy(Uint32Array.from(keep), P[k], 3, null, Math.floor(keep.length * RATIO[t] / 3) * 3, t ? 0.1 : 0.05)[0]) : new Uint16Array(0));
  });
}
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
const tiers = [0, 1, 2].map(t => ({ body: idx[t * 5], extra: idx.slice(t * 5 + 1, t * 5 + 5) }));
fs.writeFileSync(new URL('../../client/src/crowd-data.ts', import.meta.url), [
  '// Fichier généré par tools/humans/foule.mjs — ne pas modifier à la main.',
  '// Niveaux de détail « foule » du concert (T24) : triangles simplifiés du niveau lointain de humans-data.ts (mêmes sommets).',
  `export const CROWD_LOD = ${JSON.stringify({ profiles: PROFILES, tiers })};`,
  `export const CROWD_BIN = '${bin.toString('base64')}';`, ''].join('\n'));
console.log('triangles par profil et par niveau', [0, 1, 2].map(t => PROFILES.map((pf, k) => (parts[t * 5].length + parts[t * 5 + 1 + k].length) / 3)), 'octets', bin.length);
