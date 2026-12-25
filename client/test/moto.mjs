// Moto en jeu (règles : shared/cabre.ts) : roue arrière au départ arrêté, roue avant au frein à main en ligne droite, virage couché, pilote qui
// bouge ; boutons tactiles réels. Usage : node test/moto.mjs  → ../qa/moto-*.jpg ; sort en erreur si un contrôle échoue. Environ une minute.
import { lancer } from './navigateur.mjs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const M = 7, NORD = Math.PI / 2;
await p.evaluate(async M => {
  const g = window.__game; g.npcCalm(true); g.ai.forEach((a, k) => { a.gone = 1e9; a.st.x = 5000 + k * 40; a.st.y = 5000; });
  let t = performance.now();   // comme en jeu : l'horloge avance avec les pas et la caméra suit librement ; haut, bas : angles extrêmes
  window.film = (n, k = 4) => { let haut = 0, bas = 0, saut = 0, av = g.cabre(M); for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); if (i % k === 0) g.render(true); const a = g.cabre(M); haut = Math.max(haut, a); bas = Math.min(bas, a); saut = Math.max(saut, Math.abs(a - av)); av = a; }
    g.render(true); const c = g.cars[M], r = x => +x.toFixed(2); return { haut: r(haut), bas: r(bas), a: r(av), saut: r(saut), kmh: Math.round(c.vf * 3.6), x: r(c.x), y: r(c.y), slip: r(c.slip), conduit: g.driving(), degats: g.degats(M) }; };
  g.setCar(M, { x: 40, y: -60, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 42.3, y: -60, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 200)); film(4);
}, M);
const film = (n, k) => p.evaluate(([n, k]) => film(n, k), [n, k]);
const poser = v => p.evaluate(([M, h, v]) => { window.__game.setCar(M, { x: 40, y: -60, h, vx: 0, vy: v, vf: v, steer: 0, slip: 0 }); film(8); }, [M, NORD, v]);
const photo = async (n, cote) => { await p.screenshot({ path: `../qa/moto-${n}.jpg`, type: 'jpeg', quality: 88 }); if (cote) { await p.evaluate(M => { const g = window.__game, c = g.cars[M], a = c.h - 1.2, d = 4; g.shot(c.x + Math.cos(a) * d, 1.2, -(c.y + Math.sin(a) * d), c.x, 0.75, -c.y, 45); }, M); await p.screenshot({ path: `../qa/moto-${n}-cote.jpg`, type: 'jpeg', quality: 88 }); } };
const cdp = await p.context().newCDPSession(p), J = [140, 250, 1];
const doigts = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y, id]) => ({ x, y, id })) });
const joy = async (dx, dy) => { await doigts('touchStart', [J]); await doigts('touchMove', [[J[0] + dx, J[1] + dy, 1]]); };
const F = await p.evaluate(() => { const r = document.getElementById('frein').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, 2]; });

await joy(0, -50); const d = await film(38); await photo('1-roue-arriere', true);
ok('départ arrêté, pouce poussé à fond : roue arrière', d.haut > 0.45 && d.haut <= 0.7 && d.conduit === M, d);
const e = await film(130, 6); await doigts('touchEnd', []); ok('elle se repose toute seule, moto intacte, tout droit', e.a < 0.06 && e.kmh > 130 && e.degats === 0 && Math.abs(e.x - 40) < 0.2, e);
await poser(30); await doigts('touchStart', [F]); const f = await film(30); await photo('2-roue-avant', true);
ok('frein à main en ligne droite : roue avant, elle freine droit', f.bas < -0.45 && f.kmh < 88 && Math.abs(f.slip) < 0.1, f);
await doigts('touchEnd', []); const g = await film(50); ok('bouton lâché : elle se repose et roule encore', g.a === 0 && g.kmh > 40 && g.degats === 0, g);
await poser(14); await doigts('touchStart', [F]); const h = await film(150, 8); await doigts('touchEnd', []); ok('tenu jusqu’à l’arrêt : elle s’arrête sans tomber ni reculer', Math.abs(h.kmh) <= 1 && h.a === 0 && h.conduit === M, h);
ok('jamais un saut d’angle d’une image à l’autre', Math.max(d.saut, e.saut, f.saut, g.saut, h.saut) < 0.09, [d, e, f, g, h].map(q => q.saut));
await poser(22); await joy(-44, -26); const v = await film(26); await photo('3-virage', true); await doigts('touchEnd', []); ok('en virage elle tourne sur ses deux roues', v.a === 0 && v.x < 39, v);
// deux chocs : elle fume et roule encore, le pilote reste en selle (Paul, 25 déc. : « il a disparu de la moto »)
const fume = await p.evaluate(M => { const g = window.__game, n = q => g.scene.getObjectByName(q).count; g.poseDegats(M, 2, 0); film(8); const a = [n('moto-pilote'), n('moto-bequille'), g.driving()]; g.poseDegats(M, 0, 0); film(8); return a; }, M);
ok('la moto fume : le pilote est toujours là', fume.join() === `1,0,${M}`, fume);
// à l'arrêt, sans pilote : la béquille le remplace
const seul = await p.evaluate(M => { const g = window.__game, n = q => g.scene.getObjectByName(q).count; g.render(); const a = [n('moto-pilote'), n('moto-bequille')]; g.setCar(M, { x: 40, y: -60, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); film(20); g.exit(); film(40); return [...a, n('moto-pilote'), n('moto-bequille'), g.driving()]; }, M);
await photo('4-bequille', true); ok('conduite : le pilote, pas de béquille ; garée : la béquille, pas de pilote', seul.join() === '1,0,0,1,-1', seul);
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
