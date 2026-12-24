// Looping et moto de course, en jeu : la moto se conduit et file, les deux boucles se passent au-dessus de la vitesse minimale dans les deux
// sens, en dessous on s'écrase ; caméra, pilote, descente refusée dans la boucle ; planches à regarder.
// Usage : node test/looping.mjs  → ../qa/looping-*.jpg ; sort en erreur si un contrôle échoue. Dure environ une minute.
import { lancer } from './navigateur.mjs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const img = n => p.screenshot({ path: `../qa/looping-${n}.jpg`, type: 'jpeg', quality: 88 });
const MOTO = 7, X = 94.1, centre = (d, n = 0) => -60 + d * (n ? 13 : -13);   // shared/looping.ts : voie des entrées et des sorties, centre des boucles
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); g.ai.forEach((a, k) => { a.gone = 1e9; a.st.x = 5000 + k * 40; a.st.y = 5000; }); g.render(); });
const monter = i => p.evaluate(async i => { const g = window.__game; g.setCar(i, { x: 70, y: -48, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 70, y: -50.3, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 200)); g.step(1); return g.driving(); }, i);
const descendre = () => p.evaluate(async () => { const g = window.__game, i = g.driving(); if (i < 0) return; g.setCar(i, { vx: 0, vy: 0, vf: 0 }); g.step(1); g.exit(); await new Promise(r => setTimeout(r, 200)); g.setCar(i, { x: 60 - i * 5, y: -60, vx: 0, vy: 0 }); g.step(1); });
/** Lance la voiture conduite à v m/s, 18 m avant la porte ; n pas au plus, photos aux angles demandés. */
const lancerA = (dir, v) => p.evaluate(([dir, v, x, y]) => { const g = window.__game, i = g.driving(); g.setCar(i, { x, y: y - dir * 18, h: dir * Math.PI / 2, vx: 0, vy: dir * v, vf: v, steer: 0 }); g.cars; g.step(1); g.render(); return i; }, [dir, v, X, centre(dir)]);
// jusque : angle dans la première boucle ; négatif, dans la seconde
const suivre = (n, jusque) => p.evaluate(([n, jusque]) => { const g = window.__game, i = g.driving(); let zmax = 0, dedans = 0, k = 0; for (; k < n; k++) { g.step(1); if (k % 6 === 0) g.render(); const t = g.tour(i); zmax = Math.max(zmax, t.z); if (t.dedans) dedans++; if (jusque && t.dedans && (jusque > 0 ? t.p >= jusque : t.n === 1 && t.p >= -jusque)) break; if (!t.dedans && dedans) break; }
  g.render(); const c = g.cars[i], t = g.tour(i); return { i, x: +c.x.toFixed(2), y: +c.y.toFixed(2), v: +c.vf.toFixed(1), zmax: +zmax.toFixed(1), dedans, p: +t.p.toFixed(2), conduit: g.driving() }; }, [n, jusque ?? 0]);

ok('on monte sur la moto', await monter(MOTO) === MOTO); await p.evaluate(() => { const g = window.__game; g.step(20); g.render(); g.render(); }); await img('1-moto');
for (const dir of [1, -1]) {
  await lancerA(dir, 26);
  if (dir > 0) {
    for (const [n, a] of [['2-montee', 1.2], ['3-sommet', 3.1], ['4-descente', 4.9], ['4b-seconde', -2]]) { const r = await suivre(200, a); await img(n);
      if (n === '3-sommet') { const k = +await p.evaluate(() => document.getElementById('kmh').textContent); ok('compteur dans la boucle : la vitesse sur la piste', Math.abs(k - Math.abs(r.v) * 3.6) <= 3, [k, r.v]); }
      if (n === '3-sommet') { ok('tête en bas au sommet, à 16 m', r.zmax > 15.8 && Math.abs(r.p - Math.PI) < 0.3, r); ok('on ne descend pas dans la boucle', await p.evaluate(async () => { const g = window.__game; g.exit(); await new Promise(r => setTimeout(r, 100)); g.step(1); return g.driving(); }) === MOTO); } }
  }
  const r = await suivre(700); ok(`moto à 94 km/h, sens ${dir > 0 ? 'nord' : 'sud'} : les deux boucles, sortie de l'autre côté`, r.conduit === MOTO && Math.abs(r.x - X) < 0.6 && (r.y - centre(dir, 1)) * dir >= 0 && r.v > 22 && (dir > 0 || r.zmax > 15.8), r);
}
await img('5-sortie'); await descendre();
// une voiture trop lente : elle décolle de la piste, tombe et explose, le conducteur est éjecté
const V = 0; ok('on monte dans une voiture', await monter(V) === V);
await lancerA(1, 17); await suivre(200, 2.2); await p.evaluate(() => { const g = window.__game; for (let k = 0; k < 40; k++) { g.step(1); if (k % 6 === 3) g.render(); } }); await img('6-chute');
const c = await p.evaluate(i => { const g = window.__game; let k = 0; while (g.tour(i).dedans && k++ < 300) { g.step(1); if (k % 6 === 0) g.render(); } for (let j = 0; j < 14; j++) { g.step(1); g.render(); } return { k, conduit: g.driving(), n: g.degats(i), y: g.cars[i].y, z: g.tour(i).z }; }, V); await img('7-ecrasee');
ok('voiture à 61 km/h : tombée, épave, conducteur éjecté', c.conduit === -1 && c.n >= 3 && Math.abs(c.y - centre(1)) < 6 && c.z === 0, c);
await p.evaluate(() => { const g = window.__game; for (let k = 0; k < 420; k++) g.step(1); });
// au pas : on monte un peu, on redescend, rien de cassé
const W = 2; await p.evaluate(i => window.__game.setCar(i, { x: 60, y: -75 }), V);   // l'épave, retirée du passage
ok('on monte dans une autre voiture', await monter(W) === W); await lancerA(-1, 12);   // il en reste environ 9 à la porte

const d = await suivre(700); ok('voiture au pas : redescend en arrière, intacte', d.conduit === W && d.v < 0 && d.zmax > 1 && d.zmax < 8, d); ok('aucun dégât', await p.evaluate(i => window.__game.degats(i), W) === 0);
await descendre();
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{visibility:hidden}' });
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 80, y: -5, vx: 0, vy: 0 }); g.step(2); g.render(); g.shot(62, 9, 74, 97, 6, 60, 50); }); await img('8-place');
await p.evaluate(() => window.__game.shot(94.3, 1.7, 110, 94.6, 5, 60, 45)); await img('9-approche');
await p.evaluate(i => { const g = window.__game; g.setWalker({ x: 60, y: -62, vx: 0, vy: 0 }); g.setCar(i, { x: 70, y: -48, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(30); g.render(); g.render(); g.shot(72.4, 1.3, 50.1, 70, 0.6, 48, 36); }, MOTO); await img('10-bequille');
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
