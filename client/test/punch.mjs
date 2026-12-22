import { chromium } from 'playwright';
// Coup de poing en jeu (T13), hors ligne : trois coups sur un promeneur tenu immobile par le test (titube, titube, tombe puis se relève).
// Images seulement depuis T62a : les règles (recul, chute, délai, relevé, variantes) sont vérifiées dans test/actions.test.ts.
// Séquences d'images capturées avec la caméra du jeu : qa/c-promeneur-*.jpg, assemblées en planches qa/c-seq-*.jpg.
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));   // réactions des personnages (T19) testées à part dans npc.mjs : ici, la mécanique seule
let fail = 0;
// Horloge de test : le jeu avance par pas de 1/60 s sur une horloge fixée (reproductible, indépendante de la lenteur du rendu logiciel)
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, n, every) => { const out = []; for (let i = 0; i < n; i++) { const f = `../qa/c-${name}-${i}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push(f); await sleep(every); } return out; };
// Face au promeneur 0, tenu immobile, à 1,1 m, caméra de côté (trois quarts)
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 0.9); g.holdPed(0, -68.9, 40, Math.PI); });
await sleep(200);
const sheets = {};
for (let k = 0; k < 3; k++) {
  await p.evaluate(() => window.__game.punch());
  sheets['promeneur-' + (k + 1)] = await frames(`promeneur-${k + 1}`, k < 2 ? 6 : 10, k < 2 ? 110 : 160);
  // Je le rejoins pour le coup suivant
  await p.evaluate(() => { const g = window.__game, d = g.peds[0].st; g.setWalker({ x: d.x - 1.1, y: d.y, vx: 0, vy: 0, h: 0 }, 0.9); }); await sleep(k < 2 ? 120 : 0);
}
await sleep(3800);
// T44 : coups variés, caméra de jeu. Le joueur frappe huit fois le promeneur tenu, toutes les 0,9 s (en série) puis toutes les 2 s (hors série) ;
// sa série est remise à zéro avant chaque coup pour qu'il ne tombe pas. Planche seulement : les règles (gestes variés, réaction assortie,
// promeneur qui frappe le joueur) sont vérifiées dans test/actions.test.ts (T62a).
const vary = async (n, gapMs, shots) => {
  for (let k = 0; k < n; k++) {
    await p.evaluate(() => { const g = window.__game; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 0.9); g.holdPed(0, -68.9, 40, Math.PI); g.peds[0].pc.n = 0; g.punch(); });
    await sleep(260); if (shots) shots.push(await (async () => { const f = `../qa/c-var-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); return f; })());
    await sleep(gapMs - 260);
  } };
const shotsV = []; await vary(4, 900, shotsV); await vary(4, 2000, shotsV);
sheets['t44-variees'] = shotsV;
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
