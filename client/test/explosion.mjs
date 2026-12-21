// Explosion quand une voiture en heurte une autre : partagée, garée, automatique ; simple contact à très faible allure ; souffle.
// Usage : node test/explosion.mjs  → ../qa/ex-*.jpg ; sort en erreur si un contrôle échoue.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
await p.evaluate(async () => {
  const g = window.__game; g.npcCalm(true); window.__T = 1e6; g.clock(window.__T); g.renderer.setPixelRatio(0.5);
  window.__fr = n => { let r; for (let i = 0; i < n; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.sync(); g.step(1); r = g.render(true); } return r.calls; };
  window.__pose = (i, x, y, h, v = 0) => g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v, slip: 0, steer: 0, hit: 0 });
  window.__calme = () => { g.boomRaz(); for (let i = 0; i < 6; i++) { window.__T += 3000; g.clock(window.__T); g.sync(); g.render(true); } };   // tout retombe, délais écoulés
  window.__loin = () => g.ai.forEach((a, i) => { a.gone = 1e9; a.v = 0; a.st.x = 5000 + i * 40; a.st.y = 5000; a.st.vx = a.st.vy = 0; });
  window.__pose(0, -40, -70, Math.PI / 2); g.setWalker({ x: -37.6, y: -71, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 300)); window.__loin(); window.__fr(2);
});
const img = async n => { await p.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(2); g.render(true); }); await p.screenshot({ path: `../qa/ex-${n}.jpg`, type: 'jpeg', quality: 86 }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };

// 1. Contact au pas : rien. Puis vrai choc contre une voiture partagée, un promeneur à côté.
const lent = await p.evaluate(() => { window.__pose(1, -40, -60, Math.PI / 2); window.__pose(0, -40, -65, Math.PI / 2, 2); window.__fr(60); const c = window.__game.cars; return { e: window.__game.boom(), d: Math.hypot(c[0].x - c[1].x, c[0].y - c[1].y) }; });
ok('au pas (2 m/s), pas d\'explosion', lent.e.voitures.length === 0 && !lent.e.dessine, lent);
const choc = await p.evaluate(() => { const g = window.__game; g.step(1); window.__pose(1, -40, -54, Math.PI / 2); window.__pose(0, -40, -62, Math.PI / 2, 12);
  const q = g.peds[0]; Object.assign(q.st, { x: -44, y: -55, vx: 0, vy: 0 }); q.down = 0; const c0 = window.__fr(1); let n = 0; while (!g.boom().voitures.length && n < 60) { window.__fr(1); n++; } return { n, c0, c1: window.__fr(1), e: g.boom(), down: q.down, shake: g.camEtat().shake }; });
ok('choc franc : les deux voitures explosent', choc.e.voitures.map(v => v.i).sort().join() === '0,1' && choc.e.dessine && choc.e.vivantes > 20, choc);
ok('le promeneur tout près est renversé', choc.down > 0, choc.down);
await p.evaluate(() => window.__fr(5)); await img('1-feu');
await p.evaluate(() => window.__fr(13)); await img('2-saut');
await p.evaluate(() => window.__fr(30)); await img('3-fumee');
await p.evaluate(() => window.__fr(110)); await img('4-suie');
const pousse = await p.evaluate(() => { const g = window.__game; const v = g.boom().voitures.map(q => q.t); return { v, up: g.peds[0].down <= 0 || g.peds[0].down < 5 }; });
ok('une seule explosion pour un même choc', pousse.v.every(t => t > 2.4), pousse);
const fin = await p.evaluate(() => { window.__calme(); return window.__game.boom(); });
ok('ensuite tout s\'éteint et les voitures redeviennent propres', fin.vivantes === 0 && !fin.dessine && fin.voitures.length === 0, fin);

// 2. Voiture garée (fixe), abordée depuis l'arrière dans son axe
const garee = await p.evaluate(() => { const g = window.__game, base = g.cars.length + g.ai.length;
  // des quatre côtés : un obstacle ou une autre voiture garée peut occuper l'un des départs
  const out = g.PARKED.map((q, k) => { for (const o of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) { window.__calme(); window.__pose(1, 60, 60, 0); const h = q.h + o, d = Math.abs(Math.sin(o)) > 0.5 ? 3.6 : 5.2; window.__pose(0, q.x - Math.cos(h) * d, q.y - Math.sin(h) * d, h, 10);
    for (let i = 0; i < 30 && !g.boom().voitures.length; i++) window.__fr(1); if (g.boom().voitures.map(v => v.i).join() === `0,${base + k}`) return true; } return false; }); return out; });
ok('chaque voiture garée heurtée explose', garee.every(Boolean), garee);
await p.evaluate(() => window.__fr(6)); await img('5-garee');

// 3. Voiture automatique : elle s'arrête, puis repart
const auto = await p.evaluate(() => { const g = window.__game; window.__calme(); window.__pose(1, 60, 60, 0); const a = g.ai[0]; a.gone = 0; window.__pose(0, 0, 60, 0); a.v = 6; window.__fr(1);
  let m = 0; while (!(g.sol(a.st.x, a.st.y) === 'road' && Math.abs(a.st.x + 101) < 4 && Math.abs(a.st.y) < 50) && m < 4000) { g.step(1); m++; }   // ligne droite de la chaussée ouest
  const s = a.st, h = s.h; window.__pose(0, s.x - Math.cos(h) * 5.5, s.y - Math.sin(h) * 5.5, h, 24); let n = 0; while (!g.boom().voitures.length && n < 90) { window.__fr(1); n++; } window.__fr(1); const v1 = a.v, e = g.boom().voitures.map(v => v.i); window.__pose(0, 0, 60, 0); window.__fr(100); const v2 = a.v; window.__fr(150); return { m, n, e, v1, v2, v3: a.v, base: g.cars.length }; });
