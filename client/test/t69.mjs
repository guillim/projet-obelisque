// Effets des chocs (T69) : éclair, étincelles et poussière du contact, fumée du moteur, boule de feu d'une épave, épave qui brûle.
// Usage : node test/t69.mjs [page = dist/index.html] [préfixe = apres] [scènes séparées par des virgules]
//   → ../qa/t69/<préfixe>-<scène>-NN.jpg (caméra de jeu, puis de près). Avec le préfixe « avant » (page d'avant T69) : images seules.
// Sort en erreur si un contrôle échoue.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const page = path.resolve(process.argv[2] ?? 'dist/index.html'), pre = process.argv[3] ?? 'apres', seules = process.argv[4]?.split(',');
const veut = s => !seules || seules.includes(s), controle = pre !== 'avant';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000); fs.mkdirSync('../qa/t69', { recursive: true });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + page + '#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { if (!controle) return; console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
await p.evaluate(() => {
  const g = window.__game; g.npcCalm(true); window.__T = 1e6; g.clock(window.__T); g.renderer.setPixelRatio(0.5);
  window.__fr = n => { let r; for (let i = 0; i < n; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.sync(); g.step(1); r = g.render(true); } return r.calls; };
  window.__pose = (i, x, y, h, v = 0) => g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v, slip: 0, steer: 0, hit: 0 });
  window.__calme = () => { g.boomRaz(); for (let i = 0; i < 2; i++) { window.__T += 40000; g.clock(window.__T); g.sync(); g.render(true); } };
  g.ai.forEach((a, i) => { a.gone = 1e9; a.v = 0; a.st.x = 5000 + i * 40; a.st.y = 5000; a.st.vx = a.st.vy = 0; });
  window.__choc = () => { let k = 0; while (!g.boom().voitures.length && k < 90) { window.__fr(1); k++; } return k; };
  // Pixels que les particules changent dans l'image courante (caméra de jeu, 422 × 195) : nombre, étendue horizontale et bord haut,
  // en part de l'image ; et la largeur à l'écran de la voiture i (ses flancs projetés).
  window.__trace = (i, j) => {
    const gl = g.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, m = g.scene.getObjectByName('explosions'), lire = () => { const a = new Uint8Array(w * h * 4); g.render(true); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    for (let k = 0; k < 40; k++) g.render(true);   // horloge figée : la caméra de poursuite finit de se poser, sinon elle bouge entre les deux lectures
    const avec = lire(); m.layers.set(5); const sans = lire(); m.layers.set(0); g.render(true);
    let n = 0, x0 = w, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (Math.abs(avec[o] - sans[o]) + Math.abs(avec[o + 1] - sans[o + 1]) + Math.abs(avec[o + 2] - sans[o + 2]) > 36) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; } }
    const c = g.cars[i], e = g.camera.projectionMatrix.clone().multiply(g.camera.matrixWorldInverse).elements, px = (x, y, z) => { const X = x, Y = z, Z = -y, ww = e[3] * X + e[7] * Y + e[11] * Z + e[15]; return [(e[0] * X + e[4] * Y + e[8] * Z + e[12]) / ww, (e[1] * X + e[5] * Y + e[9] * Z + e[13]) / ww]; };
    const a = px(c.x - Math.sin(c.h) * 0.9, c.y + Math.cos(c.h) * 0.9, 0.5), d = px(c.x + Math.sin(c.h) * 0.9, c.y - Math.cos(c.h) * 0.9, 0.5), toit = px(g.cars[j].x, g.cars[j].y, 1.5);
    return { n, part: n / (w * h), large: x1 < 0 ? 0 : (x1 - x0 + 1) / w, haut: y1 < 0 ? 0 : y1 / h, voiture: Math.abs(a[0] - d[0]) / 2, toit: (toit[1] + 1) / 2 };
  };
});
const conduire = (x, y) => p.evaluate(async ([x, y]) => { const g = window.__game; window.__calme(); window.__pose(0, x, y, Math.PI / 2); g.setWalker({ x: x + 2.4, y: y - 1, vx: 0, vy: 0 }); window.__fr(2); if (g.mode() !== 'car') { g.enter(); await new Promise(r => setTimeout(r, 300)); } window.__fr(2); return g.mode(); }, [x, y]);
const img = async n => { await p.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(2); g.render(true); }); await p.screenshot({ path: `../qa/t69/${pre}-${n}.jpg`, type: 'jpeg', quality: 82, scale: 'css' }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };
const rang = {}, suite = async (nom, pas) => { for (const n of pas) { await p.evaluate(n => window.__fr(n), n); rang[nom] = (rang[nom] ?? -1) + 1; await img(`${nom}-${String(rang[nom]).padStart(2, '0')}`); } };
const vue = async (n, cam) => { await p.evaluate(c => { const g = window.__game; g.renderer.setPixelRatio(2); g.shot(...c); }, cam); await p.screenshot({ path: `../qa/t69/${pre}-${n}.jpg`, type: 'jpeg', quality: 82, scale: 'css' }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };

// 1. Choc léger (5,5 m/s) dans l'axe, vu du volant : la voiture du joueur cache le contact, les effets doivent en déborder.
if (veut('leger')) {
  await conduire(-40, -70);
  await p.evaluate(() => { window.__pose(1, -40, -54, Math.PI / 2); window.__pose(0, -40, -62, Math.PI / 2, 5.5); window.__choc(); });
  const l0 = await p.evaluate(() => ({ e: window.__game.boom() }));
  await suite('leger', [1, 2, 2, 3]);
  const l1 = await p.evaluate(() => ({ e: window.__game.boom(), ...window.__trace(0, 1) }));   // 0,15 s après le contact
  await suite('leger', [4, 6, 10]);
  const l2 = await p.evaluate(() => { window.__fr(20); const a = window.__game.boom(); window.__fr(70); return { a, b: window.__game.boom() }; });
  ok('choc léger : étincelles et poussière nombreuses, aucune flamme, un appel de dessin', l1.e.etincelles >= 30 && l1.e.fumee >= 8 && l1.e.feu === 0 && l0.e.feu === 0 && l0.e.dessine, { etincelles: l1.e.etincelles, fumee: l1.e.fumee, feu: l1.e.feu });
  ok('choc léger vu du volant, à 0,15 s : les effets débordent la voiture (au moins 1,5 fois sa largeur à l\'écran) et restent sous le toit de la voiture heurtée', l1.large > 1.5 * l1.voiture && l1.haut < l1.toit, { large: l1.large, voiture: l1.voiture, part: l1.part, haut: l1.haut, toit: l1.toit });
  ok('choc léger : presque plus d\'étincelles à 0,8 s, plus rien à 2 s', l2.a.etincelles <= 4 && l2.b.vivantes === 0 && !l2.b.dessine, { a: l2.a.etincelles, b: l2.b.vivantes });
}

// 2. Choc moyen (14 m/s) décalé : plus large, et le moteur fume à partir de 0,3 s (charbon au capot, vapeur claire au sol).
if (veut('moyen')) {
  await conduire(-40, -70);
  await p.evaluate(() => { window.__pose(1, -40, -50, Math.PI / 2); window.__pose(0, -41.1, -62, Math.PI / 2, 14); window.__choc(); });
  await suite('moyen', [1, 2, 3, 4]);
  const m0 = await p.evaluate(() => window.__game.boom());   // 0,17 s
  await suite('moyen', [6, 10, 14, 20]);
  const m1 = await p.evaluate(() => window.__game.boom());   // 1,0 s
  await suite('moyen', [30]);
  const m2 = await p.evaluate(() => { window.__fr(150); return window.__game.boom(); });
  ok('choc moyen : pas de flamme ; à 0,17 s la seule poussière, à 1 s la fumée du moteur en plus', m0.feu === 0 && m1.feu === 0 && m0.fumee >= 14 && m0.fumee <= 34 && m1.fumee >= m0.fumee + 8, { f0: m0.fumee, f1: m1.fumee });
  ok('choc moyen : tout est dissipé 4 s après', m2.vivantes === 0 && !m2.dessine, m2.vivantes);
}

// 3. Épave : choc à 36 m/s. Boule de feu de moins d'une seconde qui devient fumée, puis l'épave brûle.
if (veut('epave')) {
  await conduire(-40, -80);
  await p.evaluate(() => { window.__pose(3, -40, -52, Math.PI / 2); window.__pose(0, -40.5, -66, Math.PI / 2, 36); window.__choc(); });
  await suite('epave', [1, 2, 3]);
  const e0 = await p.evaluate(() => window.__game.boom());   // 0,1 s
  await suite('epave', [4, 6, 8, 12, 18]);
  await suite('epave', [20]);
  // 1,23 s après le choc
  const e1 = await p.evaluate(() => window.__game.boom());
  await suite('epave', [30, 60]);
  ok('épave : boule de feu au choc, refroidie en fumée à 1,2 s, la fumée et les foyers prennent le relais', e0.explosions === 1 && e0.boule >= 8 && e1.boule === 0 && e1.feu >= 8 && e1.fumee >= 12, { boule0: e0.boule, boule1: e1.boule, feu1: e1.feu, fumee1: e1.fumee });
  // 4. L'épave qui brûle, caméra de jeu à pied à 9 m, puis de près
  const c = await p.evaluate(() => { const g = window.__game; window.__fr(120); const i = g.boom().degats.filter(d => d[1] >= 3).map(d => d[0]).sort((a, b) => a - b).pop(), c = g.cars[i];
    // à pied à 8 m du capot, de trois quarts avant, tourné vers l'épave
    const ch = Math.cos(c.h), sh = Math.sin(c.h), wx = c.x + ch * 6 + sh * 5.5, wy = c.y + sh * 6 - ch * 5.5, yaw = Math.atan2(c.y - wy, c.x - wx);
    g.setWalker({ x: wx, y: wy, h: yaw, vx: 0, vy: 0 }, yaw); window.__fr(60); const c0 = window.__fr(1), m = g.scene.getObjectByName('explosions'); m.layers.set(5); const c1 = window.__fr(1); m.layers.set(0); return { i, x: c.x, y: c.y, h: c.h, c0, c1, e: g.boom() }; });
  const ch = Math.cos(c.h), sh = Math.sin(c.h);
  await suite('brasier', [1, 6, 6, 6, 60, 120]);
  for (let k = 0; k < 3; k++) { await p.evaluate(() => window.__fr(6)); await vue(`pres-${k}`, [c.x + ch * 3.6 + sh * 3.4, 1.5, -(c.y + sh * 3.6 - ch * 3.4), c.x + ch * 0.9, 1.15, -(c.y + sh * 0.9), 50]); }
  await vue('colonne', [c.x + ch * 5 + sh * 13, 1.7, -(c.y + sh * 5 - ch * 13), c.x, 4.2, -c.y, 60]);
  const e2 = await p.evaluate(() => window.__game.boom()), n = e2.degats.filter(d => d[1] >= 3).length;
  ok('épaves en feu : par épave 8 à 40 flammes et 12 à 40 fumées, un seul appel de dessin', n >= 1 && e2.feu >= 8 * n && e2.feu <= 40 * n && e2.fumee >= 12 * n && e2.fumee <= 40 * n && c.c0 - c.c1 === 1, { epaves: n, feu: e2.feu, fumee: e2.fumee, vivantes: e2.vivantes, sommets: e2.sommets, appels: c.c0 - c.c1 });
  // garde de fluidité à son dernier cran : moitié moins de particules ; puis épave remplacée : plus rien
  const g2 = await p.evaluate(() => { const g = window.__game; const n0 = g.crowd(); g.crowd(12); window.__fr(360); const a = g.boom(); g.crowd(n0); window.__calme(); return { a, b: g.boom() }; });
  ok('garde de fluidité : les épaves brûlent avec moitié moins de particules (40 à 62 %)', g2.a.vivantes > 0.4 * e2.vivantes && g2.a.vivantes < 0.62 * e2.vivantes, { avant: e2.vivantes, garde: g2.a.vivantes });
  ok('épaves remplacées : plus aucune particule ni appel de dessin', g2.b.vivantes === 0 && !g2.b.dessine && g2.b.sommets === 0, g2.b.vivantes);
}
// 5. Réserve de débris pleine : cinq épaves à 5 s d'écart en cinq endroits. Aucun débris posé ne disparaît d'un coup : ceux d'un
// ancien choc sont congédiés en fondu avant que leur place ne resserve ; puis deux chocs coup sur coup.
if (veut('debris')) {
  const d = await p.evaluate(() => { const g = window.__game; window.__calme();
    const lieux = [[-70, -30], [-30, -30], [10, -30], [50, -30], [-30, -90]], o = { saut: 0, n: [], refus5: 0 };
    const compte = () => { const e = g.boom().debris, vie = lieux.map(() => 0), net = lieux.map(() => 0);
      for (const [x, y, reste] of e.repos) { let k = 0; lieux.forEach(([a, b], i) => { if (Math.hypot(x - a, y - b) < Math.hypot(x - lieux[k][0], y - lieux[k][1])) k = i; }); vie[k]++; if (reste > e.fondu) net[k]++; } return { vie, net, e }; };
    let av = compte();
    // un débris qui n'était pas en fondu au pas précédent doit encore être là
    const suivre = n => { for (let i = 0; i < n; i++) { window.__fr(1); const c = compte(); c.vie.forEach((v, k) => { o.saut = Math.max(o.saut, av.net[k] - v); }); av = c; } };
    lieux.forEach(([x, y], k) => { g.setWalker({ x, y: y - 9, h: Math.PI / 2, vx: 0, vy: 0 }, Math.PI / 2); g.chocFx(x, y, 20, 3); av = compte(); o.n.push(av.vie[k]); suivre(300); });
    o.refus5 = av.e.refuses; o.conge = av.e.congedies; o.fin = av.vie; o.total = av.e.eclats;
    g.chocFx(-70, -30, 20, 3); av = compte(); suivre(12); g.chocFx(-30, -30, 20, 3); av = compte(); suivre(300); o.refus7 = av.e.refuses; return o; });
  ok('réserve pleine : chaque épave lance tous ses éclats (200), aucun refusé, les anciens congédiés en fondu', d.n.every(n => n >= 200) && d.refus5 === 0 && d.conge >= 300, { n: d.n, refus: d.refus5, conge: d.conge, reste: d.fin, total: d.total });
  ok('réserve pleine, pas à pas sur 30 s : aucun débris posé ne disparaît d\'un coup, même pour deux chocs coup sur coup', d.saut === 0, { saut: d.saut, refusRafale: d.refus7 - d.refus5 });
}
const at = await p.evaluate(() => window.__game.boom().atlasMs);
ok('atlas des formes calculé au chargement en moins de 150 ms', at > 0 && at < 150, at);
ok('aucune erreur de page', errs.length === 0, errs.slice(0, 3));
await b.close();
if (bad) { console.error(`${bad} contrôle(s) en échec`); process.exit(1); }
console.log(controle ? 'T69 : tous les contrôles passent' : 'images écrites (sans contrôle)');
