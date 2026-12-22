// Obstacles et batte dans le vrai jeu : ce qui casse, la conduite abîmée, le bouton, les effets, huit coups jusqu'à l'explosion.
// Usage : node test/casse.mjs  → ../qa/casse/*.jpg ; sort en erreur si un contrôle échoue. Dure environ 40 s.
import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(30000); fs.mkdirSync('../qa/casse', { recursive: true });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
await p.evaluate(async () => {
  const g = window.__game; g.npcCalm(true); window.__T = 1e6; g.clock(window.__T); g.renderer.setPixelRatio(0.25);
  // pas seuls ; `dess` : avec le rendu (effets, planches)
  window.__fr = (n, dess = false) => { let r; for (let i = 0; i < n; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.sync(); g.step(1); if (dess || i === n - 1) r = g.render(true); } return r.calls; };
  window.__pose = (i, x, y, h, v = 0) => g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v, slip: 0, steer: 0, hit: 0 });
  window.__loin = () => g.ai.forEach((a, i) => { a.gone = 1e9; a.v = 0; a.st.x = 5000 + i * 40; a.st.y = 5000; a.st.vx = a.st.vy = 0; });
  window.__etat = i => { const e = g.boom(); return [e.degats.find(d => d[0] === i)?.[1] ?? 0, e.casse.find(d => d[0] === i)?.[1] ?? 0]; };
  window.__dehors = () => { if (g.mode() === 'car') { g.setCar(0, { vx: 0, vy: 0, vf: 0 }); g.exit(); } for (let k = 0; k < 600 && (g.meBody.down > 0 || g.meBody.tilt > 0.01); k += 20) window.__fr(20); };
  window.__auVolant = async () => { window.__dehors(); g.boomRaz(); window.__T += 40000; g.clock(window.__T); g.sync(); window.__pose(0, -40, -60, 1.57); g.setWalker({ x: -37.6, y: -61, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 100)); window.__loin(); window.__fr(2); return g.mode(); };
});
const img = async (n, cam) => { await p.evaluate(c => { const g = window.__game; g.renderer.setPixelRatio(1.5); g.render(true); if (c) g.shot(...c); }, cam); await p.screenshot({ path: `../qa/casse/${n}.jpg`, type: 'jpeg', quality: 80 }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.25)); };

// 1. Obstacle fixe (socle de l'obélisque) à trois vitesses
const mur = v => p.evaluate(async v => { const g = window.__game, mode0 = await window.__auVolant(); window.__pose(0, v < 8 ? -9.5 : -14, 1, 0, v); let k = 0, x = g.boom().explosions; while (!window.__etat(0)[0] && k++ < 200) window.__fr(1); window.__fr(6, true); const e = window.__etat(0); return { mode0, n: e[0], m: e[1], mode: g.mode(), boum: g.boom().explosions - x, eclats: g.boom().debris.eclats, x: g.cars[0].x, y: g.cars[0].y }; }, v);
const doux = await mur(5); ok('à 5 m/s : un quart de choc, de la tôle, ni pneu ni direction', doux.mode0 === 'car' && doux.n === 0.25 && (doux.m & 0xfff) > 0 && doux.m >> 20 === 0 && doux.mode === 'car', doux);
const net = await mur(14); ok('à 14 m/s : un choc, un pneu ou la direction, toujours au volant', net.n === 1 && (net.m >> 22) > 0 && net.mode === 'car' && net.boum === 0, net); await img('obstacle', [net.x - 1, 1.8, -net.y + 6, net.x, 0.8, -net.y, 45]);
const fond = await mur(34); ok('à pleine vitesse : épave, explosion, conducteur dehors', fond.n === 3 && fond.mode === 'foot' && fond.boum === 1, fond);

// 2. Conduite : pied au plancher, volant lâché, 3 s
const file = (n, m) => p.evaluate(async ([n, m]) => { const g = window.__game; await window.__auVolant(); if (m) g.poseDegats(0, n, m); window.__pose(0, -75, -72, 0, 10); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); let v = 0; const h0 = g.cars[0].h; for (let i = 0; i < 90; i++) { window.__fr(1); v = Math.max(v, g.cars[0].vf); } window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return { v, dh: g.cars[0].h - h0 }; }, [n, m]);
const sain = await file(0, 0), creve = await file(1, 1 << 22), droite = await file(1, 1 << 23), tordue = await file(2, (1 << 27) | (1 << 25));
ok('intacte : file droit', Math.abs(sain.dh) < 0.01, sain); ok('pneu avant gauche à plat : plus lente et tire à gauche ; à droite pour l\'autre', creve.v < sain.v - 0.5 && creve.dh > 0.1 && droite.dh < -0.1, [creve, droite]); ok('direction faussée à droite, deux chocs : plus lente encore, tire à droite', tordue.v < creve.v && tordue.dh < -0.1, tordue);

