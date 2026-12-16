// Test multijoueur : 3 téléphones émulés sur le serveur local, puis redémarrage du serveur (reconnexion).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import net from 'node:net';
// Port : PORT_MULTI, sinon un port libre choisi par le système (plusieurs worktrees peuvent lancer ce test en même temps).
const freePort = () => new Promise((ok, ko) => { const s = net.createServer(); s.on('error', ko); s.listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
const PORT = process.env.PORT_MULTI ? Number(process.env.PORT_MULTI) : await freePort(), sleep = ms => new Promise(r => setTimeout(r, ms));
const startServer = () => spawn('node', [process.env.LIGHT ? '../server/dist/server-all.cjs' : '../server/dist/server.mjs'], { env: { ...process.env, PORT: String(PORT), CLIENT_DIST: process.cwd() + (process.env.LIGHT ? '/dist-cdn' : '/dist'), THREE_DIR: process.cwd() + '/node_modules/three' }, stdio: 'inherit' });
let srv = startServer();
// On ne tue que le serveur lancé ici, quelle que soit la sortie (échec, exception, interruption, délai dépassé).
const killSrv = () => { try { srv.kill('SIGKILL'); } catch {} };
process.on('exit', killSrv); for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { killSrv(); process.exit(130); });
const watchdog = setTimeout(() => { console.log('ÉCHEC délai dépassé (' + Number(process.env.MULTI_TIMEOUT_MS || 240000) / 1000 + ' s)'); killSrv(); process.exit(1); }, Number(process.env.MULTI_TIMEOUT_MS || 240000)); watchdog.unref();
await sleep(700);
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
// Pendant le geste, les deux se tournent l'un vers l'autre et Bob (qui câline) s'approche à portée de bras : écart de cap de chacun par rapport à l'autre
const wOf = P => P.evaluate(() => { const w = window.__game.walker; return { x: w.x, y: w.y, h: w.h }; }), wB = await wOf(B), wC = await wOf(C);
const off = (a, b) => { const d = a.h - Math.atan2(b.y - a.y, b.x - a.x); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }, gapBC = Math.hypot(wB.x - wC.x, wB.y - wC.y);
check('câlin : Bob et Chloé se font face, à portée de bras', off(wB, wC) < 0.25 && off(wC, wB) < 0.25 && gapBC > 0.75 && gapBC < 1.1, JSON.stringify([+off(wB, wC).toFixed(2), +off(wC, wB).toFixed(2), +gapBC.toFixed(2)]));
await sleep(1600);   // le geste précédent de Chloé n'est plus affiché chez Alice
await C.evaluate(id => window.__game.sendPunch(id, 0), bobPos.id); await sleep(600);
const lullB = await actB();
check('un joueur en léthargie ne peut pas frapper', lullB.kind === undefined && Math.abs(lullB.x - wB.x) < 0.05 && (await seenByA()) === 0, JSON.stringify(lullB));
await C.evaluate(() => new Promise(res => { const w = setInterval(() => { if (!window.__game.lulled()) { clearInterval(w); res(); } }, 100); })); await sleep(300);
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 7, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [hitB.x, bob2.y]); await sleep(700);
await C.evaluate(id => window.__game.sendPunch(id, 1), bobPos.id); await sleep(700);
const farB = await actB();
check('coup hors de portée : le geste part dans le vide', farB.kind === undefined && Math.abs(farB.x - wB.x) < 0.05 && (await seenByA()) === 2, JSON.stringify(farB));
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.1, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [hitB.x, bob2.y]); await sleep(900);
await C.evaluate(() => window.__game.punch()); await sleep(700);
check('une fois la protection passée, Bob peut de nouveau être frappé', (await actB()).kind === 3);
// Plaquage : Chloé plaque Bob ; Bob tombe à la renverse, reste environ 3 s à terre puis se relève ; Alice voit le geste et la chute.
// Le serveur refuse : un coup de poing sur Bob à terre, un second plaquage de Chloé avant 5,5 s, un coup de poing ou un plaquage sur Bob pendant 8 s.
await sleep(1700);   // les gestes précédents ne sont plus affichés
const bob3 = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })), idA = await A.evaluate(() => window.__game.net.id);
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.4, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [bob3.x, bob3.y]); await sleep(600);
await C.evaluate(() => window.__game.takedown()); const tTake = Date.now(); await sleep(330);
check('Chloé se fend jusqu\'au contact', Math.abs((await C.evaluate(() => window.__game.walker.x)) - bob3.x - 0.8) < 0.25);
await sleep(900);
const downB = await actB();
check('Bob est plaqué : à terre, repoussé d\'un mètre environ', downB.kind === 5 && downB.down > 0 && downB.tilt > 1.4 && downB.x < bob3.x - 0.6 && downB.x > bob3.x - 1.6, JSON.stringify([downB, bob3]));
check('Alice voit le plaquage de Chloé et Bob à terre', await A.evaluate(([c, bb]) => { const g = window.__game; return g.acts.get(c)?.kind === 4 && g.acts.get(bb)?.kind === 5 && (g.remotes().find(r => r.id === bb)?.tilt ?? 0) > 1.2; }, [idC, bobPos.id]));
const gap = await C.evaluate(bx => window.__game.walker.x - bx, downB.x);
check('les deux corps finissent écartés', gap > 1.5, gap.toFixed(2));
await sleep(Math.max(0, tTake + 1900 - Date.now()));   // le geste de Chloé n'est plus affiché ; son délai de poing est passé, pas celui de plaquage
await C.evaluate(([bb, a]) => { window.__game.sendPunch(bb, 0); window.__game.sendTake(a); }, [bobPos.id, idA]); await sleep(500);
check('Bob à terre ne peut pas être frappé', (await actB()).kind !== 3 && await A.evaluate(c => window.__game.acts.get(c)?.kind === 1, idC));
check('délai de Chloé : son second plaquage n\'est pas relayé', await A.evaluate(c => { const g = window.__game; return g.meBody.down === 0 && g.acts.get(c)?.kind !== 4; }, idC));
await sleep(Math.max(0, tTake + 4700 - Date.now()));
const upB = await actB();
check('Bob s\'est relevé après environ 3 s', upB.down === 0 && upB.tilt === 0, JSON.stringify(upB));
// Bob est debout, Chloé revient à portée : son coup de poing part dans le vide (protection de 8 s)
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.1, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [upB.x, bob3.y]); await sleep(500);
await C.evaluate(id => window.__game.sendPunch(id, 0), bobPos.id); await sleep(500);
const safeB = await actB();
check('Bob relevé est protégé du coup de poing pendant 8 s', safeB.kind === undefined && Math.abs(safeB.x - upB.x) < 0.05, JSON.stringify(safeB));
// Alice, qui n'a plaqué personne, tente de plaquer Bob : son geste part dans le vide lui aussi
await A.evaluate(([x, y]) => window.__game.setWalker({ x: x - 1.1, y, vx: 0, vy: 0, h: 0 }, 0), [upB.x, bob3.y]); await sleep(500);
await A.evaluate(id => window.__game.sendTake(id), bobPos.id); await sleep(500);
const safe2 = await actB();
check('Bob relevé est protégé d\'un nouveau plaquage pendant 8 s (le geste part dans le vide)', Date.now() < tTake + 7800 && safe2.kind === undefined && safe2.down === 0 && await C.evaluate(a => window.__game.acts.get(a)?.kind === 4, idA), JSON.stringify(safe2));
// Bob câline Alice : en léthargie, elle ne peut pas être plaquée (le délai de Chloé est passé, Alice est à portée et en vue)
await B.evaluate(id => window.__game.sendHug(id), idA); await sleep(300);
await C.evaluate(id => window.__game.sendTake(id), idA); await sleep(500);
check('une joueuse en léthargie ne peut pas être plaquée (le geste part dans le vide)', await A.evaluate(c => { const g = window.__game; return g.lulled() && g.meBody.down === 0 && g.acts.get(g.net.id)?.kind !== 5 && g.acts.get(c)?.kind === 4; }, idC));
// Une fois le délai de Chloé et la protection de Bob (8 s) passés, Bob peut de nouveau être plaqué
await sleep(Math.max(0, tTake + 9200 - Date.now()));
await C.evaluate(() => window.__game.takedown()); await sleep(1100);
const again2 = await actB();
check('une fois la protection passée, Bob peut de nouveau être plaqué', again2.kind === 5 && again2.down > 0, JSON.stringify(again2));

