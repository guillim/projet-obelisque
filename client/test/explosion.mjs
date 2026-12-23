// Chocs entre voitures (T64, T66, T67) : dosés par la vitesse (simple contact, léger, moyen), poids (lacet, levée du côté touché,
// rebonds), débris qui restent au sol, explosion seulement quand une voiture devient une épave, tonneau à très haute vitesse.
// Usage : node test/explosion.mjs  → ../qa/t67/*.jpg (planches image par image, caméra de jeu) ; sort en erreur si un contrôle échoue.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000); fs.mkdirSync('../qa/t67', { recursive: true });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
await p.evaluate(async () => {
  const g = window.__game; g.npcCalm(true); window.__T = 1e6; g.clock(window.__T); g.renderer.setPixelRatio(0.5);
  window.__fr = n => { let r; for (let i = 0; i < n; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.sync(); g.step(1); r = g.render(true); } return r.calls; };
  window.__pose = (i, x, y, h, v = 0) => g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v, slip: 0, steer: 0, hit: 0 });
  window.__calme = () => { g.boomRaz(); for (let i = 0; i < 2; i++) { window.__T += 40000; g.clock(window.__T); g.sync(); g.render(true); } };   // tout retombe, délais écoulés, débris disparus
  window.__loin = () => g.ai.forEach((a, i) => { a.gone = 1e9; a.v = 0; a.st.x = 5000 + i * 40; a.st.y = 5000; a.st.vx = a.st.vy = 0; });
  window.__voit = i => g.boom().voitures.find(v => v.i === i);
  // Jusqu'au choc de la voiture i (60 pas au plus), puis n images à 120 Hz (deux rendus par pas de simulation) : plus grand saut de
  // pose d'une image à l'autre (z compté en demi-mètres, angles en rad), extrêmes de la pose, plus grand pas de cap.
  window.__suivre = (i, n, avant = 60) => {
    let k = 0; while (!window.__voit(i) && k < avant) { window.__fr(1); k++; }
    const c = g.cars[i], o = { k, saut: 0, z: 0, rx: 0, rz: 0, cx: 0, cz: 0, dh: 0, h0: c ? c.h : 0, tonneau: false }; let q = window.__voit(i), h = o.h0;
    for (let f = 0; f < n && q; f++) {
      window.__T += 1000 / 120; g.clock(window.__T); g.sync(); if (f % 2) g.step(1); g.render(true);
      const w = window.__voit(i) ?? { z: 0, rx: 0, rz: 0, cx: 0, cz: 0 }, drx = Math.abs(w.rx - q.rx);
      o.saut = Math.max(o.saut, Math.abs(w.z - q.z) / 2, Math.min(drx, Math.abs(drx - 2 * Math.PI)), Math.abs(w.rz - q.rz), Math.abs(w.cx - q.cx), Math.abs(w.cz - q.cz));
      for (const a of ['z', 'rx', 'rz', 'cx', 'cz']) if (Math.abs(w[a]) > Math.abs(o[a])) o[a] = w[a];
      o.tonneau ||= !!w.tonneau; if (c) { o.dh = Math.max(o.dh, Math.abs(c.h - h)); h = c.h; } q = w;
    }
    o.h1 = c ? c.h : 0; return o;
  };
  window.__pose(0, -40, -70, Math.PI / 2); g.setWalker({ x: -37.6, y: -71, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 300)); window.__loin(); window.__fr(2);
});
// Image de la caméra de jeu (844 × 390) ; planche : suite d'images séparées de `pas` pas de simulation
const img = async n => { await p.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(2); g.render(true); }); await p.screenshot({ path: `../qa/t67/${n}.jpg`, type: 'jpeg', quality: 80, scale: 'css' }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };
const suite = async (nom, pas) => { for (let k = 0; k < pas.length; k++) { await p.evaluate(n => window.__fr(n), pas[k]); await img(`${nom}-${String(k).padStart(2, '0')}`); } };
// Même suite, vue d'une caméra fixée à 10 m de la voiture i (côté opposé au choc), qui la garde dans le cadre
const suiteCam = async (nom, pas, i) => { for (let k = 0; k < pas.length; k++) { await p.evaluate(([n, i]) => { const g = window.__game; window.__fr(n); const c = g.cars[i]; g.renderer.setPixelRatio(2); g.shot(c.x - 6, 2.2, -(c.y + 8), c.x, 1.0, -c.y, 40); }, [pas[k], i]);
  await p.screenshot({ path: `../qa/t67/${nom}-${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80, scale: 'css' }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); } };
const debut = () => p.evaluate(() => { let k = 0; while (!window.__game.boom().voitures.length && k < 90) { window.__fr(1); k++; } return k; });

// 1. Contact au pas : rien du tout.
const lent = await p.evaluate(() => { window.__pose(1, -40, -60, Math.PI / 2); window.__pose(0, -40, -65, Math.PI / 2, 2); window.__fr(60); const c = window.__game.cars; return { e: window.__game.boom(), d: Math.hypot(c[0].x - c[1].x, c[0].y - c[1].y) }; });
ok('au pas (2 m/s) : ni choc, ni particule, ni débris', lent.e.voitures.length === 0 && !lent.e.dessine && lent.e.debris.eclats === 0 && lent.e.degats.length === 0, lent.e);

// Appels de dessin : la même image avec et sans les deux maillages du choc. Avant et après le choc ne se compare pas : en 43 pas d'approche, des voitures
// garées, la béquille de la moto et des passants entrent dans le cadre ou en sortent (relevé maillage par maillage, 23 déc.).
// 2. Choc léger (5 m/s) dans l'axe, un promeneur tout près : étincelles et poussière, pas de feu, personne ne tombe, la caisse seule bouge.
const leger = await p.evaluate(() => { const g = window.__game; g.step(1); window.__pose(1, -40, -54, Math.PI / 2); window.__pose(0, -40, -62, Math.PI / 2, 5.5);
  const q = g.peds[0]; Object.assign(q.st, { x: -43.5, y: -56.5, vx: 0, vy: 0 }); q.down = 0; const s = window.__suivre(0, 2); const e = g.boom(), c1 = window.__fr(1), M = ['explosions', 'debris-eclats'].map(n => g.scene.getObjectByName(n)), couches = M.map(m => m.layers.mask); M.forEach(m => { m.layers.mask = 0; }); const c0 = g.render(true).calls; M.forEach((m, k) => { m.layers.mask = couches[k]; }); return { c0, c1, e, s, down: q.down, shake: g.camEtat().shake, mode: g.mode() }; });
ok('choc léger : étincelles et poussière, aucune flamme, 12 éclats, aucune pièce, exactement 2 appels de dessin', leger.e.voitures.map(v => v.i).sort().join() === '0,1' && leger.e.vivantes >= 14 && leger.e.feu === 0 && leger.e.explosions === 0 && leger.e.debris.eclats === 12 && leger.e.debris.gros === 0 && leger.c1 - leger.c0 === 2, { c0: leger.c0, c1: leger.c1, vivantes: leger.e.vivantes, debris: leger.e.debris.eclats });
ok('choc léger : personne ne tombe, je conduis toujours, un choc compté pour chacune, petite secousse', leger.down <= 0 && leger.mode === 'car' && leger.e.degats.map(d => d.join(':')).sort().join() === '0:1,1:1' && leger.shake > 0.05 && leger.shake < 0.25, { down: leger.down, degats: leger.e.degats, shake: leger.shake });
await suite('leger', [1, 2, 2, 3, 4, 6, 10, 20]);
const leger2 = await p.evaluate(() => window.__suivre(0, 2).k);   // (déjà heurtée : k = 0)
const calmeL = await p.evaluate(() => { window.__calme(); return window.__game.boom(); });
ok('ensuite tout disparaît : ni particule, ni débris, ni maillage dessiné', leger2 === 0 && calmeL.vivantes === 0 && !calmeL.dessine && calmeL.debris.eclats === 0 && calmeL.debris.dessine === 0 && calmeL.voitures.length === 0, calmeL.debris);
const mvtL = await p.evaluate(() => { window.__pose(1, -40, -54, Math.PI / 2); window.__pose(0, -40, -62, Math.PI / 2, 5.5); return window.__suivre(0, 420); });
ok('choc léger, image par image : la voiture ne quitte pas le sol, la caisse plonge puis s\'amortit, sans saut', mvtL.z === 0 && mvtL.rx === 0 && mvtL.rz === 0 && mvtL.cz < -0.02 && mvtL.saut < 0.03, mvtL);

// 3. Choc moyen (14 m/s), décalé d'un mètre : fumée grise et débris, toujours pas de feu ; la voiture heurtée pivote, se lève du côté touché.
const moyen = await p.evaluate(() => { const g = window.__game; window.__calme(); window.__pose(1, -40, -50, Math.PI / 2); window.__pose(0, -41.1, -62, Math.PI / 2, 14);
  const q = g.peds[0]; Object.assign(q.st, { x: -44.5, y: -52, vx: 0, vy: 0 }); q.down = 0; const s1 = window.__suivre(1, 0), e = g.boom(), v = e.vrilles.find(w => w[0] === 0)?.[1] ?? 0; return { e, s1, v, down: q.down, mode: g.mode(), shake: g.camEtat().shake }; });
ok('choc moyen : pas de feu, personne ne tombe, je conduis ; plus d\'éclats que le choc léger, des pièces', moyen.e.feu === 0 && moyen.e.explosions === 0 && moyen.down <= 0 && moyen.mode === 'car' && moyen.e.debris.eclats > 3 * leger.e.debris.eclats && moyen.e.debris.gros >= 2 && moyen.shake > leger.shake, { debris: [moyen.e.debris.eclats, moyen.e.debris.gros], v: moyen.e.voitures.map(v => +v.v.toFixed(1)), shake: moyen.shake, down: moyen.down });
await suite('moyen', [1, 2, 2, 3, 4, 5, 7, 10, 14, 30]);
const mvtM = await p.evaluate(() => { const g = window.__game; window.__calme(); window.__pose(1, -40, -50, Math.PI / 2); window.__pose(0, -41.1, -62, Math.PI / 2, 14); const a = window.__suivre(1, 120); const h1s = g.cars[1].h; window.__suivre(1, 300); return { a, h1s, hFin: g.cars[1].h, vr: g.boom().vrilles.length, v: [g.cars[0].vx, g.cars[0].vy] }; });
ok('choc moyen, image par image : touchée à l\'arrière gauche, elle se lève de ce côté et de l\'arrière, retombe, sans saut', mvtM.a.rx > 0.015 && mvtM.a.rz < -0.04 && mvtM.a.saut < 0.03, mvtM.a);
ok('lacet de la voiture heurtée : visible, borné (26° au plus), acquis à 95 % en une seconde, pas plus de 1,5° par pas', Math.abs(mvtM.hFin - mvtM.a.h0) > 0.1 && Math.abs(mvtM.hFin - mvtM.a.h0) < 0.46 && Math.abs(mvtM.h1s - mvtM.a.h0) > 0.95 * Math.abs(mvtM.hFin - mvtM.a.h0) - 0.01 && mvtM.a.dh < 0.026 && mvtM.vr === 0, { lacet: mvtM.hFin - mvtM.a.h0, a1s: mvtM.h1s - mvtM.a.h0, dh: mvtM.a.dh });

// 4. Nouveau choc en plein mouvement (une troisième voiture arrive en face, peu après) : la pose ne saute pas.
const repris = await p.evaluate(() => { const g = window.__game; window.__calme(); window.__pose(1, -40, -50, Math.PI / 2); window.__pose(0, -41.1, -62, Math.PI / 2, 14); window.__pose(2, -40, -38, -Math.PI / 2, 16);
  const s = window.__suivre(1, 200); return { s, n: g.boom().degats.find(d => d[0] === 1)?.[1] }; });
ok('deux chocs à la suite sur la même voiture : deux chocs comptés, aucun saut de pose', repris.n === 2 && repris.s.saut < 0.03, repris);

// 5. Rien ne traverse un obstacle : voiture heurtée de biais à côté d'une voiture garée (fixe) ; témoin sans obstacle.
const mur = await p.evaluate(() => { const g = window.__game, R = 1.0;
  // une voiture garée dont un flanc donne sur 9 m de chaussée libre de tout autre obstacle
  const libre = (q, sg) => { for (let t = 1; t <= 9; t += 0.5) { const x = q.x - Math.sin(q.h) * sg * (1.95 + t), y = q.y + Math.cos(q.h) * sg * (1.95 + t); if (g.sol(x, y) !== 'road' || g.statics.some(s => !(s.tag === 'garee' && Math.hypot(s.x - q.x, s.y - q.y) < 2) && Math.hypot(s.x - x, s.y - y) < (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + 4.5)) return false; } return true; };
  let q, sg = 1; for (const c of g.PARKED) { for (const k of [1, -1]) if (!q && libre(c, k)) { q = c; sg = k; } }
  const st = g.statics.filter(s => s.tag === 'garee' && Math.hypot(s.x - q.x, s.y - q.y) < 2);
  // la voiture 1 est rangée le long de la garée, à 5 cm ; la 0 frappe son coin arrière du côté opposé : elle pivote vers la garée
  const essai = (ox, oy) => { window.__calme(); const nx = -Math.sin(q.h) * sg, ny = Math.cos(q.h) * sg, fx = Math.cos(q.h), fy = Math.sin(q.h), d = 0.95 + R + 0.05, x1 = q.x + ox + nx * d, y1 = q.y + oy + ny * d;
    window.__pose(1, x1, y1, q.h); window.__pose(0, x1 - fx * 1.25 + nx * 7, y1 - fy * 1.25 + ny * 7, Math.atan2(-ny, -nx), 16);
    let k = 0; while (!window.__voit(1) && k < 60) { window.__fr(1); k++; } let pen = 0, vers = 0;
    for (let f = 0; f < 150; f++) { window.__fr(1); for (const i of [0, 1]) { const c = g.cars[i]; for (const o of [1.25, -1.25]) { const cx = c.x + Math.cos(c.h) * o, cy = c.y + Math.sin(c.h) * o;
      for (const s of st) pen = Math.max(pen, s.r + R - Math.hypot(cx - s.x - ox, cy - s.y - oy)); if (i === 1) vers = Math.max(vers, d - ((cx - q.x - ox) * nx + (cy - q.y - oy) * ny)); } } }
    return { k, pen, vers, n: st.length }; };
  return { avec: essai(0, 0), sans: essai(-Math.sin(q.h) * sg * 3.2, Math.cos(q.h) * sg * 3.2) }; });
ok('voiture heurtée contre une voiture garée : jamais dedans au-delà du recouvrement d\'un pas (16 m/s × 1/60 s ÷ 2 = 13 cm, résorbé au pas suivant) ; sans obstacle, elle aurait pris sa place', mur.avec.n === 3 && mur.avec.k < 60 && mur.avec.pen < 0.14 && mur.sans.pen > 1 && mur.sans.vers > 0.4, mur);

// 6. Épave : deux chocs encaissés, le troisième met la voiture hors service ; une seule explosion, seule l'épave noircit et brûle.
const hs = await p.evaluate(async () => { const g = window.__game; window.__calme(); window.__fr(2);
  window.__pose(0, -40, -70, Math.PI / 2); window.__pose(2, 60, 60, 0); window.__pose(1, 68, 60, 0); window.__fr(2);
  const q = g.peds[0], out = [];
  for (let k = 0; k < 2; k++) { window.__T += 3000; window.__pose(0, -40, -62, Math.PI / 2, 10); window.__pose(1 + k, -40, -55, Math.PI / 2); const n0 = JSON.stringify(g.boom().degats);
    for (let i = 0; i < 60 && JSON.stringify(g.boom().degats) === n0; i++) window.__fr(1); window.__fr(3); out.push({ mode: g.mode(), d: g.boom().degats.find(e => e[0] === 0)?.[1], x: g.boom().explosions }); window.__pose(1 + k, 60 + k * 8, 60, 0); }
  window.__T += 4000; window.__fr(1); window.__pose(0, -40.6, -62, Math.PI / 2, 12); window.__pose(3, -40, -54, Math.PI / 2); Object.assign(q.st, { x: -44, y: -55, vx: 0, vy: 0 }); q.down = 0;
  return out; });
const kHs = await debut();
const hs2 = await p.evaluate(() => { const g = window.__game; return { e: g.boom(), mode: g.mode(), down: g.peds[0].down, moi: g.meBody.down, shake: g.camEtat().shake }; });
ok('deux chocs : je conduis encore, aucune explosion', hs.map(o => o.mode + o.d + '/' + o.x).join() === 'car1/0,car2/0', hs);
ok('troisième choc : une seule explosion, épave, conducteur éjecté, promeneur proche renversé ; l\'autre voiture n\'a qu\'un choc', kHs < 90 && hs2.e.explosions === 1 && hs2.e.feu >= 6 && hs2.e.degats.map(d => d.join(':')).sort().join() === '0:3,1:1,2:1,3:1' && hs2.down > 0 && hs2.shake > moyen.shake, { k: kHs, x: hs2.e.explosions, feu: hs2.e.feu, degats: hs2.e.degats, down: hs2.down, shake: hs2.shake });
ok('épave : plus de débris que le choc moyen, pièces comprises ; mouvement d\'épave', hs2.e.debris.eclats >= 200 && hs2.e.debris.gros >= 6 && hs2.e.voitures.find(v => v.i === 0).genre === 1 && hs2.e.voitures.find(v => v.i === 3).genre === 0, hs2.e.debris.eclats);
await suite('epave', [1, 2, 3, 4, 6, 8, 12, 18, 30, 60]);
const apres = await p.evaluate(() => { const g = window.__game; window.__fr(180); const e = g.boom(), lib = e.debris.repos.filter(([x, y]) => g.statics.some(s => { if (s.kind === 'circle') return Math.hypot(x - s.x, y - s.y) < s.r; const c = s.ca ?? 1, n = s.sa ?? 0; return Math.abs((x - s.x) * c + (y - s.y) * n) < s.hw && Math.abs((y - s.y) * c - (x - s.x) * n) < s.hh; })).length;
  const c = g.cars[0], ex = e.debris.repos.map(([x, y]) => Math.hypot(x - c.x, y - c.y)).sort((a, b) => a - b); return { mode: g.mode(), moi: g.meBody.down, n: e.debris.eclats, gros: e.debris.gros, dessine: e.debris.dessine, lib, d50: ex[ex.length >> 1], d95: ex[Math.floor(ex.length * 0.95)], cam: g.camEtat(), c: [c.x, c.y] }; });
ok('5 s après : les débris sont toujours là, étalés autour de l\'épave (médiane 1 à 6 m), aucun dans un obstacle', apres.n >= 200 && apres.gros >= 6 && apres.dessine === 2 && apres.lib === 0 && apres.d50 > 1 && apres.d50 < 6 && apres.d95 < 16, apres);
await img('debris-jeu');
await p.evaluate(({ c }) => { const g = window.__game; g.renderer.setPixelRatio(2); g.shot(c[0] + 5.5, 1.7, -(c[1] - 5), c[0] - 0.5, 0.2, -(c[1] + 1.5), 45); }, apres);
await p.screenshot({ path: '../qa/t67/debris-pres.jpg', type: 'jpeg', quality: 80, scale: 'css' }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5));
const refus = await p.evaluate(async () => { const g = window.__game; window.__fr(300); const c = g.cars[0]; g.setWalker({ x: c.x + 2.6, y: c.y, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300)); return { debout: g.meBody.down <= 0, mode: g.mode(), ped: g.peds[0].down <= 0 }; });
ok('tout le monde se relève ; l\'épave ne se conduit plus', refus.debout && refus.ped && refus.mode === 'foot', refus);
const neuf = await p.evaluate(async () => { const g = window.__game; g.setWalker({ x: -30, y: -70, vx: 0, vy: 0 }); window.__T += 10000; window.__fr(2); const c = g.cars[0]; const pose = [c.x, c.y], d = g.boom().degats.some(e => e[0] === 0), deb = g.boom().debris.eclats;
  window.__T += 18000; window.__fr(2); const fin = g.boom().debris; const c0 = window.__fr(1);
  g.setWalker({ x: c.x + 2.6, y: c.y, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300)); return { pose, d, deb, fin: [fin.eclats, fin.gros, fin.dessine], mode: g.mode() }; });
ok('20 s après, une voiture neuve attend à la place de départ et se conduit ; les débris, encore là à 20 s, ont disparu à 38 s', !neuf.d && Math.hypot(neuf.pose[0] - 19.5, neuf.pose[1] + 40) < 0.1 && neuf.mode === 'car' && neuf.deb >= 200 && neuf.fin.join() === '0,0,0', neuf);

// 7. Voiture garée (fixe), abordée à 10 m/s : choc moyen pour les deux, elle bouge sur place, pas d'explosion.
const garee = await p.evaluate(() => { const g = window.__game, base = g.cars.length + g.ai.length;
  // des quatre côtés : un obstacle ou une autre voiture garée peut occuper l'un des départs
  return g.PARKED.map((q, k) => { for (const o of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) { window.__calme(); window.__pose(1, 60, 60, 0); const h = q.h + o, d = Math.abs(Math.sin(o)) > 0.5 ? 3.6 : 5.2; window.__pose(0, q.x - Math.cos(h) * d, q.y - Math.sin(h) * d, h, 10);
    for (let i = 0; i < 30 && !g.boom().voitures.length; i++) window.__fr(1); const e = g.boom(); if (e.voitures.map(v => v.i).join() === `0,${base + k}` && e.explosions === 1 && e.feu === 0 && e.debris.eclats > 30) return true; } return false; }); });
ok('chaque voiture garée heurtée : choc moyen, sans feu ni explosion de plus', garee.every(Boolean), garee);
await p.evaluate(() => window.__fr(6)); await img('garee');

// 8. Voiture automatique : choc moyen, elle s'arrête, puis repart
const auto = await p.evaluate(() => { const g = window.__game; window.__calme(); window.__pose(1, 60, 60, 0); const a = g.ai[0]; a.gone = 0; window.__pose(0, 0, 60, 0); a.v = 6; window.__fr(1);
  let m = 0; while (!(g.sol(a.st.x, a.st.y) === 'road' && Math.abs(a.st.x + 101) < 4 && Math.abs(a.st.y) < 50) && m < 4000) { g.step(1); m++; }   // ligne droite de la chaussée ouest
  const s = a.st, h = s.h; window.__pose(0, s.x - Math.cos(h) * 5.5, s.y - Math.sin(h) * 5.5, h, 24); let n = 0; while (!g.boom().voitures.length && n < 90) { window.__fr(1); n++; } window.__fr(1); const v1 = a.v, e = g.boom().voitures.map(v => v.i), x = g.boom().explosions; window.__pose(0, 0, 60, 0); window.__fr(100); const v2 = a.v; window.__fr(150); return { m, n, e, x, v1, v2, v3: a.v, base: g.cars.length, mode: g.mode() }; });
ok('voiture automatique heurtée à 24 m/s : choc moyen sans explosion, arrêt, puis elle repart ; je conduis toujours', auto.e.join() === `0,${auto.base}` && auto.x === 1 && auto.v1 < 0.1 && auto.v2 < 0.1 && auto.v3 > 2 && auto.mode === 'car', auto);

// 9. Très haute vitesse (130 km/h), de côté : deux épaves d'un coup, une seule explosion ; la voiture heurtée fait un tonneau et retombe
//    sur ses roues. Le promeneur à 5 m est renversé, celui à 11 m reste debout.
await p.evaluate(() => { const g = window.__game; window.__calme(); window.__loin(); window.__fr(2);
  window.__pose(1, 60, 60, 0); window.__pose(3, 76, 60, 0); window.__pose(2, -40, -52, 0); window.__pose(0, -39.6, -68, Math.PI / 2, 36);
  for (const [k, x, y] of [[0, -44, -51.2], [1, -49.5, -50]]) { const q = g.peds[k]; Object.assign(q.st, { x, y, vx: 0, vy: 0 }); q.down = 0; } });
const kT = await debut();
const ton0 = await p.evaluate(() => { const g = window.__game; window.__fr(1); return { e: g.boom(), mode: g.mode(), pres: g.peds[0].down, loin: g.peds[1].down }; });
await suite('tonneau', [1, 4, 5, 6, 7, 8, 9, 10, 12, 14, 20, 40]);
const ton = await p.evaluate(async () => { const g = window.__game; window.__fr(420); window.__calme(); window.__pose(0, -39.6, -68, Math.PI / 2); window.__pose(2, -40, -52, 0); g.setWalker({ x: -37.2, y: -68, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300));
  const mode = g.mode(); window.__pose(0, -39.6, -68, Math.PI / 2, 36); return { mode, ...window.__suivre(2, 440) }; });
ok('130 km/h de côté : deux épaves, une seule explosion, conducteur éjecté, promeneur à 5 m renversé, celui à 11 m debout', kT < 90 && ton0.e.degats.map(d => d.join(':')).sort().join() === '0:3,2:3' && ton0.e.explosions === 2 && ton0.mode === 'foot' && ton0.pres > 0 && ton0.loin <= 0 && ton0.e.voitures.find(v => v.i === 2).genre === 2 && ton0.e.voitures.find(v => v.i === 0).genre === 1, { k: kT, degats: ton0.e.degats, x: ton0.e.explosions, v: ton0.e.voitures.map(v => [v.i, v.genre, v.v]), pres: ton0.pres, loin: ton0.loin });
ok('tonneau image par image : un tour complet, plus d\'un mètre de haut, retombée et rebonds sans saut', ton.mode === 'car' && ton.tonneau && Math.abs(ton.rx) > 6.1 && ton.z > 1.1 && ton.saut < 0.07 && Math.abs(ton.cx) > 0.05, ton);
// le même choc encore, la voiture heurtée suivie de près pendant son tonneau
const pret = await p.evaluate(async () => { const g = window.__game; window.__fr(420); window.__calme(); window.__pose(0, -39.6, -68, Math.PI / 2); window.__pose(2, -40, -52, 0); g.setWalker({ x: -37.2, y: -68, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300));
  window.__pose(0, -39.6, -68, Math.PI / 2, 36); return g.mode(); });
if (pret === 'car') { await debut(); await suiteCam('tonneau-pres', [1, 5, 5, 6, 7, 8, 9, 10, 12, 14, 20, 30], 2); }
const moi2 = await p.evaluate(() => { window.__fr(480); return { ped: window.__game.peds[0].down, moi: window.__game.meBody.down, e: window.__game.boom().voitures.length }; });
ok('tout le monde se relève, les voitures sont au repos', moi2.ped <= 0 && moi2.moi <= 0 && moi2.e === 0, moi2);

// 10. À très haute vitesse dans l'axe d'une voiture automatique : épaves d'un seul coup, sans tonneau ; l'automatique ne repart pas, puis quitte la place
const vite = await p.evaluate(async () => { const g = window.__game; window.__calme(); window.__pose(0, -40, -70, Math.PI / 2); g.setWalker({ x: -37.6, y: -71, vx: 0, vy: 0 }); window.__fr(2); g.enter(); await new Promise(r => setTimeout(r, 300));
  const a = g.ai[1]; a.gone = 0; a.v = 0; a.hold = 60; window.__fr(1); let m = 0; a.hold = 0; while (!(Math.abs(a.st.x + 101) < 4 && Math.abs(a.st.y) < 50) && m < 4000) { g.step(1); m++; }
  const s = a.st, h = s.h, x0 = g.boom().explosions; window.__pose(0, s.x - Math.cos(h) * 5.5, s.y - Math.sin(h) * 5.5, h, 50); for (let i = 0; i < 60 && !g.boom().degats.length; i++) window.__fr(1); window.__fr(4);
  const e = { m, mode: g.mode(), d: g.boom().degats, x: g.boom().explosions - x0, genres: g.boom().voitures.map(v => v.genre) }; window.__fr(400); e.v = a.v; window.__T += 14000; window.__fr(2); e.partie = a.gone > 0; return e; });
ok('très haute vitesse : épaves d\'un seul coup, une explosion, pas de tonneau dans l\'axe ; l\'automatique ne repart pas, puis quitte la place', vite.mode === 'foot' && vite.d.every(e => e[1] === 3) && vite.d.length === 2 && vite.x === 1 && vite.genres.join() === '1,1' && vite.v < 0.1 && vite.partie, vite);
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
