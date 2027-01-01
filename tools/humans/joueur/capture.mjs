// Captures de la maquette T1402, rendues par la page en WebGL2 à 2532 × 1170. Usage : node capture.mjs <dossier de la page> <sortie> '<json : [{nom, tete, vue, d, ombre}]>'
import {createServer} from 'node:http';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join, resolve, normalize} from 'node:path';
const {chromium} = createRequire(resolve('client/package.json'))('playwright'), [, , dos, sortie, liste] = process.argv;
const TY = {html: 'text/html', js: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', ktx2: 'application/octet-stream'};
const s = createServer(async (q, a) => { try { const u = normalize(decodeURIComponent(q.url.split('?')[0])), p = u === '/' ? 'index.html' : u, b = await readFile(join(dos, p)); a.setHeader('content-type', TY[p.split('.').pop()] || 'application/octet-stream'); a.end(b); } catch { a.statusCode = 404; a.end(); } }).listen(0, '127.0.0.1');
await new Promise(f => s.once('listening', f)); await mkdir(sortie, {recursive: true});
const n = await chromium.launch({...(process.env.NAVIGATEUR ? {executablePath: process.env.NAVIGATEUR} : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await n.newPage({viewport: {width: 844, height: 390}, deviceScaleFactor: 3});
p.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) console.log('page :', m.text().slice(0, 1500)); }); p.on('pageerror', e => console.log('erreur :', String(e).slice(0, 600)));
try {
 const vues = JSON.parse(liste); let t = vues[0].tete || 'a'; await p.goto(`http://127.0.0.1:${s.address().port}/?nu&tete=${t}`); await p.waitForFunction('window.pret', null, {timeout: 120000});
 for (const v of vues) { if (v.tete && v.tete !== t) { t = v.tete; await p.evaluate(x => maquette.monte(x), t); } const t0 = Date.now(), i = await p.evaluate(x => { const i = maquette.rend(x); return [i, maquette.r.domElement.toDataURL('image/jpeg', .94)]; }, {angle: null, ...v}); await writeFile(join(sortie, v.nom + '.jpg'), Buffer.from(i[1].split(',')[1], 'base64')); console.log(v.nom, JSON.stringify(i[0]), Date.now() - t0, 'ms'); }
} finally { await n.close(); s.close(); }
