// La foire des Tuileries en jeu : on ouvre le jardin, on monte dans les trois manèges par le bouton, on conduit, on fait le tour entier du
// grand huit image par image, on redescend ; budgets de dessin à chaque prise de vue. Usage : node test/foire.mjs → ../qa/foire/*.jpg ; environ une minute.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const D = path.resolve('dist'), QA = path.resolve('../qa/foire'); fs.mkdirSync(QA, { recursive: true });
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(D, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(D, u) : null; if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const b = await lancer({ logiciel: true }), p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); p.setDefaultTimeout(240000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&hd=0&proches=0#boucle`); await p.waitForFunction(() => window.__game);
// le jardin s'ouvre avec la vraie boucle ; ensuite on la fige et la sonde avance le jeu elle-même, image par image
await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); }); await p.waitForFunction(() => window.__game.started()); await p.evaluate(() => window.__game.setWalker({ x: 100, y: 0, vx: 0, vy: 0, h: 0 }, 0));
await p.waitForFunction(() => window.__game.zones().zones.some(z => z.nom === 'tuileries' && z.etat === 'ouverte')); await p.waitForTimeout(500);
await p.evaluate(() => {
  const g = window.__game; let t = performance.now(); g.npcCalm?.(true); window.requestAnimationFrame = () => 0;
  window.pas = (n, k = 0) => { let dc = 0, tri = 0; for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); if (k && i % k === 0) { g.render(true); dc = Math.max(dc, g.renderer.info.render.calls); tri = Math.max(tri, g.renderer.info.render.triangles); } } const f = g.foire(), c = g.camera; return { abord: f.abord, s: +f.train.s.toFixed(1), v: +f.vTrain.toFixed(1), dc, tri, cam: [c.position.x, -c.position.z, c.position.y].map(v => +v.toFixed(1)), classe: document.body.className }; };
});
const pas = (n, k) => p.evaluate(([n, k]) => window.pas(n, k), [n, k]), photo = n => p.screenshot({ path: `${QA}/${n}.jpg`, type: 'jpeg', quality: 86 });
const aller = async (x, y) => { await p.evaluate(([x, y]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h: 1.57 }, 1.57), [x, y]); return pas(8, 4); };
const monter = async () => { await p.evaluate(() => window.__game.enter()); await p.waitForTimeout(260); return pas(6, 3); }, descendre = async () => { await p.evaluate(() => document.getElementById('descendre').dispatchEvent(new PointerEvent('pointerdown', { cancelable: true }))); await p.waitForTimeout(260); return pas(6, 3); };
const prog = () => p.evaluate(() => window.__game.renderer.info.programs.length);
let max = { dc: 0, tri: 0 }; const voir = r => { if (r.dc > 140) console.log('   lourd', JSON.stringify(r)); max.dc = Math.max(max.dc, r.dc); max.tri = Math.max(max.tri, r.tri); return r; };

const Q = await p.evaluate(() => window.__game.foire().montree); ok('la foire est montée avec le jardin', Q === true);
const n0 = (await aller(331, 141.2), await prog());
let r = await monter(); ok('grande roue : à bord par le bouton', r.abord === 0 && /manege/.test(r.classe), r); await photo('roue-bas');
r = voir(await pas(60 * 40, 200)); await photo('roue-haut'); ok('après un demi-tour, je suis tout en haut', r.cam[2] > 36, r.cam);
r = await descendre(); ok('je redescends au quai', r.abord === -1 && !/manege/.test(r.classe), r);
await aller(367, 135.6); r = await monter(); ok('autos tamponneuses : à bord', r.abord === 1, r);
const a0 = await p.evaluate(() => ({ ...window.__game.foire().autos.autos[0] })); await p.keyboard.down('ArrowUp'); voir(await pas(50, 10)); const a1 = await p.evaluate(() => ({ ...window.__game.foire().autos.autos[0] })); await p.keyboard.down('ArrowLeft'); voir(await pas(240, 30)); await p.keyboard.up('ArrowUp'); await p.keyboard.up('ArrowLeft');
ok('stick en avant : elle avance', Math.hypot(a1.x - a0.x, a1.y - a0.y) > 1.5, [a0.x, a0.y, a1.x, a1.y]); await photo('autos'); r = await descendre(); ok('je descends de l’auto', r.abord === -1);
await aller(406, 134.4); r = await monter(); ok('grand huit : à bord', r.abord === 2, r); await photo('huit-gare');
const film = { vmax: 0, haut: 0, bas: 99, fin: false }, ETAPES = [[66, 'huit-sommet'], [96, 'huit-chute'], [135, 'huit-boucle'], [192, 'huit-vol'], [304, 'huit-araignee'], [317, 'huit-squelette'], [343, 'huit-gueule'], [400, 'huit-tonneau'], [452, 'huit-eau']]; let e = 0;
for (let i = 0; i < 260 && !film.fin; i++) { r = voir(await pas(15, 15)); film.vmax = Math.max(film.vmax, r.v); film.haut = Math.max(film.haut, r.cam[2]); film.bas = Math.min(film.bas, r.cam[2]); if (e < ETAPES.length && r.s >= ETAPES[e][0] && r.s < ETAPES[e][0] + 14) await photo(ETAPES[e++][1]); if (r.s < 13.1 && i > 80) { await p.waitForTimeout(260); film.fin = (await pas(4, 2)).abord === -1; } }
ok('le tour entier : plus de 90 km/h, de 1 à plus de 30 m de haut, puis la descente toute seule en gare', film.fin && film.vmax > 25 && film.haut > 30 && film.bas > 0.6 && e === ETAPES.length, { ...film, photos: e });
ok('de retour au sol, les petites pièces de la place sont de nouveau tracées', await p.evaluate(() => { let n = 0; window.__game.scene.traverse(o => { if (!o.layers.isEnabled(0)) n++; }); return n; }) === 0);
r = await pas(10, 5); const w = await p.evaluate(() => [window.__game.walker.x, window.__game.walker.y, window.__game.renderer.toneMappingExposure]); ok('de retour au quai, lumière du jour revenue', Math.hypot(w[0] - 406, w[1] - 134.4) < 1.5 && w[2] > 0.5, w);
ok('budgets : 140 appels de dessin et 350 000 triangles au plus', max.dc <= 140 && max.tri <= 350000, max);
const n1 = await prog(); ok('aucun programme lié en montant dans les manèges', n1 <= n0, [n0, n1]);
ok('aucune erreur de page', errs.length === 0, errs); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
