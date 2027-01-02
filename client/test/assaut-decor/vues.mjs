// Captures du décor de l'Assaut (T1433) : node test/assaut-decor/vues.mjs <dossier> [vue…]. Sert la page d'essai, photographie chaque vue, écrit la planche.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { lancer } from '../navigateur.mjs';

// x, y, z, cap, site, soldats témoins ; champ de 50° en hauteur, comme en jeu
export const VUES = {
  attaque: [0, -48, 1.65, 90, 3, [[-3, -40, 0], [3, -31, 1]]], defense: [10, 73, 1.65, 285, 2, [[3, 64, 0], [7, 58, 0]]], milieu: [1, 16, 1.65, 90, 9, [[-4, 27, 0], [6, 30, 0]]], a: [10.5, 12, 1.65, 68, 1, [[13, 20, 0], [16.5, 24, 0]]], b: [-21, 46, 1.65, 104, 1, [[-20, 54, 0], [-24, 57, 0]]],
  ouest: [-28.3, 0, 1.65, 88, 1, [[-28.6, 9, 0], [-27, 16, 0]]], est: [28.3, 2, 1.65, 92, 1, [[28.6, 11, 0], [27, 18, 0]]], cabane: [-8.5, -5, 1.65, 250, -2, [[-11, -13, 0], [-13, -17, 0]]], plateau: [-13, 8, 4.65, 52, -2, [[2, 24, 0], [-3, 20, 0]]],
  ciel: [-46, -62, 50, 62, -25], cour: [27, 50, 1.65, 116, 12, [[22, 60, 0], [17.5, 62, 0]]], portail: [0, -14, 1.65, 90, 9, [[-2, -4, 0], [5, 2, 0]]],
  // T1461 : les six vues de comparaison (avec ouest, a, b) ; un soldat à 40 m dans la cour
  porche: [0.6, -55.5, 1.65, 93, 1, [[-2, -46, 0], [1.5, -38, 0]]], oeil: [-1.5, -31, 1.65, 88, 4, [[-4.9, 9, 0], [1.5, -14, 0]]], mur: [24.9, -19.3, 1.65, 12, -12], pied: [-2, -51, 1.65, 150, -25],
};
const PORT = +(process.env.MULTI_PORT ?? 4033);
const [dossier, ...noms] = process.argv.slice(2), dir = path.resolve(dossier); fs.mkdirSync(dir, { recursive: true });
const s = await createServer({ root: path.join(import.meta.dirname, '..', '..'), logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false } }); await s.listen();
const b = await lancer({ logiciel: true });
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 508 } }); p.on('console', m => { if (m.type() === 'error' || /shader|WebGL/i.test(m.text())) console.log(m.text().slice(0, 900)); }); p.on('pageerror', e => console.log(String(e).slice(0, 600)));
  await p.goto(`http://localhost:${PORT}/test/assaut-decor/page.html`); await p.waitForFunction('window.pret', null, { timeout: 90000 });
  console.log('création', Math.round(await p.evaluate('window.creation')), 'ms');
  for (const n of noms.length ? noms : Object.keys(VUES)) {
    const v = n.includes(',') ? JSON.parse(`[${n}]`) : VUES[n], i = await p.evaluate(a => window.vue(...a), v), f = n.includes(',') ? 'libre' + noms.indexOf(n) : n;
    fs.writeFileSync(path.join(dir, `${f}.png`), Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64')); console.log(f, i.appels, 'appels', i.triangles, 'triangles', i.programmes, 'programmes', i.blocs.join(' '));
  }
} finally { await b.close(); await s.close(); }