// Câlin à un promeneur : chaque téléphone simule sa propre foule, donc Alice voit son promeneur s'arrêter et se laisser câliner, Bob ne voit que le geste d'Alice.
await sleep(Math.max(0, tTake + 9500 - Date.now()));
await B.evaluate(() => window.__game.setWalker({ x: -80, y: 120, vx: 0, vy: 0 })); await C.evaluate(() => window.__game.setWalker({ x: 80, y: -120, vx: 0, vy: 0 })); await sleep(500);   // les deux autres s'éloignent : seuls Alice et les promeneurs sont à portée
await A.evaluate(() => window.__game.peds.forEach((p, i) => { if (i) { p.speed = 0; p.st.x = -100; p.st.y = 150; } })); await sleep(200);   // un seul promeneur près d'Alice
const pedAt = () => A.evaluate(() => { const p = window.__game.peds[0]; return { x: p.st.x, y: p.st.y, hold: p.hold ?? 0, amp: p.amp, down: p.down, tilt: p.tilt, stun: p.stun ?? 0 }; });
const street = () => A.evaluate(() => { window.__game.render(); return document.body.classList.contains('street'); });
const place = async d => { const p = await pedAt(); await A.evaluate(([x, y]) => { const g = window.__game, p = g.peds[0]; p.speed = 0; p.wait = 3; g.setWalker({ x: x + 1, y, vx: 0, vy: 0, h: Math.PI }, Math.PI); }, [p.x, p.y]); await sleep(120); const q = await pedAt(); await A.evaluate(([x, y, d]) => window.__game.setWalker({ x: x + d, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [q.x, q.y, d]); await sleep(300); return q; };
// Hors de portée (2,8 m) : ni boutons de rue ni câlin
await place(2.8); await A.evaluate(() => window.__game.hug()); await sleep(300);
check('pas de câlin à un promeneur hors de portée, pas de boutons de rue', await A.evaluate(() => !window.__game.hugged.has(-1000)) && !(await street()));
// À portée : les boutons apparaissent ; plus loin que la limite de disparition (1,55 m) ils se retirent
await place(1.0); await sleep(300);
check('à 1 m d\'un promeneur : boutons de rue affichés', await street(), await A.evaluate(() => { const g = window.__game, p = g.peds[0]; return JSON.stringify([g.nearPlayer(), g.mode(), g.lulled(), g.walker.x - p.st.x, g.walker.y - p.st.y, p.hold, p.down, p.tilt]); }));
await A.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.6, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [(await pedAt()).x, (await pedAt()).y]); await sleep(300);
check('à 1,6 m (hystérésis) les boutons restent affichés', await street());
await A.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.95, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [(await pedAt()).x, (await pedAt()).y]); await sleep(300);
check('à 1,95 m les boutons de rue disparaissent', !(await street()));
const pp0 = await place(1.0); await A.evaluate(() => window.__game.hug()); const tPed = Date.now(); await A.evaluate(() => { window.__game.peds[0].speed = 1.3; }); await sleep(650);
const pp1 = await pedAt();
check('le promeneur s\'arrête et est en léthargie chez Alice', pp1.hold > 3 && pp1.amp === 0 && await A.evaluate(() => window.__game.hugged.has(-1000)), JSON.stringify(pp1));
check('Alice et le promeneur se font face (cœurs, câlin)', await A.evaluate(() => { const g = window.__game, p = g.peds[0]; return g.hugging(-1000) && g.hugging(g.net.id) && Math.abs(Math.atan2(Math.sin(p.st.h - Math.atan2(g.walker.y - p.st.y, g.walker.x - p.st.x)), Math.cos(p.st.h - Math.atan2(g.walker.y - p.st.y, g.walker.x - p.st.x)))) < 0.4; }));
check('Bob voit le geste d\'Alice', await B.evaluate(a => window.__game.hugging(a), idA));
// Le promeneur câliné refuse le poing et le plaquage
await A.evaluate(() => { const g = window.__game; g.punch(); }); await sleep(700);
await A.evaluate(() => { const g = window.__game; g.takedown(); }); await sleep(900);
const pp2 = await pedAt();
check('un promeneur câliné ne peut être ni frappé ni plaqué', pp2.down === 0 && pp2.tilt === 0 && pp2.stun === 0 && pp2.hold > 1, JSON.stringify(pp2));
// Délai : pas de second câlin (client), le serveur ignore un second geste immédiat
const endB = () => B.evaluate(a => window.__game.posing.get(a) ?? 0, idA);
const e0 = await endB(); await A.evaluate(() => window.__game.sendHug(-1)); await sleep(500);
check('le serveur refuse un second câlin dans le délai', (await endB()) === e0, e0);
await sleep(Math.max(0, tPed + 5900 - Date.now()));
const pp3 = await pedAt(); await sleep(3500); const pp4 = await pedAt();
check('le promeneur reprend sa marche après 5 s', pp3.hold === 0 && Math.hypot(pp4.x - pp3.x, pp4.y - pp3.y) > 0.4, JSON.stringify([pp3, pp4]));
check('le serveur : câlin permis de nouveau après le délai', await (async () => { await sleep(Math.max(0, tPed + 8300 - Date.now())); const before = await endB(); await A.evaluate(() => window.__game.sendHug(-1)); await sleep(400); return (await endB()) > before; })());
// Coup de pied (T19) : Chloé (C) donne un coup de pied de face à Bob (B), à 1,45 m ; elle se cale à 1,25 m, Bob est repoussé d'environ 0,9 m sans tomber, Alice voit les deux gestes.
// Le serveur refuse : un second coup dans le délai, un coup sur une cible protégée (4 s), hors de portée, derrière un mur.
await sleep(4500);
const kB = () => B.evaluate(() => { const g = window.__game, a = g.acts.get(g.net.id); return { kind: a?.kind, x: g.walker.x, y: g.walker.y, down: g.meBody.down, tilt: g.meBody.tilt, stun: g.meBody.stun }; });
const kPlace = async (bx, by, dx, dy = 0) => { await B.evaluate(([x, y]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h: 0 }, 0), [bx, by]); await C.evaluate(([x, y]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [bx + dx, by + dy]); await sleep(900); };
await kPlace(bob2.x, bob2.y, 1.45);
const kb0 = await kB(); await C.evaluate(() => window.__game.kick()); const tK = Date.now(); await sleep(260);
const kc1 = await C.evaluate(() => window.__game.walker.x);
check('coup de pied : Chloé se cale à 1,25 m de Bob (recul de 0,2 m ici) avant le contact', Math.abs(kc1 - kb0.x - 1.25) < 0.04, JSON.stringify([kc1, kb0.x]));
await sleep(Math.max(0, tK + 700 - Date.now()));
const kc2 = await C.evaluate(() => window.__game.walker.x);
check('puis Chloé ne bouge plus jusqu\'à la fin du geste (pas de glissade)', Math.abs(kc2 - kc1) < 0.03, JSON.stringify([kc1, kc2]));
await sleep(Math.max(0, tK + 1300 - Date.now()));
const kb1 = await kB();
check('Bob est repoussé d\'environ 0,9 m sans tomber', kb0.x - kb1.x > 0.7 && kb0.x - kb1.x < 1.1 && Math.abs(kb1.y - kb0.y) < 0.1 && kb1.down === 0 && kb1.tilt === 0, JSON.stringify([kb0, kb1]));
check('Alice voit le coup de pied de Chloé et la réaction de Bob', await A.evaluate(([c, bb]) => window.__game.acts.get(c)?.kind === 9 && window.__game.acts.get(bb)?.kind === 3, [idC, bobPos.id]));
check('Bob a repris ses esprits', await B.evaluate(() => !window.__game.meBody.stun));
// Bob est protégé 4 s : le coup suivant (hors délai) part dans le vide
await sleep(Math.max(0, tK + 2100 - Date.now()));
await C.evaluate(id => window.__game.sendKick(id), bobPos.id); await sleep(700);
const kb2 = await kB();
check('cible protégée : le coup de pied part dans le vide', kb2.kind === undefined && Math.abs(kb2.x - kb1.x) < 0.05, JSON.stringify(kb2));
// Hors de portée (protection passée) : dans le vide
await sleep(Math.max(0, tK + 4700 - Date.now()));
await kPlace(kb1.x, kb1.y, 6); const kb3 = await kB();
await C.evaluate(id => window.__game.sendKick(id), bobPos.id); await sleep(700);
const kb4 = await kB();
check('hors de portée : le coup de pied part dans le vide', kb4.kind === undefined && Math.abs(kb4.x - kb3.x) < 0.05, JSON.stringify(kb4));
// Délai : un coup dans le vide, puis 250 ms après un coup à bout portant (Bob n'est pas protégé) : refusé
await kPlace(kb1.x, kb1.y, 1.3);
const kb5 = await kB();
await C.evaluate(id => { const g = window.__game; g.sendKick(-1); setTimeout(() => g.sendKick(id), 250); }, bobPos.id); await sleep(1100);
const kb6 = await kB();
check('le serveur refuse un second coup de pied dans le délai', kb6.kind === undefined && Math.abs(kb6.x - kb5.x) < 0.05, JSON.stringify([kb5, kb6]));
// Derrière un vrai mur (le coin du pavillon en (85,64 ; 86,79), 3,5 m de demi-côté, coin nord-est en (89,14 ; 90,29)) : Chloé à l'est, Bob au nord, la ligne de vue coupe le coin, 1,84 m entre eux.
// Témoin : exactement la même géométrie en terrain dégagé, où le coup atteint Bob.
await sleep(4600);
await kPlace(bob2.x, bob2.y, 0.9, -1.6);
const kb7c = await kB(); await C.evaluate(id => window.__game.sendKick(id), bobPos.id); await sleep(1000);
const kb8c = await kB();
check('témoin sans mur (1,84 m, même géométrie) : le coup de pied atteint Bob', Math.hypot(kb8c.x - kb7c.x, kb8c.y - kb7c.y) > 0.5 && kb8c.kind === 3, JSON.stringify([kb7c, kb8c]));
await sleep(4600);
await kPlace(88.7, 91.0, 0.9, -1.6);
const kb7 = await kB(), gapW = await C.evaluate(([x, y]) => Math.hypot(window.__game.walker.x - x, window.__game.walker.y - y), [kb7.x, kb7.y]);
await C.evaluate(id => window.__game.sendKick(id), bobPos.id); await sleep(1000);
const kb8 = await kB();
check('derrière le coin d\'un pavillon (même distance que le témoin) : le coup de pied part dans le vide', Math.abs(gapW - 1.84) < 0.1 && kb8.kind === undefined && Math.hypot(kb8.x - kb7.x, kb8.y - kb7.y) < 0.05, JSON.stringify([gapW, kb7, kb8]));
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); killSrv(); process.exit(fail ? 1 : 0);
