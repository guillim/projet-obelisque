// Géométrie d'un modèle proche (T74), appelé par pack.py depuis client/ (meshoptimizer y est installé) :
//   node ../tools/humans/proches/geo.mjs <entrée.json> <sortie.txt>
// Deux listes de triangles simplifiées (lointain ~40 %, très lointain ~20 % : à 13 % la silhouette changeait plus que celle des personnes d'aujourd'hui au seuil de 30 m ; bords gardés, cheveux entiers) sur les mêmes sommets,
// puis le fichier livré : en-tête JSON, sommets quantifiés (position 16 bits dans la boîte du modèle, UV 16 bits, normale et poids
// 8 bits), listes d'indices 16 bits ; deflate brut, base64. Lu par client/src/personnages/proches.ts (lireGeo).
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('meshoptimizer')).href);
await MeshoptSimplifier.ready;
const [entree, sortie] = process.argv.slice(2), E = JSON.parse(fs.readFileSync(entree, 'utf8'));
const de = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const pos = de(E.pos, Float32Array), nrm = de(E.nrm, Float32Array), uv = de(E.uv, Float32Array), bi = de(E.bi, Uint8Array), bw = de(E.bw, Float32Array), nV = pos.length / 3;
if (nV > 65535) throw new Error(`${entree} : ${nV} sommets, plus de 65 535`);
const listes = E.listes.map(l => { const idx = de(l.idx, Uint32Array);
  const niv = [idx, ...(E.niveaux ?? [0.40, 0.20]).map(k => l.coupe ? idx : MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, uv, 2, [0.5, 0.5], null, Math.floor(idx.length * k / 3) * 3, 0.08, ['LockBorder'])[0])];
  return { coupe: l.coupe, niv: niv.map(a => Uint16Array.from(a)) }; });
const p0 = [0, 1, 2].map(c => { let m = Infinity; for (let i = c; i < pos.length; i += 3) m = Math.min(m, pos[i]); return m; });
const ps = [0, 1, 2].map(c => { let m = -Infinity; for (let i = c; i < pos.length; i += 3) m = Math.max(m, pos[i]); return (m - p0[c]) / 65535; });
const qp = new Uint16Array(nV * 3), qu = new Uint16Array(nV * 2), qn = new Int8Array(nV * 4), qw = new Uint8Array(nV * 4);
for (let i = 0; i < nV; i++) {
  for (let c = 0; c < 3; c++) qp[i * 3 + c] = Math.round((pos[i * 3 + c] - p0[c]) / ps[c]);
  for (let c = 0; c < 2; c++) qu[i * 2 + c] = Math.round(Math.min(1, Math.max(0, uv[i * 2 + c])) * 65535);
  const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) qn[i * 4 + c] = Math.round(nrm[i * 3 + c] / l * 127);
  // poids sur 8 bits dont la somme fait exactement 255 (le reste va au plus lourd)
  let s = 0, g = 0; for (let c = 0; c < 4; c++) { qw[i * 4 + c] = Math.round(bw[i * 4 + c] * 255); s += qw[i * 4 + c]; if (bw[i * 4 + c] > bw[i * 4 + g]) g = c; }
  qw[i * 4 + g] += 255 - s;
}
const tete = { sommets: nV, joints: E.joints, hauteur: E.hauteur, lum: E.lum, lumBas: E.lumBas, lumChev: E.lumChev, peau: E.peau, p0, ps, listes: listes.map(l => ({ coupe: l.coupe, n: l.niv.map(a => a.length) })) };
const morceaux = [], pousse = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); morceaux.push(b); if (b.length % 4) morceaux.push(Buffer.alloc(4 - b.length % 4)); };
const js = Buffer.from(JSON.stringify(tete)), n4 = Buffer.alloc(4); n4.writeUInt32LE(js.length); morceaux.push(n4); pousse(js);
pousse(qp); pousse(qu); pousse(qn); pousse(bi); pousse(qw); for (const l of listes) for (const a of l.niv) pousse(a);
const brut = Buffer.concat(morceaux);
fs.writeFileSync(sortie, zlib.deflateRawSync(brut, { level: 9 }).toString('base64'));
const tri = [0, 1, 2].map(k => listes.reduce((s, l) => s + l.niv[k].length / 3, 0));
console.log(JSON.stringify({ taille: brut.length, sommets: nV, triangles: tri }));
