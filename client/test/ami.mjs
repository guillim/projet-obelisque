import { chromium } from 'playwright';
import fs from 'node:fs';
// Un câlin fait un ami (T22), hors ligne : le promeneur câliné me suit 2 min avec des cœurs, me défend si on me frappe, attend 20 s si je
// prends une voiture, 3 amis au plus. Séquences (caméra de côté) : qa/a-seq-suit.jpg (câlin, puis il me suit), qa/a-seq-defend.jpg
// (un autre promeneur me frappe, mon ami fonce sur lui et le frappe).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
// Horloge des tests ; window.__side : caméra de côté (à l'est, regard vers l'ouest) qui cadre les personnes de la scène
await p.evaluate(() => {
  const g = window.__game; window.__t = 1e6;
  window.__side = () => { const w = g.walker, q = g.peds[3].st, cx = (w.x + q.x) / 2, cy = (w.y + q.y) / 2; g.shot(cx + 9, 1.9, -cy, cx, 1.5, -cy, 38); };
  window.__tick = (n, f) => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (!f && i % 6 === 5) g.render(); g.step(1); } g.render(); if (!f) window.__side(); };   // render met à jour l'horloge du jeu (délai du câlin)
});
const sleep = (ms, fast = false) => p.evaluate(([n, f]) => window.__tick(n, f), [Math.round(ms * 0.06), fast]);
const frames = async (name, times) => { const out = []; let t = 0; for (const at of times) { await sleep(at - t); t = at; const f = `../qa/a-${name}-${out.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push([f, at]); } return out; };
const me = () => p.evaluate(() => { const g = window.__game, b = g.meBody; return { x: g.walker.x, y: g.walker.y, stag: b.stag, down: b.down }; });
const ped = i => p.evaluate(i => { const g = window.__game, q = g.peds[i], m = g.minds[i]; return { x: +q.st.x.toFixed(2), y: +q.st.y.toFixed(2), stag: q.stag, down: q.down, duo: q.duo, tilt: +q.tilt.toFixed(2), lull: q.lull, mode: m.mode, act: m.act, to: m.to, fr: m.fr, fl: m.fl, fw: m.fw }; }, i);
const put = (i, x, y, h) => p.evaluate(([i, x, y, h]) => { const q = window.__game.peds[i]; Object.assign(q.st, { x, y, h, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, tx: x, ty: y, stag: 0, down: 0, tilt: 0, safe: 0, tk: 0, lull: 0 }); }, [i, x, y, h]);
const friends = () => p.evaluate(() => window.__game.friends());
await p.evaluate(() => window.__game.npcCalm(true));
const sheets = {};

// 1. Je câline un promeneur : il est engourdi 5 s (cœurs), puis il me suit quand je marche, des cœurs au-dessus de la tête
const X = 34, Y = 6, I = 3;                                                        // demi-place piétonne est, on marche vers +y
await p.evaluate(([X, Y]) => window.__game.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: Math.PI / 2 }, Math.PI / 2), [X, Y]);
await put(I, X, Y + 1.5, -Math.PI / 2);
await p.evaluate(i => { const g = window.__game; g.minds[i].calm = false; g.step(1); g.hug(); }, I);
let f0 = await ped(I);
check('le promeneur câliné devient mon ami pour 2 min', f0.fr > 119 && f0.fl === -2, JSON.stringify(f0));
const walk = (on, speed = 1.5) => p.evaluate(([on, s]) => { window.__game.foot.speed = s; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: 'KeyW', key: 'w' })); }, [on, speed]);
const suit = [];
suit.push(...await frames('suit', [0, 2500]));
await sleep(3500);                                                                 // fin de la léthargie ; il rend peut-être le câlin
await walk(true);
suit.push(...await frames('suitb', [1500, 4000, 6500, 9000]));
await walk(false);
const m1 = await me(), p1 = await ped(I), dist1 = Math.hypot(m1.x - p1.x, m1.y - p1.y);
check('il me suit à bonne distance (1 à 4 m), derrière moi', dist1 > 1 && dist1 < 4 && p1.y < m1.y, JSON.stringify({ m1, p1, dist1 }));
// En courant (6,2 m/s), il ne traverse personne : distance minimale à tout autre corps affiché (promeneurs), mesurée toutes les 0,1 s
await walk(true, 6.2);
let minSep = 1e9;
for (let k = 0; k < 40; k++) { await sleep(100, true); minSep = Math.min(minSep, await p.evaluate(i => { const g = window.__game, f = g.peds[i].st; let d = 1e9; for (let j = 0; j < g.crowd(); j++) if (j !== i) d = Math.min(d, Math.hypot(g.peds[j].st.x - f.x, g.peds[j].st.y - f.y)); return d; }, I)); }
await walk(false); await sleep(1500);
check('en courant derrière moi, il ne traverse personne (≥ 0,45 m de tout promeneur)', minSep >= 0.45, minSep.toFixed(2));
const m2 = await me(), p2 = await ped(I), dist2 = Math.hypot(m2.x - p2.x, m2.y - p2.y);
check('je cours 4 s : il me rattrape', dist2 < 4.5, JSON.stringify({ m2, p2, dist2 }));
suit.push(...await frames('suitc', [0]));
sheets.suit = suit;

// 2. Un autre promeneur me frappe : mon ami fonce sur lui et le frappe (ou le plaque), mêmes gestes et délais que tout le monde
const A = 16;
const mm = await me();
await put(A, mm.x + 1.2, mm.y + 1.8, -2.2);
await p.evaluate(([a]) => window.__game.npcAct(a, window.__game.A_PUNCH, -2), [A]);
await p.evaluate(() => { const g = window.__game; window.__side = () => { const w = g.walker, q = g.peds[16].st, cx = (w.x + q.x) / 2, cy = (w.y + q.y) / 2; g.shot(cx + 8, 1.9, -cy, cx, 1.5, -cy, 40); }; });
let defendAt = -1, hitAt = -1, gestAt = -1, moveAt = -1, defAct = 0, prevQ = null;
const shots = [];
await p.evaluate(i => { window.__game.pedAct[i] = -1; }, I);
for (let t = 50; t <= 3200; t += 50) {
  await sleep(50, t % 200 !== 0);
  const q = await ped(I), st = await p.evaluate(i => ({ me: window.__game.meBody.stag > 0 || window.__game.meBody.down > 0, act: window.__game.pedAct[i], duo: window.__game.peds[i].duo }), I);
  if (hitAt < 0 && st.me) hitAt = t;
  if (defendAt < 0 && q.to === A && q.act >= 1 && q.act !== 3) { defendAt = t; defAct = q.act; }
  if (gestAt < 0 && (st.act >= 0 || st.duo > 0)) gestAt = t;   // début de n'importe quel geste : coup, pied, ou prise au sol (duo, pedAct remis à -1)
  if (moveAt < 0 && hitAt > 0 && prevQ && Math.hypot(q.x - prevQ.x, q.y - prevQ.y) > 0.03) moveAt = t;   // se met en mouvement (> 0,6 m/s ; il accélère ensuite jusqu’à la course)
  prevQ = q;
  if ([400, 800, 1000, 1200, 1400, 1600, 1800, 2200, 2800].includes(t)) { await p.evaluate(() => window.__side()); const f = `../qa/a-def-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); shots.push([f, t]); }
}
console.log('défense : coup reçu à', hitAt, 'ms, ami décidé à', defendAt, 'ms, il part à', moveAt, 'ms, son geste à', gestAt, 'ms ; geste', defAct === 2 ? 'plaquage (l\'ami accompagne l\'agresseur au sol : deux corps à terre, voulu)' : defAct === 4 ? 'coup de pied' : 'coup de poing');
sheets.defend = shots;
const pa = await ped(A), m3 = await me();
check('le promeneur m\'a frappé', m3.stag > 0 || Math.hypot(m3.x - mm.x, m3.y - mm.y) > 0.4 || await p.evaluate(() => window.__game.meBody.pc.n > 0), JSON.stringify(m3));
check('mon ami réagit et fonce sur l\'agresseur', defendAt >= 0, String(defendAt));
check('il réagit en 0,25 à 0,45 s (il se met en mouvement), puis frappe ou plaque en moins de 1 s', hitAt > 0 && moveAt - hitAt >= 250 && moveAt - hitAt <= 450 && gestAt >= hitAt && gestAt - hitAt <= 1000, JSON.stringify({ hitAt, moveAt, gestAt }));
check('l\'agresseur est touché (titube, recule, tombe ou est mis au sol)', pa.stag > 0 || pa.down > 0 || pa.duo > 0 || pa.tilt > 0.3 || await p.evaluate(a => window.__game.peds[a].pc.n > 0 || window.__game.peds[a].tk > 0, A), JSON.stringify(pa));

