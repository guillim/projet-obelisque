// Temps d'image apparié A/B (règle 3b) : deux pages ouvertes côte à côte (A puis B, puis B puis A…), 20 paires de 6 images par vue,
// médiane des rapports B/A. Plus stable que deux passes de perf.mjs sur une machine chargée. Usage : node test/ab.mjs <A.html> <B.html>
import { chromium } from 'playwright';
const [A, B] = process.argv.slice(2), P = 20;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async f => { const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game); await p.waitForTimeout(2500);
  await p.evaluate(() => { const g = window.__game; let t = 1e6; g.setWalker({ x: 0, y: 60, vx: 0, vy: 0, h: 0 }, 0); for (let i = 0; i < 3600; i++) { t += 1000 / 60; g.clock(t); g.step(1); } }); return p; };
const pa = await open(A), pb = await open(B);
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5], 'camion': [42, -33, -0.6], 'oblique': [24.5, -45, 2.3, [-40, 24, 75, 5, 0, 0, 50]], 'visage': [24.5, -45, -1.2, 'face'] };
const run = (p, v) => p.evaluate(([x, y, yaw, cam]) => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
  g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); g.render();
  const c = cam === 'face' ? [x + Math.cos(yaw) * 0.9, 1.62, -(y + Math.sin(yaw) * 0.9), x, 1.58, -y, 30] : cam; const draw = c ? () => g.shot(...c) : () => g.render();
  draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < 6; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / 6; }, v);
const out = {};
for (const [n, v] of Object.entries(views)) { const r = [], ta = [], tb = [];
  for (let i = 0; i < P; i++) { let a, bb; if (i % 2) { a = await run(pa, v); bb = await run(pb, v); } else { bb = await run(pb, v); a = await run(pa, v); } r.push(bb / a); ta.push(a); tb.push(bb); }
  const med = x => x.slice().sort((p, q) => p - q)[x.length >> 1]; out[n] = { A: +med(ta).toFixed(1), B: +med(tb).toFixed(1), ratio: +((med(r) - 1) * 100).toFixed(1) + '%' }; console.log(n, JSON.stringify(out[n])); }
await b.close();
