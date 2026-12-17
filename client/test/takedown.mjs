import { chromium } from 'playwright';
import fs from 'node:fs';
// Plaquage en jeu (T14), hors ligne : sur le Mannequin (les deux se font face, saisie, 3 s au sol, relevé, immunité 6 s), puis sur un promeneur.
// Séquences d'images capturées avec la caméra du jeu : qa/t-seq-mannequin.jpg, qa/t-seq-promeneur.jpg ; boutons : qa/t-ui-plaquer.jpg.
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));   // réactions des personnages (T19) testées à part dans npc.mjs : ici, la mécanique seule
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (i % 6 === 5) g.render(); g.step(1); } g.render(); }; });   // rendu toutes les 0,1 s (le rendu logiciel est lent ; l'animation garde son horloge)
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, times) => { const out = []; let t = 0; for (const at of times) { await sleep(at - t); t = at; const f = `../qa/t-${name}-${out.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push([f, at]); } return out; };
const dum = () => p.evaluate(() => { const g = window.__game, d = g.dummyBody; return { x: d.st.x, y: d.st.y, h: d.st.h, down: d.down, tilt: d.tilt, tk: d.tk, safe: d.safe, stag: d.stag }; });
// Le mannequin de côté par rapport à moi, à 1,2 m ; je ne le regarde pas encore tout à fait (il regarde ailleurs)
const d0 = await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x - 1.2, y: d.y + 0.15, vx: 0, vy: 0, h: 0 }, 1.0); d.h = 2.2; return { x: d.x, y: d.y }; });
await sleep(150);
check('bouton PLAQUER visible avec le mannequin à portée', await p.evaluate(() => window.__game.canTake()));
await p.screenshot({ path: '../qa/t-ui-plaquer.jpg', type: 'jpeg', quality: 80 });
await p.evaluate(() => window.__game.takedown());
const sheets = {};
sheets.mannequin = await frames('mannequin', [0, 120, 260, 420, 650, 1000, 1500, 2100, 3000, 3900, 4600, 5200]);
const s1 = await dum();
check('le mannequin s\'est relevé', s1.down === 0 && s1.tilt < 0.2, JSON.stringify(s1));
// Contrôle chiffré de la séquence : rejouée sans capture
await sleep(2500);
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; d.h = 2.4; g.setWalker({ x: d.x - 1.25, y: d.y, vx: 0, vy: 0, h: 0 }); }); await sleep(100);
const w0 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await p.evaluate(() => window.__game.takedown()); await sleep(200);
const face = await p.evaluate(() => { const g = window.__game; return { me: g.walker.h, him: g.dummyBody.st.h, busy: g.busy() }; });
check('les deux se font face pendant la saisie', Math.cos(face.me - face.him) < -0.97 && face.busy, JSON.stringify(face));
await sleep(400);
const s3 = await dum(), w1 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
check('le mannequin est au sol après la saisie', s3.down > 0 && s3.tilt > 1.4 && s3.tk === 1, JSON.stringify(s3));
check('l\'attaquant s\'est avancé jusqu\'à la saisie', w1.x - w0.x > 0.25 && w1.x - w0.x < 0.6, JSON.stringify({ w0, w1 }));
check('pas de second plaquage immédiat (délai)', await p.evaluate(() => !window.__game.takeReady()));
await sleep(1500);
check('l\'attaquant se relève avant la cible', await p.evaluate(() => !window.__game.busy() && window.__game.dummyBody.down > 0));
const tUp = await p.evaluate(async () => { let n = 0; while (window.__game.dummyBody.down > 0 && n < 600) { window.__tick(1); n++; } return n / 60; });
// Immunité d'une seconde une fois relevé (choix du propriétaire) : le bouton reste caché, un coup ne porte pas
const s1b = await dum();
check('relevé, le mannequin est immunisé (relevé 1 s + 1 s)', s1b.tk === 0 && s1b.safe > 1.5 && s1b.safe <= 2.01, JSON.stringify(s1b));
check('pendant l\'immunité, le bouton PLAQUER reste caché', await p.evaluate(() => { const g = window.__game; g.setWalker({ x: g.dummyBody.st.x - 1.1, y: g.dummyBody.st.y, vx: 0, vy: 0, h: 0 }); g.step(1); g.render(); return !g.canTake(); }));
const s2 = await p.evaluate(() => { const g = window.__game; g.punch(); return true; }).then(() => sleep(400)).then(dum);
check('un coup de poing ne le fait pas tituber pendant l\'immunité', s2.stag === 0 && s2.down === 0, JSON.stringify(s2));
check('au sol 3 s (± 0,2 s) depuis la chute', tUp + 2.1 - 0.35 > 2.8 && tUp + 2.1 - 0.35 < 3.2, (tUp + 2.1 - 0.35).toFixed(2) + ' s depuis la saisie');
// Promeneur placé devant moi
await p.evaluate(() => { const g = window.__game, pd = g.peds[0]; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 1.0); pd.st.x = -68.85; pd.st.y = 40.2; pd.st.vx = pd.st.vy = 0; pd.wait = 5; pd.st.h = Math.PI / 2; pd.safe = 0; pd.tk = 0; });
await sleep(5200);
await p.evaluate(() => { const g = window.__game, pd = g.peds[0]; g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }, 1.0); pd.st.x = -68.85; pd.st.y = 40.2; pd.st.vx = pd.st.vy = 0; pd.wait = 5; pd.st.h = Math.PI / 2; });
await sleep(50); await p.evaluate(() => window.__game.takedown());
sheets.promeneur = await frames('promeneur', [0, 200, 420, 800, 1600, 2600]);
const pa = await p.evaluate(() => { const pd = window.__game.peds[0]; return { down: pd.down, tilt: pd.tilt, tk: pd.tk }; });
check('le promeneur est plaqué au sol', pa.down > 0 && pa.tilt > 1.4, JSON.stringify(pa));
// Règle du propriétaire : le joueur reçoit exactement les mêmes gestes. Le mannequin le frappe, puis le plaque (mêmes fonctions que pour les autres).
await sleep(9000);   // le mannequin s'est relevé et n'est plus protégé
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x + 1.0, y: d.y, vx: 0, vy: 0, h: Math.PI }, 2.3); }); await sleep(100);
check('le mannequin frappe le joueur : il titube et recule', await p.evaluate(() => window.__game.dummyPunch()) && await sleep(400).then(() => p.evaluate(() => { const g = window.__game; return g.meBody.stag > 0 || g.walker.x - g.dummyBody.st.x > 1.4; })));
await sleep(900);
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x + 1.0, y: d.y, vx: 0, vy: 0, h: Math.PI }, 2.3); }); await sleep(100);
check('le mannequin plaque le joueur', await p.evaluate(() => window.__game.dummyTakedown()));
sheets['joueur-plaque'] = await frames('joueur', [0, 150, 300, 450, 650, 1000, 1600, 2400, 3000, 3600]);
const me1 = await p.evaluate(() => { const b = window.__game.meBody; return { down: b.down, tilt: b.tilt, tk: b.tk, safe: b.safe }; });
check('le joueur s\'est relevé et il est immunisé, comme un promeneur', me1.down === 0 && me1.tk === 0 && me1.safe > 0.6, JSON.stringify(me1));
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x + 1.0, y: d.y, vx: 0, vy: 0, h: Math.PI }); });
check('pendant son immunité, le mannequin ne peut ni le frapper ni le plaquer', await p.evaluate(() => { const g = window.__game; g.dummyPunch(); g.dummyTakedown(); return true; }) && await sleep(500).then(() => p.evaluate(() => { const b = window.__game.meBody; return b.stag === 0 && b.down === 0; })));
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
