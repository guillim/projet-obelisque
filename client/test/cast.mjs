import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 3 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
// band : [haut, bas] en fraction de la hauteur, pour ne garder que la bande où se tiennent les personnages
const shot = async (name, fn, arg, band) => { const r = await p.evaluate(fn, arg); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 86, ...(band ? { clip: { x: 0, y: 520 * band[0], width: 1100, height: 520 * (band[1] - band[0]) } } : {}) }); console.log(name, JSON.stringify(r ?? null)); };
// Casting : les dix profils alignés, de face, sur le terre-plein
const line = (phaseStep, speed) => { const g = window.__game; g.setWalker({ x: -70, y: 50 }); g.step(1);
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; if (i < 10) { g.people.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); pd.st.x = 70 - 6.3 + i * 1.4; pd.st.y = -45; pd.st.h = -Math.PI / 2; pd.phase = i * phaseStep; pd.amp = speed; pd.tilt = 0; pd.z = 0; } else { pd.st.x = -70; pd.st.y = 112; } }
  g.render(); };
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); const g = window.__game; g.shot(70, 1.45, 45 + 8.5, 70, 1.0, 45, 30); }, [0, 0]).catch(async () => {});
await p.evaluate(src => { window.__line = src; }, line.toString());
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); window.__game.shot(70, 1.5, 45 + 9.5, 70, 0.95, 45, 30); }, [0, 0]);
await shot('p-visages-1', () => { window.__game.shot(66.5, 1.68, 45 + 2.6, 66.5, 1.62, 45, 32); });
await shot('p-visages-2', () => { window.__game.shot(73.5, 1.68, 45 + 2.6, 73.5, 1.62, 45, 32); });
// Têtes de près, deux par deux : coiffure, lisière des cheveux, traits du visage
for (let k = 0; k < 5; k++) await shot(`p-tetes-${k + 1}`, k => { const x = 70 - 6.3 + (2 * k + 0.5) * 1.4; window.__game.shot(x, 1.7, 45 + 2.1, x, 1.6, 45, 40); }, k);
await shot('p-dos', () => { const g = window.__game; g.shot(70, 1.5, 45 - 9.5, 70, 0.95, 45, 30); });
// Mise en scène directe : n exemplaires du même profil alignés, chacun à un instant différent du cycle (une séquence d'images en une capture).
// Chacun est tourné par rapport à la caméra (vrai profil, vraie face, vrai dos), pour que la perspective ne fausse pas la lecture.
// o : { pf, n, gap, speed, view: 'profil' | 'face' | 'dos', up, tilt, hug, lull, cyc, dt, camY, lookY, dist, fov }
const stage = o => { const g = window.__game, P = g.people, n = o.n ?? 8, gap = o.gap ?? 1.5, t = o.t ?? 3;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  const d = o.dist ?? Math.max(6, n * gap * 0.74 + 1.5), cz = 45 + d;
  for (let i = 0; i < n; i++) { const k = o.view === 'profil' ? i : n - 1 - i, x = 70 + (i - (n - 1) / 2) * gap, toCam = Math.atan2(-d, 70 - x);
    P.look(i, o.pf ?? 0, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46][(o.pf ?? 0) % 4]); P.debug(i, o.cyc ?? k / n, o.up === undefined ? undefined : o.up === 'seq' ? k / (n - 1) : o.up);
    const q = { x, y: -45, h: o.view === 'profil' ? toCam + Math.PI / 2 : o.view === 'dos' ? toCam + Math.PI : toCam, phase: 0, speed: o.speed ?? 0, tilt: o.tilt ?? 0, hug: !!o.hug, lull: !!o.lull };
    if (o.tilt) { P.pose(i, { ...q, tilt: o.tilt - 0.01 }, t - 0.01); } P.pose(i, q, t + (o.dt ?? 0) * i); }
  P.commit(70, cz); g.shot(70, o.camY ?? 1.2, cz, 70, o.lookY ?? 0.92, 45, o.fov ?? 30); };
