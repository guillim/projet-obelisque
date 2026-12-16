import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test');
await p.waitForFunction(() => window.__game);
const shot = async (name, setup, arg) => { const info = await p.evaluate(setup, arg); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 82 }); console.log(name, JSON.stringify(info)); };
const foot = (x, y, yaw) => [x, y, yaw];
const view = ([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); return { calls: r.calls, tris: r.triangles }; };
await shot('v2-depart', view, foot(24.5, -45, 2.3));
// Le joueur en pleine course, vu par la caméra du jeu (de dos) : 50 images à 6,2 m/s sur l'horloge des tests
await shot('v2-course-dos', () => { const g = window.__game, h = 2.6, t0 = performance.now(); g.setWalker({ x: 22, y: -18, h }, h);
  for (let i = 0; i <= 50; i++) { g.clock(t0 + i * 1000 / 60); g.setWalker({ vx: 6.2 * Math.cos(h), vy: 6.2 * Math.sin(h) }); g.step(1); g.render(); }
  const r = g.render(); g.clock(null); g.setWalker({ vx: 0, vy: 0 }); return { calls: r.calls, tris: r.triangles, x: +g.walker.x.toFixed(1), y: +g.walker.y.toFixed(1) }; });
await shot('v2-obelisque', view, foot(24, -13, 2.6));
await shot('v2-facade', view, foot(40, 150, 1.75));
await shot('v2-ile', async ([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(240); const r = g.render(); return { calls: r.calls, tris: r.triangles }; }, foot(-6, -34, 1.2));
await shot('v2-nord', view, foot(5, 86, 1.5));
await shot('v2-fontaine', view, foot(17, 47, 2.25));
await shot('v2-ouest', view, foot(-66, -4, 3.08));
await shot('v2-sud', view, foot(6, -104, -1.52));
await shot('v2-tour', view, foot(-98, -112, 3.36));
await shot('v2-est', view, foot(62, -5, 0.06));
await shot('v2-fosse', view, foot(60, 22, 0.9));
await shot('v5-dessus', () => { const g = window.__game; g.setWalker({ x: 22, y: -41, vx: 0, vy: 0 }); g.step(1); document.body.classList.add('nohud'); g.shot(-2, 300, 0, 0, 0, 0, 62); return null; });
await p.screenshot({ path: '../qa/v5-dessus.jpg', type: 'jpeg', quality: 82 });
// T15, plan de circulation réel : la demi-place piétonne de l'est (à pied puis vue d'en haut) et la circulation sur les chaussées de l'ouest.
await shot('v6-est-pieton', ([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(900); const r = g.render(); return { calls: r.calls, tris: r.triangles, aiMaxX: +Math.max(...g.ai.map(a => a.st.x)).toFixed(1) }; }, foot(31, -58, 1.5));
// Pire cas pour le nombre de triangles : dix promeneurs regroupés à moins de 10 m du joueur, au milieu de la demi-place (le maillage détaillé est plafonné à 3 personnes).
await shot('v6-foule', ([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw);
  for (let i = 0; i < 10; i++) { const p = g.peds[i], a = 0.9 + i * 0.14, d = 3 + (i % 4) * 2; Object.assign(p.st, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, h: a + 2 + i, vx: 0, vy: 0 }); p.tx = p.st.x; p.ty = p.st.y; p.wait = 9; p.down = 0; p.tilt = 0; p.z = 0; }
  g.step(1); const r = g.render(); return { calls: r.calls, tris: r.triangles }; }, foot(35, 20, 1.5));
await shot('v6-est-dessus', () => { const g = window.__game; g.render(); g.shot(118, 95, 40, 45, 0, -5, 50); return null; });
await shot('v6-circulation', () => { const g = window.__game; g.render(); g.shot(-6, 42, 85, -44, 0, -5, 50); return null; });
await shot('v6-demi-tour-sud', () => { const g = window.__game; g.render(); g.shot(-10, 85, 150, -8, 0, 112, 50); return null; });
await shot('v2-voiture', async () => { const g = window.__game; g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 50)); g.setCar(0, { x: 38, y: -30, vy: 18 }); g.step(40); const r = g.render(); return { calls: r.calls, mode: g.mode() }; });
await shot('v3-choc-pieton', async () => { const g = window.__game; const pd = g.peds[0]; pd.st.x = 24; pd.st.y = -20; pd.down = 0; pd.tilt = 0; pd.z = 0;
  g.setCar(0, { x: 24, y: -32, h: Math.PI / 2, vx: 0, vy: 16, vf: 16 }); let hit = -1; for (let i = 0; i < 70; i++) { g.step(1); if (hit < 0 && pd.down > 0) hit = i; if (hit >= 0 && i - hit > 16) break; }
  const r = g.render(); return { hit, z: +pd.z.toFixed(2), tilt: +pd.tilt.toFixed(2), moved: +(pd.st.y + 20).toFixed(1), carY: +g.cars[0].y.toFixed(1), calls: r.calls }; });