// 2b. Je frappe un promeneur, il me rend le coup : je ne suis pas une victime, mon ami ne s'en mêle pas (revue T22)
await sleep(4000);
{ const B2 = 20, w = await me();
  await p.evaluate(([x, y]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h: 0 }, 0), [w.x, w.y]);
  await put(B2, w.x + 1.0, w.y, Math.PI);
  await p.evaluate(() => { const g = window.__game; g.step(1); g.punch(); }); await sleep(600);
  const hitB2 = await p.evaluate(b => window.__game.peds[b].pc.n > 0 || window.__game.peds[b].stag > 0, B2);
  await sleep(1200);
  await p.evaluate(([b]) => window.__game.npcAct(b, window.__game.A_PUNCH, -2), [B2]);
  let joined = false; for (let k = 0; k < 20; k++) { await sleep(100, true); const q = await ped(I); if (q.to === B2 && q.act >= 1 && q.act !== 3 && q.mode !== 0) joined = true; }
  const fr2 = await ped(I);
  check('je frappe le premier, il me rend le coup : mon ami ne s\'en mêle pas', hitB2 && !joined && fr2.fr > 0, JSON.stringify({ hitB2, joined, fr2 })); }

// 3. Trois amis au plus : un quatrième câlin remplace le plus ancien
await sleep(4000);
for (const j of [6, 7, 12]) {                                                      // promeneurs seuls (hors groupe : avec 9 et 11, du même groupe, le câlin visait 9 déjà ami au lieu de 11) ; pas 8, le vendeur de crêpes (T26)
  const w = await me(); await put(j, w.x + 1.2, w.y, Math.PI);
  await p.evaluate(j => { const g = window.__game; g.minds[j].calm = false; g.hugged.clear(); }, j);
  await p.evaluate(() => { const g = window.__game; g.step(1); }); await sleep(8200, true);   // délai du câlin (8 s)
  // T33b : un ami câliné reste à 0,8 m après le geste (0,45 m pendant). Pour que le candidat soit le plus proche sans dépendre de quelques millimètres,
  // les amis déjà faits sont posés à 1,9 m (dans la portée du câlin, donc encore candidats) et le candidat est contrôlé avant de câliner.
  { const w = await me(); for (const f of await friends()) if (f.j !== j) await put(f.j, w.x - 1.9, w.y, 0); await put(j, w.x + 0.3, w.y, Math.PI); }
  const nearOk = await p.evaluate(j => { const g = window.__game; g.step(1); const n = g.nearPlayer(); g.hug(); return n === -1000 - j; }, j);
  check(`candidat ${j} : le plus proche, sans ambiguïté, avant le câlin`, nearOk);
}
const fl = await friends();
check('trois amis au plus', fl.length === 3 && !fl.some(f => f.j === I), JSON.stringify(fl));

