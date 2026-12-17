import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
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
  // T4 : clignements au vivant, une personne immobile posée image par image pendant 20 s ; on compte les fermetures (> 0,5) et leur durée
  let blinks = 0, closed = 0, was = false; P.debug(1, 0);
  for (let k = 0; k < 1200; k++) { P.pose(1, { x: 5, y: 5, h: 0, phase: 0, speed: 0 }, 200 + k / 60); const c = P.face(1)[0] > 0.5; if (c) closed++; if (c && !was) blinks++; was = c; }
  return { best, amp: pd.amp, msPer50: +ms.toFixed(3), clignements20s: blinks, imagesFermees: closed }; });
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
await p.screenshot({ path: '../qa/p-direct-promeneur.jpg', type: 'jpeg', quality: 85 }); console.log(JSON.stringify(r), errs);
// T3 : séquences d'images de ce qui s'ajoute par-dessus les clips (virage, départ, arrêt, chute) et poses de près (câlin, au sol).
// Chaque figurant est le même profil à un instant différent ; pour le virage et les départs, chacun est simulé image par image (1/60 s)
// pendant 2 s, parce que l'inclinaison dépend des vitesses lissées. Caméra et figurants sur l'esplanade est (70, −45).
const p2 = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 2 })).newPage(); p2.on('pageerror', e => errs.push(String(e)));
await p2.goto('file://' + process.cwd() + '/dist/index.html#test'); await p2.waitForFunction(() => window.__game);
await p2.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const cap = async (file, fn, arg, band = [0.25, 0.78]) => { const r = await p2.evaluate(fn, arg); await p2.screenshot({ path: `../qa/${file}.jpg`, type: 'jpeg', quality: 86, ...(band ? { clip: { x: 0, y: 520 * band[0], width: 1100, height: 520 * (band[1] - band[0]) } } : {}) }); console.log(file, JSON.stringify(r ?? null)); };
const t3 = (name, fn, arg, band) => cap('t3-' + name, fn, arg, band);
await p2.evaluate(() => { const g = window.__game; for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; } g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  window.__pal = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a];
  // Figurants alignés en x autour de 70, tournés par rapport à la caméra (à cz) : vue 'profil' | 'face' | 'dos'
  window.__row = (n, gap, view, d) => Array.from({ length: n }, (_, i) => { const x = 70 + (i - (n - 1) / 2) * gap, toCam = Math.atan2(-d, 70 - x); return { x, h: view === 'profil' ? toCam + Math.PI / 2 : view === 'dos' ? toCam + Math.PI : toCam }; });
  window.__cam = (d, camY, lookY, fov) => { const g = window.__game; g.people.commit(70, 45 + d); g.shot(70, camY, 45 + d, 70, lookY, 45, fov); }; });
// Chute : 8 instants du clip (0 à 0,7 s), la bascule de la simulation (tilt) suit le même rythme
for (const view of ['profil', 'face']) await t3(`seq-chute-${view}`, view => { const P = window.__game.people, n = 8, d = 11, row = window.__row(n, 1.5, view, d);
  row.forEach((r, i) => { const k = view === 'profil' ? i : n - 1 - i, ft = k / (n - 1) * 0.7; P.look(i, 0, window.__pal[0]); P.debug(i, 0, undefined, ft); P.pose(i, { x: r.x, y: -45, h: r.h, phase: 0, speed: 0, tilt: Math.min(Math.PI / 2, ft / 0.22 * Math.PI / 2) }, 3); });
  window.__cam(d, 1.6, 0.7, 30); }, view, [0.2, 0.8]);
// Virage : chaque figurant marche droit puis tourne à gauche à vitesse de lacet constante ; de gauche à droite, 0 à 0,7 s après le début du virage.
// Le chemin est intégré à rebours depuis la position finale, pour que chacun finisse sur le rang, tourné comme la vue le demande.
for (const [nm, v, om, view] of [['marche-dos', 1.3, 1.2, 'dos'], ['marche-face', 1.3, 1.2, 'face'], ['course-dos', 5, 0.9, 'dos']]) await t3(`seq-virage-${nm}`, ([v, om, view]) => { const P = window.__game.people, n = 8, d = 11, row = window.__row(n, 1.5, view, d), K = 120;
  row.forEach((r, i) => { const k = view === 'face' ? n - 1 - i : i, sw = Math.round(k / (n - 1) * 42), H = [], X = [], Y = []; X[K] = r.x; Y[K] = -45;
    for (let j = 0; j <= K; j++) H[j] = r.h - om * Math.min(sw, K - j) / 60;
    for (let j = K; j > 0; j--) { X[j - 1] = X[j] - v / 60 * Math.cos(H[j]); Y[j - 1] = Y[j] - v / 60 * Math.sin(H[j]); }
    P.look(i, 0, window.__pal[0]); P.debug(i, i * 0.37 % 1);
    for (let j = 0; j <= K; j++) P.pose(i, { x: X[j], y: Y[j], h: H[j], phase: 0, speed: v }, 3 + j / 60); });
  window.__cam(d, 1.3, 0.9, 30); return { v, om }; }, [v, om, view]);
