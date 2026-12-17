// Gros plans du sol (T16 D-1, marquages et bordures D-2) : yeux du conducteur (1,2 m) et du piéton (1,65 m), plus deux vues d'ensemble.
// Usage : node test/sol.mjs [suffixe]  → ../qa/sol-*.jpg
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test');
await p.waitForFunction(() => window.__game);
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); });
// [nom, x, y, hauteur œil, cible x, cible y, fov] en coordonnées de simulation
const vues = [
  ['chaussee-ouest', -99, 62, 1.2, -99, 42, 50],
  ['ile-dalles', -3, -28, 1.65, 1, -36, 50],
  ['demi-place-est', 48, -58, 1.65, 58, -68, 50],
  ['asphalte-so', -97, -18, 1.2, -97, -42, 50],
  ['promenade-sud', -50, -146, 1.65, -56, -162, 50],
  ['marine', -32, 141, 1.2, -12, 152, 50],
  ['depart', 44, 7, 1.65, 34, 0, 50],
  ['fontaine-sud', 8, -50, 1.65, 4, -58, 50],
  ['nord-ouest', -70, 120, 1.65, -85, 132, 50],
  // T16 D-2 : marquages et bordures
  ['zebre-avenue', -78, -4, 1.65, -88, 0, 50],
  ['zebre-grand', -60, 22, 1.65, -40, 33, 50],
  ['bordure-ile', -19, 30, 0.9, -15, 22, 50],
  ['bordure-angle', -50, 6, 1.2, -56, 14, 50],
  ['hachures', 58, 150, 1.65, 74, 155, 50],
  ['bus', -24, -60, 1.65, -27, -40, 50],
  ['podotactile', -84, -10, 1.65, -88, -12, 55],
];
for (const [n, x, y, h, tx, ty, fov] of vues) {
  const info = await p.evaluate(([x, y, h, tx, ty, fov]) => { const g = window.__game; g.shot(x, h, -y, tx, 0, -ty, fov); }, [x, y, h, tx, ty, fov]);
  await p.screenshot({ path: `../qa/sol-${n}${suf}.jpg`, type: 'jpeg', quality: 85 }); console.log(n, info ?? '');
}
await p.evaluate(() => window.__game.shot(-2, 330, 0, 0, 0, 0, 62));
await p.screenshot({ path: `../qa/sol-dessus${suf}.jpg`, type: 'jpeg', quality: 85 });
await p.evaluate(() => window.__game.shot(-150, 70, -120, -20, 0, -10, 55));
await p.screenshot({ path: `../qa/sol-oblique${suf}.jpg`, type: 'jpeg', quality: 85 });
console.log(errs.length ? 'ERREURS ' + JSON.stringify(errs) : 'aucune erreur de page');
await b.close();
