import { chromium } from 'playwright';
// Contrôle de l'animation en temps réel : fait tourner le jeu ~3 s image par image, cadre le promeneur le plus rapide (qa/p-direct-promeneur.jpg) et mesure le coût de 50 poses.
// Puis des planches du vrai jeu image par image : coup de poing (T13), prise au sol (T18), virages, départ et arrêt, chute sous une voiture, câlin (T3).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 1 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
await p.evaluate(() => { window.__t = 50000; });   // horloge de test des planches (ms)
const r = await p.evaluate(async () => { const g = window.__game, P = g.people;
  for (let k = 0; k < 150; k++) { g.step(1); g.render(); await new Promise(r => setTimeout(r, 14)); }
  let best = 0; for (let i = 0; i < 36; i++) if (g.peds[i].amp > g.peds[best].amp) best = i;
  for (let k = 0; k < 40; k++) { g.step(1); g.render(); await new Promise(r => setTimeout(r, 14)); }
  const pd = g.peds[best], s = pd.st, nx = -Math.sin(s.h), ny = Math.cos(s.h);
  g.shot(s.x + nx * 4.2, 1.2, -(s.y + ny * 4.2), s.x, 0.95, -s.y, 30);
  // Coût : 50 poses
  const t0 = performance.now(); for (let k = 0; k < 200; k++) for (let i = 0; i < 50; i++) P.pose(i, { x: i, y: 0, h: 0, phase: 0, speed: (i % 3) * 3, tilt: 0 }, 100 + k / 60); const ms = (performance.now() - t0) / 200;
  return { best, amp: pd.amp, msPer50: +ms.toFixed(3) }; });
