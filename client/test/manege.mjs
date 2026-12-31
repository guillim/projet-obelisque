import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Manège de l'obélisque (nuit du festival), hors ligne, caméra du jeu : il ne tourne jamais tout seul. Devant un vélo fixe, MONTER devient
// MANÈGE ; en selle, sans pédaler, rien ne bouge ; PÉDALER tenu le lance doucement, les chaises s'écartent et les lumières s'animent ;
// lâché, il ralentit ; DESCENDRE. Images : qa/manege/planche.jpg (vue d'ensemble au repos, en selle au repos, lancé, vue d'ensemble lancé).
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/manege', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const etat = () => p.evaluate(() => { const g = window.__game, b = document.getElementById('enter'), r = g.scene.getObjectByName('festival-manege');
  return { ...g.manege(), rot: r ? +r.rotation.y.toFixed(3) : null, bouton: getComputedStyle(b).display !== 'none' ? b.textContent : '', pedaler: getComputedStyle(document.getElementById('pedaleMan')).display }; });
const shots = []; const snap = async label => { const f = `../qa/manege/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 82, timeout: 180000 }); shots.push([f, label]); };
const ensemble = () => p.evaluate(() => { window.__tick(1); window.__game.shot(46, 9, -30, 0, 9, 0, 50); });

await p.evaluate(() => { window.__game.changerMonde('nuit'); }); await tick(30);
// vue d'ensemble, depuis la place au sud-est
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 30, y: 30, vx: 0, vy: 0, h: -2.3 }, -2.3); }); await tick(120);
let s = await etat(); check('la nuit, sans cycliste : immobile', s.w === 0 && s.a === 0 && s.rot === 0 && s.chaise === 0, JSON.stringify(s));
await ensemble(); await snap('au repos : chaises droites, lumières douces');
// à côté du vélo du poste 0
const P = await p.evaluate(() => { const a = 1 / 16 * 2 * Math.PI; return { x: 8.25 * Math.cos(a), y: 8.25 * Math.sin(a), h: a }; });
await p.evaluate(P => { const g = window.__game, x = P.x - 1.1 * Math.sin(P.h), y = P.y + 1.1 * Math.cos(P.h); g.setWalker({ x, y, vx: 0, vy: 0, h: P.h }, P.h); }, P); await tick(6);
s = await etat(); check('à côté d’un vélo : MANÈGE', s.pret === 0 && /MANÈGE/.test(s.bouton), JSON.stringify(s));
await p.evaluate(() => window.__game.enter()); await tick(30);
s = await etat(); check('en selle, PÉDALER affiché', s.poste === 0 && s.pedaler !== 'none', JSON.stringify(s));
await tick(300); s = await etat(); check('en selle sans pédaler : toujours immobile', s.w === 0 && s.rot === 0, JSON.stringify(s)); await snap('en selle, au repos');
// PÉDALER tenu (comme un doigt posé)
const btn = await p.evaluate(() => { const r = document.getElementById('pedaleMan').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
await p.evaluate(([x, y]) => document.getElementById('pedaleMan').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerId: 7 })), btn);
await tick(60); const s1 = await etat();
await tick(840); s = await etat();
check('PÉDALER tenu : démarre doucement, puis prend de la vitesse', s1.pedale && s1.w > 0 && s1.w < 0.3 * s.w && s.w > 0.2, JSON.stringify([s1, s]));
check('lancé : la couronne a tourné, les chaises s’écartent', Math.abs(s.rot) > 1 && s.chaise > 0.3, JSON.stringify(s)); await snap('en selle, lancé');
await ensemble(); await snap('lancé : chaises écartées, lumières vives');
await p.evaluate(() => document.getElementById('pedaleMan').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 })));
const w0 = (await etat()).w; await tick(300); s = await etat();
check('lâché : il ralentit', !s.pedale && s.w < 0.75 * w0 && s.w > 0, JSON.stringify(s));
await p.evaluate(() => document.getElementById('descendMan').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await tick(10);
s = await etat(); check('DESCENDRE : à pied, à côté du vélo', s.poste === -1 && s.pedaler === 'none', JSON.stringify(s));
await tick(60 * 45); s = await etat(); check('plus personne : arrêté, et il le reste', s.w === 0, JSON.stringify(s));
const a = s.a; await tick(120); s = await etat(); check('arrêté : ne repart pas', s.a === a, JSON.stringify(s));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));

const imgs = await Promise.all(shots.map(async ([f, l]) => [fs.readFileSync(f).toString('base64'), l]));
const q = await (await b.newContext({ viewport: { width: 1700, height: 400 * Math.ceil(imgs.length / 2) } })).newPage();
await q.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px;font:14px sans-serif;color:#eee">${imgs.map(([d, l]) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${d}"><figcaption>${l}</figcaption></figure>`).join('')}</body>`);
await q.screenshot({ path: '../qa/manege/planche.jpg', type: 'jpeg', quality: 80, fullPage: true });
for (const [f] of shots) fs.unlinkSync(f);
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
