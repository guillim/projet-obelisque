// Allège un maillage de tissu en gardant ses sommets (et donc tous ses jeux de plis) : node alleger.mjs <entrée.json> <sortie.json>, depuis client/
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('meshoptimizer')).href); await MeshoptSimplifier.ready;
const E = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), na = E.poids.length;
const [ix, err] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(E.idx), Float32Array.from(E.pos), 3, Float32Array.from(E.attr), na, E.poids, null, E.cible * 3, 1, []);
fs.writeFileSync(process.argv[3], JSON.stringify({ idx: [...ix], err }));