// Virage en continu : course sur un cercle de 6 m de rayon, 8 figurants répartis sur le cercle
await t3('seq-virage-cercle', () => { const g = window.__game, P = g.people, n = 8, v = 5, rad = 6, cx = 70, cy = -45 - 2;
  for (let i = 0; i < n; i++) { P.look(i, 0, window.__pal[0]); P.debug(i, i * 0.37 % 1); const th0 = -Math.PI / 2 + i / n * 2 * Math.PI;
    for (let k = 0; k <= 120; k++) { const th = th0 + v / rad * k / 60; P.pose(i, { x: cx + rad * Math.cos(th), y: cy + rad * Math.sin(th), h: th + Math.PI / 2, phase: 0, speed: v }, 3 + k / 60); } }
  P.commit(cx, 45 + rad + 8); g.shot(cx, 4, -cy + rad + 7, cx, 0.6, -cy, 40); }, null, [0.1, 0.9]);
// Départ et arrêt : vitesse de marche qui passe de 0 à 1,3 m/s (ou l'inverse) ; de gauche à droite, 0 à 0,7 s après le changement
for (const [nm, v0, v1] of [['depart', 0, 1.3], ['arret', 1.3, 0]]) await t3(`seq-${nm}`, ([v0, v1]) => { const P = window.__game.people, n = 8, d = 10, row = window.__row(n, 1.7, 'profil', d);
  row.forEach((r, i) => { P.look(i, 0, window.__pal[0]); P.debug(i, 0.3); const sw = 120 - Math.round(i / (n - 1) * 42); let x = 0;
    for (let k = 0; k <= 120; k++) { const v = k < sw ? v0 : v1; x += v / 60; P.pose(i, { x: r.x, y: -45 + x, h: r.h, phase: 0, speed: v }, 3 + k / 60); } });
  window.__cam(d, 1.2, 0.9, 30); }, [v0, v1]);
// Câlin et au sol, de près (T5)
// Câlin : les deux à distance d'étreinte (0,4 m poitrine à poitrine), face à face, la paire tournée par rapport à la caméra
for (const [view, th] of [['profil', 0], ['trois-quarts', 0.8], ['face', 1.35]]) await t3(`calin-${view}`, th => { const P = window.__game.people, d = 4.2;
  for (let i = 0; i < 2; i++) { const s = i ? 0.2 : -0.2; P.look(i, 4 + i, window.__pal[1 + i]); P.debug(i, 0); P.pose(i, { x: 70 + s * Math.cos(th), y: -45 + s * Math.sin(th), h: th + (i ? Math.PI : 0), phase: 0, speed: 0, hug: true }, 3); }
  window.__cam(d, 1.4, 1.05, 26); }, th, [0.08, 0.92]);
// T19 : câlin entre deux gabarits différents (le plus grand, profil 5, et la plus petite, profil 7, dans les deux rôles), à 0,45 m, de profil,
// de trois-quarts et de face ; chaque bande assemble les trois vues. Les bras sont résolus contre le corps réel du partenaire.
for (const [nm, a, c] of [['grand-petit', 5, 7], ['petit-grand', 7, 5]]) {
  for (const [k, th] of [0, 0.8, 1.35].entries()) await cap(`t19-calin-${nm}-${k}`, ([a, c, th]) => { const P = window.__game.people, d = 3.4; for (let i = 2; i < 12; i++) P.hide(i);   // figurants des séquences précédentes
    for (const t of [3, 3.5]) for (let i = 0; i < 2; i++) { const s = i ? 0.225 : -0.225; P.look(i, i ? c : a, window.__pal[1 + i]); if (t === 3) P.debug(i, 0); P.pose(i, { x: 70 + s * Math.cos(th), y: -45 + s * Math.sin(th), h: th + (i ? Math.PI : 0), phase: 0, speed: 0, hug: true }, t); }
    window.__cam(d, 1.45, 1.1, 26); }, [a, c, th], [0.05, 0.9]);
  execSync(`montage ../qa/t19-calin-${nm}-[0-2].jpg -tile 3x1 -geometry +2+0 -quality 86 ../qa/t19-calin-${nm}.jpg && rm ../qa/t19-calin-${nm}-[0-2].jpg`);
}
for (const view of ['profil', 'face', 'dos']) await t3(`au-sol-${view}`, view => { const P = window.__game.people, d = 5, row = window.__row(2, 2.6, view, d);
  row.forEach((r, i) => { P.look(i, i ? 3 : 0, window.__pal[i]); P.debug(i, 0, undefined, 0.75); P.pose(i, { x: r.x, y: -45, h: r.h, phase: 0, speed: 0, tilt: Math.PI / 2 }, 3); }); window.__cam(d, 1.6, 0.25, 30); }, view, [0.3, 0.9]);
