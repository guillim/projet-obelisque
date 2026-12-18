import { chromium } from 'playwright';
import fs from 'node:fs';
// Ballon cœur (T25), hors ligne, caméra du jeu : j'attrape le ballon au poteau, je monte à 10 m, je dérive au joystick (touche Z/W),
// je redescends seul et me pose sur mes pieds ; le ballon s'envole, un autre reparaît au poteau 60 s plus tard.
// Images : qa/b-seq-ballon.jpg (planche : attraper, monter, en haut, dériver, descendre, posé), qa/b-cote.jpg (vu de côté, ombre au sol), qa/b-promeneur.jpg (un promeneur au ballon),
// qa/b-poteaux.jpg (ballons aux poteaux), qa/b-pres.jpg (pose « pendu à la ficelle », de près).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 180000 }); await p.waitForFunction(() => window.__game, null, { timeout: 180000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const st = () => p.evaluate(() => { const g = window.__game, f = g.meBody.fly; return { x: +g.walker.x.toFixed(2), y: +g.walker.y.toFixed(2), alt: +f.alt.toFixed(2), ph: f.ph, mode: g.mode(), near: g.nearBal() }; });
const shots = []; const snap = async (label) => { const f = `../qa/b-tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); shots.push([f, label]); };

// Vue des poteaux (demi-place, le long du terre-plein)
const spot = await p.evaluate(() => { const g = window.__game, [x, y] = [29, 12]; g.setWalker({ x: x - 4, y: y - 1.2, vx: 0, vy: 0, h: 0 }, 0.25); return [x, y]; });
await sleep(300);
await p.evaluate(([x, y]) => window.__game.shot(x - 9, 3.2, -(y - 5), x, 2.2, -y, 40), spot);
await p.screenshot({ path: '../qa/b-poteaux.jpg', type: 'jpeg', quality: 82 });
// Au poteau : le bouton BALLON apparaît
await p.evaluate(([x, y]) => window.__game.setWalker({ x: x - 1.0, y, vx: 0, vy: 0, h: 0 }, 0.35), spot); await sleep(100);
let s = await st(); check('près du poteau : ballon à portée', s.near === 0, JSON.stringify(s));
check('le bouton BALLON est affiché', await p.evaluate(() => getComputedStyle(document.getElementById('balloon')).display !== 'none'));
await snap('au poteau');
await p.evaluate(() => window.__game.grabBalloon()); await sleep(400); await snap('attrape');
s = await st(); check('attrapé : on décolle', s.ph === 1 && s.alt > 0.2, JSON.stringify(s));
check('pas de voiture en vol', await p.evaluate(() => { const g = window.__game; g.enter(); g.step(2); return g.mode() === 'foot'; }));
check('en vol, plus de bouton de geste', await p.evaluate(() => getComputedStyle(document.getElementById('punch')).display === 'none'));
await sleep(2600); await snap('monte'); s = await st(); const a1 = s.alt;
await sleep(5600); s = await st(); check('à 10 m (pas plus)', s.alt === 10 && s.ph === 2, JSON.stringify(s)); await snap('en haut');
const x0 = s.x, y0 = s.y;
await p.keyboard.down('KeyW'); await sleep(5000); await snap('dérive'); await p.keyboard.up('KeyW');
s = await st(); const dr = Math.hypot(s.x - x0, s.y - y0);
check('dérive au joystick à l\'allure de la marche', dr > 4 && dr < 5 * 1.6, `${dr.toFixed(2)} m en 5 s`);
await sleep(3500); s = await st(); check('redescend seul', s.ph === 3 && s.alt < 10, JSON.stringify(s));
// Vue de côté en descente : le corps pend à la ficelle, ombre au sol
await p.evaluate(() => { const g = window.__game, w = g.walker, a = g.meBody.fly.alt; g.render(); g.shot(w.x - 14, a * 0.7 + 2.5, -(w.y - 14), w.x, a + 1.8, -w.y, 45); });
await p.screenshot({ path: '../qa/b-cote.jpg', type: 'jpeg', quality: 82 });
await p.evaluate(() => { const g = window.__game, w = g.walker, a = g.meBody.fly.alt; g.render(); g.shot(w.x - 4.2, a + 2.2, -(w.y - 3.4), w.x, a + 2.2, -w.y, 50); });
await p.screenshot({ path: '../qa/b-pres.jpg', type: 'jpeg', quality: 82 });
await sleep(10); const t0 = s.alt; await sleep(2000); s = await st();
check('descente à environ 1 m/s', Math.abs((t0 - s.alt) / 2 - 1) < 0.1, `${((t0 - s.alt) / 2).toFixed(2)} m/s`);
await snap('descend');
await sleep(9000); s = await st(); check('posé sur ses pieds', s.ph === 0 && s.alt === 0 && s.mode === 'foot', JSON.stringify(s));
await sleep(500); await snap('posé (le ballon s\'envole)');
check('montée lisible (1–8 m à 3 s)', a1 > 1 && a1 < 8, `${a1}`);
const dc = await p.evaluate(() => window.__game.render().calls);
check('appels de dessin raisonnables', dc <= 145, `${dc}`);
// Réapparition au poteau 60 s plus tard (simulation seule)
check('le poteau est vide', await p.evaluate(() => window.__game.balloons.left[0] > 0));
await p.evaluate(() => window.__game.step(60 * 61));
check('un nouveau ballon est revenu au poteau', await p.evaluate(() => window.__game.balloons.left[0] === 0));
// Mêmes règles pour tous : un promeneur prend un ballon et s'envole
await p.evaluate(() => { const g = window.__game, pd = g.peds[3]; pd.st.x = 70.8; pd.st.y = 4; pd.st.vx = pd.st.vy = 0; g.pedFly(3, 2); });
await sleep(4500);
const pf = await p.evaluate(() => { const g = window.__game, pd = g.peds[3]; g.render(); g.shot(pd.st.x - 11, 5, -(pd.st.y - 11), pd.st.x, pd.fly.alt + 1.8, -pd.st.y, 45); return pd.fly.alt; });
await p.screenshot({ path: '../qa/b-promeneur.jpg', type: 'jpeg', quality: 82 });
check('un promeneur s\'envole aussi', pf > 3, `${pf}`);
// Planche : 2 rangées de 4
const imgs = shots.map(([f, l]) => ['data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'), l]);
const q = await b.newPage({ viewport: { width: 4 * 560, height: 2 * 260 } });
await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${imgs.map(([s, l]) => `<div style="width:560px;height:260px;position:relative"><img src="${s}" style="width:560px;height:260px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:600 18px sans-serif;text-shadow:0 1px 3px #000">${l}</b></div>`).join('')}</body>`);
await q.screenshot({ path: '../qa/b-seq-ballon.jpg', type: 'jpeg', quality: 82 }); await q.close();
for (const [f] of shots) fs.unlinkSync(f);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
