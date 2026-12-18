// Mobilier urbain (T16 D-3) : vues à hauteur d'œil (1,65 m) et vues d'ensemble, plus deux essais de collision en voiture.
// Couches temporaires (T16 D-6) : vues mob-d6-* des chantiers, de la tranchée, des clôtures, des blocs et des barrières Vauban,
// et une barrière renversée par une voiture rapide (elle bascule de travers, par-dessus son pied).
// Usage : node test/mobilier.mjs [suffixe]  → ../qa/mob-*.jpg ; sort en erreur si une collision attendue n'a pas lieu.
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
  ['bornes-allee-est', 66, 9, 1.65, 82, 15.5, 50],
  ['bornes-grille', 88, -6, 1.65, 96, 4, 55],
  ['potelets-blancs', -21, 30, 1.65, -25, 8, 50],
  ['metro-royale', 26, 163.5, 1.65, 34, 169.5, 50],
  ['bus-nord', -45, 150, 1.65, -70, 155.5, 50],
  ['morris-ouest', -50, 14, 1.65, -55.6, 21.4, 50],
  ['abri-bus', -20, 108, 1.65, -27, 119, 50],
  ['feu', -40, 25, 1.65, -45, 33, 50],
  ['arceaux', 40, 128, 1.65, 48.4, 133.5, 50],
  ['nord-ouest', -82, 96, 1.65, -94, 132, 55],
  ['tuileries', 98, 25, 1.65, 104, 36, 55],
  ['d6-chantier-sud-est', 48, -90, 1.65, 36, -102, 55],
  ['d6-chantier-nord-est', 36, 100, 1.65, 27, 110, 55],
  ['d6-chantier-fontaine', 22, 50, 1.65, 14, 62, 60],
  ['d6-tranchee', -20, -150, 3, -55, -160, 55],
  ['d6-tranchee-tag', -50, -150.5, 1.65, -55, -162, 60],
  ['d6-tranchee-coin', -22.5, -150.5, 1.65, -28, -156, 60],
  ['d6-tranchee-est', -24, -159, 2.2, -40, -159, 60],
  ['d6-tranchee-tunnel', -70, -159, 2.6, -95, -160, 55],
  ['d6-cloture-tuileries', 96, 70, 1.65, 105, 85, 60],
  ['d6-panneau-seul', 62, 132, 1.65, 65, 138.5, 55],
  ['d6-blocs-marine', 52, 160, 1.65, 52, 168, 60],
  ['d6-vauban-nord', 37, 134, 1.65, 34, 127, 55],
  ['d6-vauban-grille', 87.5, 12.5, 1.65, 93, 22, 55],
];
for (const [n, x, y, h, tx, ty, fov] of vues) {
  await p.evaluate(([x, y, h, tx, ty, fov]) => { const g = window.__game; g.shot(x, h, -y, tx, 0, -ty, fov); }, [x, y, h, tx, ty, fov]);
  await p.screenshot({ path: `../qa/mob-${n}${suf}.jpg`, type: 'jpeg', quality: 85 }); console.log(n);
}
await p.evaluate(() => window.__game.shot(40, 120, -10, 40, 0, -40, 55));
await p.screenshot({ path: `../qa/mob-dessus-est${suf}.jpg`, type: 'jpeg', quality: 85 });
await p.evaluate(() => window.__game.shot(-150, 70, -120, -20, 0, -10, 55));
await p.screenshot({ path: `../qa/mob-oblique${suf}.jpg`, type: 'jpeg', quality: 85 });
await p.evaluate(() => window.__game.shot(-30, 32, 118, -60, 0, 158, 50));
await p.screenshot({ path: `../qa/mob-d6-tranchee-dessus${suf}.jpg`, type: 'jpeg', quality: 85 });
// Collisions : une voiture lente est arrêtée par une borne ; une voiture rapide la couche ; un obstacle fixe (colonne Morris) l'arrête.
const res = await p.evaluate(async () => {
  const g = window.__game, out = {};
  const props = g.world.props, kinds = {}; for (const q of props) kinds[q.kind] = (kinds[q.kind] ?? 0) + 1; out.kinds = kinds;
  g.setCar(0, { x: 19.5, y: -40, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 50)); out.driving = g.driving(); out.mode = g.mode();
  // borne de l'allée est la plus proche de (80, 15.5), approchée par l'ouest (le long de la ligne) à 3 m/s puis à 15 m/s
  const k = props.findIndex(q => q.kind === 2 && Math.abs(q.y - 15.5) < 0.6 && q.x > 75 && q.x < 85); out.k = k;
  if (k >= 0) {
    const q = props[k];
    g.setCar(0, { x: q.x, y: q.y - 7, h: Math.PI / 2, vx: 0, vy: 2.5, vf: 2.5 }); for (let i = 0; i < 180; i++) g.step(1);
    out.slow = { carY: +g.cars[0].y.toFixed(2), bollardY: q.y, down: q.down };
  }
  const k2 = props.findIndex(q => q.kind === 2 && Math.abs(q.y + 15.5) < 0.6 && q.x > 75 && q.x < 85); out.k2 = k2;
  if (k2 >= 0) {
    const q = props[k2];
    g.setCar(0, { x: q.x, y: q.y + 9, h: -Math.PI / 2, vx: 0, vy: -15, vf: 15 }); let y0 = g.cars[0].y; for (let i = 0; i < 60 && !q.down; i++) g.step(1);
    out.fast = { down: q.down, carY0: +y0.toFixed(1), carY: +g.cars[0].y.toFixed(1), bollardY: q.y };
  }
  // barrière Vauban du nord de la demi-place, abordée par le nord à 14 m/s : elle se couche
  const kv = props.findIndex(q => q.kind === 4 && Math.abs(q.x - 34.7) < 0.5); out.kv = kv;
  if (kv >= 0) {
    const q = props[kv], nx = Math.sin(q.h), ny = -Math.cos(q.h);
    g.setCar(0, { x: q.x - nx * 9, y: q.y - ny * 9, h: Math.atan2(ny, nx), vx: nx * 14, vy: ny * 14, vf: 14 }); for (let i = 0; i < 60 && !q.down; i++) g.step(1);
    out.vauban = { down: q.down, dx: +q.dx.toFixed(2), dy: +q.dy.toFixed(2) };
  }
  return out;
});
console.log('collisions', JSON.stringify(res));
await new Promise(r => setTimeout(r, 450));
await p.evaluate(() => { const g = window.__game; g.setCar(0, { x: 19.5, y: -40, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.step(1); g.render(); g.shot(38, 1.65, -133, 34.7, 0.3, -127.2, 55); });
await p.screenshot({ path: `../qa/mob-d6-vauban-renversee${suf}.jpg`, type: 'jpeg', quality: 85 });
// Voiture conduite à cheval sur la bordure du terre-plein (revue D-2 : tangage et roulis de rendu, pas de caisse qui flotte)
await p.evaluate(() => { const g = window.__game; g.setCar(0, { x: 15.4, y: 18, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.step(1); g.render(); g.shot(19, 1.0, -11, 15.4, 0.5, -18, 40); });
await p.screenshot({ path: `../qa/mob-voiture-bordure${suf}.jpg`, type: 'jpeg', quality: 85 });
const ok = res.slow && !res.slow.down && res.slow.carY < res.slow.bollardY - 1 && res.fast && res.fast.down && res.vauban && res.vauban.down;
console.log(ok ? 'collisions OK' : 'COLLISIONS EN ÉCHEC');
console.log(errs.length ? 'ERREURS ' + JSON.stringify(errs) : 'aucune erreur de page');
await b.close();
if (!ok) process.exitCode = 1;
