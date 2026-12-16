import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 2 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const shot = async (name, fn, arg) => { const r = await p.evaluate(fn, arg); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 88 }); console.log(name, JSON.stringify(r ?? null)); };
// Casting : les dix profils alignés, de face, sur le terre-plein
const line = (phaseStep, speed) => { const g = window.__game; g.setWalker({ x: -70, y: 50 }); g.step(1);
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; if (i < 10) { g.people.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); pd.st.x = 70 - 6.3 + i * 1.4; pd.st.y = -45; pd.st.h = -Math.PI / 2; pd.phase = i * phaseStep; pd.amp = speed; pd.tilt = 0; pd.z = 0; } else { pd.st.x = -70; pd.st.y = 112; } }
  g.render(); };
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); const g = window.__game; g.shot(70, 1.45, 45 + 8.5, 70, 1.0, 45, 30); }, [0, 0]).catch(async () => {});
await p.evaluate(src => { window.__line = src; }, line.toString());
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); window.__game.shot(70, 1.5, 45 + 9.5, 70, 0.95, 45, 30); }, [0, 0]);
await shot('p-visages-1', () => { window.__game.shot(66.5, 1.68, 45 + 2.6, 66.5, 1.62, 45, 32); });
await shot('p-visages-2', () => { window.__game.shot(73.5, 1.68, 45 + 2.6, 73.5, 1.62, 45, 32); });
await shot('p-dos', () => { const g = window.__game; g.shot(70, 1.5, 45 - 9.5, 70, 0.95, 45, 30); });
// Mise en scène directe : n exemplaires du même profil alignés, chacun à un instant différent du cycle (une séquence d'images en une capture).
// o : { pf, n, gap, speed, h, view: 'profil' | 'face' | 'dos', up, tilt, hug, lull, cyc }
const stage = o => { const g = window.__game, P = g.people, n = o.n ?? 8, gap = o.gap ?? 1.8, t = o.t ?? 3;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  const side = o.view === 'profil', h = side ? 0 : -Math.PI / 2;
  for (let i = 0; i < n; i++) { const k = side ? i : n - 1 - i;
    P.look(i, o.pf ?? 0, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46][(o.pf ?? 0) % 4]); P.debug(i, o.cyc ?? k / n, o.up === undefined ? undefined : o.up === 'seq' ? k / (n - 1) : o.up);
    const q = { x: 70 + (i - (n - 1) / 2) * gap, y: -45, h: o.h ?? h, phase: 0, speed: o.speed ?? 0, tilt: o.tilt ?? 0, hug: !!o.hug, lull: !!o.lull };
    if (o.tilt) { P.pose(i, { ...q, tilt: o.tilt - 0.01 }, t - 0.01); } P.pose(i, q, t + (o.dt ?? 0) * i); }
  const d = Math.max(7, n * gap * 0.72 + 2), s = o.view === 'dos' ? -1 : 1, cz = 45 + s * d; P.commit(70, cz);
  g.shot(70, o.camY ?? 1.25, cz, 70, 0.95, 45, 30); };
await p.evaluate(src => { window.__stage = eval('(' + src + ')'); }, stage.toString());
const seq = (name, o) => shot(name, o => { window.__stage(o); }, o);
for (const [nm, speed] of [['marche', 1.3], ['course', 6.2]]) for (const view of ['profil', 'face', 'dos']) await seq(`p-seq-${nm}-${view}`, { pf: 0, speed, view });
await seq('p-seq-course-profil-f', { pf: 3, speed: 6.2, view: 'profil' });
await seq('p-seq-marche-profil-f', { pf: 3, speed: 1.3, view: 'profil' });
await seq('p-seq-trot-profil', { pf: 0, speed: 3.4, view: 'profil' });
await seq('p-seq-attente', { pf: 0, n: 13, gap: 1.2, speed: 0, view: 'face', dt: 0.4 });
await seq('p-calin', { pf: 4, n: 4, gap: 1.6, hug: true, view: 'profil' });
await seq('p-calin-face', { pf: 4, n: 4, gap: 1.6, hug: true, view: 'face' });
await seq('p-torpeur', { pf: 2, n: 4, gap: 1.6, lull: true, view: 'profil', dt: 0.5 });
await seq('p-au-sol', { pf: 0, n: 3, gap: 2.4, tilt: 1.5708, view: 'profil', camY: 2.2 });
await seq('p-seq-releve', { pf: 0, n: 8, gap: 2.0, up: 'seq', view: 'profil', camY: 1.8 });
await seq('p-seq-releve-f', { pf: 6, n: 8, gap: 2.0, up: 'seq', view: 'face', camY: 1.8 });
// Les dix profils, chacun à un instant différent du pas : marche puis course, de profil
for (const [nm, speed] of [['p-marche', 1.4], ['p-course', 6.2]]) await shot(nm, ([sp]) => { const g = window.__game, P = g.people; window.__stage({ n: 0 });
  for (let i = 0; i < 10; i++) { P.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); P.debug(i, (i * 0.37) % 1); P.pose(i, { x: 70 + (i - 4.5) * 1.6, y: -45, h: 0, phase: 0, speed: sp }, 3); }
  P.commit(70, 58); g.shot(70, 1.3, 58, 70, 0.95, 45, 30); }, [speed]);
console.log('errs', JSON.stringify(errs).slice(0, 600)); await b.close();
