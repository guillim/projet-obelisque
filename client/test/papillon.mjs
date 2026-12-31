import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Papillon à balançoire (nuit du festival), hors ligne, caméra du jeu : vu en arrivant de la place, MONTER devient BALANÇOIRE devant
// l'assise ; assis, des poussées en rythme lancent la balançoire et les ailes s'ouvrent et se ferment avec elle ; DESCENDRE.
// Images : qa/papillon/planche.jpg (approche, assis au repos, balançoire en avant, en arrière).
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/papillon', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const etat = () => p.evaluate(() => { const g = window.__game, b = document.getElementById('enter'); return { ...g.balancoire(), bouton: getComputedStyle(b).display !== 'none' ? b.textContent : '', pousser: getComputedStyle(document.getElementById('pousseBal')).display }; });
const shots = []; const snap = async label => { const f = `../qa/papillon/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 82, timeout: 180000 }); shots.push([f, label]); };

await p.evaluate(() => { window.__game.changerMonde('nuit'); }); await tick(30);
// en arrivant par le nord, à 22 m, face au papillon
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 33, y: -138, vx: 0, vy: 0, h: -Math.PI / 2 }, -Math.PI / 2); }); await tick(20); await snap('en arrivant');
let s = await etat(); check('à 22 m : pas d’invite', s.bouton === '' && !s.pret, JSON.stringify(s));
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 33, y: -159.1, vx: 0, vy: 0, h: -Math.PI / 2 }, -Math.PI / 2); }); await tick(6);
s = await etat(); check('devant l’assise : BALANÇOIRE', s.pret && /BALANÇOIRE/.test(s.bouton), JSON.stringify(s));
await p.evaluate(() => window.__game.enter()); await tick(30); s = await etat();
check('assis, POUSSER affiché, balançoire et ailes au repos', s.assis && s.pousser !== 'none' && s.a === 0 && Math.abs(s.aile - 0.62) < 1e-3, JSON.stringify(s)); await snap('assis, au repos');
// quelques secondes sans pousser : rien ne bouge
await tick(240); s = await etat(); check('sans pousser : immobile', s.a === 0 && Math.abs(s.aile - 0.62) < 1e-3, JSON.stringify(s));
// des poussées au bas de la course, pendant 20 s
for (let i = 0; i < 1200; i++) { await p.evaluate(() => { const g = window.__game, e = g.balancoire(); if (Math.abs(e.a) < 0.08) g.pousserBalancoire(); window.__tick(1); }); }
s = await etat(); check('lancée : amplitude, élan', s.elan > 0.4, JSON.stringify(s));
// au haut de chaque course (la vitesse change de signe) : les ailes, en retard sur la balançoire, y arrivent
let avant = false, arriere = false, w0 = (await etat()).w;
for (let i = 0; i < 600 && !(avant && arriere); i++) {
  await tick(1); const e = await etat();
  if (!avant && w0 > 0 && e.w <= 0 && e.a > 0.4) { avant = true; await tick(8); const f = await etat(); check('en avant : ailes ouvertes', f.aile < 0.4, JSON.stringify(f)); await snap('en avant, ailes ouvertes'); }
  if (!arriere && w0 < 0 && e.w >= 0 && e.a < -0.4) { arriere = true; await tick(8); const f = await etat(); check('en arrière : ailes repliées', f.aile > 0.85, JSON.stringify(f)); await snap('en arrière, ailes repliées'); }
  w0 = e.w;
}
check('vu en avant et en arrière', avant && arriere);
await p.evaluate(() => document.getElementById('releveBal').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await tick(10);
s = await etat(); check('DESCENDRE : debout', !s.assis && s.pousser === 'none', JSON.stringify(s));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));

// planche : les images côte à côte, deux par ligne
const imgs = await Promise.all(shots.map(async ([f, l]) => [fs.readFileSync(f).toString('base64'), l]));
const q = await (await b.newContext({ viewport: { width: 1700, height: 400 * Math.ceil(imgs.length / 2) } })).newPage();
await q.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px;font:14px sans-serif;color:#eee">${imgs.map(([d, l]) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${d}"><figcaption>${l}</figcaption></figure>`).join('')}</body>`);
await q.screenshot({ path: '../qa/papillon/planche.jpg', type: 'jpeg', quality: 80, fullPage: true });
for (const [f] of shots) fs.unlinkSync(f);
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
