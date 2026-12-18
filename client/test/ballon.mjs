import { chromium } from 'playwright';
import fs from 'node:fs';
// Ballon cœur (T25), hors ligne, caméra du jeu : j'attrape le ballon au poteau, je monte à 10 m, je dérive au joystick (touche Z/W),
// je redescends seul et me pose sur mes pieds ; le ballon s'envole, un autre reparaît au poteau 60 s plus tard.
// Images : qa/b-seq-ballon.jpg (planche : attraper, monter, en haut, dériver, descendre, posé), qa/b-cote.jpg (vu de côté, ombre au sol), qa/b-promeneur.jpg (un promeneur au ballon),
// qa/b-poteaux.jpg (ballons aux poteaux), qa/b-pres.jpg (pose « pendu à la ficelle », de près), qa/b-pavillon.jpg et qa/b-obelisque.jpg (descente au-dessus du décor haut).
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
await p.evaluate(() => { const g = window.__game, w = g.walker, a = g.meBody.fly.alt; g.render(); g.shot(w.x - 5.2, a + 2.3, -(w.y - 4.2), w.x, a + 2.9, -w.y, 50); });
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
// B40 : après un coup de poing avec un pas vers la cible, le ballon reste attrapable (le pas fini n'est plus un geste en cours ; le test vérifie le pas, pas le coup, compté selon l'horloge du rendu) ; promeneur 6, seul (un membre de groupe rejoindrait son meneur)
{ const r = await p.evaluate(([x, y]) => { const g = window.__game, h = 0.35; g.setWalker({ x: x - 1.0, y, vx: 0, vy: 0, h }, h);
    const q = g.peds[6]; Object.assign(q.st, { x: x - 1.0 + Math.cos(h) * 1.9, y: y + Math.sin(h) * 1.9, vx: 0, vy: 0, h: h + Math.PI }); Object.assign(q, { wait: 3, stag: 0, down: 0, tilt: 0, safe: 0, tk: 0, lull: 0 });
    const x0 = g.walker.x; g.step(1); g.punch(); return { x0, dur: g.meBody.lg.dur }; }, spot);
  await sleep(1500);
  const after = await p.evaluate(() => { const g = window.__game; return { x: g.walker.x, dur: g.meBody.lg.dur, near: g.nearBal(), stag: g.peds[6].stag, pc: g.peds[6].pc.n }; });
  await p.evaluate(() => window.__game.grabBalloon()); await sleep(400);
  const fl = await st();
  check('après un coup de poing avec un pas vers la cible, le ballon s\'attrape (B40)', r.dur > 0 && after.x - r.x0 > 0.3 && after.dur === 0 && after.near === 0 && fl.ph === 1, JSON.stringify({ r, after, fl }));
  await p.evaluate(() => { const g = window.__game; g.meBody.fly.ph = 0; g.meBody.fly.alt = 0; g.meBody.z = 0; g.step(60 * 61); }); }   // posé, poteau regarni pour la suite
