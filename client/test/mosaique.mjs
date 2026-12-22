import { chromium } from 'playwright';
import fs from 'node:fs';
// Mosaïque de pixels (T64e), hors ligne, caméra du jeu : devant la mosaïque, MONTER devient REGARDER (et seulement là) ; un
// appui écrit la ligne discrète et lance la séquence de chevrons lumineux, sans prendre de voiture ni ouvrir le passage ;
// tout s'éteint ensuite. MONTER inchangé près d'une voiture, ENTRER inchangé devant la porte du passage. Coût mesuré : triangles
// et appels de dessin à la caméra du jeu, mosaïque montrée puis cachée.
// Images : qa/t64e/planche.jpg (approche, REGARDER, séquence), qa/t64e/mosaique.jpg (la mosaïque à la caméra du jeu).
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/t64e', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); }; });
const tick = n => p.evaluate(k => { const r = window.__tick(k); return { dc: r.calls, tri: r.triangles }; }, n);
const etat = () => p.evaluate(() => { const g = window.__game, m = g.mosaique(), b = document.getElementById('enter'), mu = document.getElementById('murmure'), l = g.scene.getObjectByName('t64-mosaique-lumiere');
  return { ...m, mode: g.mode(), passage: g.passage().e, bouton: getComputedStyle(b).display !== 'none' ? b.textContent : '', murmure: mu.textContent, murmureVu: +getComputedStyle(mu).opacity > 0.01 || mu.classList.contains('on'), murmureOn: mu.classList.contains('on'), lumiere: !!l?.visible }; });
// Debout à f m devant la mosaïque (u m vers la droite de qui la regarde), face à elle
const devant = (f, u = 0) => p.evaluate(([f, u]) => { const g = window.__game, m = g.mosaiquePos, d = g.mosaiqueDroite, F = { x: Math.cos(m.h), y: Math.sin(m.h) };
  g.setWalker({ x: m.x + F.x * f + d.x * u, y: m.y + F.y * f + d.y * u, vx: 0, vy: 0, h: m.h + Math.PI }, m.h + Math.PI); }, [f, u]);
