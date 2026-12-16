// T7 — décor vu de près, à hauteur de joueur : sol, arbres, fontaine, colonne rostrale, façade, kiosque, pavillon, chevaux.
// Usage : node test/env.mjs [préfixe]   (préfixe par défaut « e- » → qa/e-*.jpg)
import { chromium } from 'playwright';
const pre = process.argv[2] ?? 'e-';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => { const g = window.__game; const st = document.createElement('style'); st.textContent = 'body > :not(#gl) { display: none !important }'; document.head.appendChild(st); g.setWalker({ x: 60, y: -150, vx: 0, vy: 0 }); g.step(1); });
// [nom, caméra (x, hauteur, y de simulation), cible (x, hauteur, y), angle de champ]
const views = [
  ['sol', [19, 1.6, -30], [8, 0.3, -10], 50], ['sol-pres', [-22, 1.1, 20], [-17, 0.2, 26], 50], ['trottoir', [70, 1.6, 158], [90, 0.5, 168], 50],
  ['arbres', [-100, 1.7, -112], [-118, 5.5, -120], 50], ['fontaine', [10, 1.7, 49], [0, 3.2, 64], 50], ['fontaine-pres', [4, 1.7, 56.5], [0, 2.2, 64], 50],
  ['colonne', [20, 1.7, 114], [40, 3, 123], 50], ['candelabre', [-86, 1.7, 19], [-89.58, 3, 22.84], 50], ['facade', [40, 1.7, 160], [52, 7, 175], 50],
  ['kiosque', [41, 1.7, 163], [48, 1.4, 169], 50], ['pavillon', [60, 1.7, 110], [67.5, 4, 120.8], 50], ['chevaux', [-95, 1.7, 5], [-107.9, 5, 15.2], 50],
  ['obelisque', [9, 1.7, -9], [0, 4, 0], 55], ['sud', [8, 1.7, -160], [0, 1, -230], 50],
];
for (const [name, c, t, fov] of views) {
  const info = await p.evaluate(([c, t, fov]) => { const g = window.__game, r = g.render(); g.shot(c[0], c[1], -c[2], t[0], t[1], -t[2], fov); return { calls: r.calls, tris: r.triangles }; }, [c, t, fov]);
  await p.screenshot({ path: `../qa/${pre}${name}.jpg`, type: 'jpeg', quality: 84 }); console.log(pre + name, JSON.stringify(info));
}
console.log('console', JSON.stringify(errs)); await b.close();
