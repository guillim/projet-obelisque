import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
const info = await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 36, y: -9, h: 1.4, vx: 0, vy: 0 }, 1.4); g.step(1); g.render(); g.setWalker({ x: 37.6, y: -0.4, vx: 0, vy: 0 }); g.step(2); g.setWalker({ x: 36.5, y: 48, vx: 0, vy: 0 }, 1.3); g.step(1); const r = g.render(); return { calls: r.calls, coins: document.getElementById('coins').textContent }; });
await p.screenshot({ path: '../qa/v4-pieces.jpg', type: 'jpeg', quality: 82 }); console.log(JSON.stringify(info), errs); await b.close();
