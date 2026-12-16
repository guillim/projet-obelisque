import { chromium } from 'playwright';
// Contrôle de l'animation en temps réel : fait tourner le jeu ~3 s image par image, cadre le promeneur le plus rapide (qa/p-direct-promeneur.jpg) et mesure le coût de 50 poses.
// Puis des planches du vrai jeu image par image : coup de poing (T13), plaquage (T14), virages, départ et arrêt, chute sous une voiture, câlin (T3).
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
// SEQ=nom : ne joue que les planches dont le nom contient ce texte (pour itérer vite ; le contrôle complet se lance sans)
const SEQ = process.env.SEQ;
const strip = async (name, setup, n, every = 3) => {
  if (SEQ && !name.includes(SEQ)) return {};
  const shots = [], cam = await p.evaluate(setup);
  for (let k = 0; k < n; k++) {
    await p.evaluate(([c, every]) => { const g = window.__game; for (let j = 0; j < every; j++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); const d = c.d ?? 5; g.shot(c.x + c.nx * d, 1.25, -(c.y + c.ny * d), c.x, 0.95, -c.y, 34); }, [cam, every]);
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
// --- Mouvement (T3) : virages, départ et arrêt, chute sous une voiture et relevé, câlin face à face. Toujours le vrai jeu, image par image. ---
// film : comme strip, mais la caméra suit la personne filmée (who : 'moi', 'ped' = promeneur 0, 'fixe') sans tourner avec elle ; window.__yaw fixe la direction
// du joystick (cap monde) à chaque pas, window.__plan = [[pas, fonction]] déclenche des actions en cours de film.
const film = async (name, setup, arg, n, every, rows = 2) => {
  if (SEQ && !name.includes(SEQ)) return;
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
// Glissement des pieds : une personne suit une trajectoire image par image (1/60 s). Tant qu'un pied porte (talon ou avant du pied à moins de 1,2 cm de sa
// hauteur de repos), la vitesse horizontale dans le monde du point qui porte devrait être nulle. Points replacés dans le monde avec le cap affiché.
// Résultat : moyenne et 95e centile en m/s, nombre d'images. (La mesure de T2 ne comptait que le pied gauche : indices de repos du pied droit indéfinis.)
const trans = await p.evaluate(() => { const g = window.__game, P = g.people, J = P.probe(0), out = {}; P.look(0, 0, 0xffffff); const F = [16, 17, 20, 21];
  P.debug(0, 0); P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 900); const lo = F.map(b => J[b * 3 + 1]);
  // path(k) → { x, y, h, speed } à l'image k ; la mesure porte sur les images [k0, k1[
  const mesure = (path, n, k0, k1, feet = [0, 2]) => { const tr = []; P.debug(0, 0);
    for (let k = 0; k < n; k++) { const q = path(k); P.pose(0, { ...q, phase: 0 }, 1000 + k / 60); const hv = J[66], c = Math.cos(hv), s = Math.sin(hv);
      tr.push(F.flatMap(b => [q.x + c * J[b * 3] + s * J[b * 3 + 2], q.y + s * J[b * 3] - c * J[b * 3 + 2], J[b * 3 + 1]])); }
    const sp = [];
    for (const o of feet) for (let k = Math.max(1, k0); k < k1; k++) { const a = tr[k - 1], b = tr[k], h = (t, j) => t[(o + j) * 3 + 2] - lo[o + j], c = h(a, 1) <= h(a, 0) ? o + 1 : o;
      if (Math.min(h(a, 0), h(a, 1)) < 0.012 && Math.min(h(b, 0), h(b, 1)) < 0.012) sp.push(Math.hypot(b[c * 3] - a[c * 3], b[c * 3 + 1] - a[c * 3 + 1]) * 60); }
    sp.sort((a, b) => a - b); return sp.length ? [+(sp.reduce((a, b) => a + b, 0) / sp.length).toFixed(2), +sp[Math.floor(sp.length * 0.95)].toFixed(2), sp.length] : null; };
  // Trajectoire d'un marcheur de la simulation : vitesse qui rejoint la consigne à 34 m/s² (joueur), cap = celui de la vitesse
  const marcheur = plan => { let x = 0, y = 0, vx = 0, vy = 0, h = 0; const pts = [];
    for (let k = 0; k < 400; k++) { const [tx, ty] = plan(k); let ax = tx - vx, ay = ty - vy; const al = Math.hypot(ax, ay), m = 34 / 60; if (al > m) { ax *= m / al; ay *= m / al; } vx += ax; vy += ay; x += vx / 60; y += vy / 60;
      const v = Math.hypot(vx, vy); if (v > 0.4) { const d = Math.atan2(vy, vx) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, 14 / 60); } pts.push({ x, y, h, speed: v }); }
    return k => pts[k]; };
  for (let v = 1; v <= 6.21; v += v < 5.9 ? 0.5 : 0.2) out['ligne droite ' + v.toFixed(1) + ' (deux pieds | gauche | droit)'] = [[0, 2], [0], [2]].map(f => (mesure(k => ({ x: v * k / 60, y: 0, h: 0, speed: v }), 360, 60, 360, f) ?? []).join(' ')).join(' | ');
  for (const v of [1.7, 6.2]) {
    out['virage 90° à ' + v] = mesure(marcheur(k => k < 120 ? [v, 0] : [0, v]), 170, 120, 165);
    out['demi-tour à ' + v] = mesure(marcheur(k => k < 120 ? [v, 0] : [-v, 0]), 180, 120, 175);
    out['départ à ' + v] = mesure(marcheur(k => k < 60 ? [0, 0] : [v, 0]), 100, 60, 100);
    out['arrêt depuis ' + v] = mesure(marcheur(k => k < 120 ? [v, 0] : [0, 0]), 170, 120, 170);
  }
  out['demi-tour sur place'] = mesure(k => ({ x: 0, y: 0, h: k < 30 ? 0 : Math.PI, speed: 0 }), 100, 30, 80);
  // Inclinaisons maximales (degrés) : roulis dans un virage à 90° en courant, tangage au départ et à l'arrêt d'une course
  const maxi = (path, n, j) => { let lo = 0, hi = 0; P.debug(0, 0); for (let k = 0; k < n; k++) { P.pose(0, { ...path(k), phase: 0 }, 2000 + k / 60); lo = Math.min(lo, J[66 + j]); hi = Math.max(hi, J[66 + j]); } return [+(lo * 57.3).toFixed(1), +(hi * 57.3).toFixed(1)]; };
  out['roulis virage 90° course (°)'] = maxi(marcheur(k => k < 120 ? [6.2, 0] : [0, 6.2]), 180, 1); out['roulis virage 90° marche (°)'] = maxi(marcheur(k => k < 120 ? [1.7, 0] : [0, 1.7]), 180, 1);
  out['tangage départ puis arrêt course (°)'] = maxi(marcheur(k => k < 60 || k > 150 ? [0, 0] : [6.2, 0]), 220, 2);
  const t0 = performance.now(); for (let k = 0; k < 200; k++) for (let i = 0; i < 50; i++) P.pose(i, { x: i + k * 0.03 * (i % 3), y: 0, h: (i % 7) * 0.2 + (i % 2) * k * 0.01, phase: 0, speed: (i % 3) * 3, tilt: 0 }, 3000 + k / 60);
  out['coût de 50 poses en mouvement (ms)'] = +((performance.now() - t0) / 200).toFixed(3);
  P.probe(-1); for (let i = 0; i < 50; i++) P.hide(i); return out; });
console.log('glissement (m/s) moyenne, 95e centile, images au sol :', JSON.stringify(trans, null, 1).replace(/\[\n\s+/g, '[').replace(/,\n\s+(?=[-\d])/g, ', ').replace(/\n\s+\]/g, ']'));
// Boutons à pied sur un écran de téléphone (844 × 390) : près d'une voiture et du mannequin, MONTER, CÂLIN, POING et PLAQUER sont affichés ensemble
const m = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); m.on('pageerror', e => errs.push(String(e)));
await m.goto('file://' + process.cwd() + '/dist/index.html#test'); await m.waitForFunction(() => window.__game);
console.log('boutons à pied :', JSON.stringify(await m.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: 21.9, y: -40.6, vx: 0, vy: 0, h: 0 }, 0.5); d.x = 23.5; d.y = -39.8; g.render(); g.step(1); g.render();
  return Object.fromEntries(['enter', 'hug', 'punch', 'take'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, [Math.round(r.left), Math.round(r.top), Math.round(r.width)]]; })); })));
await m.screenshot({ path: '../qa/v3-boutons-a-pied.jpg', type: 'jpeg', quality: 85 });
console.log('erreurs page :', JSON.stringify(errs)); await b.close();
