import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Plaquage au sol à deux (T28, venu de main ; règles T14 : délai 5 s, relevé 1 s, immunité 1 s), hors ligne : sur un promeneur tenu immobile par le test, sans puis avec
// étranglement, et un promeneur qui met le joueur au sol (mêmes règles pour tous). Séquences d'images avec la caméra du jeu :
// qa/t-seq-promeneur.jpg, qa/t-seq-etranglement.jpg, qa/t-seq-joueur-plaque.jpg ; boutons : qa/t-ui-plaquer.jpg, qa/t-ui-etrangler.jpg.
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));   // réactions des personnages (T19) testées à part dans npc.mjs : ici, la mécanique seule
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (i % 6 === 5) g.render(); g.step(1); } g.render(); }; });   // rendu toutes les 0,1 s (le rendu logiciel est lent ; l'animation garde son horloge)
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, times) => { const out = []; let t = 0; for (const at of times) { await sleep(at - t); t = at; const f = `../qa/t-${name}-${out.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push([f, at]); } return out; };
// Promeneur 0, tenu immobile à HX, HY (holdPed le remet debout, sans immunité) ; player placé par rapport à lui
const HX = -68.8, HY = 40;
const hold = h => p.evaluate(([x, y, h]) => window.__game.holdPed(0, x, y, h), [HX, HY, h]);
const duo = () => p.evaluate(() => window.__game.duo());
const label = () => p.evaluate(() => document.getElementById('take').lastChild.textContent);
// Le promeneur de côté par rapport à moi, à 1,2 m ; il regarde ailleurs (il se retourne pendant l'amenée)
await hold(2.2); await p.evaluate(([x, y]) => window.__game.setWalker({ x: x - 1.2, y: y + 0.15, vx: 0, vy: 0, h: 0 }, 1.0), [HX, HY]);
await sleep(150);
check('bouton PLAQUER visible avec le promeneur à portée', await p.evaluate(() => window.__game.canTake()) && await label() === 'PLAQUER');
await p.screenshot({ path: '../qa/t-ui-plaquer.jpg', type: 'jpeg', quality: 80 });
await p.evaluate(() => window.__game.takedown());
const sheets = {};
sheets.promeneur = await frames('promeneur', [0, 150, 350, 600, 900, 1300, 2000, 3000, 3700, 4300, 5000, 5600]);
check('pendant l\'immunité, le bouton PLAQUER reste caché', await p.evaluate(() => { const g = window.__game; g.setWalker({ x: g.peds[0].st.x - 1.1, y: g.peds[0].st.y, vx: 0, vy: 0, h: 0 }); g.step(1); g.render(); return !g.canTake(); }));
// Avec étranglement : seconde pression pendant l'attente au sol ; trois frappes au sol, lâché plus tard
await sleep(6000);
await hold(2.4); await p.evaluate(([x, y]) => window.__game.setWalker({ x: x - 1.15, y, vx: 0, vy: 0, h: 0 }, 1.0), [HX, HY]); await sleep(100);
await p.evaluate(() => window.__game.takedown());
await sleep(1000);
const lab = await label(), cm = await p.evaluate(() => window.__game.chokeMine());
await p.screenshot({ path: '../qa/t-ui-etrangler.jpg', type: 'jpeg', quality: 80 });
check('au sol, le bouton devient ÉTRANGLER', cm && lab === 'ÉTRANGLER', lab);
check('caméra de la prise en place', await p.evaluate(() => window.__game.duoCam() > 0.3));
await p.evaluate(() => window.__game.takedown());
sheets.etranglement = await frames('etranglement', [0, 500, 1200, 2000, 2800, 3400, 3900, 4600, 5400]);
await sleep(2500);
// Pause (délai du plaquage) ; le refus dans le camion à crêpes et les règles de la prise sont vérifiés dans test/actions.test.ts (T62a)
await sleep(3000);
// Règle du propriétaire : le joueur reçoit exactement les mêmes gestes. Un promeneur le met au sol (mêmes fonctions que pour les autres).
await sleep(9000);
await hold(Math.PI); await p.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.0, y, vx: 0, vy: 0, h: Math.PI }, 2.3), [HX, HY]); await sleep(100);
await p.evaluate(() => window.__game.pedDo(0, 'take'));
sheets['joueur-plaque'] = await frames('joueur', [0, 300, 700, 1200, 2000, 3000, 3800, 4500, 5300, 6500]);
// T82 : le cadrage de la prise, mesuré sur la caméra réellement posée, pendant toute la prise, dans les deux rôles : écart d'au moins 55° entre la
// ligne de visée et l'axe des jambes (celui de la prise), visée plongeante de 35 à 55°, caméra à 1,8 m de haut au moins
const mesure = (cam, look, c, s) => { const v = look.map((x, i) => x - cam[i]), n = Math.hypot(...v); return { axe: Math.acos(Math.min(1, Math.abs(v[0] * c - v[2] * s) / n)) * 180 / Math.PI, plongee: Math.asin(-v[1] / n) * 180 / Math.PI, h: cam[1] }; };
const bon = m => m.axe >= 55 && m.plongee >= 35 && m.plongee <= 55 && m.h >= 1.8;
const pire = ms => ms.length ? `${ms.length} mesures ; écart à l'axe ≥ ${Math.min(...ms.map(m => m.axe)).toFixed(1)}°, plongée ${Math.min(...ms.map(m => m.plongee)).toFixed(1)}–${Math.max(...ms.map(m => m.plongee)).toFixed(1)}°, hauteur ≥ ${Math.min(...ms.map(m => m.h)).toFixed(2)} m` : 'aucune mesure';
for (const role of ['auteur', 'tenu']) {
  await sleep(12000); await p.evaluate(() => window.__game.remise()); await p.evaluate(() => window.__game.npcCalm(true));
  await hold(Math.PI); await p.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.1, y, vx: 0, vy: 0, h: Math.PI }, 2.3), [HX, HY]); await sleep(100);
  await p.evaluate(r => r === 'auteur' ? window.__game.takedown() : window.__game.pedDo(0, 'take'), role);
  const ms = []; let axe = null;
  for (let i = 0; i < 60; i++) {
    await sleep(100);
    const e = await p.evaluate(() => { const g = window.__game; if (g.duoCam() < 0.999) return null; g.render(); const cam = g.camera, v = cam.position.clone(); cam.getWorldDirection(v); return { p: cam.position.toArray(), d: v.toArray(), h: g.duo()?.h }; });
    if (!e) continue; if (e.h !== undefined) axe = e.h;
    ms.push(mesure(e.p, e.p.map((x, k) => x + e.d[k]), Math.cos(axe), Math.sin(axe)));
  }
  check(`cadrage sur toute la prise (${role}) : de côté et de haut`, ms.length >= 5 && ms.every(bon), pire(ms));
}
// Partout : le point de vue choisi pour une prise, à découvert, contre les murs et socles, le mobilier et les voitures, à tous les caps
{ const r = await p.evaluate(() => {
    const g = window.__game, pts = [];
    for (let x = -80; x <= 80; x += 16) for (let y = -90; y <= 90; y += 18) pts.push([x, y]);
    for (const c of g.world.props.filter((_, i) => i % 4 === 0)) pts.push([c.x + 1.3, c.y], [c.x, c.y - 1.6]);
    for (const c of g.cars) pts.push([c.x + 2.4, c.y], [c.x, c.y - 2.2], [c.x - 2.4, c.y + 1]);
    const out = []; for (const [x, y] of pts) for (let k = 0; k < 8; k++) { const e = g.duoCamEssai(x, y, k * Math.PI / 4); if (e) out.push(e); }
    return out;
  });
  const vus = r.filter(e => e.p), ms = vus.map(e => mesure(e.p, e.look, e.c, e.s));
  check('cadrage partout (grille, mobilier, voitures, 8 caps) : de côté et de haut, ou caméra normale', r.length > 1000 && vus.length >= r.length * 0.8 && ms.every(bon), `${r.length} prises possibles, ${vus.length} avec point de vue ; ${pire(ms)}`);
}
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
