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
await p.screenshot({ path: '../qa/p-direct-promeneur.jpg', type: 'jpeg', quality: 85 }); console.log(JSON.stringify(r));
// Coup de poing (T13) : le vrai jeu, hors ligne, image par image sur l'horloge de test. Chaque planche aligne des vues de profil prises toutes les 50 ms
// (l'instant est écrit sous chaque vue, en ms depuis le départ du geste ; le contact est prévu à 170 ms).
// SEQ=poing,plaquage... (liste de noms, sans le préfixe p-seq-) : ne joue que ces planches. « poing-rendu » et « plaquage-releve/rendu » supposent l'état laissé par « poing » / « plaquage ».
const SEQ = process.env.SEQ ? process.env.SEQ.split(',') : null;
const strip = async (name, setup, n, every = 3) => {
  if (SEQ && !SEQ.includes(name.replace(/^p-seq-/, ''))) return null;
  const shots = [], cam = await p.evaluate(setup);
  for (let k = 0; k < n; k++) {
    await p.evaluate(([c, every]) => { const g = window.__game; for (let j = 0; j < every; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); const d = c.d ?? 5; g.shot(c.x + c.nx * d, c.cy ?? 1.25, -(c.y + c.ny * d), c.x, c.ty ?? 0.95, -c.y, c.fov ?? 34); }, [cam, every]);
    shots.push((await p.screenshot({ type: 'jpeg', quality: 88, clip: { x: 330, y: 95, width: 440, height: 330 } })).toString('base64'));
  }
  const q = await b.newPage({ viewport: { width: 440 * Math.ceil(n / 2), height: 2 * 352 } });
  await q.setContent('<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;font:14px sans-serif;color:#fff">' + shots.map((s, k) => `<div style="width:440px;height:352px;text-align:center"><img src="data:image/jpeg;base64,${s}" style="display:block">${Math.round((k + 1) * every * 1000 / 60)} ms</div>`).join('') + '</body>');
  await q.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 86 }); await q.close();
  return p.evaluate(() => { const g = window.__game; return { moi: [+g.walker.x.toFixed(2), +g.walker.y.toFixed(2)], mannequin: [+g.dummyBody.st.x.toFixed(2), +g.dummyBody.st.y.toFixed(2)], gestes: [...g.acts].map(([id, a]) => [id, a.kind]) }; });
};
// Face à face avec le mannequin, à 1,25 m : je frappe, il recule d'un pas
const face = () => { const g = window.__game, d = g.dummyBody.st; for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; }
  window.__t = 50000; g.clock(window.__t); g.setProfile(0); g.setWalker({ x: d.x + 1.25, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); d.h = 0; g.render(); g.step(1); g.render(); g.punch();
  return { x: d.x + 0.45, y: d.y, nx: 0, ny: -1 }; };
console.log('poing sur le mannequin :', JSON.stringify(await strip('p-seq-poing', face, 14)));
// 1,5 s plus tard le mannequin rend le coup : c'est moi qui encaisse
await p.evaluate(() => { const g = window.__game; for (let j = 0; j < 51; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } });
console.log('le mannequin rend le coup :', JSON.stringify(await strip('p-seq-poing-rendu', () => { const g = window.__game, d = g.dummyBody.st; return { x: d.x + 0.9, y: d.y, nx: 0, ny: -1 }; }, 20)));
// Un promeneur qui marche, frappé dans le dos : il trébuche d'un pas vers l'avant, sans se retourner, puis repart
const dos = () => { const g = window.__game, pd = g.peds[0]; for (let j = 0; j < 90; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } pd.st.x = 60; pd.st.y = 40; pd.st.h = 0; pd.st.vx = 1.3; pd.st.vy = 0; pd.tx = 75; pd.ty = 40; pd.wait = 0; pd.zone = 1; g.people.look(0, 3, 0x8c2f2a);
  g.setWalker({ x: 58.85, y: 40, vx: 1.3, vy: 0, h: 0 }, 0); g.render(); g.step(1); g.render(); g.punch();
  return { x: 60.4, y: 40, nx: 0, ny: -1 }; };