await p.evaluate(src => { window.__stage = eval('(' + src + ')'); }, stage.toString());
const seq = (name, o, band = [0.3, 0.72]) => shot(name, o => { window.__stage(o); }, o, band);
for (const [nm, speed] of [['marche', 1.3], ['trot', 3.4], ['course', 6.2]]) for (const view of ['profil', 'face', 'dos']) await seq(`p-seq-${nm}-${view}`, { pf: 0, speed, view });
await seq('p-seq-course-profil-f', { pf: 3, speed: 6.2, view: 'profil' });
await seq('p-seq-marche-profil-f', { pf: 3, speed: 1.3, view: 'profil' });
await seq('p-seq-attente', { pf: 0, n: 13, gap: 1.0, speed: 0, view: 'face', dt: 0.4 });
await seq('p-mains', { pf: 0, n: 3, gap: 0.9, speed: 0, view: 'face', dt: 1.3, dist: 2.6, camY: 1.0, lookY: 0.95, fov: 26 }, null);
await seq('p-calin', { pf: 4, n: 4, gap: 1.6, hug: true, view: 'profil' });
await seq('p-calin-face', { pf: 4, n: 4, gap: 1.6, hug: true, view: 'face' });
await seq('p-torpeur', { pf: 2, n: 4, gap: 1.6, lull: true, view: 'profil', dt: 0.5 });
await seq('p-au-sol', { pf: 0, n: 3, gap: 2.4, tilt: 1.5708, view: 'profil', camY: 1.5, lookY: 0.2, dist: 6 }, [0.25, 0.8]);
await seq('p-seq-releve', { pf: 0, n: 8, gap: 1.9, up: 'seq', view: 'profil', camY: 1.5 }, [0.28, 0.76]);
await seq('p-seq-releve-f', { pf: 6, n: 8, gap: 1.9, up: 'seq', view: 'face', camY: 1.5 }, [0.28, 0.76]);
// Les dix profils, chacun à un instant différent du pas : marche puis course, de profil
for (const [nm, speed] of [['p-marche', 1.4], ['p-course', 6.2]]) await shot(nm, ([sp]) => { const g = window.__game, P = g.people; window.__stage({ n: 0 });
  for (let i = 0; i < 10; i++) { P.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); P.debug(i, (i * 0.37) % 1); P.pose(i, { x: 70 + (i - 4.5) * 1.6, y: -45, h: 0, phase: 0, speed: sp }, 3); }
  P.commit(70, 58); g.shot(70, 1.3, 58, 70, 0.95, 45, 30); }, [speed]);
// T4 : visages de près, dans une page neuve (l'état laissé par les captures précédentes faussait le cadrage).
//  Une rangée de têtes du même profil ou de profils différents, chacune avec des poids d'expression imposés
// ([clin, sourire, bouche, surprise]) ou laissés au vivant (câlin, torpeur par les drapeaux de la pose).
const faces = o => { const g = window.__game, P = g.people, n = o.list.length, gap = o.gap ?? 0.6, d = o.dist ?? 3.3, cz = 45 + d;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render(); for (let i = 0; i < 60; i++) P.hide(i);   // les figurants des captures précédentes restent visibles sinon
  o.list.forEach((e, i) => { const x = 70 + (i - (n - 1) / 2) * gap, toCam = Math.atan2(-d, 70 - x);
    P.look(i, e.pf ?? 0, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a][i % 5]); P.debug(i, 0.5, undefined, undefined, undefined, undefined, e.w);
    // têtes mises à niveau (lift) : les profils mesurent de 1,63 à 1,81 m
    P.pose(i, { x, y: -45, h: toCam + (e.dh ?? 0), phase: 0, speed: 0, lift: 1.8 - [1.785, 1.8, 1.646, 1.64, 1.776, 1.806, 1.652, 1.628, 1.77, 1.658][e.pf ?? 0], hug: !!e.hug, lull: !!e.lull }, 3); });
  P.commit(70, cz); g.shot(70, o.camY ?? 1.7, cz, 70, o.lookY ?? 1.66, 45, o.fov ?? 20); return o.list.map(e => e.w); };
