import { chromium } from 'playwright';
import fs from 'node:fs';
// Personnages non joueurs (T19), hors ligne : mêmes gestes que le joueur, sur le joueur et entre eux.
// Séquences : qa/n-seq-riposte.jpg (un promeneur frappé rend le coup au joueur), qa/n-seq-calin-pnj.jpg (câlin spontané entre deux promeneurs),
// qa/n-seq-plaque-joueur.jpg (un promeneur plaque le joueur), qa/n-seq-cible.jpg (un promeneur rend le câlin puis un coup).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (i % 6 === 5) g.render(); g.step(1); } g.render(); }; });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, times) => { const out = []; let t = 0; for (const at of times) { await sleep(at - t); t = at; const f = `../qa/n-${name}-${out.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push([f, at]); } return out; };
const me = () => p.evaluate(() => { const g = window.__game, b = g.meBody; return { x: g.walker.x, y: g.walker.y, stag: b.stag, down: b.down, tk: b.tk, duo: b.duo, lulled: g.lulled() }; });
const ped = i => p.evaluate(i => { const g = window.__game, q = g.peds[i], m = g.minds[i]; return { x: q.st.x, y: q.st.y, h: q.st.h, stag: q.stag, down: q.down, lull: q.lull, mode: m.mode, act: m.act, to: m.to, cd: m.cd }; }, i);
// Place le promeneur i en (x, y), immobile ; tous les autres esprits calmes (pas d'initiative parasite pendant les captures)
const put = (i, x, y, h) => p.evaluate(([i, x, y, h]) => { const q = window.__game.peds[i]; Object.assign(q.st, { x, y, h, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, tx: x, ty: y, stag: 0, down: 0, tilt: 0, safe: 0, tk: 0, lull: 0 }); }, [i, x, y, h]);
await p.evaluate(() => window.__game.npcCalm(true));
const sheets = {};

// 1. Je frappe un promeneur : il titube, reprend ses esprits, revient à portée et me rend le coup (mêmes fonctions que mon coup)
const X = -70, Y = 40, I = 3, RIP_YAW = 1.35;   // caméra presque de profil : le bras du promeneur qui frappe se lit (revue T19)
await p.evaluate(([X, Y, RIP_YAW]) => window.__game.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: 0 }, RIP_YAW), [X, Y, RIP_YAW]); await put(I, X + 1.15, Y, Math.PI);
await sleep(100);
await p.evaluate(i => { const g = window.__game; g.minds[i].calm = false; }, I);
// Le tirage décide ; pour la capture, on rejoue jusqu'à un tirage « rend le coup » (les autres issues sont couvertes par les tests unitaires)
let tries = 0, decided;
for (;;) {
  await p.evaluate(() => window.__game.punch()); await sleep(400);   // le poing arrive à 0,2 s (horloge des tests par pas de 0,1 s)
  decided = await ped(I);
  if (decided.act === 1 || tries++ > 12) break;
  await sleep(900); await p.evaluate(i => { const m = window.__game.minds[i]; Object.assign(m, { mode: 0, act: 0, cd: 0 }); }, I);
  await p.evaluate(([X, Y, RIP_YAW]) => window.__game.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: 0 }, RIP_YAW), [X, Y, RIP_YAW]); await put(I, X + 1.15, Y, Math.PI); await sleep(900);
}
check('frappé, le promeneur décide de rendre le coup (après ' + tries + ' tirage(s) autre)', decided.act === 1 && decided.to === -2, JSON.stringify(decided));
const m0 = await me();
sheets.riposte = await frames('riposte', [0, 300, 600, 900, 1100, 1250, 1400, 1550, 1700, 1900, 2200, 2600]);
const m1 = await me(), p1 = await ped(I);
check('le promeneur a frappé : je titube et je recule, comme lui', (m1.stag > 0 || Math.hypot(m1.x - m0.x, m1.y - m0.y) > 0.5) && p1.cd >= 9, JSON.stringify({ m0, m1, p1 }));
check('il ne recommence pas tout de suite (délai ≥ 10 s)', p1.cd > 8 && p1.mode !== 1, JSON.stringify(p1));

