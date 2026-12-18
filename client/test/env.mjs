// Réalisme de l'environnement (T7) : gros plans des figures sculptées, des proues rostrales, du fût de l'obélisque, du piédestal,
// des guérites et des façades nord, plus le coût d'image (SwiftShader) sur des vues caméra fixes, dont l'oblique et l'île.
// Usage : node test/env.mjs [suffixe] [chemin de index.html] [perf]  → ../qa/env-*.jpg ; « perf » ne fait que mesurer (deux passes).
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
const perfOnly = process.argv[4] === 'perf';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: perfOnly ? 1 : 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
const t0 = Date.now(); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); console.log('chargement', Date.now() - t0, 'ms');
await p.waitForTimeout(4000);   // figures sculptées calculées après la construction de la scène, une par tâche
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.clock(4000); });
// [nom, x, y, hauteur œil, cible x, cible y, cible hauteur, fov] en coordonnées de simulation
const vues = [
  ['triton', 11.6, -62.2, 1.65, 6.4, -64.25, 1.2, 45],
  ['fontaine-pied', 7.5, -57.5, 1.65, 1.6, -62.6, 1.6, 50],
  ['fontaine', 13, -50, 1.65, 0.4, -64.25, 3.0, 55],
  ['statue', 62.5, 113.5, 3.2, 67.51, 120.8, 7.8, 42],
  ['statue-loin', 56, 104, 1.65, 67.51, 120.8, 6.5, 40],
  ['guerite-mur', 61, 112, 1.65, 67.51, 120.8, 2.6, 52],
  ['rostrale-proues', 82.2, -12.8, 2.2, 85.64, -15.2, 4.4, 42],
  ['obelisque-fut', 5.8, 4.2, 2.0, 0, 0, 9.5, 40],
  ['obelisque', 22, 16, 1.65, 0, 0, 14, 45],
  ['palais-oblique', 22, 140, 1.65, 62, 175, 11, 60],
  ['palais-pres', 38, 160, 1.65, 50, 175, 9, 62],
  ['palais-corniche', 44, 166, 1.65, 50, 175, 19, 45],
];
// vues fixes du coût d'image : œil, oblique sur l'île, l'île de près, le nord
const perfViews = [['oeil-ile', -6, -34, 1.65, 0, 0, 3, 55], ['oblique', -60, -110, 45, 0, -10, 0, 50], ['ile', 13, -50, 1.65, 0.4, -64.25, 3.0, 55],
  ['palais', 22, 140, 1.65, 62, 175, 11, 60], ['guerite', 56, 104, 1.65, 67.51, 120.8, 6.5, 40]];
const camArgs = ([x, y, h, tx, ty, th, fov]) => [x, h, -y, tx, th, -ty, fov];
const only = process.env.ONLY?.split(',');   // ONLY=triton,statue : seulement ces gros plans, sans mesure
if (!perfOnly) for (const [n, ...v] of vues.filter(([n]) => !only || only.includes(n))) {
  await p.evaluate(a => { window.__game.shot(...a); }, camArgs(v));
  await p.screenshot({ path: `../qa/env-${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
}
const out = {};
if (!only) for (let pass = 0; pass < (perfOnly ? 2 : 1); pass++) for (const [n, ...v] of perfViews) {
  const r = await p.evaluate(a => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
    g.shot(...a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now(); for (let i = 0; i < 10; i++) { g.shot(...a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    return (performance.now() - t0) / 10; }, camArgs(v));
  (out[n] ??= []).push(+r.toFixed(1));
}
console.log(JSON.stringify(out), errs.length ? errs : 'sans erreur');
await b.close();
if (errs.length) process.exit(1);
