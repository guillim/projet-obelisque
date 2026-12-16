// Test multijoueur : 3 téléphones émulés sur le serveur local, puis redémarrage du serveur (reconnexion).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 2599, sleep = ms => new Promise(r => setTimeout(r, ms));
const startServer = () => spawn('node', [process.env.LIGHT ? '../server/dist/server-all.cjs' : '../server/dist/server.mjs'], { env: { ...process.env, PORT: String(PORT), CLIENT_DIST: process.cwd() + (process.env.LIGHT ? '/dist-cdn' : '/dist'), THREE_DIR: process.cwd() + '/node_modules/three' }, stdio: 'inherit' });
let srv = startServer(); await sleep(700);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [], pages = [];
for (const [name, color] of [['Alice', 0xd8583f], ['Bob', 0x3f78c9], ['Chloé', 0x5aa469]]) {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e));
  await p.goto(`http://localhost:${PORT}/#test`); await p.waitForFunction(() => window.__game);
  await p.evaluate(([n, c]) => { const g = window.__game; g.begin(n, c); window.__loop = setInterval(() => g.run(1), 16); }, [name, color]);
  pages.push(p);
}
const [A, B, C] = pages; let fail = 0;
const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await sleep(1200);
check('3 joueurs connectés', await C.evaluate(() => window.__game.net.roster.size) === 3);
// Jeu du chat : un chat est désigné, le même pour tous ; il passe le rôle en touchant un autre joueur
const its = await Promise.all(pages.map(p => p.evaluate(() => window.__game.net.it)));
check('un chat est désigné, le même pour tous', its[0] > 0 && its.every(v => v === its[0]), JSON.stringify(its));
const ids = await Promise.all(pages.map(p => p.evaluate(() => window.__game.net.id)));
const catIdx = ids.indexOf(its[0]), preyIdx = (catIdx + 1) % 3;
const prey = await pages[preyIdx].evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await pages[catIdx].evaluate(([x, y]) => window.__game.setWalker({ x: x + 0.9, y, vx: 0, vy: 0 }), [prey.x, prey.y]); await sleep(3600);
const itNow = await pages[2].evaluate(() => window.__game.net.it); check('le rôle de chat passe au joueur touché', itNow === ids[preyIdx], JSON.stringify({ ids, its, itNow, catIdx, preyIdx, prey, cat: await pages[catIdx].evaluate(() => [window.__game.walker.x, window.__game.walker.y, window.__game.mode()]) }));
const back = await pages[catIdx].evaluate(() => { const g = window.__game; const [x, y] = [g.walker.x, g.walker.y]; return [x, y]; });
await pages[catIdx].evaluate(() => window.__game.setWalker({ x: -75 + Math.random() * 5, y: 60, vx: 0, vy: 0 })); await sleep(300);
// Bob marche vers le nord ; Alice monte dans la voiture la plus proche et roule.
await B.evaluate(() => { const g = window.__game; window.__w = setInterval(() => { g.walker.vy = 4; g.walker.vx = 0; }, 16); });
const carA = await A.evaluate(async () => { const g = window.__game; g.setWalker({ x: 21.7, y: -40, vx: 0, vy: 0 }); for (let k = 0; k < 6; k++) { g.run(4); await new Promise(r => setTimeout(r, 120)); } const i = g.near(); g.enter(); await new Promise(r => setTimeout(r, 400)); return { i, mode: g.mode() }; });
check('Alice est montée en voiture', carA.mode === 'car', JSON.stringify(carA));
await A.evaluate(() => { const g = window.__game; window.__d = setInterval(() => { const c = g.cars[g.driving()]; c.vx = Math.cos(c.h) * 12; c.vy = Math.sin(c.h) * 12; }, 16); });
await sleep(1500);
const seen = await C.evaluate(() => window.__game.remotes().map(r => ({ id: r.id, m: r.m, car: r.car, x: +r.x.toFixed(1), y: +r.y.toFixed(1) })));
const truthA = await A.evaluate(() => { const g = window.__game, c = g.cars[g.driving()]; return { x: c.x, y: c.y }; });
const ra = seen.find(r => r.m === 1);
check('Chloé voit Alice en voiture', !!ra && ra.car === carA.i, JSON.stringify(seen));
check('position vue proche de la vraie (retard d\'interpolation compris)', !!ra && Math.hypot(ra.x - truthA.x, ra.y - truthA.y) < 6, ra && Math.hypot(ra.x - truthA.x, ra.y - truthA.y).toFixed(2) + ' m');
check('Chloé voit Bob marcher', seen.some(r => r.m === 0));
check('la voiture d\'Alice n\'est pas proposée à Chloé', await C.evaluate(i => window.__game.net.carOwner[i] !== -1, carA.i));
await C.evaluate(() => window.__game.render()); await C.screenshot({ path: '../qa/m2-vue-de-chloe.jpg', type: 'jpeg', quality: 80 });
// Chloé se place près d'Alice pour la capture
await A.evaluate(() => clearInterval(window.__d)); await B.evaluate(() => clearInterval(window.__w)); await sleep(600);
await C.evaluate(([x, y]) => { const g = window.__game; g.setWalker({ x: x + 5, y: y - 7, vx: 0, vy: 0, h: 1.9 }, 1.9); }, [truthA.x, (await A.evaluate(() => window.__game.cars[window.__game.driving()].y))]);
await B.evaluate(([x, y]) => { const g = window.__game; g.setWalker({ x: x + 3, y: y + 3, vx: 0, vy: 0, h: -1.5 }); }, [truthA.x, (await A.evaluate(() => window.__game.cars[window.__game.driving()].y))]);
await sleep(700);
const dc = await C.evaluate(() => window.__game.render().calls); await C.screenshot({ path: '../qa/m2-ensemble.jpg', type: 'jpeg', quality: 80 });
console.log('draw calls (3 joueurs, 6 voitures) :', dc);
// Redémarrage du serveur : tout le monde doit se reconnecter, Alice doit garder sa voiture.
srv.kill(); await sleep(600);
check('clients hors ligne après coupure', await A.evaluate(() => !window.__game.net.online));
srv = startServer(); await sleep(4500);
check('reconnexion automatique', await C.evaluate(() => window.__game.net.online && window.__game.net.roster.size === 3), await C.evaluate(() => window.__game.net.roster.size));
check('Alice a repris sa voiture', await A.evaluate(() => window.__game.mode() === 'car') && await C.evaluate(i => window.__game.net.carOwner[i] !== -1, carA.i));
// Alice sort : la voiture redevient libre pour tous
await A.evaluate(() => { const g = window.__game; const c = g.cars[g.driving()]; c.vx = c.vy = c.vf = 0; g.exit(); }); await sleep(500);
check('voiture libérée', await C.evaluate(i => window.__game.net.carOwner[i] === -1, carA.i));
// Câlin : Chloé rejoint Bob et le câline ; Bob est en léthargie 5 s, Alice voit les cœurs.
const bobPos = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y, id: window.__game.net.id }));
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.2, y, vx: 0, vy: 0 }), [bobPos.x, bobPos.y]); await sleep(700);
await C.evaluate(() => window.__game.hug()); await sleep(500);
check('Bob est en léthargie', await B.evaluate(() => window.__game.lulled()));
check('Alice voit le câlin', await A.evaluate(id => window.__game.hugged.has(id), bobPos.id));
const x0 = await B.evaluate(() => window.__game.walker.x);
await B.evaluate(() => { const g = window.__game; window.__w = setInterval(() => { g.walker.vx = 0.74; }, 16); }); await sleep(1000);
check('Bob engourdi avance à peine', (await B.evaluate(() => window.__game.walker.x)) - x0 < 1.2);
await C.evaluate(() => window.__game.hug()); await sleep(300);
check('pas de second câlin immédiat (délai serveur)', await B.evaluate(() => { const g = window.__game; return (g.hugged.get(g.net.id) ?? 0) - performance.now() < 4300; }));
await sleep(4200);
check('léthargie terminée après 5 s', await B.evaluate(() => !window.__game.lulled()));
// Coup de poing : Chloé frappe Bob ; Bob fait un pas en arrière sans tomber, Alice voit le geste et la réaction.
// Le serveur refuse : un second coup sur Bob pendant 4 s (ni immobilisation ni poussée à répétition), le coup d'un joueur en léthargie, le coup hors de portée.
await B.evaluate(() => { clearInterval(window.__w); window.__game.walker.vx = 0; }); await sleep(400);
const bob2 = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })), idC = await C.evaluate(() => window.__game.net.id);
const actB = () => B.evaluate(() => { const g = window.__game, a = g.acts.get(g.net.id); return { kind: a?.kind, t0: a?.t0, x: g.walker.x, down: g.meBody.down, tilt: g.meBody.tilt, stun: g.meBody.stun }; });
const seenByA = () => A.evaluate(c => window.__game.acts.get(c)?.kind ?? 0, idC);
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.2, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [bob2.x, bob2.y]); await sleep(600);
await C.evaluate(() => window.__game.punch()); const tHit = Date.now(); await sleep(260);
check('Chloé fait un pas jusqu\'à portée de main', Math.abs((await C.evaluate(() => window.__game.walker.x)) - bob2.x - 0.8) < 0.2);
await sleep(440);
const hitB = await actB();
check('Bob encaisse le coup et recule d\'un pas, sans tomber', hitB.kind === 3 && hitB.x < bob2.x - 0.15 && hitB.x > bob2.x - 0.5 && hitB.down === 0 && hitB.tilt === 0, JSON.stringify([hitB, bob2]));
check('Alice voit le geste de Chloé et la réaction de Bob', (await seenByA()) > 0 && await A.evaluate(bb => window.__game.acts.get(bb)?.kind === 3, bobPos.id));
await sleep(900);
check('Bob a repris ses esprits', await B.evaluate(() => !window.__game.meBody.stun && window.__game.meBody.tilt === 0));
// 1,6 s après : le délai de Chloé est passé, elle est à portée, mais Bob est protégé
await C.evaluate(id => window.__game.sendPunch(id, 0), bobPos.id); await sleep(700);
const again = await actB();
check('Bob ne peut pas être frappé de nouveau pendant 4 s (le geste part dans le vide)', again.kind === undefined && Math.abs(again.x - hitB.x) < 0.05 && (await seenByA()) === 1, JSON.stringify(again));
// Bob câline Chloé : en léthargie, elle ne peut pas frapper (Bob n'est plus protégé à ce moment-là)
await B.evaluate(id => window.__game.sendHug(id), idC); await sleep(Math.max(400, tHit + 4400 - Date.now()));
check('Chloé est en léthargie', await C.evaluate(() => window.__game.lulled()));
await sleep(1600);   // le geste précédent de Chloé n'est plus affiché chez Alice
await C.evaluate(id => window.__game.sendPunch(id, 0), bobPos.id); await sleep(600);
const lullB = await actB();
check('un joueur en léthargie ne peut pas frapper', lullB.kind === undefined && Math.abs(lullB.x - hitB.x) < 0.05 && (await seenByA()) === 0, JSON.stringify(lullB));
await C.evaluate(() => new Promise(res => { const w = setInterval(() => { if (!window.__game.lulled()) { clearInterval(w); res(); } }, 100); })); await sleep(300);
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 7, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [hitB.x, bob2.y]); await sleep(700);
await C.evaluate(id => window.__game.sendPunch(id, 1), bobPos.id); await sleep(700);
const farB = await actB();
check('coup hors de portée : le geste part dans le vide', farB.kind === undefined && Math.abs(farB.x - hitB.x) < 0.05 && (await seenByA()) === 2, JSON.stringify(farB));
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.1, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [hitB.x, bob2.y]); await sleep(900);
await C.evaluate(() => window.__game.punch()); await sleep(700);
check('une fois la protection passée, Bob peut de nouveau être frappé', (await actB()).kind === 3);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); srv.kill(); process.exit(fail ? 1 : 0);
