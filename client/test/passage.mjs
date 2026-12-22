import { chromium } from 'playwright';
import fs from 'node:fs';
// Passage secret (T64a), hors ligne, caméra du jeu : les toilettes au pied du pavillon de Lyon ; près de la porte de la cabine du
// passage, MONTER devient ENTRER (et seulement là) ; MONTER inchangé près d'une voiture ; séquence complète (porte, noir, lueur,
// titre), arrivée de nuit devant la même porte avec RETOUR À PARIS, retour de jour ; commandes gelées ; annulation par un coup.
// Images : qa/t64a/planche.jpg (planche de la séquence), qa/t64a/cabines.jpg (les cabines à la caméra du jeu, depuis la demi-place).
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/t64a', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const etat = () => p.evaluate(() => { const g = window.__game, e = g.passage(), b = document.getElementById('enter');
  return { ...e, x: +g.walker.x.toFixed(2), y: +g.walker.y.toFixed(2), mode: g.mode(), bouton: getComputedStyle(b).display !== 'none' ? b.textContent : '', expo: +g.renderer.toneMappingExposure.toFixed(3), titre: getComputedStyle(document.getElementById('passage')).opacity }; });
// Debout à d m devant la porte de la cabine i, face à elle
const devant = (i, d) => p.evaluate(([i, d]) => { const g = window.__game, c = g.cabines[i], q = g.devantPorte(c, d); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); }, [i, d]);
const S = await p.evaluate(() => window.__game.secrete), N = await p.evaluate(() => window.__game.cabines.length);
const shots = []; const snap = async (label) => { const f = `../qa/t64a/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80, timeout: 180000 }); shots.push([f, label]); };

// Vue d'ensemble depuis la demi-place, caméra du jeu derrière un joueur qui arrive
await devant(S, 7); await tick(20);
let s = await etat(); check('à 7 m de la porte : pas d\'invite', s.bouton === '' && !s.pret, JSON.stringify(s));
await p.screenshot({ path: '../qa/t64a/cabines.jpg', type: 'jpeg', quality: 82, timeout: 180000 }); await snap('à 7 m');
// Devant une autre cabine : rien
for (let i = 0; i < N; i++) if (i !== S) { await devant(i, 0.66); await tick(4); s = await etat(); check(`devant la cabine ${i} : pas d'invite`, s.bouton === '' && !s.pret, JSON.stringify(s)); }
// Près d'une voiture : MONTER, inchangé
const car = await p.evaluate(() => { const g = window.__game, c = g.cars[0]; g.setWalker({ x: c.x + 1.6, y: c.y + 0.4, vx: 0, vy: 0 }); g.step(3); g.render(); return [c.x, c.y]; });
s = await etat(); check('près d\'une voiture : MONTER', s.bouton === 'MONTER', JSON.stringify(s));
await p.evaluate(() => { const g = window.__game; g.enter(); g.step(2); }); s = await etat(); check('MONTER prend la voiture', s.mode === 'car');
await p.evaluate(() => { const g = window.__game; g.exit(); g.step(2); }); s = await etat(); check('et l\'on en ressort', s.mode === 'foot', JSON.stringify(car));
// Devant la porte du passage : ENTRER
await devant(S, 0.66); await tick(4); s = await etat();
check('devant la porte du passage : ENTRER', s.bouton === 'ENTRER' && s.pret, JSON.stringify(s));
check('titre pas encore écrit dans la page', await p.evaluate(() => document.getElementById('passage').textContent === ''));
await snap('ENTRER');
// Annulation : un coup reçu avant d'avoir franchi le seuil
await p.evaluate(() => { const g = window.__game; g.enter(); g.step(10); g.meBody.stag = 0.5; g.step(2); g.render(); });
s = await etat(); check('un coup avant le seuil annule le passage, de jour', s.e === null && s.monde === 'jour' && s.expo === 1.08, JSON.stringify(s));
await p.evaluate(() => { const g = window.__game; g.meBody.stag = 0; g.step(2); });
// Séquence complète, avec le joystick poussé tout du long : il ne doit rien changer
await devant(S, 0.66); await tick(4);
const x0 = await etat();
await p.evaluate(() => window.__game.enter()); await p.keyboard.down('KeyW');
const vu = {}; let maxT = 0, apres = null;
for (let i = 0; i < 60 * 14 && !apres; i++) {
  await tick(3); s = await etat();
  if (s.e && !vu[s.e]) { vu[s.e] = s; if (['ouvre', 'entre', 'noir', 'titre', 'revele', 'sort'].includes(s.e)) { await tick(s.e === 'titre' ? 50 : 18); await snap(s.e); } }
  if (s.e) maxT = s.t; else apres = s;
}
await p.keyboard.up('KeyW');
check('toutes les étapes, dans l\'ordre', Object.keys(vu).join(',') === 'approche,ouvre,entre,ferme,noir,titre,revele,rouvre,sort,referme', Object.keys(vu).join(','));
check('séquence bornée (moins de 13 s)', maxT > 8 && maxT < 13, String(maxT));
check('écran assombri pendant le noir', (vu.titre?.expo ?? 9) < 0.1, JSON.stringify(vu.titre));
check('titre affiché', await p.evaluate(() => document.getElementById('passage').textContent.includes('CONCORDE PLAYA')));
check('arrivée de nuit', apres?.monde === 'nuit', JSON.stringify(apres));
check('ressorti devant la même porte (position gardée)', Math.hypot(apres.x - x0.x, apres.y - x0.y) < 0.1, `${JSON.stringify(x0)} → ${JSON.stringify(apres)}`);
check('le joystick n\'a rien fait pendant le passage', Math.hypot(apres.x - x0.x, apres.y - x0.y) < 0.1);
await tick(4); s = await etat(); check('de nuit, devant la porte : RETOUR À PARIS', s.bouton === 'RETOUR À PARIS', JSON.stringify(s));
check('de nuit, l\'exposition est basse', s.expo < 0.5, String(s.expo));
await p.keyboard.down('KeyS'); await tick(40); await p.keyboard.up('KeyS');   // la caméra regarde la porte : on recule pour s'en éloigner
s = await etat(); check('les commandes reviennent après le passage', Math.hypot(s.x - x0.x, s.y - x0.y) > 0.5, JSON.stringify(s));
await snap('de nuit, commandes rendues');
// Retour à Paris, de jour
await devant(S, 0.66); await tick(4);
await p.evaluate(() => window.__game.enter()); for (let i = 0; i < 60 * 14; i++) { await tick(6); s = await etat(); if (!s.e) break; }
check('retour de jour', s.monde === 'jour' && s.expo > 1, JSON.stringify(s));
await snap('retour de jour');
// Planche : 2 rangées
const cols = 5, rows = Math.ceil(shots.length / cols);
const imgs = shots.map(([f, l]) => ['data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'), l]);
const q = await b.newPage({ viewport: { width: cols * 420, height: rows * 194 } });
await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${imgs.map(([s, l]) => `<div style="width:420px;height:194px;position:relative"><img src="${s}" style="width:420px;height:194px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:600 15px sans-serif;text-shadow:0 0 3px #000">${l}</b></div>`).join('')}</body>`);
await q.screenshot({ path: '../qa/t64a/planche.jpg', type: 'jpeg', quality: 82 }); await q.close();
for (const [f] of shots) fs.unlinkSync(f);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