console.log('poing sur un promeneur :', JSON.stringify(await strip('p-seq-poing-pieton', dos, 14)), JSON.stringify(await p.evaluate(() => { const pd = window.__game.peds[0]; return { stun: pd.stun, down: pd.down, tilt: pd.tilt }; })));
// Plaquage (T14) : même méthode, vues de profil plus larges (le contact est prévu à 300 ms). Face au mannequin à 1,4 m : je me fends et le pousse des deux mains, il part à la renverse.
const etat = () => p.evaluate(() => { const g = window.__game, f = b => ({ x: +b.st.x.toFixed(2), y: +b.st.y.toFixed(2), down: +b.down.toFixed(2), tilt: +b.tilt.toFixed(2) }); return { moi: f(g.meBody), mannequin: f(g.dummyBody), promeneur: f(g.peds[0]) }; });
const plaque = () => { const g = window.__game, d = g.dummyBody.st; for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; }
  for (let j = 0; j < 120; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); }
  d.x = 22.5; d.y = -30; d.h = 0; d.vx = d.vy = 0; g.setProfile(0); g.setWalker({ x: d.x + 1.4, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.render(); g.step(1); g.render(); g.takedown();
  return { x: d.x - 0.25, y: d.y, nx: 0, ny: -1, d: 8 }; };
console.log('plaquage du mannequin :', JSON.stringify(await strip('p-seq-plaquage', plaque, 20, 4)), JSON.stringify(await etat()));
// La suite, une vue toutes les 250 ms : il reste au sol 3 s puis se relève ; je peux marcher librement
console.log('le mannequin se relève :', JSON.stringify(await strip('p-seq-plaquage-releve', () => { const g = window.__game, d = g.dummyBody.st; return { x: d.x + 0.6, y: d.y, nx: 0, ny: -1, d: 8 }; }, 16, 15)), JSON.stringify(await etat()));
// Une fois relevé, le mannequin me plaque en retour : c'est moi qui tombe et perds le contrôle
console.log('le mannequin plaque en retour :', JSON.stringify(await strip('p-seq-plaquage-rendu', () => { const g = window.__game, d = g.dummyBody.st; return { x: d.x + 1.9, y: d.y, nx: 0, ny: -1, d: 8 }; }, 24, 4)), JSON.stringify(await etat()));
// Un promeneur qui marche, plaqué de dos : il se retourne en tombant
const plaqueDos = () => { const g = window.__game, pd = g.peds[0]; for (let j = 0; j < 400; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } pd.st.x = 60; pd.st.y = 40; pd.st.h = 0; pd.st.vx = 1.3; pd.st.vy = 0; pd.tx = 75; pd.ty = 40; pd.wait = 0; pd.zone = 1; pd.down = 0; pd.tilt = 0; g.people.look(0, 3, 0x8c2f2a);
  g.setWalker({ x: 58.75, y: 40, vx: 1.3, vy: 0, h: 0 }, 0); g.render(); g.step(1); g.render(); g.takedown();
  return { x: 60.9, y: 40, nx: 0, ny: -1, d: 8 }; };
console.log('plaquage d\'un promeneur, de dos :', JSON.stringify(await strip('p-seq-plaquage-pieton', plaqueDos, 20, 4)), JSON.stringify(await etat()));
// Visages (T4), dans le vrai jeu hors ligne, cadrés sur les têtes. Câlin : je serre le mannequin, les deux sourient, il ferme les yeux (léthargie).
const reset = () => { const g = window.__game, d = g.dummyBody.st; for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; }
  for (let j = 0; j < 12; j++) { window.__t += 1000; g.clock(window.__t); g.render(); g.step(1); }      // 12 s d'un coup : délais de câlin et de riposte écoulés
  d.x = 22.5; d.y = -30; d.h = 0; d.vx = d.vy = 0; g.dummyBody.tilt = 0; g.dummyBody.down = 0; g.setProfile(6); };
await p.evaluate(reset);
console.log('visages, câlin :', JSON.stringify(await strip('p-seq-visage-calin', () => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x + 0.62, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.render(); g.step(1); g.render(); g.hug();
  return { x: d.x + 0.4, y: d.y, nx: 0.12, ny: -0.99, d: 4, cy: 1.56, ty: 1.5, fov: 16.5 }; }, 12, 24)), JSON.stringify(await p.evaluate(() => { const P = window.__game.people; return { moi: [...P.expr(36)].map(v => +v.toFixed(2)), mannequin: [...P.expr(37)].map(v => +v.toFixed(2)) }; })));
// Coup de poing : la surprise du mannequin, vu de trois quarts face (une vue toutes les 50 ms)
await p.evaluate(reset);
console.log('visages, coup de poing :', JSON.stringify(await strip('p-seq-visage-poing', () => { const g = window.__game, d = g.dummyBody.st; g.setProfile(0); g.setWalker({ x: d.x + 1.25, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.render(); g.step(1); g.render(); g.punch();
  return { x: d.x - 0.1, y: d.y, nx: 0.85, ny: -0.53, d: 4.2, cy: 1.62, ty: 1.52, fov: 10 }; }, 14)));
// Clignement : on avance jusqu'au prochain battement de paupières du mannequin, puis une vue par image (17 ms)
await p.evaluate(reset);
await p.evaluate(() => { const g = window.__game, P = g.people; g.setWalker({ x: 30, y: -30, vx: 0, vy: 0, h: 0 }, 0); let prev = 0;
  for (let j = 0; j < 500; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); const b = P.expr(37)[0]; if (b > 0 && prev === 0) break; prev = b; } window.__t -= 3000 / 60; });
console.log('visages, clignement :', JSON.stringify(await strip('p-seq-visage-clin', () => { const g = window.__game, d = g.dummyBody.st; return { x: d.x, y: d.y, nx: 1, ny: 0, d: 3.5, cy: 1.55, ty: 1.52, fov: 6 }; }, 14, 1)));
// Boutons à pied sur un écran de téléphone (844 × 390) : près d'une voiture et du mannequin, MONTER, CÂLIN, POING et PLAQUER sont affichés ensemble
const m = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); m.on('pageerror', e => errs.push(String(e)));
await m.goto('file://' + process.cwd() + '/dist/index.html#test'); await m.waitForFunction(() => window.__game);
console.log('boutons à pied :', JSON.stringify(await m.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: 21.9, y: -40.6, vx: 0, vy: 0, h: 0 }, 0.5); d.x = 23.5; d.y = -39.8; g.render(); g.step(1); g.render();
  return Object.fromEntries(['enter', 'hug', 'punch', 'take'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, [Math.round(r.left), Math.round(r.top), Math.round(r.width)]]; })); })));
await m.screenshot({ path: '../qa/v3-boutons-a-pied.jpg', type: 'jpeg', quality: 85 });
console.log('erreurs page :', JSON.stringify(errs)); await b.close();