// 4. Je prends une voiture : ils m'attendent sur place, puis abandonnent au bout de 20 s
const w4 = await me();
await p.evaluate(([x, y]) => { const g = window.__game; g.setCar(0, { x: x + 2.6, y, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.step(1); g.enter(); }, [w4.x, w4.y]);
await sleep(300, true);
const inCar = await p.evaluate(() => window.__game.mode());
const before = await ped(12);
await sleep(12000, true);
const mid = await ped(12), f12 = await friends();
check('en voiture : mes amis m\'attendent sur place', inCar === 'car' && f12.length === 3 && Math.hypot(mid.x - before.x, mid.y - before.y) < 1.5, JSON.stringify({ inCar, before, mid, n: f12.length }));
await sleep(9000, true);
check('au bout de 20 s, ils abandonnent', (await friends()).length === 0, JSON.stringify(await friends()));
await p.evaluate(() => { const g = window.__game; g.exit(); });

// 5. Au bout de 2 minutes, l'ami retourne à sa vie
await sleep(500, true);
const w5 = await me(); await put(I, w5.x + 1.2, w5.y, Math.PI);
await p.evaluate(() => { const g = window.__game; g.hugged.clear(); g.step(1); g.hug(); });
check('un nouvel ami', (await friends()).length === 1, JSON.stringify(await friends()));
await sleep(119000, true);
check('encore ami à 1 min 59', (await friends()).length === 1);
await sleep(1500, true);
check('plus ami après 2 min', (await friends()).length === 0);

const dc = await p.evaluate(() => window.__game.render().calls); console.log('draw calls :', dc); check('draw calls ≤ 140', dc <= 140, String(dc));
for (const [nm, fs_] of Object.entries(sheets)) {
  const imgs = fs_.map(([f]) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const W = 420, q = await b.newPage({ viewport: { width: W * imgs.length, height: 460 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:${W}px;height:460px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:${-(844 - W / 2)}px;top:-90px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${i}</b></div>`).join('')}</body>`);
  await q.screenshot({ path: `../qa/a-seq-${nm}.jpg`, type: 'jpeg', quality: 82 }); await q.close();
  for (const [f] of fs_) fs.unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
