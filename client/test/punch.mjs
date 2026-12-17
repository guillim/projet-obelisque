import { chromium } from 'playwright';
// Coup de poing en jeu (T13), hors ligne : trois coups sur le Mannequin (titube, titube, tombe puis se relève), un coup sur un promeneur.
// Séquences d'images capturées avec la caméra du jeu : qa/c-mannequin-*.jpg et qa/c-promeneur-*.jpg, assemblées en planches qa/c-seq-*.jpg.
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
// Face au mannequin, à 1,1 m, caméra de côté (trois quarts)
const d0 = await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x - 1.1, y: d.y, vx: 0, vy: 0, h: 0 }, 0.9); g.dummyBody.st.h = Math.PI; return { x: d.x, y: d.y }; });
await sleep(200);
const sheets = {};
for (let k = 0; k < 3; k++) {
  await p.evaluate(() => window.__game.punch());
  sheets['mannequin-' + (k + 1)] = await frames(`mannequin-${k + 1}`, k < 2 ? 6 : 10, k < 2 ? 110 : 160);
  const s = await p.evaluate(() => { const g = window.__game, d = g.dummyBody; return { x: d.st.x, y: d.st.y, stag: d.stag, down: d.down, tilt: d.tilt }; });
  if (k < 2) check(`coup ${k + 1} : le mannequin titube et recule`, s.down === 0 && s.x - d0.x > 0.3 * (k + 1), JSON.stringify(s));
  else check('coup 3 : le mannequin tombe', s.down > 0 && s.tilt > 1.4, JSON.stringify(s));
  // Je le rejoins pour le coup suivant
  await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x - 1.1, y: d.y, vx: 0, vy: 0, h: 0 }, 0.9); }); await sleep(k < 2 ? 120 : 0);
}
check('le délai empêche un coup immédiat', await p.evaluate(() => { const g = window.__game; g.punch(); g.step(1); return !g.punchReady(); }));
await sleep(3800);
const up = await p.evaluate(() => { const d = window.__game.dummyBody; return { down: d.down, tilt: d.tilt }; });
check('le mannequin se relève', up.down === 0 && up.tilt < 0.2, JSON.stringify(up));
// Promeneur : on en place un devant moi
const pr = await p.evaluate(() => { const g = window.__game, pd = g.peds[0]; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 0.9); pd.st.x = -68.9; pd.st.y = 40; pd.st.vx = pd.st.vy = 0; pd.wait = 5; pd.st.h = Math.PI; return pd.st.x; });
await sleep(100); await p.evaluate(() => window.__game.punch());
sheets.promeneur = await frames('promeneur', 6, 110);
const pa = await p.evaluate(() => { const pd = window.__game.peds[0]; return { x: pd.st.x, stag: pd.stag }; });
check('le promeneur titube et recule', pa.x - pr > 0.5, JSON.stringify(pa));
// Planches : les images d'une séquence côte à côte, recadrées sur le centre
for (const [nm, fs] of Object.entries(sheets)) {
  const imgs = await Promise.all(fs.map(async f => 'data:image/jpeg;base64,' + (await import('node:fs')).readFileSync(f).toString('base64')));
  const q = await b.newPage({ viewport: { width: 360 * imgs.length, height: 420 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:360px;height:420px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:-662px;top:-230px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${i}</b></div>`).join('')}</body>`);
  await q.screenshot({ path: `../qa/c-seq-${nm}.jpg`, type: 'jpeg', quality: 82 }); await q.close();
  for (const f of fs) (await import('node:fs')).unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
