// T1294 : planches du sommet de l'Arc dans le vrai rendu. Écrit le 1er janvier 2027, corrigé et lancé le même jour (il n'ouvrait pas toute la suite des lieux) ; il ouvre un navigateur : pas sans l'accord du propriétaire.
// Usage, depuis client/ après `npx vite build` : node test/t1294-vues-banc.mjs <dossier de sortie> [dist] [--vues terrasse-O,chute-35-N,…]
// Vues : les huit directions depuis la terrasse, puis les huit pendant la chute à 45, 35, 25 et 15 m, avec l'œil du jeu (caméra 60°, 844 × 390),
// enfin deux vues du monument. Écrit une image par vue et les comptes de l'image (`renderer.info`, toute la scène et ses passes, pas le lieu seul).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { lancer } from './navigateur.mjs';

const args = process.argv.slice(2), i = args.indexOf('--vues'), seules = i < 0 ? null : args.splice(i, 2)[1].split(','), [sortie, dist = 'dist'] = args;
if (!sortie) { console.error('dossier de sortie manquant'); process.exit(2); }
const fiche = n => { const t = fs.readFileSync(new URL(`../../shared/lieux/${n}.ts`, import.meta.url), 'utf8'), v = k => +new RegExp(`^  ${k}: (-?[\\d.]+),`, 'm').exec(t)[1]; return { nom: n, x: v('x'), y: v('y'), nx: v('nx'), ny: v('ny'), parent: /^  parent: "(\w+)"/m.exec(t)?.[1] }; };
/** De la place à l'Arc, porte après porte : un lieu ne s'ouvre que si son parent est ouvert. */
const chaine = []; for (let n = 'etoile'; n;) { const z = fiche(n); chaine.unshift(z); n = z.parent; }
const ARC = [-2124.7, -3.5], CAPS = { E: 0, NE: 45, N: 90, NO: 135, O: 180, SO: 225, S: 270, SE: 315 }, rad = d => d * Math.PI / 180;
/** Caméra au-dessus de (`e`, `n`) depuis l'Arc, à `z` m, regardant vers `cap` ; repère du rendu. */
const oeil = (e, n, z, cap, pente) => { const x = ARC[0] + e, y = ARC[1] + n, c = Math.cos(rad(pente)) * 50; return [x, z, -y, x + Math.cos(rad(cap)) * c, z + Math.sin(rad(pente)) * 50, -(y + Math.sin(rad(cap)) * c), 60]; };
const vues = {};
// sur la terrasse : le joueur sur le chemin de ronde, la caméra 4 m derrière lui
for (const [n, c] of Object.entries(CAPS)) vues[`terrasse-${n}`] = oeil(Math.cos(rad(c)) * 4, Math.sin(rad(c)) * 15, 51.9, c, -7);
for (const z of [45, 35, 25, 15]) for (const [n, c] of Object.entries(CAPS)) vues[`chute-${z}-${n}`] = oeil(Math.cos(rad(c)) * 20, Math.sin(rad(c)) * 31, z, c, -20);
vues.monument = oeil(34, -48, 74, 125, -28); vues.frise = oeil(26, -12, 47, 155, 4);

const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(dist, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(dist, u) : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); fs.mkdirSync(sortie, { recursive: true });
const b = await lancer({ logiciel: true }), erreurs = [], autres = new Set(); let code = 0;
try {
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); p.setDefaultTimeout(180_000);
  p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) erreurs.push(m.text().slice(0, 200)); });
  // un fichier absent du dossier servi (réglages du relais, `/api`) n'est pas une faute du lieu ; un paquet ou une texture, si
  p.on('response', r => { if (r.status() === 404 && /\/(zones|tex)\//.test(r.url())) erreurs.push(r.url()); else if (r.status() === 404) autres.add(new URL(r.url()).pathname); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&proches=0&hd=0#boucle`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { polling: 500 });
  await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); }); await p.waitForFunction(() => window.__game.started(), null, { polling: 200 });
  const avancer = n => p.evaluate(n => new Promise(fin => { let k = 0; const tour = () => (++k < n ? requestAnimationFrame(tour) : fin()); requestAnimationFrame(tour); }), n);
  const poser = async (x, y, h) => { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, h, vx: 0, vy: 0 }, h), [x, y, h]); await avancer(3); };
  for (const z of chaine) {
    await poser(z.x - z.nx * 20, z.y - z.ny * 20, Math.atan2(z.ny, z.nx)); const ouverte = () => p.evaluate(n => window.__game.zones().zones.some(q => q.nom === n && ['ouverte', 'dedans'].includes(q.etat)), z.nom);
    for (const fin = Date.now() + 120_000; Date.now() < fin && !await ouverte();) await avancer(4);
    if (!await ouverte()) throw new Error(`le lieu ${z.nom} ne s'est pas ouvert`); await avancer(60);
  }
  // mon joueur au pied de l'Arc, la boucle arrêtée : chaque vue est rendue trois fois, le temps que les seuils de hauteur se posent
  await poser(-2098, -19, Math.PI); await avancer(60);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; document.querySelectorAll('body > *:not(canvas)').forEach(e => { if (!e.querySelector('canvas')) e.style.visibility = 'hidden'; }); });
  for (const [n, q] of Object.entries(vues)) {
    if (seules && !seules.includes(n)) continue;
    const c = await p.evaluate(q => { const g = window.__game; for (let k = 0; k < 3; k++) g.shot(...q); const r = g.renderer.info.render; return [r.triangles, r.calls]; }, q);
    await p.screenshot({ path: path.join(sortie, `${n}.jpg`), type: 'jpeg', quality: 88 }); console.log(`${n} : ${c[0]} triangles, ${c[1]} appels`);
  }
  if (erreurs.length) { code = 1; console.log('erreurs :', erreurs.slice(0, 5).join(' | ')); }
} catch (e) { code = 1; console.error('ÉCHEC', e.message); } finally { await b.close(); srv.close(); }
if (autres.size) console.log('absents du serveur d\'essai :', [...autres].join(' '));
console.log('FIN'); process.exit(code);
