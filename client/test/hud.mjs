import { chromium } from 'playwright';
// Interface tactile (T27) : iPhone en paysage, encoches simulées. Chaque bouton visible doit recevoir le toucher qui commence dessus
// (la zone du joystick ne doit rien recouvrir), le ⚙ ouvre les réglages, et un glissement dans la zone du joystick fait toujours marcher.
// Usage : node test/hud.mjs [suffixe]  → qa/hud-<suffixe>-pied.jpg, qa/hud-<suffixe>-voiture.jpg
const tag = process.argv[2] || 'apres';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
// Encoche / Dynamic Island en paysage : environ 47 px de chaque côté, 21 px en bas (barre d'accueil)
await p.addStyleTag({ content: ':root{--sl:47px!important;--sr:47px!important;--sb:21px!important}' });
await p.evaluate(() => { const g = window.__game; g.begin('Test'); window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; window.__tick(30); });
// Tous les boutons visibles : le point central et les quatre points à 30 % du bord doivent tomber sur le bouton lui-même
const hits = () => p.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none' && !x.closest('#panel,.overlay')).map(x => {
  const r = x.getBoundingClientRect(), pts = [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]];
  const bad = pts.filter(([u, v]) => { const e = document.elementFromPoint(r.left + r.width * u, r.top + r.height * v); return !e || !x.contains(e); }).map(([u, v]) => { const e = document.elementFromPoint(r.left + r.width * u, r.top + r.height * v); return e ? e.id || e.tagName : 'rien'; });
  return { id: x.id, bad, r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] };
}));
// Chevauchements entre boutons visibles (rectangles)
const overlaps = list => { const o = []; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i].r, c = list[j].r; if (a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3]) o.push(list[i].id + '/' + list[j].id); } return o; };
// À pied : on force l'affichage de tous les boutons contextuels
await p.evaluate(() => { document.body.classList.add('near', 'canhug', 'cantake', 'canballoon'); });
let h = await hits();
for (const x of h) check(`à pied : « ${x.id} » reçoit le toucher`, x.bad.length === 0, x.bad.join(','));
check('à pied : aucun bouton ne se chevauche', overlaps(h).length === 0, overlaps(h).join(' '));
await p.screenshot({ path: `../qa/hud-${tag}-pied.jpg`, type: 'jpeg', quality: 80 });
// Le ⚙ s'ouvre au toucher (vrai tap tactile), puis se referme
const g = await p.evaluate(() => { const r = document.getElementById('gear').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.touchscreen.tap(g.x, g.y);
check('le ⚙ ouvre les réglages', await p.evaluate(() => document.getElementById('panel').classList.contains('open')));
await p.screenshot({ path: `../qa/hud-${tag}-reglages.jpg`, type: 'jpeg', quality: 80 });
await p.evaluate(() => document.getElementById('panel').classList.remove('open'));
check('le joystick ne s\'est pas déclenché', await p.evaluate(() => getComputedStyle(document.getElementById('joy')).display === 'none'));
// Glissement dans la zone du joystick : le personnage marche
const cdp = await ctx.newCDPSession(p);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const drag = async (x0, y0, dx, dy, ticks) => { await touch('touchStart', x0, y0); for (let k = 1; k <= 6; k++) await touch('touchMove', x0 + dx * k / 6, y0 + dy * k / 6); await p.evaluate(n => window.__tick(n), ticks); await touch('touchEnd'); };
await p.evaluate(() => window.__game.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }));
const w0 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await drag(140, 260, 0, -60, 60);
const w1 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
check('glisser dans la zone du joystick fait marcher', Math.hypot(w1.x - w0.x, w1.y - w0.y) > 1, JSON.stringify(w1));
// Glissement qui commence sous le ⚙, près du bord haut-gauche (sur la mini-carte) : joystick aussi
await p.evaluate(() => window.__game.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }));
await drag(g.x + 20, g.y + 90, 0, -60, 40);
const w2 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
check('glisser depuis la mini-carte fait aussi marcher', Math.hypot(w2.x + 70, w2.y - 40) > 0.5, JSON.stringify(w2));
// En voiture
await p.evaluate(() => { const g = window.__game, c = g.cars[0]; g.setWalker({ x: c.x - 2, y: c.y, vx: 0, vy: 0, h: 0 }); window.__tick(5); g.enter(0); window.__tick(40); });
check('en voiture', await p.evaluate(() => window.__game.mode() === 'car'));
await p.evaluate(() => document.getElementById('exit').classList.add('ok'));
h = await hits();
for (const x of h) check(`en voiture : « ${x.id} » reçoit le toucher`, x.bad.length === 0, x.bad.join(','));
check('en voiture : aucun bouton ne se chevauche', overlaps(h).length === 0, overlaps(h).join(' '));
await p.screenshot({ path: `../qa/hud-${tag}-voiture.jpg`, type: 'jpeg', quality: 80 });
const v0 = await p.evaluate(() => { const s = window.__game.cars[window.__game.driving()]; return { x: s.x, y: s.y }; });
await drag(140, 260, 0, -60, 90);
const v1 = await p.evaluate(() => { const s = window.__game.cars[window.__game.driving()]; return { x: s.x, y: s.y }; });
check('glisser dans la zone du joystick fait rouler', Math.hypot(v1.x - v0.x, v1.y - v0.y) > 1, JSON.stringify(v1));
// Roue des émoticônes (T23) : s'ouvre au toucher du bouton, chaque émoji reçoit le toucher (au-dessus des autres boutons), hors encoche
const eb = await p.evaluate(() => { const r = document.getElementById('emote').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.touchscreen.tap(eb.x, eb.y);
check('le bouton émoticônes ouvre la roue', await p.evaluate(() => document.getElementById('emowheel').classList.contains('open')));
const wheel = await p.evaluate(() => [...document.querySelectorAll('#emowheel button')].map(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { id: x.id, ok: !!e && x.contains(e) && r.left >= 47 && r.right <= innerWidth - 47 && r.top >= 0 && r.bottom <= innerHeight - 21 }; }));
check('roue : chaque émoji reçoit le toucher, hors encoche', wheel.length === 9 && wheel.every(x => x.ok), wheel.filter(x => !x.ok).map(x => x.id).join(','));
await p.screenshot({ path: `../qa/hud-${tag}-emotes.jpg`, type: 'jpeg', quality: 80 });
await p.touchscreen.tap(420, 330);
check('toucher hors de la roue la ferme', await p.evaluate(() => !document.getElementById('emowheel').classList.contains('open')));
// Mini-carte (T33e) : fond en cache, fermetures hachurées, couronne du chat sur moi et sur un autre joueur
const mapPx = () => p.evaluate(() => { const g = window.__game; g.drawMap(); const c = document.getElementById('map'); return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); });
const diff = (a, b, x0 = 0, y0 = 0, x1 = 164, y1 = 264) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 164 + x) * 4; if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; } return n; };
const m0 = await mapPx(); await p.evaluate(() => { window.__game.net.id = 1; });
const mePos = await p.evaluate(() => { const g = window.__game, k = 164 / 213, w = g.mode() === 'car' ? g.cars[g.driving()] : g.walker; return [Math.round((w.x + 106.5) * k), Math.round((172 - w.y) * k)]; });
await p.evaluate(() => { const g = window.__game; g.net.it = g.net.id; });
const m1 = await mapPx();
check('couronne du chat : elle se dessine sur mon marqueur quand je suis le chat', diff(m0, m1, mePos[0] - 8, mePos[1] - 16, mePos[0] + 8, mePos[1] - 4) > 10 && diff(m0, m1, 0, 0, 164, 264) === diff(m0, m1, mePos[0] - 8, mePos[1] - 16, mePos[0] + 8, mePos[1] - 4), 'px ' + diff(m0, m1) + ' près du marqueur ' + diff(m0, m1, mePos[0] - 8, mePos[1] - 16, mePos[0] + 8, mePos[1] - 4));
await p.evaluate(() => { const g = window.__game; g.net.it = -1; });
const m2 = await mapPx();
check('couronne retirée quand plus personne n\'est le chat', diff(m0, m2) === 0);
// Fermetures : chaque boîte de CLOSURE_BOXES est hachurée (le pixel central diffère d'une carte sans fermeture : la bande hachurée est jaune)
const clo = await p.evaluate(() => window.__game.closures);
const px = (m, x, y) => { const i = (y * 164 + x) * 4; return [m[i], m[i + 1], m[i + 2]]; };
const bad = clo.filter(([x, y, hw, hh]) => { const k = 164 / 213, x0 = Math.max(0, Math.floor((x - hw + 106.5) * k) - 1), x1 = Math.min(163, Math.ceil((x + hw + 106.5) * k) + 1), y0 = Math.max(0, Math.floor((172 - y - hh) * k) - 1), y1 = Math.min(263, Math.ceil((172 - y + hh) * k) + 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const q = px(m0, xx, yy); if (q[0] > 200 && q[1] < 120 && q[2] < 80) return false; } return true; }).map(c => c[4] + '@' + c[0] + ',' + c[1]);
const gate = [-3.4, 3.4].filter(x => { const k = 164 / 213, cx = Math.round((x + 106.5) * k), cy = Math.round((172 - 170.3) * k); for (let yy = cy - 2; yy <= cy + 2; yy++) for (let xx = cx - 2; xx <= cx + 2; xx++) { const q = px(m0, xx, yy); if (q[0] > 200 && q[1] < 120 && q[2] < 80) return false; } return true; });
check('lisses de la rue Royale dessinées (2)', gate.length === 0, gate.join(','));
check('fermetures : ' + clo.length + ' boîtes lues de CLOSURE_BOXES, toutes jaunes sur la carte', clo.length >= 10 && bad.length === 0, bad.join(' '));
// Couronne près du bord nord : elle reste dans le cadre
await p.evaluate(() => { const g = window.__game, w = g.mode() === 'car' ? g.cars[g.driving()] : g.walker; w.y = 168; g.net.it = g.net.id; });
const mn1 = await mapPx(); await p.evaluate(() => { window.__game.net.it = -1; }); const mn0 = await mapPx();
check('couronne au bord nord : visible dans le cadre', diff(mn0, mn1, 0, 0, 164, 20) > 10, 'px ' + diff(mn0, mn1, 0, 0, 164, 20));
// Fond en cache : un rafraîchissement ne coûte pas plus de 0,2 ms en moyenne
const ms = await p.evaluate(() => { const g = window.__game; g.drawMap(); const t = performance.now(); for (let i = 0; i < 300; i++) g.drawMap(); return (performance.now() - t) / 300; });
check('drawMap : moins de 0,2 ms par rafraîchissement', ms < 0.2, ms.toFixed(3) + ' ms');
// Le fond se refait si la taille du canvas change
await p.evaluate(() => { const c = document.getElementById('map'); c.width = 246; c.height = 396; window.__game.drawMap(); });
const big = await p.evaluate(() => { const c = document.getElementById('map'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) n++; return n / (c.width * c.height); });
check('redimensionnement : le fond est refait à la nouvelle taille', big > 0.6, 'couverture ' + big.toFixed(2));
await p.evaluate(() => { const c = document.getElementById('map'); c.width = 164; c.height = 264; });
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
await b.close();
console.log(fail ? `${fail} échec(s)` : 'tout est bon');
process.exit(fail ? 1 : 0);