// 3. Batte : bouton près d'une voiture seulement ; un coup par appui, compté à l'impact ; huit coups et elle explose ; rien aux personnes
const visible = () => p.evaluate(() => { window.__fr(2); const r = document.getElementById('batte').getBoundingClientRect(); return r.width > 0; });
const loin = await p.evaluate(() => { const g = window.__game; window.__dehors(); g.boomRaz(); window.__T += 40000; g.clock(window.__T); g.sync(); window.__loin(); window.__pose(0, -40, -60, 0); g.setWalker({ x: -40, y: -50, vx: 0, vy: 0, h: -1.57 }); window.__fr(3); return g.mode(); });
const v0 = await visible(); await p.evaluate(() => window.__game.setWalker({ x: -40.2, y: -58, vx: 0, vy: 0, h: -1.57 })); const v1 = await visible(); ok('bouton « batte » à portée d\'une voiture, caché sinon', loin === 'foot' && !v0 && v1, [loin, v0, v1]);
const calls = await p.evaluate(() => window.__fr(1)); await p.locator('#batte').tap(); await p.locator('#batte').dispatchEvent('pointerdown');
const elan = await p.evaluate(() => { window.__fr(8); return window.__etat(0)[0]; }); await p.evaluate(() => window.__fr(12, true));
const un = await p.evaluate(() => ({ e: window.__etat(0), eclats: window.__game.boom().debris.eclats, calls: window.__fr(1) })); ok('deux appuis d\'affilée : un seul coup, compté quand la batte touche ; vitre brisée', elan === 0 && un.e[0] === 0.375 && (un.e[1] >> 14 & 3) === 2, [elan, un, calls]);
await img('batte-vitre', [-37, 1.9, 55, -40, 1, 59.5, 42]);
const suite = await p.evaluate(() => { const g = window.__game, ped = g.peds[0]; Object.assign(ped.st, { x: -41.2, y: -57.6, vx: 0, vy: 0 }); const s = []; let k = 0, touche = 0; const x = g.boom().explosions;
  while (window.__etat(0)[0] < 2.6 && k++ < 9) { window.__fr(45); g.batte(); window.__fr(18); s.push(window.__etat(0)[0]); touche = Math.max(touche, ped.down, ped.stag); } window.__fr(40, true); return { s, touche, boum: g.boom().explosions - x }; });
ok('sept coups : elle fume et brûle, pas encore d\'explosion ; un promeneur à côté n\'est jamais frappé', suite.s.at(-1) === 2.625 && suite.s.length === 6 && suite.boum === 0 && suite.touche === 0, suite); await img('batte-feu', [-35, 2, 55, -39.5, 1, 59.8, 42]);
const fin = await p.evaluate(() => { const g = window.__game, x = g.boom().explosions; window.__fr(10); g.batte(); window.__fr(22, true); const t = g.meBody.down; const o = { e: window.__etat(0)[0], boum: g.boom().explosions - x, t }; window.__fr(30); return o; }); await img('batte-epave', [-34, 2.4, 53, -39.5, 1, 59.8, 42]);
const releve = await p.evaluate(() => { window.__fr(400); const g = window.__game; const d = g.meBody.down; g.setWalker({ x: -40.2, y: -58, vx: 0, vy: 0 }); window.__fr(2); return [d, document.getElementById('batte').getBoundingClientRect().width]; });
ok('huitième coup : explosion ; le joueur, soufflé, se relève ; plus de bouton devant une épave', fin.e === 3 && fin.boum === 1 && fin.t > 0 && releve[0] <= 0 && releve[1] === 0, [fin, releve]);
// 4. Voiture garée et voiture de la circulation à l'arrêt : même règle
const autres = await p.evaluate(() => { const g = window.__game, n = g.cars.length, a = g.ai[1]; a.gone = 0; a.v = 0; a.hold = 60; Object.assign(a.st, { x: -40, y: -75, h: 0, vx: 0, vy: 0 }); a.v = 0; g.setWalker({ x: -40, y: -73, vx: 0, vy: 0 }); a.hold = 60; let k = 0; while (g.batteCible() !== n + 1 && k++ < 60) window.__fr(1); const s = a.st; g.setWalker({ x: s.x - Math.sin(s.h) * 2, y: s.y + Math.cos(s.h) * 2, vx: 0, vy: 0 }); window.__fr(1); g.batte(); window.__fr(20); return { e: window.__etat(n + 1), v: a.v, hold: a.hold }; });
ok('voiture de la circulation arrêtée : même coup, elle reste arrêtée', autres.e[0] === 0.375 && autres.v === 0 && autres.hold > 0, autres);
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
