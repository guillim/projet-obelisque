import { chromium } from 'playwright';
import fs from 'node:fs';
// Plaquage au sol à deux (T28, venu de main ; règles T14 : délai 5 s, relevé 1 s, immunité 1 s), hors ligne : sur le Mannequin sans puis avec
// étranglement, sur un promeneur, et le Mannequin qui met le joueur au sol (mêmes règles pour tous). Séquences d'images avec la caméra du jeu :
// qa/t-seq-mannequin.jpg, qa/t-seq-etranglement.jpg, qa/t-seq-promeneur.jpg, qa/t-seq-joueur-plaque.jpg ; boutons : qa/t-ui-plaquer.jpg, qa/t-ui-etrangler.jpg.
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));   // réactions des personnages (T19) testées à part dans npc.mjs : ici, la mécanique seule
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (i % 6 === 5) g.render(); g.step(1); } g.render(); }; });   // rendu toutes les 0,1 s (le rendu logiciel est lent ; l'animation garde son horloge)
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, times) => { const out = []; let t = 0; for (const at of times) { await sleep(at - t); t = at; const f = `../qa/t-${name}-${out.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push([f, at]); } return out; };
const dum = () => p.evaluate(() => { const g = window.__game, d = g.dummyBody; return { x: d.st.x, y: d.st.y, h: d.st.h, down: d.down, tilt: d.tilt, tk: d.tk, safe: d.safe, stag: d.stag, duo: d.duo }; });
const duo = () => p.evaluate(() => window.__game.duo());
const label = () => p.evaluate(() => document.getElementById('take').lastChild.textContent);
// Le mannequin de côté par rapport à moi, à 1,2 m ; il regarde ailleurs (il se retourne pendant l'amenée)
const d0 = await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x - 1.2, y: d.y + 0.15, vx: 0, vy: 0, h: 0 }, 1.0); d.h = 2.2; return { x: d.x, y: d.y }; });
await sleep(150);
check('bouton PLAQUER visible avec le mannequin à portée', await p.evaluate(() => window.__game.canTake()) && await label() === 'PLAQUER');
await p.screenshot({ path: '../qa/t-ui-plaquer.jpg', type: 'jpeg', quality: 80 });
await p.evaluate(() => window.__game.takedown());
const st0 = await p.evaluate(() => ({ me: window.__game.meBody.duo, him: window.__game.dummyBody.duo, busy: window.__game.busy() }));
check('la prise commence : moi auteur, le mannequin tenu, plus de contrôle', st0.me === 1 && st0.him === 2 && st0.busy, JSON.stringify(st0));
const sheets = {};
sheets.mannequin = await frames('mannequin', [0, 150, 350, 600, 900, 1300, 2000, 3000, 3700, 4300, 5000, 5600]);
const s1 = await dum();
check('sans étranglement : le mannequin a été lâché et se relève', s1.duo === 0 && s1.down === 0, JSON.stringify(s1));
check('sans étranglement : l\'auteur est debout et reprend la main', await p.evaluate(() => window.__game.meBody.duo === 0 && !window.__game.busy() && window.__game.duo() === null));
check('relevé, le mannequin est immunisé une seconde', s1.safe > 0 && s1.safe <= 2.01, JSON.stringify(s1));
check('pendant l\'immunité, le bouton PLAQUER reste caché', await p.evaluate(() => { const g = window.__game; g.setWalker({ x: g.dummyBody.st.x - 1.1, y: g.dummyBody.st.y, vx: 0, vy: 0, h: 0 }); g.step(1); g.render(); return !g.canTake(); }));
// Avec étranglement : seconde pression pendant l'attente au sol ; trois frappes au sol, lâché plus tard
await sleep(6000);
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; d.h = 2.4; g.setWalker({ x: d.x - 1.15, y: d.y, vx: 0, vy: 0, h: 0 }, 1.0); }); await sleep(100);
const p0 = await dum();
await p.evaluate(() => window.__game.takedown());
check('pas de second plaquage immédiat (délai)', await p.evaluate(() => !window.__game.takeReady()));
await sleep(1000);
const sAt = await dum(), lab = await label(), cm = await p.evaluate(() => window.__game.chokeMine());
await p.screenshot({ path: '../qa/t-ui-etrangler.jpg', type: 'jpeg', quality: 80 });
check('au sol, le bouton devient ÉTRANGLER', cm && lab === 'ÉTRANGLER', lab);
check('le mannequin a glissé là où il s\'allonge (0,79 m dans l\'axe)', Math.abs(Math.hypot(sAt.x - p0.x, sAt.y - p0.y) - 0.79) < 0.12, JSON.stringify({ p0, sAt }));
check('caméra rapprochée pendant la prise', await p.evaluate(() => window.__game.duoCam() > 0.3));
await p.evaluate(() => window.__game.takedown());
sheets.etranglement = await frames('etranglement', [0, 500, 1200, 2000, 2800, 3400, 3900, 4600, 5400]);
const dc1 = await duo(), s4 = await dum();
check('étranglement : trois frappes au sol, puis lâché', (dc1 === null || dc1.taps === 3) && s4.duo === 0, JSON.stringify({ dc1, s4 }));
await sleep(2500);
check('fin de prise : l\'auteur reprend la main', await p.evaluate(() => window.__game.duo() === null && window.__game.meBody.duo === 0 && !window.__game.busy()));
// Promeneur placé devant moi
await p.evaluate(() => { const g = window.__game, pd = g.peds[0]; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 1.0); pd.st.x = -68.85; pd.st.y = 40.2; pd.st.vx = pd.st.vy = 0; pd.wait = 5; pd.st.h = Math.PI / 2; pd.safe = 0; pd.tk = 0; });
await sleep(5200);
await p.evaluate(() => { const g = window.__game, pd = g.peds[0]; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 1.0); pd.st.x = -68.85; pd.st.y = 40.2; pd.st.vx = pd.st.vy = 0; pd.wait = 5; pd.st.h = Math.PI / 2; });
await sleep(50); await p.evaluate(() => window.__game.takedown());
sheets.promeneur = await frames('promeneur', [0, 300, 700, 1200, 2400, 3900, 4600]);
const pa = await p.evaluate(() => { const pd = window.__game.peds[0]; return { duo: pd.duo, down: pd.down, tilt: pd.tilt, safe: pd.safe }; });
check('le promeneur a été mis au sol et relâché', pa.duo === 0 && pa.tilt < 1.6, JSON.stringify(pa));
// Pas la place : le vendeur, dans son camion à crêpes (T26), n'est pas mis au sol (refus bref) ; les autres gestes restent possibles
await sleep(3000);
const noRoom = await p.evaluate(() => { const g = window.__game, v = g.peds[8];
  g.setWalker({ x: v.st.x - 1.0, y: v.st.y, vx: 0, vy: 0, h: 0 }, 0); const ft = g.findTake(); g.takedown(); return { ft: ft && ft.ped, me: g.meBody.duo, him: v.duo }; });
check('pas la place d\'aller au sol (vendeur dans son camion) : refusé', noRoom.me === 0 && noRoom.him === 0, JSON.stringify(noRoom));
// Règle du propriétaire : le joueur reçoit exactement les mêmes gestes. Le mannequin le frappe, puis le met au sol (mêmes fonctions que pour les autres).
await sleep(9000);
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x + 1.0, y: d.y, vx: 0, vy: 0, h: Math.PI }, 2.3); }); await sleep(100);
check('le mannequin frappe le joueur : il titube et recule', await p.evaluate(() => window.__game.dummyPunch()) && await sleep(400).then(() => p.evaluate(() => { const g = window.__game; return g.meBody.stag > 0 || g.walker.x - g.dummyBody.st.x > 1.4; })));
await sleep(5200);
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x + 1.0, y: d.y, vx: 0, vy: 0, h: Math.PI }, 2.3); }); await sleep(100);
check('le mannequin met le joueur au sol', await p.evaluate(() => window.__game.dummyTakedown()) && await p.evaluate(() => window.__game.meBody.duo === 2 && window.__game.dummyBody.duo === 1));
sheets['joueur-plaque'] = await frames('joueur', [0, 300, 700, 1200, 2000, 3000, 3800, 4500, 5300, 6500]);
const me1 = await p.evaluate(() => { const b = window.__game.meBody; return { duo: b.duo, down: b.down, tilt: b.tilt, tk: b.tk, safe: b.safe }; });
check('le joueur s\'est relevé et il est immunisé, comme un promeneur', me1.duo === 0 && me1.down === 0 && me1.tk === 0 && me1.tilt < 0.3, JSON.stringify(me1));
const dc = await p.evaluate(() => window.__game.render().calls); console.log('draw calls :', dc);
// Planches : les images d'une séquence côte à côte, recadrées sur le centre, avec l'instant (ms après l'appui)
for (const [nm, fs_] of Object.entries(sheets)) {
  const imgs = fs_.map(([f]) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const q = await b.newPage({ viewport: { width: 300 * imgs.length, height: 400 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:300px;height:400px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:-692px;top:-220px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${fs_[i][1]} ms</b></div>`).join('')}</body>`);
  await q.screenshot({ path: `../qa/t-seq-${nm}.jpg`, type: 'jpeg', quality: 82 }); await q.close();
  for (const [f] of fs_) fs.unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
