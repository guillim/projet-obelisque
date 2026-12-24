// Frein à main, dérapage et tonneau en jeu (règles : shared/drift.ts) : bouton tenu au pouce droit pendant que le gauche conduit, voiture en
// travers, fumée ; trop serré, tonneau, dégâts, puis on repart ; moto : pilote jeté à terre, qui se relève.
// Usage : node test/drift.mjs  → ../qa/drift-*.jpg ; sort en erreur si un contrôle échoue. Dure environ une minute.
import { lancer } from './navigateur.mjs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const img = n => p.screenshot({ path: `../qa/drift-${n}.jpg`, type: 'jpeg', quality: 88 });
// Comme en jeu : l'horloge avance avec les pas, et la caméra suit librement (render(true)) au lieu d'être recalée derrière la voiture
await p.evaluate(() => { const g = window.__game; let t = performance.now(); window.film = (n, voir = true) => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); } if (voir) g.render(true); return t; }; g.npcCalm(true); g.ai.forEach((a, k) => { a.gone = 1e9; a.st.x = 5000 + k * 40; a.st.y = 5000; }); g.render(); });
const monter = i => p.evaluate(async i => { const g = window.__game; g.setCar(i, { x: 20, y: 60, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 20, y: 57.7, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 200)); g.step(1); return g.driving(); }, i);
const cdp = await p.context().newCDPSession(p);
const doigts = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y, id]) => ({ x, y, id })) });
const frein = async () => { const r = await p.evaluate(() => { const r = document.getElementById('frein').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); return [...r, 2]; };
/** Lance la voiture à v m/s sur la grande place, joystick à fond avant et de côté (dx), frein à main tenu ; n pas. */
const virage = (v, h = Math.PI) => p.evaluate(([v, h]) => { const g = window.__game, i = g.driving(); g.setCar(i, { x: 48, y: -22, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, vf: v, steer: 0, slip: 0 }); g.step(1); }, [v, h]);
const pas = (n, stop) => p.evaluate(([n, stop]) => { const g = window.__game, i = g.driving(); let lat = 0, ton = 0, k = 0; for (; k < n; k++) { film(1, k % 4 === 0); const c = g.cars[i], d = g.drift(i); lat = Math.max(lat, Math.abs(Math.atan2(c.slip, c.vf)) * 57.3); if (d.t > 0) ton++; if (stop && d.t > 0 && d.t < stop) break; } film(0);
  const c = g.cars[i]; return { i: g.driving(), lat: Math.round(lat), ton, vf: +c.vf.toFixed(1), v: +Math.hypot(c.vx, c.vy).toFixed(1), degats: g.degats(i) }; }, [n, stop ?? 0]);

ok('on monte dans une voiture', await monter(0) === 0); await p.evaluate(() => { const g = window.__game; g.step(10); g.render(); });
const F = await frein(), J = [140, 250, 1];
ok('le bouton FREIN À MAIN est visible au volant', F[0] > 422 && F[1] > 195, F);
// joystick d'abord, puis le frein à main de l'autre pouce
await virage(20); await doigts('touchStart', [J]); await doigts('touchMove', [[J[0] + 44, J[1] - 26, 1]]); await pas(4);
await doigts('touchStart', [[J[0] + 44, J[1] - 26, 1], F]);
const d = await pas(26); await pas(14); await img('1-derapage'); ok('les deux pouces : la voiture part en travers, sans tonneau à 72 km/h', d.lat > 20 && d.ton === 0 && d.degats === 0, d);
ok('le bouton tenu est allumé', await p.evaluate(() => document.getElementById('frein').classList.contains('on')));
await doigts('touchEnd', [F]); await pas(50);   // seul le pouce droit se lève
const l = await pas(30); l.frein = await p.evaluate(() => document.getElementById('frein').classList.contains('on')); l.ou = await p.evaluate(() => { const c = window.__game.cars[0]; return [c.x, c.y, c.steer]; }); ok('bouton lâché, joystick tenu : elle reprend sa route', l.lat < 14 && l.vf > 8, l);
await doigts('touchEnd', []);
// à l'arrêt, frein à main tenu et gaz : elle patine sur place, et tourne autour de ses roues avant dès que le volant est tourné
const surPlace = async (n, dx) => { await p.evaluate(() => { const g = window.__game, i = g.driving(); g.setCar(i, { x: 40, y: 0, h: 1, vx: 0, vy: 0, vf: 0, steer: 0, slip: 0 }); film(2); }); await doigts('touchStart', [F]); await doigts('touchStart', [J, F]); await doigts('touchMove', [[J[0] + dx, J[1] - 50, 1], F]);
  return p.evaluate(n => { const g = window.__game, i = g.driving(); let tours = 0, loin = 0, h = g.cars[i].h; for (let k = 0; k < n; k++) { film(1, k % 4 === 0 || k > n - 45); const c = g.cars[i], d = c.h - h; tours += Math.atan2(Math.sin(d), Math.cos(d)) / 6.2832; h = c.h; loin = Math.max(loin, Math.hypot(c.x - 40, c.y)); } film(0); return { tours: +tours.toFixed(2), loin: +loin.toFixed(2), k: +g.patine(i).k.toFixed(2), fumee: g.fx.stats(film(0)).vivantes, degats: g.degats(i) }; }, n); };
const droit = await surPlace(90, 0); await img('6-patine'); await doigts('touchEnd', []); ok('à l\'arrêt, frein à main et gaz : les roues patinent, elle reste sur place dans la fumée', Math.abs(droit.tours) < 0.02 && droit.loin < 0.3 && droit.k > 0.9 && droit.fumee > 25, droit);
const rond = await surPlace(200, 50); await img('7-sur-place'); ok('volant tourné : elle tourne sur place, plus d\'un tour en 3 s, sans s\'éloigner ni s\'abîmer', rond.tours < -1 && rond.loin < 3.2 && rond.fumee > 25 && rond.degats === 0, rond);
await doigts('touchEnd', [F]); await doigts('touchMove', [[J[0], J[1] - 50, 1]]); const part = await pas(60); await doigts('touchEnd', []); ok('frein à main lâché, gaz tenus : elle part', part.vf > 5, part);
// trop serré, trop vite
await virage(33); await doigts('touchStart', [J, F]); await doigts('touchMove', [[J[0] + 52, J[1] - 8, 1], F]);
const t = await pas(120, 0.75); await img('2-tonneau'); await pas(16); await img('3-tonneau'); ok('à 119 km/h, volant à fond : tonneau, compté comme un choc', t.ton > 0 && t.i === 0 && t.degats === 1, t);
await doigts('touchEnd', []); await pas(90); await img('4-apres');
await doigts('touchStart', [J]); await doigts('touchMove', [[J[0], J[1] - 50, 1]]); const a = await pas(90); await doigts('touchEnd', []);
ok('après le tonneau on repart, voiture abîmée', a.i === 0 && a.vf > 5 && a.degats === 1, a);
// moto
await p.evaluate(async () => { const g = window.__game, i = g.driving(); g.setCar(i, { vx: 0, vy: 0, vf: 0 }); g.step(1); g.exit(); await new Promise(r => setTimeout(r, 200)); g.setCar(i, { x: 60, y: 20 }); g.step(1); });
ok('on monte sur la moto', await monter(7) === 7);
await virage(38); await doigts('touchStart', [J, F]); await doigts('touchMove', [[J[0] + 52, J[1] - 8, 1], F]);
const m = await p.evaluate(() => { const g = window.__game; let k = 0; while (g.driving() === 7 && k++ < 150) { g.step(1); if (k % 5 === 0) g.render(); } for (let j = 0; j < 20; j++) { g.step(1); g.render(); } return { k, conduit: g.driving(), mode: g.mode(), n: g.degats(7) }; });
await img('5-moto'); await doigts('touchEnd', []); ok('moto : elle bascule, le pilote est jeté à terre', m.conduit === -1 && m.mode === 'foot' && m.n >= 1, m);
ok('il se relève et marche', await p.evaluate(() => { const g = window.__game; for (let k = 0; k < 420; k++) g.step(1); g.render(); return g.meBody.down <= 0 && g.meBody.tilt < 0.3; }));
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