ok('voiture automatique heurtée : explosion, arrêt, puis elle repart', auto.e.join() === `0,${auto.base}` && auto.v1 < 0.1 && auto.v2 < 0.1 && auto.v3 > 2, auto);

// 4. À pied près de l'explosion (voiture 1 lancée sur la 2) : je suis renversé moi aussi, et je me relève
const moi = await p.evaluate(async () => { const g = window.__game; window.__calme(); window.__loin(); window.__fr(2); g.exit(); await new Promise(r => setTimeout(r, 300)); window.__fr(2);
  window.__pose(2, -40, -54, Math.PI / 2); window.__pose(1, -40, -59, Math.PI / 2, 14); g.setWalker({ x: -44.5, y: -56, vx: 0, vy: 0 }, 0); let n = 0; while (!g.boom().voitures.length && n < 40) { window.__fr(1); n++; } const down = g.meBody.down; return { mode: g.mode(), n, e: g.boom().voitures.map(v => v.i), down }; });
await p.evaluate(() => window.__fr(8)); await img('6-a-pied');
const moi2 = await p.evaluate(() => { window.__fr(480); return window.__game.meBody.down; });
ok('à pied tout près : renversé, puis debout', moi.mode === 'foot' && moi.e.join() === '1,2' && moi.down > 0 && moi2 <= 0, { ...moi, moi2 });
// 5. Épaves : deux chocs encaissés, le troisième met la voiture hors service ; conducteur éjecté, puis voiture neuve à sa place de départ
const hs = await p.evaluate(async () => { const g = window.__game; window.__calme(); window.__fr(2);
  window.__pose(0, -40, -70, Math.PI / 2); window.__pose(2, 60, 60, 0); g.setWalker({ x: -37.6, y: -71, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300));
  const out = [];
  for (let k = 0; k < 3; k++) { window.__T += 3000; window.__pose(0, -40, -62, Math.PI / 2, 10); window.__pose(1 + k, -40, -55, Math.PI / 2); const n0 = JSON.stringify(g.boom().degats);
    for (let i = 0; i < 60 && JSON.stringify(g.boom().degats) === n0; i++) window.__fr(1); window.__fr(3); out.push({ mode: g.mode(), d: g.boom().degats.find(e => e[0] === 0)?.[1] }); window.__pose(1 + k, 60 + k * 8, 60, 0); }
  return { out, down: g.meBody.down, autres: g.boom().degats.length }; });
ok('deux chocs : je conduis encore ; au troisième, épave et conducteur éjecté', hs.out.map(o => o.mode + o.d).join() === 'car1,car2,foot3' && hs.down > 0, hs);
await p.evaluate(() => window.__fr(200)); await img('7-epave');
const refus = await p.evaluate(async () => { const g = window.__game; window.__fr(300); const c = g.cars[0]; g.setWalker({ x: c.x + 2.6, y: c.y, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300)); return { debout: g.meBody.down <= 0, mode: g.mode() }; });
ok('je me relève ; l\'épave ne se conduit plus', refus.debout && refus.mode === 'foot', refus);
const neuf = await p.evaluate(async () => { const g = window.__game; g.setWalker({ x: -30, y: -70, vx: 0, vy: 0 }); window.__T += 13000; window.__fr(2); const c = g.cars[0]; const pose = [c.x, c.y], d = g.boom().degats.some(e => e[0] === 0);
  g.setWalker({ x: c.x + 2.6, y: c.y, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300)); return { pose, d, mode: g.mode() }; });
ok('20 s après, une voiture neuve attend à la place de départ et se conduit', !neuf.d && Math.hypot(neuf.pose[0] - 19.5, neuf.pose[1] + 40) < 0.1 && neuf.mode === 'car', neuf);
const vite = await p.evaluate(() => { const g = window.__game; window.__calme(); const a = g.ai[1]; a.gone = 0; a.v = 0; a.hold = 60; window.__fr(1); let m = 0; a.hold = 0; while (!(Math.abs(a.st.x + 101) < 4 && Math.abs(a.st.y) < 50) && m < 4000) { g.step(1); m++; }
  const s = a.st, h = s.h, gen = a.gen; window.__pose(0, s.x - Math.cos(h) * 5.5, s.y - Math.sin(h) * 5.5, h, 50); for (let i = 0; i < 60 && !g.boom().degats.length; i++) window.__fr(1); window.__fr(4);
  const e = { m, mode: g.mode(), d: g.boom().degats }; window.__fr(400); e.v = a.v; window.__T += 14000; window.__fr(2); e.partie = a.gone > 0; return e; });
ok('très haute vitesse : épaves d\'un seul coup ; l\'automatique ne repart pas, puis quitte la place', vite.mode === 'foot' && vite.d.every(e => e[1] === 3) && vite.d.length === 2 && vite.v < 0.1 && vite.partie, vite);
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
