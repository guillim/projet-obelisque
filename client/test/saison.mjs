// Usure et saison (T16 D-5) : guérites propres / noircies, balustrades (coulures, section manquante), arbres nus, feuilles,
// flaques, tags, drapeaux, grue et grande roue, ciel couvert ; vues larges ; budget par vue de jeu.
// Usage : node test/saison.mjs [suffixe] [chemin de index.html]  → ../qa/sai-*.jpg ; sort en erreur sur erreur de page.
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
p.setDefaultTimeout(240000);
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.clock(4000); });
// [nom, x, y, hauteur œil, cible x, cible y, cible hauteur, fov] en coordonnées de simulation
const vues = [
  ['guerite-lille', 50, 100, 1.65, 67.51, 120.8, 4.5, 55],        // restaurée
  ['guerite-rouen', -50, 100, 1.65, -67.12, 120.6, 4.5, 55],      // noircie
  ['guerites-sud', 0, -95, 1.65, 0, -125, 4, 100],                // Bordeaux et Marseille, toutes deux noircies, depuis la chaussée
  ['guerites-est', 60, 60, 1.65, 80, 110, 4, 75],                 // Strasbourg et Lille (propres)
  ['balustrade-trou', -76, -54, 1.65, -85, -64.2, 0.7, 55],
  ['balustrade-pres', -80.5, 40, 1.65, -84.9, 47, 0.8, 50],
  ['arbres-tuileries', 96, 24, 1.65, 130, 40, 7, 60],
  ['arbres-ouest', -96, -34, 1.65, -135, -50, 7, 60],
  ['flaques', 4, -31, 1.65, -6, -46, 0, 60],
  ['flaque-pres', 0.5, -34, 1.65, -3, -37.5, 0, 55],              // reflet net, bord mouillé (revue de D-5)
  ['feuilles-dessus', -83, 35, 6, -84.9, 38, 0, 60],              // congères des deux côtés d'une balustrade, touffes d'herbe
  ['feuilles', -82, 25, 1.65, -84.5, 31, 0, 55],
  ['drapeaux', 30, 140, 1.65, 58, 186, 26, 45],
  ['horizon-est', 40, 40, 1.65, 250, 120, 30, 55],
  ['tag-tuileries', 95, -60, 1.65, 106.8, -70, 1.2, 50],
];
for (const [n, x, y, h, tx, ty, th, fov] of vues) {
  await p.evaluate(([x, y, h, tx, ty, th, fov]) => window.__game.shot(x, h, -y, tx, th, -ty, fov), [x, y, h, tx, ty, th, fov]);
  await p.screenshot({ path: `../qa/sai-${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
}
for (const [n, a] of [['large-nord', [0, 40, 30, 0, 6, -140, 60]], ['large-ile', [-60, 45, -110, 0, 0, -10, 50]], ['large-sud', [40, 14, 40, 0, 6, -40, 55]]]) {
  await p.evaluate(a => window.__game.shot(...a), a);
  await p.screenshot({ path: `../qa/sai-${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
}
// Budget : draw calls et triangles depuis les vues de jeu habituelles
const out = {};
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5], 'fontaine': [8, -52, 2.2] };
for (const [n, [x, y, yaw]] of Object.entries(views)) out[n] = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); return [r.calls, r.triangles]; }, [x, y, yaw]);
console.log(JSON.stringify(out), errs.length ? errs : 'sans erreur');
await b.close();
if (errs.length) process.exit(1);
