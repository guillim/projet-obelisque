// jetable : node test/zz-photos.mjs <dossier> <vues.json> <distA> <distB>
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { lancer } from './navigateur.mjs';
const [dir, fv, ...dists] = process.argv.slice(2), V = JSON.parse(fs.readFileSync(fv)); fs.mkdirSync(dir, { recursive: true });
const { ZONES } = await import('./zones-node.mjs').catch(() => ({}));
const fiches = new Map(JSON.parse(fs.readFileSync(process.env.FICHES)).map(z => [z.nom, z]));
const chaineDe = l => { const c = []; for (let n = l; n;) { const z = fiches.get(n); c.unshift(z); n = z.parent; } return c; };
const servir = async dist => { const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(dist, 'index.html') : path.join(dist, u); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); return srv; };
const b = await lancer();
await Promise.all(dists.map(async (d, k) => {
  const srv = await servir(d), ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.on('pageerror', e => console.log('ERREUR', k, e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&proches=0&hd=0#boucle`, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__game, null, { timeout: 180000, polling: 300 }); await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); }); await p.waitForFunction(() => window.__game.started(), null, { timeout: 180000 });
  await p.evaluate(() => { const g = window.__game, r = g.renderer, v = r.render.bind(r); g.setProfile?.(0); g.npcCalm(true); r.render = (s, c) => { if (s.isScene && s.children.length > 20) window.__scene = s; v(s, c); }; });
  const av = n => p.evaluate(n => new Promise(f => { let i = 0; const t = () => (++i < n ? requestAnimationFrame(t) : f()); requestAnimationFrame(t); }), n);
  const poser = async (x, y, deg, n) => { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, h, vx: 0, vy: 0 }, h), [x, y, deg * Math.PI / 180]); await av(n); };
  let ici = null;
  for (const [lieu, vues] of Object.entries(V)) {
    try {
      for (const z of chaineDe(lieu)) { await poser(z.x - z.nx * 20, z.y - z.ny * 20, Math.atan2(z.ny, z.nx) * 180 / Math.PI, 2); await p.waitForFunction(n => window.__game.zones().zones.some(q => q.nom === n && ['ouverte', 'dedans'].includes(q.etat)), z.nom, { timeout: 60000, polling: 100 }); await av(z.parent ? 90 : 5); }
      for (const [nom, v] of Object.entries(vues)) {
        await poser(v[0], v[1], v[2], 90); await p.waitForTimeout(700); await poser(v[0], v[1], v[2], 40);
        const i = await p.evaluate(() => { const g = window.__game; g.render(); const i = g.renderer.info; const m = []; window.__scene?.traverse(o => { if (/^zone-mobilier|-mobilier-[01]$/.test(o.name)) m.push(`${o.name}:${o.visible ? o.geometry.drawRange.count / 3 : 0}`); }); return { a: i.render.calls, t: i.render.triangles, prog: i.programs.length, geo: i.memory.geometries, m: m.join(' '), z: g.zones().zones.filter(z => z.etat !== 'repos').map(z => z.nom + ' ' + z.etat).join(',') }; });
        console.log('AB'[k], lieu, nom, JSON.stringify(i)); await p.screenshot({ path: `${dir}/${lieu}-${nom}-${'AB'[k]}.png` });
      }
    } catch (e) { console.log('RATÉ', 'AB'[k], lieu, String(e.message).slice(0, 80), await p.evaluate(() => JSON.stringify(window.__game.zones().zones.filter(z => z.etat !== 'repos').map(z => [z.nom, z.etat, z.erreur])) + JSON.stringify(window.__game.moi?.() ?? ''))); }
  }
  srv.close();
}));
await b.close(); console.log('FIN'); process.exit(0);