const p4 = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 3 })).newPage(); p4.on('pageerror', e => errs.push(String(e)));
await p4.goto('file://' + process.cwd() + '/dist/index.html#test'); await p4.waitForFunction(() => window.__game);
await p4.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const shot4 = async (name, fn, arg, band) => { const r = await p4.evaluate(fn, arg); await p4.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 86, ...(band ? { clip: { x: 0, y: 520 * band[0], width: 1100, height: 520 * (band[1] - band[0]) } } : {}) }); console.log(name, JSON.stringify(r ?? null)); };
await p4.evaluate(src => { window.__faces = eval('(' + src + ')'); }, faces.toString());
const t4 = (name, o, band = [0.2, 0.8]) => shot4('t4-' + name, o => window.__faces(o), o, band);
// Clignement : huit instants de 0 à 0,16 s (fermeture 0,06 s, réouverture 0,1 s), même courbe que people.ts
const bl = t => { const k = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }; return t < 0.06 ? k(0, 0.06, t) : 1 - k(0.06, 0.16, t); };
await t4('clin', { list: Array.from({ length: 8 }, (_, i) => ({ pf: 4, w: [bl(i / 7 * 0.16), 0, 0, 0] })), gap: 0.4, dist: 3.6 }, [0.3, 0.72]);
await t4('neutre', { list: [0, 2, 4, 6, 8].map(pf => ({ pf, w: [0, 0, 0, 0] })) });
await t4('sourire', { list: [0, 2, 4, 6, 8].map(pf => ({ pf, w: [0, 1, 0, 0] })) });
await t4('surprise', { list: [0, 2, 4, 6, 8].map(pf => ({ pf, w: [0, 0, 0.42, 1] })) });
await t4('surprise-profil', { list: [1, 3, 5, 7, 9].map(pf => ({ pf, w: [0, 0, 0.42, 1], dh: 1.1 })) });
await t4('torpeur', { list: [1, 3, 5, 7, 9].map(pf => ({ pf, lull: true })) });
// T17 : coiffures, les dix profils de face, de trois quarts, de profil et de dos (cinq têtes par image, caméra à 2,8 m, champ élargi
//  pour qu'aucune tête ne soit coupée), puis un gros plan de trois quarts arrière et de trois quarts avant par profil (lisière, nuque, bord de la coque).
for (const [nm, dh] of [['face', 0], ['trois-quarts', 0.75], ['profil', 1.5708], ['dos', 3.1416]]) for (const half of [0, 1])
  await shot4(`t17-tetes-${nm}-${half + 1}`, o => window.__faces(o), { list: [0, 1, 2, 3, 4].map(k => ({ pf: half * 5 + k, w: [0, 0, 0, 0], dh })), gap: 0.56, dist: 2.8, fov: 28 }, [0.2, 0.8]);
for (let pf = 0; pf < 10; pf++)
  await shot4(`t17-gros-plan-${pf}`, o => window.__faces(o), { list: [{ pf, w: [0, 0, 0, 0], dh: 0.6 }, { pf, w: [0, 0, 0, 0], dh: 2.5 }], gap: 0.5, dist: 1.1, fov: 24 }, [0.16, 0.84]);
// Câlin : les deux à 0,4 m, de trois quarts, caméra à hauteur de visage ; les sourires viennent des drapeaux de la pose, pas de poids imposés
await shot4('t4-calin', () => { const g = window.__game, P = g.people, th = 0.8, d = 2.4;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; } g.setWalker({ x: -70, y: 50 }); g.step(1); g.render(); for (let i = 0; i < 60; i++) P.hide(i);
  for (let i = 0; i < 2; i++) { const s = i ? 0.2 : -0.2; P.look(i, 4 + i, [0x2b3a55, 0x8c2f2a][i]); P.debug(i, 0); P.pose(i, { x: 70 + s * Math.cos(th), y: -45 + s * Math.sin(th), h: th + (i ? Math.PI : 0), phase: 0, speed: 0, hug: true }, 3); }
  P.commit(70, 45 + d); g.shot(70, 1.75, 45 + d, 70, 1.5, 45, 30); return [Array.from(P.face(0)), Array.from(P.face(1))]; }, null, [0.05, 0.8]);
console.log('errs', JSON.stringify(errs).slice(0, 600)); await b.close();