await shot('v3-pieton-au-sol', async () => { const g = window.__game; g.setCar(0, { vx: 0, vy: 0, vf: 0 }); g.step(150); const pd = g.peds[0]; const r = g.render(); return { z: pd.z, tilt: +pd.tilt.toFixed(2), down: +pd.down.toFixed(1) }; });
await shot('v3-potelets', async () => { const g = window.__game; const q = g.world.props[3]; g.setCar(0, { x: q.x + 14, y: q.y - 0.3, h: Math.PI, vx: -15, vy: 0, vf: 15 }); for (let i = 0; i < 75; i++) { g.step(1); if (i % 6 === 0) { g.render(); await new Promise(r => setTimeout(r, 30)); } }
  await new Promise(r => setTimeout(r, 400)); g.render(); return { down: g.world.props.filter(p => p.down).length, carX: +g.cars[0].x.toFixed(1), propX: +q.x.toFixed(1) }; });
await shot('v3-mannequin', async () => { const g = window.__game; g.setCar(0, { x: 22.5, y: -42, h: Math.PI / 2, vx: 0, vy: 14, vf: 14 }); let k = -1; for (let i = 0; i < 80; i++) { g.step(1); g.render(); if (k < 0 && g.dummyBody.down > 0) k = i; if (k >= 0 && i - k > 14) break; }
  return { hitStep: k, z: +g.dummyBody.z.toFixed(2), y: +g.dummyBody.st.y.toFixed(1) }; });
await shot('v2-derapage', async () => { const g = window.__game; const c = g.cars[0]; for (let i = 0; i < 50; i++) { g.setCar(0, { slip: 7 }); g.fx.skid(c.x, c.y, c.h + 0.5, 1, performance.now()); g.step(1); await new Promise(r => setTimeout(r, 12)); } const r = g.render(); return { calls: r.calls, tris: r.triangles }; });
// Câlin en jeu avec le Mannequin : on le remet debout à sa place (un test précédent l'a renversé), le joueur se place face à lui, et le geste
// (0,9 s d'horloge réelle en jeu) est joué sur l'horloge des tests ; vue de côté puis caméra du jeu.
const hugScene = async () => { const g = window.__game, d = g.dummyBody, t0 = performance.now(); g.setCar(0, { x: 38, y: -30, vx: 0, vy: 0, vf: 0 }); g.step(2); if (g.mode() === 'car') g.exit();
  Object.assign(d.st, { x: 22.5, y: -30, h: -0.6, vx: 0, vy: 0 }); d.tilt = 0; d.down = 0; d.z = 0; g.remotes()[0].h = -0.6;
  const h = -0.6 + Math.PI; g.setWalker({ x: 22.5 + 0.72 * Math.cos(-0.6), y: -30 + 0.72 * Math.sin(-0.6), h, vx: 0, vy: 0 }, h); g.clock(t0); g.render(); g.step(2); g.render(); const near = g.nearPlayer(); g.hug();
  for (let i = 1; i <= 30; i++) { g.clock(t0 + i * 1000 / 60); g.render(); } return { near, hugged: [...g.hugged.keys()] }; };
await p.evaluate(src => { window.__hug = eval('(' + src + ')'); }, hugScene.toString());
await shot('v2-calin', async () => { const g = window.__game, o = await window.__hug(), r = g.render(); return { ...o, calls: r.calls, tris: r.triangles }; });
await shot('v2-calin-profil', () => { const g = window.__game, w = g.walker, mx = (w.x + 22.5) / 2, my = (w.y - 30) / 2, nx = -Math.sin(-0.6), ny = Math.cos(-0.6);
  g.shot(mx + nx * 3.4, 1.35, -(my + ny * 3.4), mx, 1.05, -my, 30); g.clock(null); return null; });
await shot('v2-lethargie', async () => { const g = window.__game; g.onHug(-99, g.net.id); for (let i = 0; i < 5; i++) { await new Promise(r => setTimeout(r, 240)); g.render(); }
  const x0 = g.walker.x; g.walker.vx = 0; g.step(60); g.render(); return { lulled: g.lulled() }; });
console.log('console', JSON.stringify(errs));
await b.close();
