import { chromium } from 'playwright';
// Contrôle de l'animation en temps réel : fait tourner le jeu ~3 s image par image, cadre le promeneur le plus rapide (qa/p-direct-promeneur.jpg) et mesure le coût de 50 poses.
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 1 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const r = await p.evaluate(async () => { const g = window.__game, P = g.people;
  for (let k = 0; k < 150; k++) { g.step(1); g.render(); await new Promise(r => setTimeout(r, 14)); }
  let best = 0; for (let i = 0; i < 36; i++) if (g.peds[i].amp > g.peds[best].amp) best = i;
  for (let k = 0; k < 40; k++) { g.step(1); g.render(); await new Promise(r => setTimeout(r, 14)); }
  const pd = g.peds[best], s = pd.st, nx = -Math.sin(s.h), ny = Math.cos(s.h);
  g.shot(s.x + nx * 4.2, 1.2, -(s.y + ny * 4.2), s.x, 0.95, -s.y, 30);
  // Coût : 50 poses
  const t0 = performance.now(); for (let k = 0; k < 200; k++) for (let i = 0; i < 50; i++) P.pose(i, { x: i, y: 0, h: 0, phase: 0, speed: (i % 3) * 3, tilt: 0 }, 100 + k / 60); const ms = (performance.now() - t0) / 200;
  return { best, amp: pd.amp, msPer50: +ms.toFixed(3) }; });
// Glissement des pieds : une personne avance en ligne droite à vitesse constante, image par image (1/60 s). Tant qu'un pied porte
// (talon ou avant du pied à moins de 1,2 cm de sa hauteur de repos), la vitesse horizontale dans le monde du point qui porte devrait être nulle.
const slide = await p.evaluate(() => { const g = window.__game, P = g.people, out = {}, J = P.probe(0); P.look(0, 0, 0xffffff);
  P.debug(0, 0); P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 400); const lo = [16, 17, 20, 21].map(b => J[b * 3 + 1]);   // hauteurs de repos : debout, pieds à plat
  for (let v = 1; v <= 6.21; v += v < 5.9 ? 0.5 : 0.2) { const tr = []; P.debug(0, 0);
    for (let k = 0; k < 360; k++) { const x = v * k / 60; P.pose(0, { x, y: 0, h: 0, phase: 0, speed: v }, 500 + k / 60); if (k >= 60) tr.push([16, 17, 20, 21].flatMap(b => [x + J[b * 3], J[b * 3 + 1]])); }
    const sp = [];
    for (const o of [0, 4]) for (let k = 1; k < tr.length; k++) { const a = tr[k - 1], b = tr[k], ha = a[o + 1] - lo[o / 2 * 2], hb = a[o + 3] - lo[o / 2 * 2 + 1], c = hb <= ha ? o + 2 : o;
      if (Math.min(ha, hb) < 0.012 && Math.min(b[o + 1] - lo[o / 2 * 2], b[o + 3] - lo[o / 2 * 2 + 1]) < 0.012) sp.push(Math.abs(b[c] - a[c]) * 60); }
    sp.sort((a, b) => a - b); out[v.toFixed(1)] = sp.length ? [+(sp.reduce((a, b) => a + b, 0) / sp.length).toFixed(2), +sp[Math.floor(sp.length * 0.95)].toFixed(2), sp.length] : null; }
  P.probe(-1); P.hide(0); return out; });
console.log('glissement (m/s) moyenne, 95e centile, images au sol :', JSON.stringify(slide));
await p.screenshot({ path: '../qa/p-direct-promeneur.jpg', type: 'jpeg', quality: 85 }); console.log(JSON.stringify(r), errs); await b.close();
