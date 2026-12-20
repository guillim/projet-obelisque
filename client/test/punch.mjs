import { chromium } from 'playwright';
// Coup de poing en jeu (T13), hors ligne : trois coups sur un promeneur tenu immobile par le test (titube, titube, tombe puis se relève).
// Séquences d'images capturées avec la caméra du jeu : qa/c-promeneur-*.jpg, assemblées en planches qa/c-seq-*.jpg.
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));   // réactions des personnages (T19) testées à part dans npc.mjs : ici, la mécanique seule
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
// Horloge de test : le jeu avance par pas de 1/60 s sur une horloge fixée (reproductible, indépendante de la lenteur du rendu logiciel)
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, n, every) => { const out = []; for (let i = 0; i < n; i++) { const f = `../qa/c-${name}-${i}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push(f); await sleep(every); } return out; };
// Face au promeneur 0, tenu immobile, à 1,1 m, caméra de côté (trois quarts)
const d0 = await p.evaluate(() => { const g = window.__game; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 0.9); g.holdPed(0, -68.9, 40, Math.PI); return { x: -68.9, y: 40 }; });
await sleep(200);
const sheets = {};
for (let k = 0; k < 3; k++) {
  await p.evaluate(() => window.__game.punch());
  sheets['promeneur-' + (k + 1)] = await frames(`promeneur-${k + 1}`, k < 2 ? 6 : 10, k < 2 ? 110 : 160);
  const s = await p.evaluate(() => { const g = window.__game, d = g.peds[0]; return { x: d.st.x, y: d.st.y, stag: d.stag, down: d.down, tilt: d.tilt }; });
  if (k < 2) check(`coup ${k + 1} : le promeneur titube et recule`, s.down === 0 && s.x - d0.x > 0.3 * (k + 1), JSON.stringify(s));
  else check('coup 3 : le promeneur tombe', s.down > 0 && s.tilt > 1.4, JSON.stringify(s));
  // Je le rejoins pour le coup suivant
  await p.evaluate(() => { const g = window.__game, d = g.peds[0].st; g.setWalker({ x: d.x - 1.1, y: d.y, vx: 0, vy: 0, h: 0 }, 0.9); }); await sleep(k < 2 ? 120 : 0);
}
check('le délai empêche un coup immédiat', await p.evaluate(() => { const g = window.__game; g.punch(); g.step(1); return !g.punchReady(); }));
await sleep(3800);
const up = await p.evaluate(() => { const d = window.__game.peds[0]; return { down: d.down, tilt: d.tilt }; });
check('le promeneur se relève', up.down === 0 && up.tilt < 0.2, JSON.stringify(up));
// T44 : coups variés, caméra de jeu. Le joueur frappe huit fois le promeneur tenu, toutes les 0,9 s (en série) puis toutes les 2 s (hors série) ;
// sa série est remise à zéro avant chaque coup pour qu'il ne tombe pas. Attendu : jamais deux fois le même geste de suite, au moins 4 gestes
// différents, la réaction assortie au geste, et le même effet (il titube) à chaque fois. Puis un promeneur frappe le joueur : mêmes variantes.
const REACT = { 0: 2, 1: 16, 10: 15, 11: 17, 12: 18 };   // geste (ACT_*) → réaction de la cible (people.ts)
const vary = async (n, gapMs, shots) => { const out = [];
  for (let k = 0; k < n; k++) {
    await p.evaluate(() => { const g = window.__game; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 0.9); g.holdPed(0, -68.9, 40, Math.PI); g.peds[0].pc.n = 0; g.punch(); });
    await sleep(260); if (shots) shots.push(await (async () => { const f = `../qa/c-var-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); return f; })());
    out.push(await p.evaluate(() => { const g = window.__game, d = g.peds[0]; return { a: g.myAct(), r: g.pedAct[0], stag: d.stag > 0, down: d.down }; }));
    await sleep(gapMs - 260);
  }
  return out; };
const vs = [], shotsV = []; vs.push(...await vary(4, 900, shotsV), ...await vary(4, 2000, shotsV));
const acts = vs.map(v => v.a), distinct = new Set(acts).size, twice = acts.some((a, i) => i > 0 && a === acts[i - 1]);
check('coups variés : jamais deux fois le même geste de suite, au moins 4 gestes différents sur 8', !twice && distinct >= 4, JSON.stringify(acts));
check('coups variés : réaction assortie au geste, même effet (titube, debout) à chaque coup', vs.every(v => REACT[v.a] === v.r && v.stag && v.down === 0), JSON.stringify(vs));
sheets['t44-variees'] = shotsV;
const pv = []; for (let k = 0; k < 5; k++) {
  pv.push(await p.evaluate(() => { const g = window.__game; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 0.9); g.holdPed(1, -68.9, 40, Math.PI); g.meBody.pc.n = 0; g.meBody.safe = 0; return g.pedDo(1, 'punch'); }));
  await sleep(260); pv.push(await p.evaluate(() => [window.__game.pedAct[1], window.__game.myAct()])); await sleep(1700);
}
const pa = pv.filter((_, i) => i % 2).map(v => v[0]);
check('un promeneur qui frappe le joueur varie aussi ses coups, réaction assortie chez le joueur', pv.filter((_, i) => !(i % 2)).every(Boolean) && new Set(pa).size >= 3 && !pa.some((a, i) => i > 0 && a === pa[i - 1]) && pv.filter((_, i) => i % 2).every(v => REACT[v[0]] === v[1]), JSON.stringify(pv));
// Planches : les images d'une séquence côte à côte, recadrées sur le centre
for (const [nm, fs] of Object.entries(sheets)) {
  const imgs = await Promise.all(fs.map(async f => 'data:image/jpeg;base64,' + (await import('node:fs')).readFileSync(f).toString('base64')));
  const q = await b.newPage({ viewport: { width: 360 * imgs.length, height: 420 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:360px;height:420px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:-662px;top:-230px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${i}</b></div>`).join('')}</body>`);
  await q.screenshot({ path: nm.startsWith('t44') ? `../qa/t44/c-seq-${nm}.jpg` : `../qa/c-seq-${nm}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 }); await q.close();
  for (const f of fs) (await import('node:fs')).unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
