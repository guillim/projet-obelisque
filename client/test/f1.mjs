// Monoplace : gros plans, niveaux de détail, vue de conduite ; plus rapide que les autres voitures, freine et tourne.
// Usage : node test/f1.mjs  → ../qa/f1-*.jpg ; sort en erreur si un contrôle échoue.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const img = n => p.screenshot({ path: `../qa/f1-${n}.jpg`, type: 'jpeg', quality: 88 });
const F1 = 6;
await p.evaluate(() => { window.__game.npcCalm(true); window.__game.render(); }); await img('0-depart');
const X = 70, Y = -48;
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{visibility:hidden}' });
for (const [n, dx, dy, dz, ty, fov, braque] of [['1-avant', 4.6, 1.5, 3.4, 0.5, 36, 0], ['2-arriere', -4.8, 1.7, 3.2, 0.5, 36, 0], ['3-profil', 0, 0.9, 6.2, 0.5, 40, 0], ['4-dessus', 1.5, 4.5, 2.5, 0.4, 44, -0.35]]) {
  await p.evaluate(([i, X, Y, dx, dy, dz, ty, fov, st]) => { const g = window.__game; g.setWalker({ x: 60, y: -60, vx: 0, vy: 0 }); g.setCar(i, { x: X, y: Y, h: 0, vx: 0, vy: 0, vf: 0, steer: st }); g.step(1); g.setCar(i, { steer: st }); g.render(); g.render(); g.shot(X + dx, dy, -Y + dz, X, ty, -Y, fov); }, [F1, X, Y, dx, dy, dz, ty, fov, braque]);
  await img(n);
}
for (const [n, d] of [['5-inter', 42], ['6-loin', 72]]) { await p.evaluate(([X, Y, d]) => { const g = window.__game, fov = 2 * Math.atan(3 / d) * 180 / Math.PI, a = 2.6; for (let k = 0; k < 2; k++) g.shot(X + Math.cos(a) * d, 2.5, -Y + Math.sin(a) * d, X, 0.5, -Y, fov); }, [X, Y, d]); await img(n); }
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{visibility:visible!important}' });
// au volant : on monte dedans comme dans les autres ; course de 4 s contre la voiture 0, toutes deux depuis l'arrêt sur la même ligne
const course = async i => { await p.evaluate(async i => { const g = window.__game; g.ai.forEach((a, k) => { a.gone = 1e9; a.st.x = 5000 + k * 40; a.st.y = 5000; });
    g.setCar(i, { x: -40, y: -90, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: -37.6, y: -90.5, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 200)); g.step(1); }, i);
  await p.keyboard.down('ArrowUp'); const r = await p.evaluate(i => { const g = window.__game, c = g.cars[i]; let t100 = 0; for (let k = 1; k <= 240; k++) { g.step(1); if (!t100 && c.vf >= 100 / 3.6) t100 = k / 60; } g.render(); return { conduit: g.driving(), d: c.y + 90, kmh: c.vf * 3.6, t100 }; }, i); if (i === F1) await img('7-conduite');
  await p.keyboard.up('ArrowUp'); await p.keyboard.down('ArrowDown'); r.arret = await p.evaluate(i => { const g = window.__game, c = g.cars[i], y0 = c.y; let k = 0; while (c.vf > 0.5 && k++ < 300) g.step(1); return c.y - y0; }, i); await p.keyboard.up('ArrowDown');
  await p.evaluate(async i => { const g = window.__game; g.setCar(i, { vx: 0, vy: 0, vf: 0 }); g.step(1); g.exit(); await new Promise(r => setTimeout(r, 200)); g.setCar(i, { x: 60, y: -60 + i * 6, vx: 0, vy: 0 }); g.step(1); }, i); return r; };
const a = await course(0), f = await course(F1);
ok('on conduit bien la monoplace', f.conduit === F1 && a.conduit === 0, [a.conduit, f.conduit]);
ok('nettement plus rapide que les autres (4 s départ arrêté)', f.kmh > a.kmh * 1.35 && f.d > a.d * 1.35 && f.t100 > 0 && f.t100 < (a.t100 || 4) * 0.7, { autre: a, f1: f });
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