// Mêmes règles pour tous : un promeneur prend un ballon et s'envole
await p.evaluate(() => { const g = window.__game, pd = g.peds[3]; pd.st.x = 70.8; pd.st.y = 4; pd.st.vx = pd.st.vy = 0; g.pedFly(3, 2); });
await sleep(4500);
const pf = await p.evaluate(() => { const g = window.__game, pd = g.peds[3]; g.render(); g.shot(pd.st.x - 11, 5, -(pd.st.y - 11), pd.st.x, pd.fly.alt + 1.8, -pd.st.y, 45); return pd.fly.alt; });
await p.screenshot({ path: '../qa/b-promeneur.jpg', type: 'jpeg', quality: 82 });
check('un promeneur s\'envole aussi', pf > 3, `${pf}`);
// Rien ne se traverse en vol (revue T25) : descente lâchée au-dessus d'un pavillon (toit 6,6 m, statue 10 m) et du piédestal de
// l'obélisque ; le corps glisse hors de l'aplomb sans saut et se pose dehors. Image : qa/b-pavillon.jpg (glisse au bord du toit).
const PAV = [85.64, 86.79];
for (const [label, x, y, img] of [['du pavillon', PAV[0] + 0.4, PAV[1] + 0.2, '../qa/b-pavillon.jpg'], ['de l\'obélisque', 1.9, 1.9, '../qa/b-obelisque.jpg']]) {
  const r = await p.evaluate(([x, y]) => {
    const g = window.__game, f = g.meBody.fly; g.setWalker({ x, y, vx: 0, vy: 0 }); f.ph = 3; f.alt = 10; f.t = 0;
    let step = 0, k = 0, shotAt = null;
    for (; k < 60 * 40 && f.ph !== 0; k++) {
      const x0 = g.walker.x, y0 = g.walker.y, a0 = f.alt; window.__t += 1000 / 60; g.clock(window.__t); g.step(1);
      step = Math.max(step, Math.hypot(g.walker.x - x0, g.walker.y - y0, f.alt - a0));
      if (!shotAt && f.alt < 7.2) shotAt = [g.walker.x, g.walker.y, f.alt];
    }
    return { step, k, x: g.walker.x, y: g.walker.y, ph: f.ph, shotAt };
  }, [x, y]);
  const out = label === 'du pavillon' ? Math.max(Math.abs(r.x - PAV[0]), Math.abs(r.y - PAV[1])) > 3.5 + 0.4 : Math.max(Math.abs(r.x), Math.abs(r.y)) > 4.7 + 0.4;
  check(`descente au-dessus ${label} : glisse hors de l'aplomb sans saut (< 0,2 m par pas) et se pose dehors`, r.step < 0.2 && r.ph === 0 && out, JSON.stringify(r));
  // image : on rejoue jusqu'au moment où il passe le bord, vu de côté
  await p.evaluate(([x, y]) => { const g = window.__game, f = g.meBody.fly; g.setWalker({ x, y, vx: 0, vy: 0 }); f.ph = 3; f.alt = 10; f.t = 0; for (let k = 0; k < 60 * 4.2; k++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } }, [x, y]);
  // vu de profil, perpendiculairement à la glissade (pavillon : vers +x, vu depuis -y ; obélisque : vers +y, vu depuis +x)
  await p.evaluate(pv => { const g = window.__game, w = g.walker, a = g.meBody.fly.alt; g.render();
    if (pv) g.shot(w.x - 2, a + 3.5, -(w.y - 16), w.x - 2, a + 1.2, -w.y, 45); else g.shot(w.x + 16, a + 3.5, -(w.y - 2), w.x, a + 1.2, -(w.y - 2), 45); }, label === 'du pavillon');
  await p.screenshot({ path: img, type: 'jpeg', quality: 82 });
  await p.evaluate(() => { const g = window.__game, f = g.meBody.fly; for (let k = 0; k < 60 * 30 && f.ph !== 0; k++) g.step(1); });
}
// Poteaux tenus par le serveur, côté client (le serveur lui-même : test/multi.mjs) : état reçu à l'arrivée, puis prise refusée
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 34, y: -64, vx: 0, vy: 0 }); g.net.onBalloons([0, 42, 0, 0]); g.step(2); });
check('état des poteaux reçu du serveur : poteau vide, pas de bouton', await p.evaluate(() => { const g = window.__game; return g.balloons.left[1] > 41 && g.nearBal() === -1; }));
await p.evaluate(() => { const g = window.__game; g.balloons.left[1] = 0; g.step(2); g.grabBalloon(); g.step(3); g.net.onBalloonNo(1, -1); g.step(30); });
check('prise refusée par le serveur : on lâche à peine décollé et l\'on retombe debout', await p.evaluate(() => { const g = window.__game; return g.meBody.fly.ph === 0 && g.meBody.fly.alt === 0 && g.meBody.z === 0 && g.meBody.down === 0; }));
// Planche : 2 rangées de 4
const imgs = shots.map(([f, l]) => ['data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'), l]);
const q = await b.newPage({ viewport: { width: 4 * 560, height: 2 * 260 } });
await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${imgs.map(([s, l]) => `<div style="width:560px;height:260px;position:relative"><img src="${s}" style="width:560px;height:260px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:600 18px sans-serif;text-shadow:0 1px 3px #000">${l}</b></div>`).join('')}</body>`);
await q.screenshot({ path: '../qa/b-seq-ballon.jpg', type: 'jpeg', quality: 82 }); await q.close();
for (const [f] of shots) fs.unlinkSync(f);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
