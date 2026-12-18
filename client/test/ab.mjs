// Temps d'image A/B apparié (règle 3b) : deux builds dans le même navigateur (SwiftShader), chaque vue mesurée sur A puis B coup
// sur coup (ordre alterné), médiane des rapports B/A. Vues de jeu (joueur posé, caméra du jeu) et caméras fixes (`f-…`).
// Usage : node test/ab.mjs <A index.html absolu> <B index.html absolu> [paires = 20] [vues séparées par des virgules]
// Bruit A/A sur une machine partagée : ±5 à 8 % à 8 paires, ±1 à 3 % à 16–24 paires.
import { chromium } from 'playwright';
const [fa, fb, nPairs = '20', onlyV] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async f => { const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(5000);
  await p.evaluate(() => { const g = window.__game; g.clock(4000); }); return p; };
const A = await open(fa), B = await open(fb);
const c = ([x, y, h, tx, ty, th, fov]) => [x, h, -y, tx, th, -ty, fov];
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5],
  'f-oblique': c([-60, -110, 45, 0, -10, 0, 50]), 'f-ile': c([13, -50, 1.65, 0.4, -64.25, 3.0, 55]), 'f-palais': c([22, 140, 1.65, 62, 175, 11, 60]), 'f-guerite': c([56, 104, 1.65, 67.51, 120.8, 6.5, 40]),
  'f-obelisque': c([22, 16, 1.65, 0, 0, 14, 45]), 'f-statue': c([62.5, 113.5, 3.2, 67.51, 120.8, 7.8, 42]), 'f-bassin': c([-10.5, -61.5, 1.4, -7.2, -64.5, 0.6, 55]), 'f-balustrade': c([-80.5, 52, 1.5, -85, 56, 0.7, 55]),
  'f-fontaine': c([-12.2, -50, 1.65, 0.4, -64.25, 3.0, 55]) };
const names = Object.keys(views).filter(n => !onlyV || onlyV.split(',').includes(n));
const meas = (p, v) => p.evaluate(v => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
  let draw; if (v.length === 3) { g.setWalker({ x: v[0], y: v[1], h: v[2], vx: 0, vy: 0 }, v[2]); g.step(1); draw = () => g.render(); } else { g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); draw = () => g.shot(...v); }
  draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now(); for (let i = 0; i < 6; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / 6; }, v);
const r = {};
for (let k = 0; k < +nPairs; k++) for (const n of names) {
  let a, bb; if (k % 2) { bb = await meas(B, views[n]); a = await meas(A, views[n]); } else { a = await meas(A, views[n]); bb = await meas(B, views[n]); }
  (r[n] ??= []).push([a, bb]);
}
const med = x => { const s = [...x].sort((u, v) => u - v); return s[s.length >> 1]; };
for (const n of names) console.log(n.padEnd(13), 'A', med(r[n].map(x => x[0])).toFixed(1), 'B', med(r[n].map(x => x[1])).toFixed(1), 'B/A', ((med(r[n].map(x => x[1] / x[0])) - 1) * 100).toFixed(1) + ' %');
await b.close();
