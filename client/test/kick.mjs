import { chromium } from 'playwright';
import fs from 'node:fs';
// Coup de pied en jeu (T20), hors ligne, caméra du jeu. Séquences assemblées en planches :
//  qa/k-seq-mannequin.jpg : je donne un coup de pied au Mannequin (il recule de ~1,8 m en titubant) ;
//  qa/k-seq-chute.jpg : un coup de poing puis un coup de pied pendant qu'il titube : il tombe, puis se relève ;
//  qa/k-seq-promeneur.jpg : un promeneur me rend un coup de pied (mêmes fonctions, mêmes effets sur moi).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, n, every) => { const out = []; for (let i = 0; i < n; i++) { const f = `../qa/k-${name}-${i}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push(f); await sleep(every); } return out; };
const dum = () => p.evaluate(() => { const d = window.__game.dummyBody; return { x: d.st.x, y: d.st.y, stag: d.stag, down: d.down, tilt: d.tilt }; });
const face = gap => p.evaluate(gap => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x - gap, y: d.y, vx: 0, vy: 0, h: 0 }, 0.9); d.h = Math.PI; }, gap);
const sheets = {};
// 1. Coup de pied sur le mannequin, depuis 1,5 m (à portée sans pas)
await face(1.5); await sleep(200);
const d0 = await dum();
await p.evaluate(() => window.__game.kick());
sheets.mannequin = await frames('mannequin', 9, 140);
const d1 = await dum();
check('coup de pied : le mannequin recule d\'environ 1,8 m sans tomber', d1.down === 0 && d1.x - d0.x > 1.4 && d1.x - d0.x < 2.2, JSON.stringify({ dx: d1.x - d0.x, ...d1 }));
check('délai : pas de second coup de pied immédiat', await p.evaluate(() => { const g = window.__game; g.kick(); g.step(1); return !g.kickReady(); }));
await sleep(1500);
// 2. Coup de poing puis coup de pied pendant qu'il titube : il tombe
await face(1.1); await sleep(200);
await p.evaluate(() => window.__game.punch()); await sleep(450);
const st = await dum(); check('il titube après le coup de poing', st.stag > 0, JSON.stringify(st));
await p.evaluate(() => window.__game.kick());
sheets.chute = await frames('chute', 10, 220);
const d2 = await dum(); check('coup de pied sur une cible qui titube : elle tombe', d2.down > 0 || d2.tilt > 0.5, JSON.stringify(d2));
await sleep(4000);
const d3 = await dum(); check('le mannequin se relève', d3.down === 0 && d3.tilt < 0.2, JSON.stringify(d3));
// 3. Un promeneur me donne un coup de pied (comme s'il ripostait) : je recule, comme lui
const X = -70, Y = 40, I = 3;
await p.evaluate(([X, Y, I]) => { const g = window.__game, q = g.peds[I]; g.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: 0 }, 0.35); Object.assign(q.st, { x: X + 2.2, y: Y, h: Math.PI, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, tx: X + 2.2, ty: Y }); }, [X, Y, I]);
await sleep(150);
await p.evaluate(([I]) => { const g = window.__game; g.minds[I].calm = false; g.npcAct(I, g.A_KICK, -2); }, [I]);
const m0 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
sheets.promeneur = await frames('promeneur', 10, 150);
await sleep(900);   // fin du titubement
const m1 = await p.evaluate(() => { const g = window.__game; return { x: g.walker.x, y: g.walker.y, stag: g.meBody.stag, down: g.meBody.down }; });
const pk = await p.evaluate(I => { const g = window.__game; return { act: g.pedAct[I], cd: g.minds[I].cd }; }, I);
check('le promeneur m\'a donné un coup de pied : je recule d\'environ 1,8 m', Math.hypot(m1.x - m0.x, m1.y - m0.y) > 1.2, JSON.stringify({ m0, m1, pk }));
check('il ne recommence pas tout de suite (délai ≥ 10 s)', pk.cd > 8, JSON.stringify(pk));
// Planches
for (const [nm, fsl] of Object.entries(sheets)) {
  const imgs = fsl.map(f => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const q = await b.newPage({ viewport: { width: 300 * imgs.length, height: 420 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:300px;height:420px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:-652px;top:-230px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${i}</b></div>`).join('')}</body>`);
  await q.screenshot({ path: `../qa/k-seq-${nm}.jpg`, type: 'jpeg', quality: 82 }); await q.close();
  for (const f of fsl) fs.unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