// Dans le jeu : un promeneur projeté par la simulation (mêmes champs que knockPed), six images à 0,1 s d'intervalle, caméra fixe
for (let k = 0; k < 6; k++) await t3(`jeu-chute-${k + 1}`, k => { const g = window.__game, pd = g.peds[0];
  g.clock(20000 + k * 100);
  if (k === 0) { pd.st.x = 70; pd.st.y = -45; pd.st.h = Math.PI / 2; pd.tilt = 0; pd.z = 0; pd.st.vx = 0; pd.st.vy = 4.5; pd.vz = 3; pd.down = 4; pd.spin = Math.PI / 2; pd.wait = 0; g.render(); }
  else { g.step(6); g.render(); }
  g.shot(70 + 7, 1.5, 45 + 1, 70, 0.7, 45 - 1, 30); return { y: +pd.st.y.toFixed(2), z: +pd.z.toFixed(2), tilt: +pd.tilt.toFixed(2) }; }, k, [0.2, 0.8]);
// T13 : coup de poing. Séquences de 8 instants (0 à 1,05 s) : celui qui frappe (clip Punch_Jab) et celui qui encaisse (Hit_Chest amplifié, première image tenue 0,3 s), vus de profil puis de trois quarts.
for (const [nm, view] of [['coup', 'profil'], ['coup', 'face'], ['recul', 'profil'], ['recul', 'face']]) await cap(`t13-seq-${nm}${view === 'face' ? '-face' : ''}`, ([nm, view]) => { const P = window.__game.people, n = 8, d = 11, row = window.__row(n, 1.5, view, d);
  row.forEach((r, i) => { const k = view === 'profil' ? i : n - 1 - i, tt = k / (n - 1) * 1.05; P.look(i, 2 + (i % 2), window.__pal[2]); P.debug(i, 0, undefined, undefined, nm === 'coup' ? tt : undefined, nm === 'recul' ? tt : undefined); P.pose(i, { x: r.x, y: -45, h: r.h, phase: 0, speed: 0 }, 3); });
  window.__cam(d, 1.5, 0.9, 30); }, [nm, view], [0.2, 0.8]);
// Dans le jeu, hors ligne : je frappe le Mannequin ; cinq images (0, 0,25, 0,5, 0,75 et 1 s après le coup), bouton visible, caméra de côté
// (la caméra du jeu, dans mon dos, cache la cible), puis une image de face (dans mon dos mais décalée) à 0,35 s.
await p2.addStyleTag({ content: '.pedal{display:flex!important}#gas,#brake,#hand,#horn,#exit,#enter,#hug{display:none!important}' });
await p2.evaluate(() => { window.__jeu = (reset, fromMs, toMs, face, base = 30000) => { const g = window.__game, d = g.dummyBody.st;   // base : horloge de départ (le délai entre deux coups doit être passé)
  if (reset) { g.clock(base); d.x = 22.5; d.y = -30; d.h = Math.PI; g.dummyBody.stagger = 0; g.dummyBody.tilt = 0; g.dummyBody.immune = 0; g.setWalker({ x: 21.3, y: -30, vx: 0, vy: 0, h: 0 }, 0); g.step(1); g.render(); g.punch(); g.render(); }
  for (let j = fromMs; j < toMs; j += 1000 / 60) { g.clock(base + j + 1000 / 60); g.step(1); g.render(); }   // le mannequin avance d'un pas de simulation par image rendue
  if (face) g.shot(19.6, 1.6, 28.6, 22.4, 0.9, 30, 40); else g.shot(22.2, 1.3, 26.2, 22.2, 0.9, 30, 38);
  return { stagger: +g.dummyBody.stagger.toFixed(2), dx: +(d.x - 22.5).toFixed(2), amp: +g.dummyBody.amp.toFixed(2), h: +g.walker.h.toFixed(2) }; }; });
