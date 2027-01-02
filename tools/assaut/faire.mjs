// Décor de l'Assaut (T1433) : fabrique le paquet client/public/zones/assaut-decor-v<N>.txt.
//   python3 tools/assaut/textures.py <dossier> ; node tools/assaut/faire.mjs <dossier> [--vite]
// <dossier> garde les fichiers intermédiaires (hors du dépôt). `--vite` : peu de rayons, pour juger les formes.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOITES, EMPRISE } from '../../shared/assaut/carte.ts';
import { HG, LG, cuire } from './cuisson.mjs';
import { BLOCS, CASE, NX, NY, X0, Y0, decouper, grilleSoleil, visibles } from './blocs.mjs';
import { COUCHES, MATIERES, NOMS } from './matieres.mjs';
import { ECLAT, HORIZON, LUEUR, SOLEIL, ZENITH } from './lumiere.mjs';
import { ecrire } from './paquet.mjs';
import { construire } from './scene.mjs';
import { saleDe, solDe, usure } from './usure.mjs';

const VERSION = 2, D = process.argv[2], vite = process.argv.includes('--vite'), t0 = Date.now(), dire = m => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', m);
if (!D) throw new Error('dossier de travail attendu');
const S = construire(), C = await cuire(S, vite ? { soleil: 6, rebond: 24 } : { soleil: 28, rebond: 160 }, dire);
// rebond : racine, plafond `MAXG` ; l'usure assombrit les deux cartes, le sol a son mélange à part
const MAXG = 2.4, n = LG * HG, rebond = new Uint8Array(3 * n), sol = new Uint8Array(n), soleil = new Uint8Array(4 * n);
for (let i = 0; i < n; i++) { const p = [0, 1, 2].map(k => C.points.pos[3 * i + k]), u = usure(p, C.points.nor[3 * i + 2], C.points.mat[i], C.libre[i]), R = C.rebond.subarray(3 * i, 3 * i + 3), g = (R[0] + R[1] + R[2]) / 3; for (let k = 0; k < 3; k++) rebond[3 * i + k] = Math.min(255, Math.sqrt(Math.min(1, (g + (R[k] - g) * 0.75) * u / MAXG)) * 255); sol[i] = C.points.mat[i] === 255 ? 0 : MATIERES[NOMS[C.points.mat[i]]].genre === 1 ? solDe(p, C.points.mat[i]) : 255 * saleDe(p, C.points.nor[3 * i + 2], C.points.mat[i], C.libre[i]); }
for (let i = 0; i < 4 * n; i++) { const p = [0, 1, 2].map(k => C.fins.pos[3 * i + k]), g = ((i / (2 * LG)) >> 1) * LG + ((i % (2 * LG)) >> 1); soleil[i] = Math.min(255, C.soleil[i] * 0.94 * usure(p, C.fins.nor[3 * i + 2], C.fins.mat[i], C.libre[g])); }
const poses = decouper(S, C.rects), vis = visibles(C.G, C.arbre, BOITES); dire('visibilité'); const gs = grilleSoleil(C.arbre, SOLEIL, EMPRISE);
writeFileSync(join(D, 'soleil.bin'), soleil); writeFileSync(join(D, 'rebond.bin'), rebond); writeFileSync(join(D, 'sol.bin'), sol);
const liste = [{ nom: 'soleil', l: 2 * LG, h: 2 * HG, n: 1, source: 'soleil.bin', q: 76 }, { nom: 'rebond', l: LG, h: HG, n: 3, source: 'rebond.bin', q: 95 }, { nom: 'sol', l: LG, h: HG, n: 1, source: 'sol.bin', q: 70 }, ...COUCHES.flatMap((c, i) => [['h', i === 9 ? 58 : i >= 7 ? 82 : 70], ['l', i === 9 ? 50 : i >= 7 ? 82 : 66]].map(([k, q]) => ({ nom: `t${i}${k}`, source: `${i}-${c}-${k}.png`, q }))), { nom: 'nuages', source: 'nuages.png', q: 78 }];
writeFileSync(join(D, 'liste.json'), JSON.stringify(liste)); execFileSync('python3', [fileURLToPath(new URL('./cartes.py', import.meta.url)), D]);
const images = Object.fromEntries(liste.map(c => [c.nom, new Uint8Array(readFileSync(join(D, c.nom + '.webp')))]));
const r3 = v => v.map(x => +x.toFixed(4)), q = ecrire(poses, { ...images, vis: new Uint8Array(vis.buffer), gs: gs.T }, { v: VERSION, lumiere: { soleil: r3(SOLEIL), eclat: ECLAT, zenith: ZENITH, horizon: HORIZON, lueur: LUEUR, maxg: MAXG }, carte: [LG, HG], matieres: Object.values(MATIERES).map(m => [...m.c, m.couche, m.brille, m.relief, m.genre, ...m.grain]), blocs: BLOCS, cases: [CASE, NX, NY, X0, Y0], grille: [gs.nx, gs.ny, EMPRISE.x0, EMPRISE.y0] });
const f = fileURLToPath(new URL(`../../client/public/zones/assaut-decor-v${VERSION}.txt`, import.meta.url)); writeFileSync(f, q.texte);
for (const [k, [a, b]] of Object.entries(q.sections)) if (b > 15000) console.log('  ' + k.padEnd(8), a, '→', b); dire(`${f} : ${(q.texte.length / 1048576).toFixed(2)} Mio, ${(q.brut / 1048576).toFixed(2)} Mio dépliés, ${poses.length} poses`);
