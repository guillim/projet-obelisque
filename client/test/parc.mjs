// Le jardin au doigt (Paul, 25 déc.) : sprinter (stick qui tremble, puis bouton), courir droit sur un réverbère, et rouler avec chaque
// engin du parc (vélo, rosalie, moto-cross, quad) : MONTER, conduire, tourner, DESCENDRE. Vrais touchers, pas de simulation comptés.
// Usage : node test/parc.mjs → ../qa/parc/*.jpg ; moins d'une minute.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const D = path.resolve('dist'), QA = path.resolve('../qa/parc'); fs.mkdirSync(QA, { recursive: true });
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(D, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(D, u) : null; if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const b = await lancer({ logiciel: true }), p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); p.setDefaultTimeout(240000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&hd=0&proches=0#boucle`); await p.waitForFunction(() => window.__game);
// le jardin s'ouvre avec la vraie boucle ; ensuite on la fige et la sonde avance le jeu elle-même, image par image
await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); }); await p.waitForFunction(() => window.__game.started()); await p.evaluate(() => window.__game.setWalker({ x: 100, y: 0, vx: 0, vy: 0, h: 0 }, 0));
await p.waitForFunction(() => window.__game.zones().zones.some(z => z.nom === 'tuileries' && z.etat === 'ouverte')); await p.waitForTimeout(500);
const boite = id => p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }, id), etat = () => p.evaluate(() => window.__game.trott().e);
await p.evaluate(() => { const g = window.__game, t = g.trott().trotts.find(t => t.genre === 3); g.setWalker({ x: t.x, y: t.y - 1.35, vx: 0, vy: 0, h: 0 }, 0); });
await p.waitForFunction(() => document.getElementById('enter').getBoundingClientRect().width > 0); let B = await boite('enter'); await p.touchscreen.tap(B[0], B[1]); await p.waitForFunction(() => window.__game.trott().e === 2, null, { timeout: 15000 }).catch(() => {}); ok('MONTER au doigt : en selle sur la moto-cross', await etat() === 2, B);
B = await boite('enter'); await p.touchscreen.tap(B[0], B[1]); await p.waitForFunction(() => window.__game.trott().e === 0, null, { timeout: 15000 }).catch(() => {}); ok('DESCENDRE au doigt', await etat() === 0, B);
await p.evaluate(() => {
  const g = window.__game; let t = performance.now(); g.npcCalm?.(true); window.requestAnimationFrame = () => 0;
  window.pas = (n, k = 0) => { let dc = 0, tri = 0; for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); if (k && i % k === 0) { g.render(true); dc = Math.max(dc, g.renderer.info.render.calls); tri = Math.max(tri, g.renderer.info.render.triangles); } } const f = g.foire(), c = g.camera; return { abord: f.abord, s: +f.train.s.toFixed(1), v: +f.vTrain.toFixed(1), dc, tri, cam: [c.position.x, -c.position.z, c.position.y].map(v => +v.toFixed(1)), classe: document.body.className }; };
});
const pas = (n, k = 0) => p.evaluate(([n, k]) => { const r = window.pas(n, k), g = window.__game, t = g.trott(); return { dc: r.dc, tri: r.tri, x: g.walker.x, y: g.walker.y, h: g.walker.h, v: Math.hypot(g.walker.vx, g.walker.vy), e: t.e, genre: t.genre, k: t.k, sprint: g.sprint() }; }, [n, k]);
const photo = n => p.screenshot({ path: `${QA}/${n}.jpg`, type: 'jpeg', quality: 86 });
const cdp = await p.context().newCDPSession(p), doigts = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y, id]) => ({ x, y, id })) });
const J = [120, 280, 1], pousse = async (dx, dy) => { await doigts('touchStart', [J]); await doigts('touchMove', [[J[0] + dx, J[1] + dy, 1]]); }, bouge = (dx, dy) => doigts('touchMove', [[J[0] + dx, J[1] + dy, 1]]), leve = () => doigts('touchEnd', []);
const centre = id => p.evaluate(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button')?.id]; }, id);
const poser = (x, y, h) => p.evaluate(a => window.__game.setWalker({ x: a[0], y: a[1], vx: 0, vy: 0, h: a[2] }, a[2]), [x, y, h]);
const max = { dc: 0, tri: 0 }, voir = r => { max.dc = Math.max(max.dc, r.dc); max.tri = Math.max(max.tri, r.tri); return r; };

await poser(150, 0, 0); await pas(4); await pousse(0, -46); let r = null, bas = 99;
for (let i = 0; i < 24; i++) { await bouge(i % 3 - 1, -46 + (i % 4) * 4); r = await pas(6); if (i > 13) bas = Math.min(bas, r.v); }
ok('stick poussé, le pouce tremble : 10 m/s et ça tient', bas > 9.3, bas); voir(await pas(2, 1)); await photo('sprint'); await leve(); r = await pas(40); ok('stick lâché : arrêt', r.v < 0.3 && r.sprint.k === 0, r);
await poser(150, 0, 0); await pas(4); const S = await centre('sprint'); ok('bouton SPRINT visible, rien dessus', S[2] > 60 && S[3] === 'sprint', S);
await pousse(0, -26); r = await pas(60); const trot = r.v; await doigts('touchStart', [[J[0], J[1] - 26, 1], [S[0], S[1], 2]]); r = await pas(83);   // le doigt reste sur le bouton : l'appui compte dès le contact
ok('à demi-stick, le bouton lance le sprint', trot < 5 && r.v > 9.3, [trot, r.v]); await leve(); r = await pas(70); ok('il s’éteint avec le stick', !r.sprint.voulu && r.v < 0.3, r);
for (const [nom, x, y, h, loin] of [['réverbère', 398, 129.62, 0, 412], ['arbre', 397, 109.72, 0, 410]]) { await poser(x, y, h); await pas(4); await pousse(0, -52); bas = 99; for (let i = 0; i < 12; i++) { r = await pas(12); if (i > 2) bas = Math.min(bas, r.v); } await leve(); ok(`droit sur un ${nom} : je le contourne sans m’arrêter`, r.x > loin && bas > 4, [r.x, r.y, bas]); }

const prog = () => p.evaluate(() => { const l = window.__game.renderer.info.programs, a = window.progs; window.progs = l.map(q => q.cacheKey); if (a) console.log('nouveaux programmes', JSON.stringify(l.filter(q => !a.includes(q.cacheKey)).map(q => [q.name, q.cacheKey.slice(-160)]))); return l.length; }); await poser(150, 0, -1.57); voir(await pas(6, 1)); const n0 = await prog(); await photo('rangee');
const V = { 1: 9.5, 2: 6, 3: 17, 4: 14 }, NOM = { 1: 'velo', 2: 'rosalie', 3: 'cross', 4: 'quad' };
for (const [genre, rang] of [[3, 0], [4, 0], [2, 0], [1, 0]]) {
  const t = await p.evaluate(([g, r]) => { const l = window.__game.trott().trotts, k = l.findIndex((t, i) => t.genre === g && r-- === 0); return { ...l[k], k }; }, [genre, rang]);
  await poser(t.x, t.y - 1.35, 0); await pas(6); await p.evaluate(() => window.__game.enter()); r = await pas(40);
  ok(`${NOM[genre]} : le bouton fait monter`, r.e === 2 && r.genre === genre && r.k === t.k && Math.hypot(r.x - t.x, r.y - t.y) < 0.01, r);
  await pousse(0, -52); voir(await pas(110, 20)); r = await pas(1); ok(`${NOM[genre]} : il roule vers l’avant à sa vitesse`, r.v > 0.65 * V[genre] && r.x > t.x + 3, [r.x, r.y, r.v]); voir(await pas(1, 1)); await photo(NOM[genre]);
  const h0 = r.h; await bouge(-40, -30); r = await pas(30); ok(`${NOM[genre]} : il tourne à gauche`, r.e === 2 && r.h > h0 + 0.2, [h0, r.h]); voir(await pas(1, 1)); await photo(NOM[genre] + '-virage'); await leve(); await pas(20);
  await p.evaluate(() => window.__game.enter()); r = await pas(190); const q = await p.evaluate(k => window.__game.trott().trotts[k], t.k), d = Math.hypot(q.x - r.x, q.y - r.y);
  ok(`${NOM[genre]} : DESCENDRE, l’engin reste à côté`, r.e === 0 && !q.prise && d > 0.6 && d < 2.6, [r.x, r.y, q.x, q.y, d]);
}
// Quad (Paul, 25 déc.) : un passant devant vole et le quad continue ; un arbre l'arrête net
{ const t = await p.evaluate(() => window.__game.trott().trotts.find(t => t.genre === 4 && t.x > 300));
  await poser(t.x, t.y - 1.35, 0); await pas(6); await p.evaluate(() => window.__game.enter()); r = await pas(40); ok('quad de la foire : en selle', r.e === 2 && r.genre === 4, r);
  await poser(340, 109.72, 0); await pas(2); await pousse(0, -52); await pas(150); await poser(200, 0, 0); r = await pas(2);
  const avant = r.v; await p.evaluate(() => { const g = window.__game, w = g.walker, q = g.peds.find(q => q.down <= 0); window.vise = q; q.st.x = w.x + 3.5; q.st.y = w.y + 0.2; }); r = await pas(24);
  let q = await p.evaluate(() => ({ down: window.vise.down, z: window.vise.z, v: Math.hypot(window.vise.st.vx, window.vise.st.vy) })); ok('quad : le passant vole, le quad continue', q.down > 0 && q.z > 0.3 && q.v > avant && r.v > 0.85 * avant && r.e === 2, [avant, r.v, q]); voir(await pas(1, 1)); await photo('quad-passant'); await poser(390, 109.72, 0);
  let coup = 0, v = r.v; for (let i = 0; i < 120 && !coup; i++) { r = await pas(1); if (r.v < v - 4) coup = v - r.v; v = r.v; } ok('quad : un arbre l’arrête net', coup > 8 && r.v < 0.2 && r.e === 2, [coup, r]); await pas(3); voir(await pas(1, 1)); await photo('quad-arbre'); await leve(); }
const n1 = await prog(); ok('aucun programme lié en roulant', n1 <= n0, [n0, n1]);
ok('budgets : 140 appels de dessin et 350 000 triangles au plus', max.dc <= 140 && max.tri <= 350000, max);
ok('aucune erreur de page', errs.length === 0, errs); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