const T = [0, 250, 500, 750, 1000];
for (let k = 0; k < 5; k++) await cap(`t13-jeu-${k + 1}`, ([k, T]) => window.__jeu(k === 0, k ? T[k - 1] : 0, T[k], false), [k, T], null);
await cap('t13-jeu-face', () => window.__jeu(true, 0, 350, true, 40000), null, null);
// T14 : prise. Celui qui balaie (Slide_Start, pose assise tenue, puis Slide_Exit) sur 8 instants de 0 à 2 s, de profil et de face ;
// puis le duo de profil : à chaque instant (0 à 2 s), lui à gauche et la cible à droite qui tombe sur le dos (chute puis pose au sol).
for (const view of ['profil', 'face']) await cap(`t14-seq-prise${view === 'face' ? '-face' : ''}`, view => { const P = window.__game.people, n = 8, d = 11, row = window.__row(n, 1.5, view, d);
  row.forEach((r, i) => { const k = view === 'profil' ? i : n - 1 - i, tt = k / (n - 1) * 2.0; P.look(i, 2 + (i % 2), window.__pal[3]); P.debug(i, 0, undefined, undefined, undefined, undefined, undefined, tt); P.pose(i, { x: r.x, y: -45, h: r.h, phase: 0, speed: 0, take: true }, 3); });
  window.__cam(d, 1.5, 0.7, 30); }, view, [0.2, 0.85]);
await cap('t14-seq-duo', () => { const P = window.__game.people, n = 6, d = 12, row = window.__row(n, 3.0, 'profil', d);
  row.forEach((r, i) => { const tt = i / (n - 1) * 2.0, h = r.h; const fx = Math.cos(h), fy = Math.sin(h);
    P.look(2 * i, 2, window.__pal[3]); P.debug(2 * i, 0, undefined, undefined, undefined, undefined, undefined, tt); P.pose(2 * i, { x: r.x - fx * (0.55 - Math.min(0.1, tt * 0.3)), y: -45 - fy * (0.55 - Math.min(0.1, tt * 0.3)), h, phase: 0, speed: 0, take: true }, 3);
    const ft = Math.max(0, tt - 0.08), tilt = Math.min(Math.PI / 2, ft / 0.22 * Math.PI / 2);   // la cible : chute (clip) puis au sol, en s'éloignant un peu
    P.look(2 * i + 1, 5, window.__pal[2]); P.debug(2 * i + 1, 0, undefined, ft); P.pose(2 * i + 1, { x: r.x + fx * (0.55 + Math.min(0.9, tt * 1.8)), y: -45 + fy * (0.55 + Math.min(0.9, tt * 1.8)), h: h + Math.PI, phase: 0, speed: 0, tilt }, 3); });
  window.__cam(d, 1.6, 0.6, 32); }, null, [0.2, 0.85]);
// Dans le jeu, hors ligne : je balaie le Mannequin ; images à 0, 0,4, 0,8, 1,4, 2,2, 3, 3,8 et 4,6 s, bouton PRISE visible, caméra de côté.
// (Horloge à 60 s, après celle de la séquence T13, et `debug(40, 0)` efface les horloges coup/recul encore en cours de « moi » (personne 40) depuis
// la séquence T13, sinon le clip de recul resté à mi-course se mélange à la prise sur les premières images.)
await p2.evaluate(() => { window.__prise = (reset, fromMs, toMs, base = 60000) => { const g = window.__game, d = g.dummyBody.st;
  if (reset) { g.clock(base); d.x = 22.5; d.y = -30; d.h = Math.PI; g.dummyBody.stagger = 0; g.dummyBody.tilt = 0; g.dummyBody.immune = 0; g.dummyBody.down = 0; g.dummyBody.z = 0; g.meBody.lunge = 0; g.setWalker({ x: 21.4, y: -30, vx: 0, vy: 0, h: 0 }, 0); g.people.debug(40, 0); g.step(1); g.render(); g.takedown(); g.render(); }
  for (let j = fromMs; j < toMs; j += 1000 / 60) { g.clock(base + j + 1000 / 60); g.step(1); g.render(); }
  const pr = g.people.probe(40); g.render(); let top = 0; for (let k = 1; k < pr.length; k += 3) top = Math.max(top, pr[k]);   // hauteur du point le plus haut de mon corps (assis ≈ 0,55 m)
  g.shot(22.0, 1.3, 26.0, 22.0, 0.6, 30, 40);
  return { lunge: +g.meBody.lunge.toFixed(2), down: +g.dummyBody.down.toFixed(2), tilt: +g.dummyBody.tilt.toFixed(2), dx: +(d.x - 22.5).toFixed(2), mx: +(g.walker.x - 21.4).toFixed(2), haut: +top.toFixed(2) }; }; });
