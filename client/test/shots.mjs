import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
// T11, temps de démarrage hors mode test (décodage paresseux des profils) : instant où le module a fini (écran d'accueil réactif),
// fin du décodage du profil du joueur, puis tout décodé et toutes les textures chargées ; ms depuis le début de la navigation.
await p.goto('file://' + process.cwd() + '/dist/index.html');
await p.waitForFunction(() => window.__timing && window.__timing().textures > 0);
console.log('demarrage', JSON.stringify(await p.evaluate(() => { const t = window.__timing(); return { debut: +t.module.toFixed(0), decor: +t.scene.toFixed(0), profil: +t.people.toFixed(0), module: +t.ready.toFixed(0), tout: +t.textures.toFixed(0) }; })));
await p.goto('about:blank');   // un simple changement de « #hash » ne rechargerait pas la page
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
// T18, fermetures des quatre ouvertures, vues de la caméra de conduite (3,7 m, champ 60°) à 14 m de l'obstacle, comme une
// voiture arrêtée sur la ligne d'arrêt ; le promeneur est posé derrière la caméra pour ne pas boucher la vue
const end = ([px, py, cx, cy, tx, ty]) => { const g = window.__game; g.setWalker({ x: px, y: py, vx: 0, vy: 0 }); g.step(1); const r = g.render(); g.shot(cx, 3.7, -cy, tx, 1.0, -ty, 60); return { calls: r.calls, tris: r.triangles }; };
await shot('t18-nord', end, [0, 148, 0, 156, 0, 171]);
await shot('t18-sud', end, [0, -144, 0, -152, 0, -167]);
await shot('t18-est', end, [84, 0, 91.5, 0, 106.5, 0]);
await shot('t18-ouest', end, [-82, 0, -90, 0, -105, 0]);
// Le chantier lui-même, vu de haut par-dessus les barrières (tranchée, déblais, buses, baraque) : contrôle de ce que cachent les barrières
await shot('t18-chantier', ([px, py, cx, cy, tx, ty]) => { const g = window.__game; g.setWalker({ x: px, y: py, vx: 0, vy: 0 }); g.step(1); const r = g.render(); g.shot(cx, 7, -cy, tx, 0.5, -ty, 60); return { calls: r.calls, tris: r.triangles }; }, [0, 148, 6, 160, 0, 182]);
// T7, environnement passe 2 : mêmes vues avant/après (préfixe T7=t7-avant ou t7-apres). Bordure de l'esplanade, mobilier du
// trottoir nord (banc, candélabre, kiosque, arcades), fontaine de près, candélabre de près, arbres et pelouse du pourtour ouest.
const P = process.env.T7 || 't7-apres';
await shot(P + '-esplanade-bord', view, foot(21, -50, 2.9));
await shot(P + '-mobilier', view, foot(42, 160, 1.45));
// Le même bord d'esplanade avec le sol léger (repli de fluidité : plus de cartes de normales), puis retour au sol complet
await shot(P + '-sol-leger', ([x, y, yaw]) => { const g = window.__game; g.groundDetail(false); g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); g.groundDetail(true); return { calls: r.calls, tris: r.triangles }; }, foot(21, -50, 2.9));
// Pavés de la chaussée vus de près (hauteur d'homme), eau du bassin vue de près
await shot(P + '-paves', () => { const g = window.__game; g.setWalker({ x: -36, y: -60, vx: 0, vy: 0 }); g.step(1); g.shot(-36, 1.6, 60, -30, 0, 48, 55); return null; });
await shot(P + '-eau', () => { const g = window.__game; g.setWalker({ x: 10, y: 50, vx: 0, vy: 0 }); g.step(1); g.shot(4, 1.9, -60, 0.5, 0.8, -66, 45); return null; });
await shot(P + '-fontaine', () => { const g = window.__game; g.setWalker({ x: 10, y: 50, vx: 0, vy: 0 }); g.step(1); g.shot(9.5, 2.2, -52.5, 0.3, 2.4, -63.3, 50); return null; });
await shot(P + '-candelabre', () => { const g = window.__game, [lx, ly] = [-85.16, 14.99]; g.setWalker({ x: -80, y: 10, vx: 0, vy: 0 }); g.step(1); g.shot(lx + 4.2, 2.6, -(ly - 2.4), lx, 3.2, -ly, 48); return null; });
await shot(P + '-arbres', view, foot(-96, 60, 2.75));
await shot(P + '-banc', () => { const g = window.__game; g.setWalker({ x: 36, y: 166, vx: 0, vy: 0 }); g.step(1); g.shot(37.5, 1.5, -167.8, 34, 0.6, -170.8, 45); return null; });
await shot('v5-dessus', () => { const g = window.__game; g.setWalker({ x: 22, y: -41, vx: 0, vy: 0 }); g.step(1); document.body.classList.add('nohud'); g.shot(-2, 300, 0, 0, 0, 0, 62); return null; });
await p.screenshot({ path: '../qa/v5-dessus.jpg', type: 'jpeg', quality: 82 });
// T15, schéma de circulation réel : vues du dessus (moitié nord, moitié sud) après 10 s de circulation, puis au sol : esplanade
// piétonne de l'est sans marquage, files de la chaussée ouest avec les voitures automatiques, accès de la rue Royale.
const above = async (name, cz) => { await p.evaluate(z => { const g = window.__game; g.step(600); g.shot(-2, 230, z, 0, 0, z, 62); }, cz); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 82 }); console.log(name); };
await above('t15-dessus-nord', -85); await above('t15-dessus-sud', 85);
await shot('t15-dessus-ai', () => { const g = window.__game; g.shot(-2, 300, 0, 0, 0, 0, 62); return { ai: g.ai.map(c => [+c.st.x.toFixed(0), +c.st.y.toFixed(0)]), estAi: g.ai.filter(c => c.st.x > 14).length }; });
await shot('t15-esplanade', view, foot(40, 20, -2.3));
await shot('t15-esplanade-sud', view, foot(30, -110, 0.9));
await shot('t15-files-ouest', view, foot(-17, -30, 2.4));
await shot('t15-acces-nord', view, foot(14, 88, 2.2));
await shot('t15-pourtour-ouest', view, foot(-88, 40, -2.6));
// T8, deux modèles de voiture : mêmes vues avant/après (préfixe T8=t8-avant ou t8-apres). Trois quarts avant du SUV (voiture 0) et de la
// citadine (voiture 1), roues braquées, arrières, profil, circulation vue du trottoir, caméra de conduite. Le joueur est placé près de la
// voiture pour que le modèle de près soit choisi (le niveau de détail suit le joueur).
const P8 = process.env.T8 || 't8-apres';
await p.evaluate(() => { window.__car34 = (i, sx, sy, dz, dx, steer) => { const g = window.__game; g.setWalker({ x: sx + 3, y: sy, vx: 0, vy: 0 }); g.setCar(i, { x: sx, y: sy, h: -Math.PI / 2, vx: 0, vy: 0, vf: 0, steer }); g.step(1); const r = g.render(); g.shot(sx + dx, 1.35, -sy + dz, sx, 0.75, -sy, 32); return { calls: r.calls, tris: r.triangles }; }; });
await shot(P8 + '-suv', a => window.__car34(...a), [0, -19.5, -40, 5.2, 3.6, 0.45]);
await shot(P8 + '-citadine', a => window.__car34(...a), [1, -19.5, 34, 5.0, -3.4, -0.45]);
await shot(P8 + '-suv-arriere', a => window.__car34(...a), [0, -19.5, -40, -5.2, -3.6, 0]);
await shot(P8 + '-citadine-arriere', a => window.__car34(...a), [1, -19.5, 34, -5.0, 3.4, 0]);
const profil = ([i, sx, sy]) => { const g = window.__game; g.setWalker({ x: sx + 3, y: sy + 4, vx: 0, vy: 0 }); g.setCar(i, { x: sx, y: sy, h: -Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(1); g.render(); g.shot(sx + 6.2, 1.1, -sy, sx, 0.7, -sy, 32); return null; };
await shot(P8 + '-profil', profil, [0, -19.5, -40]);
await shot(P8 + '-profil-citadine', profil, [1, -19.5, 34]);
// Modèle lointain : les deux voitures à 40 m puis 70 m du joueur (bascule à 45 m depuis T11), même cadrage, pour comparer teinte des vitres et des roues
await p.evaluate(() => { window.__loin = d => { const g = window.__game; g.setWalker({ x: -19.5 - d, y: -40, vx: 0, vy: 0 }); g.setCar(0, { x: -19.5, y: -40, h: -Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setCar(1, { x: -19.5, y: -34, h: -Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(1); const r = g.render(); g.shot(-19.5 + 9, 2.2, 40 - 10, -19.5, 0.8, 37, 26); return { calls: r.calls, tris: r.triangles }; }; });
await shot(P8 + '-loin-40', d => window.__loin(d), 40);
await shot(P8 + '-loin-70', d => window.__loin(d), 70);
await shot(P8 + '-trafic', () => { const g = window.__game; g.setWalker({ x: -17, y: -30, h: 2.4, vx: 0, vy: 0 }, 2.4); g.step(600); const r = g.render(); return { calls: r.calls, tris: r.triangles }; });
await shot(P8 + '-conduite', async () => { const g = window.__game; g.setWalker({ x: -17.1, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 50)); g.setCar(0, { x: -34, y: -30, vy: 18, vf: 18 }); g.step(40); g.setCar(0, { steer: 0.3 }); const r = g.render(); return { calls: r.calls, tris: r.triangles, mode: g.mode() }; });
await p.evaluate(() => { const g = window.__game; g.exit(); g.setCar(0, { x: -19.5, y: -40, h: -Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(2); });
await shot('v2-voiture', async () => { const g = window.__game; g.setWalker({ x: -17.1, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 50)); g.setCar(0, { x: -34, y: -30, vy: 18 }); g.step(40); const r = g.render(); return { calls: r.calls, mode: g.mode() }; });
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