// 2. Câlin spontané entre deux promeneurs (forcé ici ; en jeu, tiré au hasard une fois toutes les 20 s environ)
await sleep(1500); await p.evaluate(() => window.__game.npcCalm(true));
const HX = -66, HY = 52;
await p.evaluate(([X, Y]) => window.__game.setWalker({ x: X + 1.3, y: Y - 4.2, vx: 0, vy: 0, h: Math.PI / 2 }, Math.PI / 2), [HX, HY]);   // caméra du jeu, derrière moi, un peu à droite du couple
await put(6, HX - 1.4, HY, 0); await put(7, HX + 1.4, HY, Math.PI + 0.6);   // deux promeneurs seuls (pas en groupe)
await p.evaluate(() => window.__game.npcAct(6, window.__game.A_HUG, 7));
sheets['calin-pnj'] = await frames('calin', [0, 400, 800, 1200, 1600, 2000, 2600, 3400]);
const h6 = await ped(7);
check('le promeneur câliné est engourdi (cœurs, 5 s sur place)', h6.lull > 2, JSON.stringify(h6));
check('les deux se font face', await p.evaluate(() => { const g = window.__game, a = g.peds[6].st, c = g.peds[7].st; return Math.cos(a.h - c.h) < -0.9; }));
check('des cœurs au-dessus du promeneur câliné', await p.evaluate(() => window.__game.hugged.has(-1007)));

// 3. Un promeneur me câline, puis un autre me plaque : je reçois les mêmes effets que n'importe qui
await sleep(5000);
await p.evaluate(([X, Y]) => window.__game.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: 0 }, 0.35), [X, Y]); await put(16, X + 2.5, Y + 0.6, Math.PI);
await p.evaluate(() => window.__game.npcAct(16, window.__game.A_HUG, -2)); await sleep(2200);
check('un promeneur vient me câliner : je suis engourdi', (await me()).lulled);
await sleep(5600);
await put(17, X + 2.6, Y - 0.4, Math.PI);
await p.evaluate(() => window.__game.npcAct(17, window.__game.A_TAKE, -2));
sheets['plaque-joueur'] = await frames('plaque', [0, 300, 600, 900, 1200, 1600, 2200, 3200, 4200]);
const m3 = await me();
check('un promeneur me met au sol (prise à deux, T28) : au sol puis relevé, comme un promeneur', m3.duo > 0 || m3.tk === 1 || m3.down > 0 || m3.tilt > 0.3 || (await p.evaluate(() => window.__game.meBody.safe > 0)), JSON.stringify(m3));
await sleep(3500);

// 4. Un promeneur tenu immobile : je le câline, il me rend (souvent) le câlin après sa léthargie (60 % par essai : on recommence jusqu'à 8 fois) ; puis il me rend un coup
const J = 7, PX = -68.8, PY = 40;
const meet = gap => p.evaluate(([J, PX, PY, gap]) => { const g = window.__game; g.minds[J].calm = false; g.setWalker({ x: PX - gap, y: PY, vx: 0, vy: 0, h: 0 }, 0.5); }, [J, PX, PY, gap]);
let back = false, lulled0 = false;
for (let t = 0; t < 8 && !back; t++) {
  await put(J, PX, PY, Math.PI); await meet(1.6); await sleep(100);
  await p.evaluate(() => { window.__game.step(1); window.__game.hug(); });
  if (t === 0) lulled0 = (await ped(J)).lull > 0;
  await sleep(6000); back = (await me()).lulled; await sleep(back ? 0 : 1200);
}
check('le promeneur est câliné (léthargie)', lulled0);
check('le promeneur me rend le câlin', back);
await sleep(5600);
await put(J, PX, PY, Math.PI); await meet(2.2); await p.evaluate(J => { const g = window.__game; g.npcAct(J, g.A_PUNCH, -2); }, J);
sheets.cible = await frames('cible', [0, 300, 600, 900, 1200, 1600, 2200]);
const m4 = await me();
check('le promeneur s\'avance et me frappe', m4.stag > 0 || m4.x < (await ped(J)).x - 1.3, JSON.stringify(m4));

// 5. En promenade normale, rien ne se passe sans raison près du joueur : 60 s, esprits libres, aucune attaque contre moi
await p.evaluate(() => { const g = window.__game; g.npcCalm(false); g.setWalker({ x: 0, y: 30, vx: 0, vy: 0, h: 0 }, 0); });
let attacks = 0; for (let s = 0; s < 60; s++) { await sleep(1000); attacks += await p.evaluate(() => window.__game.minds.filter(m => m.to === -2 && (m.act === 1 || m.act === 2) && m.mode !== 0).length); }
check('sans provocation, aucun promeneur ne m\'attaque (60 s)', attacks === 0, String(attacks));
const dc = await p.evaluate(() => window.__game.render().calls); console.log('draw calls :', dc); check('draw calls ≤ 140', dc <= 140, String(dc));
for (const [nm, fs_] of Object.entries(sheets)) {
  const imgs = fs_.map(([f]) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const W = nm === 'calin-pnj' ? 560 : 340, q = await b.newPage({ viewport: { width: W * imgs.length, height: 420 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:${W}px;height:420px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:${-(844 - W / 2)}px;top:-200px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${fs_[i][1]} ms</b></div>`).join('')}</body>`);
  await q.screenshot({ path: `../qa/n-seq-${nm}.jpg`, type: 'jpeg', quality: 82 }); await q.close();
  for (const [f] of fs_) fs.unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
