// T4 : gros plans des visages (yeux, clignement, sourire pendant un câlin, grimace sous un coup, colère), en planches.
// Usage : node test/visages.mjs [préfixe] → qa/<préfixe>-*.jpg (préfixe par défaut : v)
import { chromium } from 'playwright';
import fs from 'fs';
const pre = process.argv[2] ?? 'v';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 3 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const H = JSON.parse(fs.readFileSync('../tools/humans/profiles.json', 'utf8')).map(q => (q.male > 0.5 ? 1.77 : 1.64) + 0.06 * q.height);
let empty = 0;
// Une personne de face en (70, -45) ; poses : liste de [champs de Pose, instant] jouées dans l'ordre ; blink : instant du prochain clignement
const face = o => { const g = window.__game, P = g.people;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  P.look(0, o.pf, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46][o.pf % 4]); P.debug(0, 0.25, 1); P.blinkAt(0, o.blink ?? 1e6);
  for (const [f, t] of o.poses) P.pose(0, { x: 70, y: -45, h: -Math.PI / 2, phase: 0, speed: 0, ...f }, t);
  P.commit(70, 45 + o.d); const ex = P.expr(0);
  const r = g.shot(70 + (o.dx ?? 0), o.y, 45 + o.d, 70, o.y - 0.02, 45, o.fov ?? 30); return [r, ex.map(v => +v.toFixed(2))]; };
await p.evaluate(src => { window.__face = eval('(' + src + ')'); }, face.toString());
const board = async (name, cols, cells, clip = { x: 370, y: 40, width: 360, height: 440 }) => { const imgs = [];
  for (const o of cells) { const [r, ex] = await p.evaluate(o => window.__face(o), o); if (!r) empty++; console.log(' ', name, JSON.stringify(ex)); imgs.push((await p.screenshot({ type: 'jpeg', quality: 90, clip })).toString('base64')); }
  const url = await p.evaluate(async ([imgs, cols]) => { const ims = await Promise.all(imgs.map(b => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + b; })));
    const w = ims[0].width, h = ims[0].height, cv = document.createElement('canvas'); cv.width = w * cols; cv.height = h * Math.ceil(ims.length / cols); const c = cv.getContext('2d');
    ims.forEach((im, i) => c.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h)); return cv.toDataURL('image/jpeg', 0.86); }, [imgs, cols]);
  fs.writeFileSync(`../qa/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(name); };
const T = 10, still = (f = {}) => [[f, T]];
const lead = () => Array.from({ length: 15 }, (_, k) => [{}, T - 0.5 + k / 30]);
// Portraits des dix profils, visage neutre
await board(`${pre}-portraits`, 5, H.map((h, pf) => ({ pf, y: h - 0.1, d: 0.9, poses: still() })));
// Yeux de près (deux profils), puis de trois quarts
const eye = { x: 330, y: 120, width: 440, height: 220 };
await board(`${pre}-yeux`, 2, [0, 2, 4, 7].map(pf => ({ pf, y: H[pf] - 0.035, d: 0.9, fov: 11, poses: still() })), eye);
await board(`${pre}-levres`, 2, [0, 2, 4, 7].map(pf => ({ pf, y: H[pf] - 0.1, d: 0.9, fov: 11, poses: still() })), eye);
await board(`${pre}-trois-quarts`, 5, [0, 1, 2, 6, 9].map(pf => ({ pf, y: H[pf] - 0.1, d: 0.85, dx: 0.5, poses: still() })));
// Clignement : instants 0, 25, 50, 75, 100, 125 ms après le début
await board(`${pre}-clignement`, 6, [0, 0.025, 0.05, 0.075, 0.1, 0.125].map(dt => ({ pf: 0, y: H[0] - 0.1, d: 0.75, blink: T, poses: [...lead(), [{}, T + dt]] })));
// Sourire pendant un câlin (0, 0,1, 0,3, 0,8 s), et bercé
const ramp = (f, dur) => { const out = lead(); for (let t = 0; t <= dur + 1e-6; t += 1 / 30) out.push([f, T + t]); return out; };
await board(`${pre}-sourire`, 5, [0, 4, 3].flatMap(pf => [[0, {}], [0.1, { hug: true }], [0.3, { hug: true }], [0.8, { hug: true }], [1.5, { lull: true }]].map(([d, f]) => ({ pf, y: H[pf] - (f.lull ? 0.3 : 0.1), d: f.lull ? 1.4 : 0.75, poses: ramp(f, d) }))));
// Grimace sous un coup à la tête (réaction de 0,57 s) : 0, 0,05, 0,15, 0,3, 0,55 puis 1,2 s après (retour)
const hit = (pf, at) => { const out = lead(); for (let t = 0; t <= at + 1e-6; t += 1 / 30) out.push([t < 0.57 ? { act: 2, actT: t } : {}, T + t]); return { pf, y: H[pf] - 0.1, d: 0.75, poses: out }; };
await board(`${pre}-grimace`, 6, [5, 1].flatMap(pf => [0, 0.05, 0.15, 0.3, 0.55, 1.5].map(at => hit(pf, at))));
// Colère (riposte imminente)
await board(`${pre}-colere`, 5, [0, 1, 3, 6, 8].map(pf => ({ pf, y: H[pf] - 0.1, d: 0.75, poses: ramp({ angry: true }, 0.8) })));
console.log('erreurs', errs.length ? errs : 'aucune', 'vides', empty);
await b.close(); process.exit(errs.length || empty ? 1 : 0);
