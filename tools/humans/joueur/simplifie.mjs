// Simplifie le maillot pour le palier léger : node simplifie.mjs <fichier écrit par leger.py> -> <fichier>.ind. Les sommets gardés sont ceux du maillot fin.
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptSimplifier.ready;
const b = fs.readFileSync(process.argv[2]), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [n, ni, na, cible] = new Uint32Array(a, 0, 4), pos = new Float32Array(a, 16, n * 3), att = new Float32Array(a, 16 + n * 12, n * na), ind = new Uint32Array(a, 16 + n * (12 + na * 4), ni);
const [i, e] = MeshoptSimplifier.simplifyWithAttributes(ind, pos, 3, att, na, Array(na).fill(.6), null, cible, .05, []);
fs.writeFileSync(process.argv[2] + '.ind', i); console.log(ni / 3, '->', i.length / 3, 'écart', e.toFixed(4));
