// Allège un maillage par paliers successifs, sur les mêmes sommets : node alleger.mjs <entrée.json> <sortie.json>, depuis client/ (meshoptimizer).
// Entrée : { pos, idx, attr, poids, cibles, bords } ; chaque palier part du précédent. Sortie : { idx: [une liste par palier], err }.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('meshoptimizer')).href); await MeshoptSimplifier.ready;
const E = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), pos = Float32Array.from(E.pos), attr = Float32Array.from(E.attr), idx = [], err = [];
let ix = Uint32Array.from(E.idx);
E.cibles.forEach((c, k) => { const [r, e] = MeshoptSimplifier.simplifyWithAttributes(ix, pos, 3, attr, E.poids.length, E.poids, null, c * 3, 1, E.bords[k] ? ['LockBorder'] : []); ix = r; idx.push([...r]); err.push(e); });
fs.writeFileSync(process.argv[3], JSON.stringify({ idx, err }));