await p.screenshot({ path: '../qa/p-direct-promeneur.jpg', type: 'jpeg', quality: 85 }); console.log(JSON.stringify(r));
// Coup de poing (T13) : le vrai jeu, hors ligne, image par image sur l'horloge de test. Chaque planche aligne des vues de profil prises toutes les 50 ms
// (l'instant est écrit sous chaque vue, en ms depuis le départ du geste ; le contact est prévu à 170 ms).
// SEQ=poing,plaquage... (liste de noms, sans le préfixe p-seq-) : ne joue que ces planches (aussi via `check.mjs --seq=`). « poing-rendu » suppose l'état laissé par « poing » ; les planches « mma-* » et « plaquage-rendu » (prise au sol, T18) remettent la scène en place elles-mêmes.
const SEQ = process.env.SEQ ? process.env.SEQ.split(',') : null;
const wanted = name => !SEQ || SEQ.includes(name.replace(/^p-seq-/, ''));
const strip = async (name, setup, n, every = 3, arg) => {
  if (!wanted(name)) return null;
  const shots = [], cam = await p.evaluate(setup, arg);
  for (let k = 0; k < n; k++) {
    await p.evaluate(([c, every, k]) => { const g = window.__game; if (c.pressAt === k) { if (c.speed0) g.peds[0].speed = c.speed0; g.hug(); } for (let j = 0; j < every; j++) { window.__t += 1000 / 60; g.clock(window.__t); if (c.takeT != null && window.__takeT !== null && window.__t >= c.takeT) { window.__takeT = null; g.takedown(); } if (!c.lean || j >= every - 3) g.render(); else g.tick(); g.step(1); } g.render(); const d = c.d ?? 5; if (!c.game) g.shot(c.x + c.nx * d, c.cy ?? 1.25, -(c.y + c.ny * d), c.x, c.ty ?? 0.95, -c.y, c.fov ?? 34); }, [cam, every, k]);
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
// Coup de pied (T19) : le clip « pied », écrit par code dans tools/anim/retarget.py, joué seul sur le joueur (pas de bouton, pas d'effet sur la cible : le geste
// est posé directement dans `acts`). Le Mannequin est debout à KICK_REACH (1,25 m). Une vue toutes les 50 ms : de profil côté jambe de frappe, puis de trois quarts face.
const pied = ([nx, ny, dist, cx, pf = 0]) => { const g = window.__game, d = g.dummyBody.st; for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; }
  const run = n => { for (let k = 0; k < n; k++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } };
  g.setProfile(pf); g.setWalker({ x: d.x + 6, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); window.__t = (window.__t ?? 50000) + 9000; run(40);   // loin du Mannequin : ses ripostes en attente s'éteignent
  d.h = 0; g.setWalker({ x: d.x + 1.25, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(20); g.acts.set(g.net.id, { kind: 9, t0: window.__t });
  return { x: d.x + cx, y: d.y, nx, ny, d: dist }; };
console.log('coup de pied, profil :', JSON.stringify(await strip('p-seq-pied', pied, 16, 3, [0, 1, 5.2, 0.6])));
console.log('coup de pied, trois quarts face :', JSON.stringify(await strip('p-seq-pied-face', pied, 16, 3, [-0.6, 0.8, 5, 0.75])));
// Coup de pied pour de vrai (bouton, T19) : je suis à 1,45 m du Mannequin, je me cale à 1,25 m dans les 100 ms, la jambe part, il est repoussé d'environ 0,9 m et titube sans tomber. Une vue toutes les 66 ms.
console.log('coup de pied sur le mannequin :', JSON.stringify(await strip('p-seq-pied-cible', () => { const g = window.__game, d = g.dummyBody.st; for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; }
  window.__t = (window.__t ?? 50000) + 9000; g.clock(window.__t); g.setProfile(0); g.setWalker({ x: d.x + 6, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); for (let k = 0; k < 40; k++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); }
  d.h = 0; g.setWalker({ x: d.x + 1.45, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.render(); g.step(1); g.render(); g.kick(); return { x: d.x + 0.1, y: d.y, nx: 0, ny: 1, d: 6.6 }; }, 18, 4)));   // centre entre l'auteur (à 1,25 m) et la cible repoussée de 0,9 m : elle reste dans le cadre jusqu'à la fin de son recul
// Le même coup de pied avec la cible à 0,8 m : l'auteur recule d'abord jusqu'à 1,25 m (regard sur la cible, sans glisser ensuite), puis frappe. Vue de trois quarts.
console.log('coup de pied à 0,8 m (recul puis coup) :', JSON.stringify(await strip('p-seq-pied-recul', () => { const g = window.__game, d = g.dummyBody.st; for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; }
  window.__t = (window.__t ?? 50000) + 9000; g.clock(window.__t); g.setProfile(0); g.setWalker({ x: d.x + 6, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); for (let k = 0; k < 40; k++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); }
  d.h = 0; g.setWalker({ x: d.x + 0.8, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.render(); g.step(1); g.render(); g.kick(); return { x: d.x + 0.1, y: d.y, nx: -0.5, ny: 0.85, d: 6.6 }; }, 18, 4)));
// Le même geste mesuré sur les articulations du joueur (deux images par pas) : pas de saut d'une image, pied d'appui immobile, contact à l'instant annoncé.
// Profil 0 (celui sur lequel le clip est écrit) puis deux autres morphologies : le pied d'appui peut y glisser un peu, les proportions diffèrent.
if (wanted('saut-pied')) for (const pf of [0, 4, 8]) {
  await p.setViewportSize({ width: 330, height: 156 }); await p.evaluate(pied, [0, 1, 5, 0.6, pf]);
  const r = await p.evaluate(() => { const g = window.__game, J = g.people.probe(36), prev = new Float32Array(66), f0 = []; let max = 0, at = 0, n = 0, slide = 0, sink = 0, reach = 0, reachAt = 0, reachY = 0;
    for (let k = 0; k < 50; k++) { for (let half = 0; half < 2; half++) { g.clock(window.__t + half * 500 / 60); g.render(); const ms = Math.round((k + half / 2) * 1000 / 60); let d = 0;
        for (let b = 0; b < 66; b += 3) d = Math.max(d, Math.hypot(J[b] - prev[b], J[b + 1] - prev[b + 1], J[b + 2] - prev[b + 2]));
        if (n++ && d > max) { max = d; at = ms; } prev.set(J.subarray(0, 66));
        if (!f0.length) f0.push(...J.subarray(48, 54)); slide = Math.max(slide, Math.hypot(J[48] - f0[0], J[50] - f0[2]), Math.hypot(J[51] - f0[3], J[53] - f0[5])); sink = Math.max(sink, Math.abs(J[49] - f0[1]), Math.abs(J[52] - f0[4]));
        if (J[60] > reach) { reach = J[60]; reachAt = ms; reachY = J[61]; } }
      window.__t += 1000 / 60; g.clock(window.__t); g.step(1); }
    g.people.probe(-1); return { sautMax: +max.toFixed(3), aMs: at, glisseAppui: +slide.toFixed(3), hauteurAppui: +sink.toFixed(3), chevilleMax: +reach.toFixed(2), aMsCheville: reachAt, hauteurCheville: +reachY.toFixed(2) }; });
  await p.setViewportSize({ width: 1100, height: 520 }); console.log(`saut-pied, profil ${pf} (deux images par pas) :`, JSON.stringify(r));
  if (r.sautMax > 0.2) errs.push(`saut-pied, profil ${pf} : saut de ${r.sautMax} m en une image à ${r.aMs} ms`);
  if (r.glisseAppui > (pf ? 0.04 : 0.015) || r.hauteurAppui > 0.015) errs.push(`saut-pied, profil ${pf} : le pied d'appui bouge (${r.glisseAppui} m au sol, ${r.hauteurAppui} m en hauteur)`);
  if (r.chevilleMax < (pf ? 0.85 : 0.95) || r.aMsCheville < 330 || r.aMsCheville > 400) errs.push(`saut-pied : détente à ${r.chevilleMax} m à ${r.aMsCheville} ms (attendu : au moins 0,95 m vers 350 ms)`);
}
await p.evaluate(() => { const g = window.__game; g.setProfile(0); g.acts.delete(g.net.id); });   // état rendu aux planches suivantes
// Plaquage (T14) : même méthode, vues de profil plus larges (le contact est prévu à 300 ms). Face au mannequin à 1,4 m : je me fends et le pousse des deux mains, il part à la renverse.
const etat = () => p.evaluate(() => { const g = window.__game, f = b => ({ x: +b.st.x.toFixed(2), y: +b.st.y.toFixed(2), down: +b.down.toFixed(2), tilt: +b.tilt.toFixed(2) }); return { moi: f(g.meBody), mannequin: f(g.dummyBody), promeneur: f(g.peds[0]) }; });
// --- Prise au sol (T18) : amenée au sol à deux, contrôle, étranglement, frappes au sol, relâchement, relevé. Vrai jeu, image par image. ---
// o : vue (profil, vu du côté de la main qui tape ; dessus ; jeu = caméra du joueur), ped (cible = promeneur qui marche, pris de dos), press (s : seconde
// pression du bouton, absente = pas d'étranglement), skip (s joués avant la première image).
const prise = o => { const g = window.__game, d = g.dummyBody, pd = g.peds[0];
  // comme __run : seuls les derniers pas sont rendus (le rendu logiciel est lent, les clips de la prise suivent l'horloge)
  const run = n => { for (let j = 0; j < n; j++) { window.__t += 1000 / 60; g.clock(window.__t); if (window.__takeT !== null && window.__t >= window.__takeT) { window.__takeT = null; g.takedown(); } if (j >= n - 12) g.render(); else g.tick(); g.step(1); } };
  // une prise précédente se termine ; je m'éloigne le temps que le Mannequin renonce à plaquer en retour
  window.__takeT = null; window.__t += 30000; run(3); g.setWalker({ x: 50, y: 44, vx: 0, vy: 0, h: 0 }, 0); window.__t += 8000; run(3);
  for (const q of g.peds) { q.st.x = -70; q.st.y = 112; q.down = 0; q.tilt = 0; q.take = 0; q.stun = 0; }
  for (const q of [d, g.meBody]) { q.down = 0; q.tilt = 0; q.take = 0; q.stun = 0; }
  let t = d.st, c = -1, s = 0; g.setProfile(0);
  if (o.ped) { t = pd.st; Object.assign(t, { x: 60, y: 40, h: 0, vx: 1.3, vy: 0 }); pd.tx = 75; pd.ty = 40; pd.wait = 0; pd.zone = 1; g.people.look(0, 3, 0x8c2f2a); c = 1; run(14); g.setWalker({ x: t.x - 1.25, y: t.y, vx: 1.3, vy: 0, h: 0 }, 0); }
  else { Object.assign(t, { x: 22.5, y: -30, h: 0, vx: 0, vy: 0 }); g.setWalker({ x: t.x + 1.3, y: t.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); }
  const ox = t.x, oy = t.y; run(2); const t0 = window.__t; g.takedown(); window.__takeT = o.press != null ? t0 + o.press * 1000 : null; run(Math.round((o.skip ?? 0) * 60));
  const cx = o.cx ?? 0.4, x = ox + c * cx + s * 0.3, y = oy + s * cx - c * 0.3, takeT = window.__takeT;
  const lean = !!o.lean;   // planches à pas longs : seuls les trois derniers pas avant chaque vue sont rendus
  return o.vue === 'jeu' ? { x, y, game: true, takeT, lean } : o.vue === 'dessus' ? { x, y, nx: -s * 0.2 - c * 0.02, ny: c * 0.2 - s * 0.02, d: 1, cy: 7.5, ty: 0, fov: 30, takeT, lean } : { x, y, nx: -s, ny: c, d: o.d ?? 8.5, cy: 1.3, ty: 0.55, fov: o.fov ?? 34, takeT, lean }; };
const etatPrise = () => p.evaluate(() => { const g = window.__game, f = b => ({ down: +b.down.toFixed(2), tilt: +b.tilt.toFixed(2) }); return { prise: g.duo(), mannequin: f(g.dummyBody), promeneur: f(g.peds[0]), bouton: document.getElementById('take').textContent, affiché: document.body.classList.contains('duo') }; });
for (const [nom, o, n, every] of [
  ['mma-profil', { vue: 'profil', press: 1.5 }, 16, 6], ['mma-dessus', { vue: 'dessus', ped: true, press: 1.5, cx: 0.8 }, 20, 6], ['mma-jeu', { vue: 'jeu', press: 1.5 }, 20, 6],
  ['mma-tient', { vue: 'profil', press: 1.5, skip: 1.6, cx: 0.9, d: 6, lean: true }, 12, 15], ['mma-tape', { vue: 'profil', press: 1.5, skip: 3.9, cx: 0.9, d: 4.2 }, 16, 5], ['mma-releve', { vue: 'profil', press: 1.5, skip: 4.9, cx: 0.9, d: 7, lean: true }, 16, 12],
  ['mma-jeu-tient', { vue: 'jeu', press: 1.5, skip: 1.5, lean: true }, 12, 30], ['mma-jeu-tape', { vue: 'jeu', press: 1.5, skip: 3.9 }, 18, 4], ['mma-pieton', { vue: 'profil', ped: true, press: 1.5 }, 16, 8], ['mma-sans', { vue: 'profil', skip: 1.2, cx: 0.9, d: 7, lean: true }, 16, 15]]) {
  const r = await strip('p-seq-' + nom, prise, n, every, o); if (r) console.log(`prise au sol, ${nom} :`, JSON.stringify(r), JSON.stringify(await etatPrise()));
}
// Au sol, le bouton devient « ÉTRANGLER » et reste seul affiché ; une pression lance l'étranglement
if (wanted('p-seq-mma-bouton')) { await p.evaluate(prise, { vue: 'jeu', skip: 1.6 }); await p.evaluate(() => window.__game.render()); const avant = await etatPrise();
  await p.screenshot({ path: '../qa/p-seq-mma-bouton.jpg', type: 'jpeg', quality: 86 }); const apres = await p.evaluate(() => { const g = window.__game; g.takedown(); g.render(); return g.duo(); });
  console.log('prise au sol, bouton :', JSON.stringify(avant), JSON.stringify(apres));
  if (!avant.affiché || !avant.bouton.includes('ÉTRANGLER') || !apres?.press) errs.push('prise au sol : le bouton ÉTRANGLER n\'est pas proposé au sol ou ne lance pas l\'étranglement'); }
// Le Mannequin, une fois relevé (3,2 s après la fin de la prise), plaque encore en retour avec l'ancienne poussée debout (T14) : c'est moi qui tombe et perds le contrôle
console.log('le mannequin plaque en retour :', JSON.stringify(await strip('p-seq-plaquage-rendu', prise, 24, 4, { vue: 'profil', skip: 8.3, cx: 0.9, d: 8 })), JSON.stringify(await etat()));
// --- Mouvement (T3) : virages, départ et arrêt, chute sous une voiture et relevé, câlin face à face. Toujours le vrai jeu, image par image. ---
// film : comme strip, mais la caméra suit la personne filmée (who : 'moi', 'ped' = promeneur 0, 'fixe') sans tourner avec elle ; window.__yaw fixe la direction
// du joystick (cap monde) à chaque pas, window.__plan = [[pas, fonction]] déclenche des actions en cours de film.
const film = async (name, setup, arg, n, every, rows = 2) => {
  if (!wanted(name)) return;
  const shots = [], cam = await p.evaluate(setup, arg);
  for (let k = 0; k < n; k++) {
    await p.evaluate(([c, every, k]) => { const g = window.__game;
      for (let j = 0; j < every; j++) { for (const [at, fn] of window.__plan ?? []) if (at === k * every + j) fn(g); if (window.__yaw !== null) g.setWalker({}, window.__yaw); window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); }
      g.render(); const s = c.who === 'ped' ? g.peds[0].st : c.who === 'fixe' ? c : g.walker, d = c.d ?? 6; g.shot(s.x + c.nx * d, c.h ?? 1.25, -(s.y + c.ny * d), s.x, c.ty ?? 0.95, -s.y, c.fov ?? 34); }, [cam, every, k]);
    shots.push((await p.screenshot({ type: 'jpeg', quality: 88, clip: { x: 330, y: 95, width: 440, height: 330 } })).toString('base64'));
  }
  const cols = Math.ceil(n / rows), q = await b.newPage({ viewport: { width: 440 * cols, height: rows * 352 } });
  await q.setContent('<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;font:14px sans-serif;color:#fff">' + shots.map((s, k) => `<div style="width:440px;height:352px;text-align:center"><img src="data:image/jpeg;base64,${s}" style="display:block">${Math.round((k + 1) * every * 1000 / 60)} ms</div>`).join('') + '</body>');
  await q.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 86 }); await q.close(); await p.evaluate(() => { window.__plan = null; window.__yaw = null; window.__game.stick(0, 0); });
};
await p.evaluate(() => { const g = window.__game; window.__plan = null; window.__yaw = null;
  // __run : avance le jeu de n pas ; seuls les 12 derniers sont rendus (le rendu logiciel est lent), assez pour que l'animation soit établie
  window.__run = n => { for (let j = 0; j < n; j++) { if (window.__yaw !== null) g.setWalker({}, window.__yaw); window.__t += 1000 / 60; g.clock(window.__t); if (j >= n - 12) g.render(); g.step(1); } };
  window.__clear = () => { for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; pd.st.vx = pd.st.vy = 0; pd.down = 0; pd.tilt = 0; pd.z = 0; pd.wait = 99; } const d = g.dummyBody; d.down = 0; d.tilt = 0; d.z = 0; d.stun = 0; d.st.vx = d.st.vy = 0; g.meBody.down = 0; g.meBody.tilt = 0; g.meBody.z = 0; g.meBody.stun = 0; }; });
// Virage en marchant (1,7 m/s) et en courant (6,2 m/s) : une seconde de ligne droite vers l'est, puis le joystick part à 90° (nord) ou à 180° (ouest).
const virage = ([mag, turn, nx, ny]) => { const g = window.__game; window.__clear(); g.setProfile(0); g.setWalker({ x: 50, y: 40, vx: 0, vy: 0, h: 0 }, 0); window.__yaw = 0; g.stick(0, mag); window.__run(70); window.__yaw = turn;
  return { who: 'moi', nx, ny, d: 7.5, h: 3.4, fov: 30 }; };
for (const [nom, mag] of [['marche', 0.28], ['course', 1]]) {
  await film(`p-seq-virage-${nom}-90`, virage, [mag, Math.PI / 2, 0.75, 0.66], 12, 3);
  await film(`p-seq-virage-${nom}-180`, virage, [mag, Math.PI, 0, -1], 14, 3);
}
// Départ et arrêt : immobile, joystick poussé à fond (ou à la marche) pendant 0,6 s, puis relâché. Vue de profil, une vue toutes les 50 ms.
const depart = mag => { const g = window.__game; window.__clear(); g.setProfile(0); g.setWalker({ x: 50, y: 40, vx: 0, vy: 0, h: 0 }, 0); window.__yaw = 0; g.stick(0, 0); window.__run(50); g.stick(0, mag); window.__plan = [[36, g => g.stick(0, 0)]];
  return { who: 'moi', nx: 0, ny: -1, d: 6.5 }; };
await film('p-seq-depart-arret-course', depart, 1, 24, 3, 3); await film('p-seq-depart-arret-marche', depart, 0.28, 24, 3, 3);
// Renversé par une voiture à 16 m/s : promeneur immobile, de face puis de dos. La caméra suit le promeneur, vue de côté (la voiture arrive par la gauche).
// (La voiture est conduite par le joueur : seule une voiture simulée ici renverse les promeneurs.)
const choc = async h => { const g = window.__game, pd = g.peds[0]; window.__clear();
  if (g.mode() !== 'car') { g.setCar(0, { x: 23.5, y: -41, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0, h: 0 }, 0); window.__run(3); g.enter(); await new Promise(r => setTimeout(r, 60)); } window.__run(60);
  Object.assign(pd.st, { x: 24, y: -20, h, vx: 0, vy: 0 }); pd.tx = 24; pd.ty = -20; pd.wait = 99; g.people.look(0, 3, 0x8c2f2a); g.setCar(0, { x: 24, y: -32, h: Math.PI / 2, vx: 0, vy: 16, vf: 16 });
  window.__h = h; const tenir = g => { if (pd.down === 0 && pd.tilt === 0) Object.assign(pd.st, { x: 24, y: -20, h: window.__h, vx: 0, vy: 0 }); };   // sinon il s'écarte devant la voiture
  for (let j = 0; j < 26; j++) { tenir(); window.__run(1); } tenir(); window.__plan = Array.from({ length: 30 }, (_, f) => [f, tenir]);
  return { who: 'ped', nx: 1, ny: 0, d: 11, h: 1.5, ty: 0.8 }; };
const etatPed = () => p.evaluate(() => { const pd = window.__game.peds[0]; return { y: +pd.st.y.toFixed(1), h: +pd.st.h.toFixed(2), down: +pd.down.toFixed(2), tilt: +pd.tilt.toFixed(2), z: +pd.z.toFixed(2) }; });
await film('p-seq-choc-face', choc, -Math.PI / 2, 24, 3, 3); console.log('choc de face, après 1,2 s :', JSON.stringify(await etatPed()));
await film('p-seq-choc-releve', () => { window.__run(240); return { who: 'ped', nx: 1, ny: 0, d: 8, h: 1.5, ty: 0.6 }; }, null, 24, 5, 3); console.log('6 s plus tard :', JSON.stringify(await etatPed()));
await film('p-seq-choc-dos', choc, Math.PI / 2, 24, 3, 3); console.log('choc de dos, après 1,2 s :', JSON.stringify(await etatPed()));
console.log('sortie de voiture :', await p.evaluate(async () => { const g = window.__game; g.setCar(0, { vx: 0, vy: 0, vf: 0 }); window.__run(5); g.exit(); await new Promise(r => setTimeout(r, 700)); window.__run(5); return g.mode(); }));
// Câlin : je tourne le dos au mannequin, lui est de profil, à 1,9 m. Vu de haut puis de côté : les deux se tournent l'un vers l'autre, je m'approche à portée de bras.
const calin = top => { const g = window.__game, d = g.dummyBody.st; window.__clear(); g.setWalker({ x: 50, y: 40, vx: 0, vy: 0, h: 0 }, 0); window.__t += 15000; g.clock(window.__t); window.__run(5);
  d.x = 22.5; d.y = -30; d.h = Math.PI / 2; g.setProfile(0); g.setWalker({ x: d.x + 1.9, y: d.y, vx: 0, vy: 0, h: 0 }, 0); window.__run(40); g.hug();
  return top ? { who: 'fixe', x: d.x + 0.6, y: d.y, nx: 0, ny: -1, d: 4.2, h: 5.6, ty: 0.7, fov: 34 } : { who: 'fixe', x: d.x + 0.9, y: d.y, nx: 0, ny: -1, d: 6 }; };
const etatCalin = () => p.evaluate(() => { const g = window.__game, d = g.dummyBody.st, w = g.walker, to = Math.atan2(d.y - w.y, d.x - w.x), a = x => +Math.abs(Math.atan2(Math.sin(x), Math.cos(x))).toFixed(2);
  return { distance: +Math.hypot(d.x - w.x, d.y - w.y).toFixed(2), ecartMoi: a(w.h - to), ecartMannequin: a(d.h - to - Math.PI), capMannequinAffiche: +g.remotes()[0].h.toFixed(2) }; });
await film('p-seq-calin-dessus', calin, true, 12, 5); console.log('câlin, après 1 s (écarts de cap en rad, 0 = face à face) :', JSON.stringify(await etatCalin()));
await film('p-seq-calin-profil', calin, false, 12, 5); console.log('câlin de profil :', JSON.stringify(await etatCalin()));
// Câlin à un promeneur (T17) : un seul promeneur près de moi, vue de profil ; il s'arrête, me fait face, me serre en retour, des cœurs montent, puis il repart (une vue toutes les 100 ms)
const pedCalin = () => { const g = window.__game, P = g.peds, q = P[0]; window.__clear(); const speed0 = q.speed; P.forEach((o, i) => { o.speed = 0; if (i) { o.st.x = -70; o.st.y = 112; } });
  g.setWalker({ x: 50, y: 40, vx: 0, vy: 0, h: 0 }, 0); window.__t += 15000; g.clock(window.__t); window.__run(5);
  const d = g.dummyBody.st; d.x = -70; d.y = 100;                      // le mannequin hors champ ; la scène : terre-plein dégagé, loin des voitures et du mobilier
  q.st.x = 22.5; q.st.y = -30; q.st.h = Math.PI / 2; q.tx = q.st.x; q.ty = q.st.y; q.wait = 99; g.setProfile(0); g.setWalker({ x: q.st.x + 1.9, y: q.st.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); window.__run(40);
  return { who: 'fixe', x: q.st.x + 0.9, y: q.st.y, nx: 0, ny: -1, d: 4.6, cy: 2.0, ty: 2.0, fov: 52, pressAt: 1, speed0 }; };
console.log('câlin à un promeneur :', JSON.stringify(await strip('p-seq-calin-pieton', pedCalin, 18, 28)), JSON.stringify(await p.evaluate(() => { const g = window.__game, q = g.peds[0]; return { hold: +(q.hold ?? 0).toFixed(2), calin: g.hugged.has(-1000), dist: +Math.hypot(g.walker.x - q.st.x, g.walker.y - q.st.y).toFixed(2) }; })));
// Relevé puis départ : je suis à terre, joystick poussé (à fond, puis à la marche). La simulation rend la main à 65 % du relevé (GETUP_FREE) ; le clip doit se
// fondre dans la course sans que le corps glisse accroupi. Une vue toutes les 50 ms à partir de 45 % du relevé.
const releveDepart = mag => { const g = window.__game; window.__clear(); g.setProfile(0); g.setWalker({ x: 50, y: 40, vx: 0, vy: 0, h: 0 }, 0); window.__run(3);
  g.meBody.tilt = Math.PI / 2; g.meBody.down = 1.6; window.__yaw = 0; g.stick(0, mag); window.__run(96 + 27);
  return { who: 'moi', nx: 0, ny: -1, d: 6.5 }; };
await film('p-seq-releve-depart-course', releveDepart, 1, 16, 3); await film('p-seq-releve-depart-marche', releveDepart, 0.28, 16, 3);
// Saut d'une image : deux images rendues par pas de simulation (écran à 120 Hz, images sans pas de la vraie boucle : le tilt reçu est alors identique deux fois
// de suite). Entre deux images voisines aucune articulation du promeneur 0 ne doit bouger de plus de 30 cm dans son repère (un changement d'état d'une image,
// planche rigide ou chute rejouée, déplace le corps de 0,6 m et plus ; les mouvements voulus les plus vifs donnent 21 cm au départ de la chute du plaquage
// et 15 cm dans le clip « se relever »). Fenêtre réduite : le rendu logiciel est lent.
const saut = async (name, setup, arg, steps, moi = false) => {
  if (!wanted(name)) return;
  await p.setViewportSize({ width: 330, height: 156 }); await p.evaluate(setup, arg);
  const r = await p.evaluate(([steps, moi]) => { const g = window.__game, J = g.people.probe(moi ? g.slotMe : 0), prev = new Float32Array(66); let max = 0, at = 0, n = 0;
    for (let k = 0; k < steps; k++) { for (const [a, fn] of window.__plan ?? []) if (a === k) fn(g);
      for (let half = 0; half < 2; half++) { g.clock(window.__t + half * 500 / 60); g.render(); let d = 0; for (let b = 0; b < 66; b += 3) d = Math.max(d, Math.hypot(J[b] - prev[b], J[b + 1] - prev[b + 1], J[b + 2] - prev[b + 2]));
        if (n++ && d > max) { max = d; at = Math.round((k + half / 2) * 1000 / 60); } prev.set(J.subarray(0, 66)); }
      window.__t += 1000 / 60; g.clock(window.__t); g.step(1); }
    g.people.probe(-1); window.__plan = null; const pd = g.peds[0]; return { sautMax: +max.toFixed(3), aMs: at, down: +pd.down.toFixed(2), tilt: +pd.tilt.toFixed(2), vitesse: +pd.amp.toFixed(2), ...(window.__dbg ? { prise: window.__dbg } : {}) }; }, [steps, moi]);
  await p.evaluate(() => { window.__dbg = null; }); if (r.prise && r.prise !== 'partie') errs.push(`${name} : la prise au sol n'est pas partie`);
  await p.setViewportSize({ width: 1100, height: 520 }); console.log(name + ' (deux images par pas) :', JSON.stringify(r));
  if (r.sautMax > 0.3) errs.push(`${name} : saut de ${r.sautMax} m en une image à ${r.aMs} ms`);
  if (r.down > 0 || r.tilt > 0) errs.push(`${name} : le promeneur n'est pas relevé à la fin du contrôle`);
};
// Plaqué de dos puis relevé et reparti (5,5 s) ; renversé par une voiture puis relevé (9 s)
// Prise au sol entière sur un promeneur pris de dos (étranglement demandé à 1,8 s), jusqu'à ce qu'il soit relevé : la personne tenue, puis l'auteur
for (const moi of [false, true]) await saut(moi ? 'saut-mma-auteur' : 'saut-mma', () => { const g = window.__game, pd = g.peds[0]; window.__clear(); window.__t += 30000; g.clock(window.__t); window.__run(3); g.setWalker({ x: 50, y: 44, vx: 0, vy: 0, h: 0 }, 0); window.__t += 8000; g.clock(window.__t); window.__run(3); window.__clear();
  Object.assign(pd.st, { x: 60, y: 40, h: 0, vx: 1.3, vy: 0 }); pd.tx = 75; pd.ty = 40; pd.wait = 0; pd.zone = 1; g.people.look(0, 3, 0x8c2f2a); window.__run(14);
  g.setWalker({ x: pd.st.x - 1.2, y: 40, vx: 0, vy: 0, h: 0 }, 0); g.render(); g.step(1); g.render(); g.takedown(); window.__dbg = g.duo() ? 'partie' : 'refusée'; window.__plan = [[108, q => q.takedown()]]; }, null, 620, moi);
// Plaquage en ligne (T14), qui sert toujours en ligne et pour la riposte du Mannequin : la poussée des deux mains (clip « pousse ») puis la chute (« chute »)
// d'un promeneur de dos. Hors ligne le bouton lance la prise au sol ; le contact est donc déclenché par le relais (net.onTake), 300 ms après le geste.
const pousse = () => { const g = window.__game, pd = g.peds[0]; window.__clear(); window.__t += 30000; g.clock(window.__t); window.__run(3);
  Object.assign(pd.st, { x: 60, y: 40, h: 0, vx: 1.3, vy: 0 }); pd.tx = 75; pd.ty = 40; pd.wait = 0; pd.zone = 1; g.people.look(0, 3, 0x8c2f2a); window.__run(14);
  g.setWalker({ x: pd.st.x - 1.25, y: 40, vx: 1.3, vy: 0, h: 0 }, 0); g.render(); g.step(1); g.render();
  window.__plan = [[0, q => q.acts.set(q.net.id, { kind: 4, t0: window.__t })], [18, q => q.net.onTake(q.net.id, -1000)]]; return { who: 'ped', nx: 0, ny: -1, d: 8 }; };
await film('p-seq-plaquage-pieton', pousse, null, 20, 4);
await saut('saut-plaquage', pousse, null, 330);
await saut('saut-choc', async () => { const g = window.__game; g.setCar(0, { x: 23.5, y: -41, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0, h: 0 }, 0); window.__run(3); g.enter(); await new Promise(r => setTimeout(r, 60)); window.__run(3); }, null, 1);
await saut('saut-choc', choc, -Math.PI / 2, 540);
if (wanted('saut-choc')) console.log('sortie de voiture :', await p.evaluate(async () => { const g = window.__game; g.setCar(0, { vx: 0, vy: 0, vf: 0 }); window.__run(5); g.exit(); await new Promise(r => setTimeout(r, 700)); window.__run(5); return g.mode(); }));
// Reprise du joystick après un relevé : à terre, joystick poussé à fond ; temps entre la fin du temps au sol (down = 0) et le premier centimètre parcouru
console.log('reprise du joystick, ms après la fin du temps au sol :', await p.evaluate(() => { const g = window.__game; window.__clear(); g.setWalker({ x: 50, y: 40, vx: 0, vy: 0, h: 0 }, 0); window.__run(3);
  g.meBody.tilt = Math.PI / 2; g.meBody.down = 3 / 60; window.__yaw = 0; g.stick(0, 1); let k = 0, k0 = -1, x0 = 0;
  for (; k < 240; k++) { window.__run(1); if (k0 < 0 && g.meBody.down === 0) { k0 = k; x0 = g.walker.x; } if (k0 >= 0 && Math.abs(g.walker.x - x0) > 0.01) break; }
  g.stick(0, 0); window.__yaw = null; window.__run(70); return Math.round((k - k0) * 1000 / 60); }));
// Glissement des pieds : une personne suit une trajectoire image par image (1/60 s). Tant qu'un pied porte (talon ou avant du pied à moins de 1,2 cm de sa
// hauteur de repos), la vitesse horizontale dans le monde du point qui porte devrait être nulle. Points replacés dans le monde avec le cap affiché.
// Résultat : moyenne et 95e centile en m/s, nombre d'images. (La mesure de T2 ne comptait que le pied gauche : indices de repos du pied droit indéfinis.)
// Transitions (virage, demi-tour, départ, arrêt) : la mesure est refaite pour 8 phases de départ du cycle de pas et les images sont mises en commun ; avec une
// seule phase, un virage en courant ne compte que 16 à 30 images d'appui et le chiffre varie de 1,4 à 2,4 m/s selon le pied qui se trouve au sol à cet instant.
const trans = await p.evaluate(() => { const g = window.__game, P = g.people, J = P.probe(0), out = {}; P.look(0, 0, 0xffffff); const F = [16, 17, 20, 21];
  P.debug(0, 0); P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 900); const lo = F.map(b => J[b * 3 + 1]);
  // path(k) → { x, y, h, speed } à l'image k ; la mesure porte sur les images [k0, k1[
  const P8 = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
  const mesure = (path, n, k0, k1, feet = [0, 2], phases = [0]) => { const sp = []; for (const c0 of phases) { const tr = []; P.debug(0, c0);
    for (let k = 0; k < n; k++) { const q = path(k); P.pose(0, { ...q, phase: 0 }, 1000 + k / 60); const hv = J[66], c = Math.cos(hv), s = Math.sin(hv);
      tr.push(F.flatMap(b => [q.x + c * J[b * 3] + s * J[b * 3 + 2], q.y + s * J[b * 3] - c * J[b * 3 + 2], J[b * 3 + 1]])); }
    for (const o of feet) for (let k = Math.max(1, k0); k < k1; k++) { const a = tr[k - 1], b = tr[k], h = (t, j) => t[(o + j) * 3 + 2] - lo[o + j], c = h(a, 1) <= h(a, 0) ? o + 1 : o;
      if (Math.min(h(a, 0), h(a, 1)) < 0.012 && Math.min(h(b, 0), h(b, 1)) < 0.012) sp.push(Math.hypot(b[c * 3] - a[c * 3], b[c * 3 + 1] - a[c * 3 + 1]) * 60); } }
    sp.sort((a, b) => a - b); return sp.length ? [+(sp.reduce((a, b) => a + b, 0) / sp.length).toFixed(2), +sp[Math.floor(sp.length * 0.95)].toFixed(2), sp.length] : null; };
  // Trajectoire d'un marcheur de la simulation : vitesse qui rejoint la consigne à 34 m/s² (joueur), cap = celui de la vitesse
  const marcheur = plan => { let x = 0, y = 0, vx = 0, vy = 0, h = 0; const pts = [];
    for (let k = 0; k < 400; k++) { const [tx, ty] = plan(k); let ax = tx - vx, ay = ty - vy; const al = Math.hypot(ax, ay), m = 34 / 60; if (al > m) { ax *= m / al; ay *= m / al; } vx += ax; vy += ay; x += vx / 60; y += vy / 60;
      const v = Math.hypot(vx, vy); if (v > 0.4) { const d = Math.atan2(vy, vx) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, 14 / 60); } pts.push({ x, y, h, speed: v }); }
    return k => pts[k]; };
  for (let v = 1; v <= 6.21; v += v < 5.9 ? 0.5 : 0.2) out['ligne droite ' + v.toFixed(1) + ' (deux pieds | gauche | droit)'] = [[0, 2], [0], [2]].map(f => (mesure(k => ({ x: v * k / 60, y: 0, h: 0, speed: v }), 360, 60, 360, f) ?? []).join(' ')).join(' | ');
  for (const v of [1.7, 6.2]) {
    out['virage 90° à ' + v] = mesure(marcheur(k => k < 120 ? [v, 0] : [0, v]), 170, 120, 165, [0, 2], P8);
    out['demi-tour à ' + v] = mesure(marcheur(k => k < 120 ? [v, 0] : [-v, 0]), 180, 120, 175, [0, 2], P8);
    out['départ à ' + v] = mesure(marcheur(k => k < 60 ? [0, 0] : [v, 0]), 100, 60, 100, [0, 2], P8);
    out['arrêt depuis ' + v] = mesure(marcheur(k => k < 120 ? [v, 0] : [0, 0]), 170, 120, 170, [0, 2], P8);
  }
  // Réponse du cap : temps (ms) après le changement de direction au bout duquel le cap reste à moins de 10° de la nouvelle direction, pour le cap affiché
  // puis pour celui de la simulation ; et temps passé à se déplacer à reculons par rapport au cap affiché
  const reponse = (path, cible) => { let aff = 119, sim = 119, recul = 0; const e = h => Math.abs(Math.atan2(Math.sin(h - cible), Math.cos(h - cible))) * 57.3; P.debug(0, 0);
    for (let k = 0; k < 240; k++) { const q = path(k); P.pose(0, { ...q, phase: 0 }, 1500 + k / 60); if (k < 120) continue; const o = path(k - 1);
      if (e(J[66]) > 10) aff = k; if (e(q.h) > 10) sim = k; if (q.speed > 0.2 && (q.x - o.x) * Math.cos(J[66]) + (q.y - o.y) * Math.sin(J[66]) < 0) recul++; }
    return `${Math.round((aff - 119) * 1000 / 60)} affiché, ${Math.round((sim - 119) * 1000 / 60)} simulation, ${Math.round(recul * 1000 / 60)} à reculons`; };
  for (const v of [1.7, 6.2]) { out['cap : virage 90° à ' + v + ' (ms)'] = reponse(marcheur(k => k < 120 ? [v, 0] : [0, v]), Math.PI / 2); out['cap : demi-tour à ' + v + ' (ms)'] = reponse(marcheur(k => k < 120 ? [v, 0] : [-v, 0]), Math.PI); }
  out['demi-tour sur place'] = mesure(k => ({ x: 0, y: 0, h: k < 30 ? 0 : Math.PI, speed: 0 }), 100, 30, 80, [0, 2], P8);
  // Inclinaisons maximales (degrés) : roulis dans un virage à 90° en courant, tangage au départ et à l'arrêt d'une course
  const maxi = (path, n, j) => { let lo = 0, hi = 0; P.debug(0, 0); for (let k = 0; k < n; k++) { P.pose(0, { ...path(k), phase: 0 }, 2000 + k / 60); lo = Math.min(lo, J[66 + j]); hi = Math.max(hi, J[66 + j]); } return [+(lo * 57.3).toFixed(1), +(hi * 57.3).toFixed(1)]; };
  out['roulis virage 90° course (°)'] = maxi(marcheur(k => k < 120 ? [6.2, 0] : [0, 6.2]), 180, 1); out['roulis virage 90° marche (°)'] = maxi(marcheur(k => k < 120 ? [1.7, 0] : [0, 1.7]), 180, 1);
  out['tangage départ puis arrêt course (°)'] = maxi(marcheur(k => k < 60 || k > 150 ? [0, 0] : [6.2, 0]), 220, 2);
  const t0 = performance.now(); for (let k = 0; k < 200; k++) for (let i = 0; i < 50; i++) P.pose(i, { x: i + k * 0.03 * (i % 3), y: 0, h: (i % 7) * 0.2 + (i % 2) * k * 0.01, phase: 0, speed: (i % 3) * 3, tilt: 0 }, 3000 + k / 60);
  out['coût de 50 poses en mouvement (ms)'] = +((performance.now() - t0) / 200).toFixed(3);
  P.probe(-1); for (let i = 0; i < 50; i++) P.hide(i); return out; });
console.log('glissement (m/s) moyenne, 95e centile, images au sol :', JSON.stringify(trans, null, 1).replace(/\[\n\s+/g, '[').replace(/,\n\s+(?=[-\d])/g, ', ').replace(/\n\s+\]/g, ']'));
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
// Boutons à pied sur un écran de téléphone (844 × 390) : sans personne à portée, aucun bouton de rue (MONTER garde sa propre règle) ; près d'une voiture et du mannequin, MONTER, CÂLIN, POING et PLAQUER
const m = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); m.on('pageerror', e => errs.push(String(e)));
await m.goto('file://' + process.cwd() + '/dist/index.html#test'); await m.waitForFunction(() => window.__game);
const rects = () => m.evaluate(() => Object.fromEntries(['enter', 'hug', 'kick', 'punch', 'take'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [id, [Math.round(r.left), Math.round(r.top), Math.round(r.width), getComputedStyle(e).visibility]]; })));
await m.evaluate(() => { const g = window.__game, d = g.dummyBody.st; for (const q of g.peds) { q.st.x = -70; q.st.y = 112; q.speed = 0; } g.setWalker({ x: 21.9, y: -40.6, vx: 0, vy: 0, h: 0 }, 0.5); d.x = 40; d.y = 60; g.render(); g.step(1); g.render(); g.render(); });
console.log('boutons à pied, personne à portée :', JSON.stringify(await rects()));
await m.screenshot({ path: '../qa/v17-boutons-sans-cible.jpg', type: 'jpeg', quality: 85 });
await m.evaluate(() => { const g = window.__game, d = g.dummyBody.st; d.x = 22.9; d.y = -40.2; g.render(); g.step(1); g.render(); g.render(); });
console.log('boutons à pied, mannequin à portée :', JSON.stringify(await rects()));
await m.screenshot({ path: '../qa/v17-boutons-cible.jpg', type: 'jpeg', quality: 85 });
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) process.exitCode = 1; await b.close();
