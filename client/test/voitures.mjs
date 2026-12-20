import { chromium } from 'playwright';
import fs from 'node:fs';
// Prendre une voiture de la circulation (T21), hors ligne : le joueur se plante devant une voiture automatique, elle freine et
// s'arrête devant lui ; il va à la portière, monte (bouton « Monter »), et repart au volant. Une remplaçante revient ensuite.
// Puis : une voiture libre poussée contre un potelet ne le traverse pas. Séquence : qa/v-seq-prise.jpg (caméra du jeu).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
p.setDefaultTimeout(900000);
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 900000 }); await p.waitForFunction(() => window.__game, null, { timeout: 900000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (i % 6 === 5) g.render(); g.step(1); } return g.render(); }; });
const tick = n => p.evaluate(n => window.__tick(n), n);
const shots = []; const frame = async label => { const f = `../qa/v-prise-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); shots.push([f, label]); };
const car = k => p.evaluate(k => { const a = window.__game.ai[k]; return { x: a.st.x, y: a.st.y, h: a.st.h, v: a.v, gone: a.gone }; }, k);

// 1. Attendre qu'une voiture de la boucle 0 descende la chaussée ouest (x ≈ −101, vers le sud) ; le joueur se plante 30 m devant elle.
await p.evaluate(() => window.__game.setWalker({ x: 60, y: 0, vx: 0, vy: 0 }));
let k = -1;
for (let n = 0; n < 200 && k < 0; n++) {
  await tick(30);
  k = await p.evaluate(() => window.__game.ai.findIndex(a => a.lane === 0 && a.gone === 0 && Math.abs(a.st.x + 101) < 4 && a.st.y < 95 && a.st.y > 50 && Math.abs(a.st.h + Math.PI / 2) < 0.1 && a.v > 6));
}
check('une voiture automatique descend la chaussée ouest', k >= 0, String(k));
const c0 = await car(k);
await p.evaluate(([x, y]) => window.__game.setWalker({ x, y, h: Math.PI / 2, vx: 0, vy: 0 }, Math.PI / 2), [c0.x, c0.y - 30]);
const me0 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await tick(1); await frame('elle arrive');
await tick(100); await frame('elle freine');
const cBrake = await car(k);
await tick(300); await frame('arrêtée devant moi');
const cStop = await car(k), dStop = Math.hypot(cStop.x - me0.x, cStop.y - me0.y);
const down = await p.evaluate(() => window.__game.meBody.down);
check('elle freine puis s\'arrête devant le joueur, pare-chocs à ~2,5 m, sans le toucher', cBrake.v < c0.v && cStop.v < 0.1 && dStop > 4.2 && dStop < 5.6 && down === 0, JSON.stringify({ v0: +c0.v.toFixed(1), vFrein: +cBrake.v.toFixed(1), vArret: +cStop.v.toFixed(2), d: +dStop.toFixed(1), down }));
// 2. Il va à la portière (côté gauche de la voiture) : bouton « Monter » proposé, la voiture ne repart pas
// Il y va à pied depuis l'endroit où il s'est arrêté (aucune téléportation) : il oriente la vue vers la portière et avance (flèche haut).
const door = { x: cStop.x - Math.sin(cStop.h) * 2.0 + Math.cos(cStop.h) * 0.3, y: cStop.y + Math.cos(cStop.h) * 2.0 + Math.sin(cStop.h) * 0.3 };
let walked = 0, steps = 0, wPos = me0;
await p.keyboard.down('ArrowUp');
for (; steps < 120; steps++) {
  const r = await p.evaluate(([dx, dy]) => { const w = window.__game.walker, d = Math.hypot(dx - w.x, dy - w.y); if (d > 0.35) window.__game.setWalker({}, Math.atan2(dy - w.y, dx - w.x)); return { x: w.x, y: w.y, d }; }, [door.x, door.y]);
  walked += Math.hypot(r.x - wPos.x, r.y - wPos.y); wPos = r;
  if (r.d < 0.35) break;
  await tick(6); if (steps === 3) await frame('il marche vers la portière');
}
await p.keyboard.up('ArrowUp');
check('il marche jusqu\'à la portière (pas de téléportation)', wPos.d < 0.5 && walked > 2.5 && walked < 8, JSON.stringify({ walked: +walked.toFixed(1), d: +wPos.d.toFixed(2), steps }));
await p.evaluate(([x, y]) => { const w = window.__game.walker; window.__game.setWalker({}, Math.atan2(y - w.y, x - w.x) - 0.6); }, [cStop.x, cStop.y]);   // la vue se tourne vers la voiture, de trois quarts
await tick(60); await frame('à la portière');
const near = await p.evaluate(() => ({ near: window.__game.near(), n: window.__game.cars.length, btn: document.body.classList.contains('near') }));
const cWait = await car(k);
check('à la portière : bouton Monter, la voiture reste arrêtée', near.near === near.n + k && near.btn && cWait.v < 0.1, JSON.stringify({ ...near, k, v: cWait.v }));
// 3. Il monte : la voiture devient une voiture partagée (place de réserve), même pose ; la circulation la remplacera plus tard
await p.evaluate(() => window.__game.enter()); await tick(2);
const took = await p.evaluate(k => { const g = window.__game, j = g.driving(); return { mode: g.mode(), j, x: g.cars[j]?.x, y: g.cars[j]?.y, gone: g.ai[k].gone }; }, k);
check('il monte : au volant d\'une place de réserve, à la place de la voiture, qui quitte la circulation', took.mode === 'car' && took.j >= 6 && Math.hypot(took.x - cStop.x, took.y - cStop.y) < 0.5 && took.gone >= 29 && took.gone <= 60, JSON.stringify(took));
await frame('au volant');
await p.keyboard.down('ArrowUp'); await tick(70); await frame('il repart'); await tick(70); await frame('il s\'éloigne'); await p.keyboard.up('ArrowUp');
const away = await p.evaluate(() => { const g = window.__game, s = g.cars[g.driving()]; return { x: s.x, y: s.y, v: s.vf }; });
check('il repart au volant', Math.hypot(away.x - cStop.x, away.y - cStop.y) > 10 && away.v > 4, JSON.stringify(away));
// 4. Une remplaçante revient par la rue Royale ; la circulation compte de nouveau 14 voitures (AI_CARS, T39)
await p.evaluate(() => { const g = window.__game, s = g.cars[g.driving()]; Object.assign(s, { vx: 0, vy: 0, vf: 0 }); });
let back = null; for (let n = 0; n < 100 && !back; n++) { await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 60; i++) g.step(1); }); back = await p.evaluate(k => { const a = window.__game.ai[k]; return a.gone === 0 ? { y: a.st.y, gen: a.gen, n: window.__game.ai.filter(c => c.gone === 0).length } : null; }, k); }
check('une remplaçante revient par la rue Royale, nouvelle teinte, 14 voitures', !!back && back.y > 150 && back.gen === 1 && back.n === 14, JSON.stringify(back));
const r = await p.evaluate(() => window.__game.render()); check('draw calls ≤ 140', r.calls <= 140, `${r.calls} appels, ${r.triangles} triangles`);
// 5. Voiture libre poussée lentement contre un potelet par la voiture conduite : elle s'arrête contre lui
const prop = await p.evaluate(() => {
  const g = window.__game, i = g.world.props.findIndex(q => q.kind === 0 && !q.down), q = g.world.props[i], j = g.driving();
  g.setCar(0, { x: q.x - 3.4, y: q.y, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setCar(j, { x: q.x - 8.3, y: q.y, h: 0, vx: 3, vy: 0, vf: 3, steer: 0 });
  let minGap = 1e9;
  for (let n = 0; n < 200; n++) { g.setCar(j, { vx: 3, vy: 0, vf: 3, h: 0 }); g.step(1); const c = g.cars[0]; for (const o of [1.25, 0, -1.25]) minGap = Math.min(minGap, Math.hypot(c.x + Math.cos(c.h) * o - q.x, c.y + Math.sin(c.h) * o - q.y) - 1 - q.r); }
  return { down: q.down, minGap: +minGap.toFixed(2), x: +g.cars[0].x.toFixed(2), qx: +q.x.toFixed(2) };
});
check('voiture libre poussée contre un potelet : elle bute ou glisse autour, ne le traverse jamais', !prop.down && prop.minGap > -0.15, JSON.stringify(prop));

// Planche : huit images réduites, légendées
const imgs = shots.map(([f]) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
const q = await b.newPage({ viewport: { width: 1688, height: 390 } });
await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,422px);background:#000">${imgs.map((s, i) => `<div style="position:relative;width:422px;height:195px"><img src="${s}" style="width:422px;height:195px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:13px sans-serif;text-shadow:0 0 3px #000">${i + 1}. ${shots[i][1]}</b></div>`).join('')}</body>`);
await q.screenshot({ path: '../qa/v-seq-prise.jpg', type: 'jpeg', quality: 84 }); await q.close();
for (const [f] of shots.slice(1)) fs.unlinkSync(f);   // la première reste en grand pour un coup d'œil
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
