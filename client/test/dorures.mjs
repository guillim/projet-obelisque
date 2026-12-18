// Éclairage et dorures (T16 D-4) : gros plans réverbère, candélabre, colonne rostrale, obélisque, fontaines, plus deux vues larges.
// Usage : node test/dorures.mjs [suffixe] [chemin de index.html]  → ../qa/dor-*.jpg ; affiche draw calls et triangles par vue, sort en erreur sur erreur de page.
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.clock(4000); });
// [nom, x, y, hauteur œil, cible x, cible y, cible hauteur, fov] en coordonnées de simulation
const vues = [
  ['reverbere', 11.2, 10.6, 1.65, 14.72, 14.74, 3.6, 45],
  ['reverbere-tete', 12.4, 12.6, 3.4, 14.72, 14.74, 5.0, 35],
  ['candelabre', 98.5, -9, 1.65, 104.34, -14.73, 3.4, 50],
  ['rostrale', 79.5, -11, 1.65, 85.64, -15.2, 4.0, 55],
  ['rostrale-socle', 82.6, -13.2, 1.65, 85.64, -15.2, 1.2, 50],
  ['obelisque-pointe', 30, 24, 1.65, 0, 0, 27.5, 10],
  ['obelisque-pied', 9.5, 6.5, 1.65, 0, 0, 2.5, 55],
  ['pyramidion', 14, 10, 24, 0, 0, 28.8, 14],
  ['fontaine-sud', 11, -50, 1.65, 0.4, -64.25, 2.6, 55],
  ['fontaine-figures', 5.5, -56, 1.65, 0.4, -64.25, 1.4, 50],
  ['fontaine-mur', 9, -58.5, 1.65, 4.5, -61.5, 0.7, 50],
  ['statue', 58, 108, 1.65, 67.51, 120.8, 7.5, 40],
];
const out = {};
for (const [n, x, y, h, tx, ty, th, fov] of vues) {
  await p.evaluate(([x, y, h, tx, ty, th, fov]) => window.__game.shot(x, h, -y, tx, th, -ty, fov), [x, y, h, tx, ty, th, fov]);
  await p.screenshot({ path: `../qa/dor-${n}${suf}.jpg`, type: 'jpeg', quality: 85 });
}
await p.evaluate(() => window.__game.shot(-60, 45, -110, 0, 0, -10, 50));
await p.screenshot({ path: `../qa/dor-large-ile${suf}.jpg`, type: 'jpeg', quality: 85 });
await p.evaluate(() => window.__game.shot(40, 14, 40, 0, 6, -40, 55));
await p.screenshot({ path: `../qa/dor-large-sud${suf}.jpg`, type: 'jpeg', quality: 85 });
// Budget : draw calls et triangles depuis les vues de jeu habituelles
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5], 'fontaine': [8, -52, 2.2] };
for (const [n, [x, y, yaw]] of Object.entries(views)) out[n] = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); return [r.calls, r.triangles]; }, [x, y, yaw]);
console.log(JSON.stringify(out), errs.length ? errs : 'sans erreur');
await b.close();
if (errs.length) process.exit(1);