const TP = [0, 400, 800, 1400, 2200, 3000, 3800, 4600];
for (let k = 0; k < TP.length; k++) await cap(`t14-jeu-${k + 1}`, ([k, TP]) => window.__prise(k === 0, k ? TP[k - 1] : 0, TP[k]), [k, TP], null);
// T16 : câlin face à face, dans le jeu hors ligne avec le Mannequin (22,5, −30, cap ouest). Côté : je suis à 1,2 m au sud de lui, même cap ;
// dos : à 1,2 m derrière lui. Les deux se rapprochent à 0,45 m pendant les 0,3 premières secondes (B20). Six images (0, 0,1, 0,2, 0,3, 0,5 et 0,85 s après le câlin) assemblées en une bande ; puis les visages de près.
await p2.evaluate(() => { window.__calin = (reset, fromMs, toMs, cam, mx, my, base) => { const g = window.__game, d = g.dummyBody;
  // État propre : plus de câlin, de léthargie ni de revanche du Mannequin en cours (sinon la séquence précédente déborde sur celle-ci), Mannequin
  // et moi remis en place et arrêtés, horloge d'animation repartie (snap), puis un pas pour poser les corps avant le geste.
  if (reset) { g.clock(base); g.resetHug(); d.st.x = 22.5; d.st.y = -30; d.st.h = g.dummy.h = Math.PI; d.st.vx = d.st.vy = 0; d.stagger = 0; d.tilt = 0; d.immune = 0; d.down = 0; d.z = 0; g.meBody.lunge = 0; g.meBody.stagger = 0; g.meBody.down = 0; g.meBody.tilt = 0; g.setWalker({ x: -70, y: 50 }); g.render(); g.setWalker({ x: mx, y: my, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.people.debug(40, 0); g.step(1); g.render(); g.hug(); g.render(); }
  for (let j = fromMs; j < toMs; j += 1000 / 60) { g.clock(base + j + 1000 / 60); g.step(1); g.render(); }
  g.shot(...cam); return { moi: +g.walker.h.toFixed(2), mannequin: +g.dummyBody.st.h.toFixed(2), dist: +Math.hypot(g.walker.x - d.st.x, g.walker.y - d.st.y).toFixed(2), vMoi: +Math.hypot(g.walker.vx, g.walker.vy).toFixed(2) }; }; });
const T16 = [0, 100, 200, 300, 500, 850];
for (const [nm, mx, my, cam, base] of [['cote', 22.5, -31.2, [26.5, 1.5, 30.6, 22.5, 1.0, 30.6, 36], 80000], ['dos', 23.7, -30, [23.1, 1.5, 34.2, 23.1, 1.0, 30, 36], 100000]]) {
  for (let k = 0; k < T16.length; k++) { const r = await p2.evaluate(a => window.__calin(...a), [k === 0, k ? T16[k - 1] : 0, T16[k], cam, mx, my, base]); console.log(`t16-calin-${nm} ${T16[k]} ms`, JSON.stringify(r));
    await p2.screenshot({ path: `../qa/t16-calin-${nm}-${k}.jpg`, type: 'jpeg', quality: 86, clip: { x: 275, y: 40, width: 550, height: 440 } }); }
  execSync(`montage ../qa/t16-calin-${nm}-[0-5].jpg -tile 6x1 -geometry +2+0 -quality 86 ../qa/t16-calin-${nm}.jpg && rm ../qa/t16-calin-${nm}-[0-5].jpg`);
}
await cap('t16-calin-face', () => window.__calin(true, 0, 850, [25.2, 1.65, 30.6, 22.5, 1.42, 30.6, 26], 22.5, -31.2, 120000), null, [0.15, 0.85]);
await p2.evaluate(() => window.__game.clock(null));
console.log('erreurs', JSON.stringify(errs)); await b.close();
