// Captures du jeu pour docs/marketing/ (T150). Vraies images du jeu : page construite de la branche courante, servie en http avec ses
// deux paquets (photos, personnes), finesse la plus haute, caméra du jeu derrière le joueur, interface comprise. Aucune retouche :
// l'image rendue en 1920×1080 est seulement réduite à 1280×720 et compressée en JPEG sous 200 Ko.
// Usage, depuis client/ après `npx vite build` :  node ../docs/marketing/source/captures.mjs [--out=<dossier>] [--only=a,b] [--essai]
// --essai : images en 640×360 pour régler une vue ; sans --out elles vont dans un dossier temporaire, jamais sur les captures suivies.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = n => { const a = process.argv.find(s => s.startsWith(`--${n}`)); return a ? (a.split('=')[1] ?? '1') : null; };
const DIST = path.resolve('dist'), ESSAI = !!arg('essai'), OUT = path.resolve(arg('out') ?? (ESSAI ? path.join(os.tmpdir(), 'obelisque-captures-essai') : '../docs/marketing/captures')), SEULES = arg('only')?.split(',');
const { lancer } = await import(pathToFileURL(path.resolve('test/navigateur.mjs')).href);
fs.mkdirSync(OUT, { recursive: true });
console.log('sortie :', OUT);

// la page pose un cookie et tex/ le demande, comme l'hébergement réel (docs/domaines/livraison.md)
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(DIST, 'index.html') : u.startsWith('/tex/') ? path.join(DIST, 'tex', path.basename(u)) : null;
  if (u.startsWith('/tex/') && !String(q.headers.cookie || '').includes('sid=1')) { r.writeHead(403); r.end(); return; }
  if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8', 'Set-Cookie': 'sid=1; HttpOnly; Path=/', 'Content-Length': fs.statSync(f).size });
  fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));

const b = await lancer();
const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage(), errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.setDefaultTimeout(240000);
await p.goto(`http://127.0.0.1:${srv.address().port}/?hd=1#test`);
await p.waitForFunction(() => window.__game);
await p.evaluate(() => Promise.all([window.__game.world?.ready, window.__game.people?.ready]));
// les deux paquets posés, sinon on photographierait le jeu sans eux sans le savoir
await p.waitForFunction(() => { const g = window.__game, h = g.hd.etat(), q = g.proches.etat(); return h.poses.length === (g.hd.n ?? 2) && q.modeles.length === 5; });
await p.evaluate(() => {
  const g = window.__game; g.garde(false); g.finesse(2); g.render(); g.prechauffer?.(); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); };
  // caméra du jeu derrière le joueur à pied, posé en (x, y), tourné vers h
  window.__pied = (x, y, h, pas = 30) => { g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); window.__tick(pas); };
  // au volant de la voiture i, lancée à v m/s
  window.__volant = async (i, x, y, h, v, pas = 20) => {
    if (g.driving() >= 0 && g.driving() !== i) await window.__apied();
    if (g.driving() !== i) { g.setCar(i, { x, y, h, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: x + 2.3 * Math.sin(h), y: y - 2.3 * Math.cos(h), vx: 0, vy: 0 }); window.__tick(2); g.enter(); await new Promise(r => setTimeout(r, 200)); window.__tick(2); }
    g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v, steer: 0 }); g.keys.clear?.(); window.__tick(pas);
    return g.driving();
  };
  window.__apied = async () => { if (g.driving() >= 0) { const i = g.driving(); g.setCar(i, { vx: 0, vy: 0, vf: 0 }); window.__tick(1); g.exit(); await new Promise(r => setTimeout(r, 200)); window.__tick(60); } };
});
await p.evaluate(() => window.__tick(900));
console.log('état :', JSON.stringify(await p.evaluate(() => { const g = window.__game, e = g.perfEtat(); return { pixelRatio: e.pixelRatio, tampon: [g.renderer.domElement.width, g.renderer.domElement.height], hd: g.hd.etat().poses.length, proches: g.proches.etat().modeles.length, ciel: g.ciel.etat() }; })));

// Passe la porte secrète (cabine) et attend la fin du passage, dans un sens ou dans l'autre
const passer = async () => {
  await p.evaluate(async () => { const g = window.__game; await window.__apied(); const c = g.cabines[g.secrete], q = g.devantPorte(c, 0.66); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); window.__tick(4); g.enter(); });
  for (let i = 0; i < 400; i++) if (!await p.evaluate(() => { window.__tick(6); return window.__game.passage().e; })) break;
  return p.evaluate(() => window.__game.passage().monde);
};

const VUES = (await import(pathToFileURL(path.resolve(arg('vues') ?? '../docs/marketing/source/vues.mjs')).href)).default;
for (const [nom, vue] of Object.entries(VUES)) {
  if (SEULES && !SEULES.includes(nom)) continue;
  if (vue.monde) { const m = await p.evaluate(() => window.__game.passage().monde); if (m !== vue.monde) console.log('passage →', await passer()); }
  const info = await p.evaluate(typeof vue.pose === 'string' ? vue.pose : vue.pose);
  await p.evaluate(() => { window.__game.render(); });
  const brut = await p.screenshot({ type: 'png' });
  // réduction à 1280×720 dans une page à part, puis JPEG à la meilleure qualité qui tient sous 200 Ko
  const q2 = await ctx.newPage(); await q2.setViewportSize({ width: ESSAI ? 640 : 1280, height: ESSAI ? 360 : 720 });
  await q2.setContent(`<body style="margin:0"><img style="width:100vw;height:100vh;display:block" src="data:image/png;base64,${brut.toString('base64')}">`);
  await q2.evaluate(() => document.images[0].decode());
  let buf, q = 90; do { buf = await q2.screenshot({ type: 'jpeg', quality: q, scale: 'css' }); q -= 4; } while (buf.length > 200000 && q > 50);
  await q2.close();
  fs.writeFileSync(path.join(OUT, `${nom}.jpg`), buf);
  console.log(nom, `${Math.round(buf.length / 1024)} Ko q${q + 4}`, info === undefined ? '' : JSON.stringify(info));
}
if (errs.length) console.log('ERREURS DE PAGE :', errs.slice(0, 5).join(' | '));
await b.close(); srv.close();
process.exit(errs.length ? 1 : 0);
