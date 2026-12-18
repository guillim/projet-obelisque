// Voitures (T8) : gros plans des deux modèles (3/4 avant, 3/4 arrière, profil, vue plongeante sur l'habitacle), roues braquées,
// feux stop au freinage, et vues en jeu (rue avec circulation, caméra de conduite). Captures dans qa/c-*.jpg.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1000, height: 560 }, deviceScaleFactor: 2 })).newPage();
p.setDefaultTimeout(300000);   // rendu logiciel lent quand la machine est chargée : captures sans délai court (T19 revue)
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const shot = async (name, fn, arg) => { const r = await p.evaluate(fn, arg); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 }); console.log(name, JSON.stringify(r)); };
// Les deux voitures garées côte à côte sur le terre-plein est, cap vers +x ; le piéton est écarté.
const X = 70, Y = -48;
const park = ([X, Y0, steer]) => { const g = window.__game; g.setWalker({ x: -70, y: 50, vx: 0, vy: 0 });
  g.setCar(0, { x: X, y: Y0, h: 0, vx: 0, vy: 0, vf: 0, steer }); g.setCar(1, { x: X, y: Y0 - 9, h: 0, vx: 0, vy: 0, vf: 0, steer }); g.step(1); g.setCar(0, { steer }); g.setCar(1, { steer }); g.render(); g.render(); return null; };
await p.evaluate(src => { window.__park = eval('(' + src + ')'); }, park.toString());
const cam = ([X, Y, dx, dy, dz, ty, fov, steer, Y0]) => { window.__park([X, Y0, steer ?? 0]); const g = window.__game, r = g.render(); g.shot(X + dx, dy, -Y + dz, X + 0.1, ty, -Y, fov); return { calls: r.calls, tris: r.triangles }; };
for (const [k, y] of [['suv', Y], ['citadine', Y - 9]]) {
  await shot(`c-${k}-avant`, cam, [X, y, 4.6, 1.35, 3.6, 0.72, 34, 0, Y]);
  await shot(`c-${k}-arriere`, cam, [X, y, -4.8, 1.5, 3.4, 0.78, 34, 0, Y]);
  await shot(`c-${k}-profil`, cam, [X, y, 0, 0.95, 6.6, 0.72, 36, 0, Y]);
  await shot(`c-${k}-braque`, cam, [X, y, 3.2, 0.9, 3.2, 0.5, 34, -0.45, Y]);
  await shot(`c-${k}-habitacle`, cam, [X, y, 3.0, 2.5, 1.2, 0.8, 40, 0, Y]);
}
// Feux stop : la voiture roule à 10 m/s (feux normaux), puis freine fort (feux stop) ; même cadrage de l'arrière.
const drive = async ([X, Y, brake]) => { const g = window.__game; window.__park([X + 20, Y, 0]); let x = X - 14, v = 10;
  for (let i = 0; i < 50; i++) { if (brake && i > 40) v = Math.max(0, v - 0.2); x += v / 60; g.setCar(0, { x, y: Y, h: 0 }); g.render(); }
  g.shot(x - 5.5, 1.5, -Y + 2.2, x, 0.8, -Y, 34); return { x: +x.toFixed(1), v: +v.toFixed(1) }; };
await shot('c-feux-normaux', drive, [X, Y, false]);
await shot('c-feux-stop', drive, [X, Y, true]);
// En jeu : piéton au bord de la chaussée, la circulation passe ; puis caméra de conduite derrière le SUV.
// Rue : le piéton au bord de la chaussée est ; les deux voitures garées le long du trottoir, la circulation passe derrière.
await shot('c-rue', () => { const g = window.__game; g.setCar(0, { x: 36.5, y: -33, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setCar(1, { x: 36.5, y: -40, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0.2 });
  g.setWalker({ x: 31, y: -39, h: 0.4, vx: 0, vy: 0 }, 0.4); g.step(1); g.render(); const r = g.render(); return { calls: r.calls, tris: r.triangles }; });
await shot('c-conduite', async () => { const g = window.__game; g.setCar(0, { x: 19.5, y: -40, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter();
  await new Promise(r => setTimeout(r, 50)); g.setCar(0, { x: 38, y: -30, h: Math.PI / 2, vy: 14 }); g.step(30); const r = g.render(); return { calls: r.calls, tris: r.triangles, mode: g.mode() }; });
// Niveaux de détail : même cadrage (champ réduit avec la distance, voiture vue de l'avant gauche) à 28 m (proche), 40 m (intermédiaire) et 75 m (lointain).
for (const [k, d] of [['proche', 28], ['inter', 40], ['loin', 75]]) await shot(`c-lod-${k}`, ([X, Y, d]) => { window.__park([X, Y, 0]); const g = window.__game;
  const a = Math.PI - 0.5, ex = X + Math.cos(a) * d, ez = -Y + Math.sin(a) * d, fov = 2 * Math.atan(3.2 / d) * 180 / Math.PI; g.shot(ex, 1.6, ez, X, 0.7, -Y, fov); g.shot(ex, 1.6, ez, X, 0.7, -Y, fov); return { d }; }, [X, Y, d]);
console.log('console', JSON.stringify(errs));
await b.close();