const shots = []; const snap = async (label) => { const f = `../qa/t64e/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80, timeout: 180000 }); shots.push([f, label]); };

// Loin, derrière : rien
await devant(8); await tick(20);
let s = await etat(); check('à 8 m : pas d\'invite', s.bouton === '' && !s.pret, JSON.stringify(s));
await snap('à 8 m');
await devant(-1.6); await tick(4); s = await etat(); check('derrière la mosaïque : pas d\'invite', s.bouton === '' && !s.pret, JSON.stringify(s));
// Coût : à la caméra du jeu, mosaïque montrée puis cachée
await devant(5.5); const avec = await tick(6);
const sans = await p.evaluate(() => { const g = window.__game, o = g.scene.getObjectByName('t64-mosaique'); o.visible = false; const r = g.render(); const v = { dc: r.calls, tri: r.triangles }; o.visible = true; g.render(); return v; });   // remontrée et redessinée avant la photo
check('coût de la mosaïque : 1 appel de dessin, moins de 2 500 triangles', avec.dc - sans.dc === 1 && avec.tri - sans.tri > 500 && avec.tri - sans.tri < 2500, `avec ${JSON.stringify(avec)} sans ${JSON.stringify(sans)}`);
await p.screenshot({ path: '../qa/t64e/mosaique.jpg', type: 'jpeg', quality: 85, timeout: 180000 }); await snap('à 5,5 m');
// Devant : REGARDER, la phrase pas encore dans la page
await devant(2.6); await tick(4); s = await etat();
check('devant la mosaïque : REGARDER', s.bouton === 'REGARDER' && s.pret, JSON.stringify(s));
check('phrase pas encore écrite dans la page', s.murmure === '' && !s.murmureVu);
check('lumière éteinte au repos (aucun appel de dessin)', !s.lumiere);
await snap('REGARDER');
// Près d'une voiture : MONTER ; devant la porte du passage : ENTRER
await p.evaluate(() => { const g = window.__game, c = g.cars[0]; g.setWalker({ x: c.x + 1.6, y: c.y + 0.4, vx: 0, vy: 0 }); g.step(3); g.render(); });
s = await etat(); check('près d\'une voiture : MONTER', s.bouton === 'MONTER', JSON.stringify(s));
await p.evaluate(() => { const g = window.__game, c = g.cabines[g.secrete], q = g.devantPorte(c, 0.66); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); g.step(4); g.render(); });
s = await etat(); check('devant la porte du passage : ENTRER, pas REGARDER', s.bouton === 'ENTRER' && !s.pret, JSON.stringify(s));
// Appui : la phrase, la séquence ; ni voiture ni passage
await devant(2.6); await tick(4);
await p.evaluate(() => window.__game.enter()); await tick(2); s = await etat();
check('l\'appui écrit la ligne discrète', s.murmure === 'Une anomalie semble se cacher dans cette mosaïque…' && s.murmureVu, JSON.stringify(s));
check('la séquence part, la lumière s\'allume', s.t > 0 && s.lumiere, JSON.stringify(s));
check('ni voiture ni passage', s.mode === 'foot' && s.passage === null, JSON.stringify(s));
for (const k of [14, 16, 16]) { await tick(k); await snap(`séquence ${(await etat()).t.toFixed(2)} s`); }
await p.evaluate(() => window.__game.enter()); await tick(2); s = await etat();
check('un second appui pendant la séquence ne la relance pas', s.t > 0.7, JSON.stringify(s));
let fini = null; for (let i = 0; i < 60 && !fini; i++) { await tick(10); s = await etat(); if (s.t < 0) fini = s; }
check('la séquence s\'éteint d\'elle-même (moins de 6 s)', !!fini && !fini.lumiere, JSON.stringify(fini));
for (let i = 0; i < 30 && s.ligne; i++) { await tick(10); s = await etat(); }
check('la ligne s\'efface ensuite', !s.ligne, JSON.stringify(s));
const pos = () => p.evaluate(() => [window.__game.walker.x, window.__game.walker.y]);
const p0 = await pos(); await p.keyboard.down('KeyS'); await tick(40); await p.keyboard.up('KeyS'); const p1 = await pos();
check('les commandes ne sont pas gelées', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.5, JSON.stringify([p0, p1]));
// Monter en voiture pendant la séquence (revue T64) : la ligne s'efface et la lumière s'éteint quand même, à leur heure
await devant(2.6); await tick(4); await p.evaluate(() => window.__game.enter()); await tick(30); s = await etat();
check('nouvel appui : ligne et séquence repartent', s.ligne && s.t > 0 && s.lumiere, JSON.stringify(s));
await p.evaluate(() => { const g = window.__game, c = g.cars[0]; g.setWalker({ x: c.x + 1.6, y: c.y + 0.4, vx: 0, vy: 0 }); g.step(3); g.enter(); });
await tick(60); s = await etat();
check('au volant moins de 2 s après l\'appui, la ligne encore à l\'écran', s.mode === 'car' && s.ligne && s.murmureOn, JSON.stringify(s));
await tick(360); s = await etat();
check('en voiture : la ligne s\'efface et la séquence s\'éteint à leur heure (5,5 s)', s.mode === 'car' && !s.ligne && !s.murmureOn && s.t < 0 && !s.lumiere, JSON.stringify(s));
// Voiture garée devant la mosaïque : à portée, MONTER l'emporte sur REGARDER, au libellé comme à l'appui
await p.evaluate(() => { const g = window.__game; g.cars[0].s.vf = 0; g.exit(); window.__tick(3); });
await p.evaluate(() => { const g = window.__game, m = g.mosaiquePos; g.setCar(0, { x: m.x + Math.cos(m.h) * 2.6, y: m.y + Math.sin(m.h) * 2.6, h: m.h + Math.PI / 2, vx: 0, vy: 0, vf: 0 }); });
await devant(2.6, 2.9); await tick(4); s = await etat();
check('voiture devant la mosaïque : MONTER, pas REGARDER', s.bouton === 'MONTER' && !s.pret, JSON.stringify(s));
await p.evaluate(() => { document.getElementById('enter').click(); window.__tick(3); }); s = await etat();
check('et l\'appui prend la voiture', s.mode === 'car', JSON.stringify(s));
// Planche
const cols = 4, rows = Math.ceil(shots.length / cols);
const imgs = shots.map(([f, l]) => ['data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'), l]);
const q = await b.newPage({ viewport: { width: cols * 420, height: rows * 194 } });
await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${imgs.map(([s, l]) => `<div style="width:420px;height:194px;position:relative"><img src="${s}" style="width:420px;height:194px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:600 15px sans-serif;text-shadow:0 0 3px #000">${l}</b></div>`).join('')}</body>`);
await q.screenshot({ path: '../qa/t64e/planche.jpg', type: 'jpeg', quality: 82, timeout: 180000 }); await q.close();
for (const [f] of shots) fs.unlinkSync(f);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
