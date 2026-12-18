// Coût d'image en émulation (SwiftShader) : temps moyen de rendu de 12 images (pixel ratio 1) sur quelques vues fixes, deux passes.
// Vues à hauteur d'œil (caméra du jeu), plus une vue oblique en hauteur sur la place et un gros plan du visage du joueur (caméra libre, g.shot).
// Usage : node test/perf.mjs [chemin de index.html]  — à comparer seulement entre builds mesurés sur la même machine.
import { chromium } from 'playwright';
const file = process.argv[2] ?? process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
// 60 s de simulation d'abord (en regardant ailleurs) : la file du camion à crêpes s'est formée, comme en jeu (T26)
await p.evaluate(() => { const g = window.__game; let t = 1e6; g.setWalker({ x: 0, y: 60, vx: 0, vy: 0, h: 0 }, 0); for (let i = 0; i < 3600; i++) { t += 1000 / 60; g.clock(t); g.step(1); } });
// concert : derrière la foule du concert, face à la scène (T24) ; tranchee, chantier : couches temporaires de T16 D-6 (tranchée du tunnel sud, emprise sud-est) ; camion : camion à crêpes et sa file (T26)
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5], 'tranchee': [-40, -140, -2.4], 'chantier': [48, -88, -2.28], 'camion': [42, -33, -0.6], 'concert': [71, -55, -Math.PI / 2],
  // [x, y, cap, caméra libre : position puis cible en coordonnées de rendu (x, haut, -y), champ]
  'oblique': [24.5, -45, 2.3, [-40, 24, 75, 5, 0, 0, 50]], 'visage': [24.5, -45, -1.2, 'face'] };
const out = {};
for (let pass = 0; pass < 2; pass++) for (const [n, [x, y, yaw, cam]] of Object.entries(views)) {
  const ms = await p.evaluate(([x, y, yaw, cam]) => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
    g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); g.render();
    // gros plan : devant le visage du joueur, à 0,9 m
    const c = cam === 'face' ? [x + Math.cos(yaw) * 0.9, 1.62, -(y + Math.sin(yaw) * 0.9), x, 1.58, -y, 30] : cam;
    const draw = c ? () => g.shot(...c) : () => g.render();
    draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now(); for (let i = 0; i < 12; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / 12; }, [x, y, yaw, cam]);
  (out[n] ??= []).push(+ms.toFixed(1));
}
console.log(JSON.stringify(out));
await b.close();
