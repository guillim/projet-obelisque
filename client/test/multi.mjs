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
const watchdog = setTimeout(() => { console.log('ÉCHEC délai dépassé (' + Number(process.env.MULTI_TIMEOUT_MS || 420000) / 1000 + ' s)'); killSrv(); process.exit(1); }, Number(process.env.MULTI_TIMEOUT_MS || 420000)); watchdog.unref();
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
// Plaquage entre joueurs = prise au sol à deux (T18) : voir la section « prise au sol » en fin de fichier. Ici : une joueuse en léthargie (câlinée) ne peut pas être plaquée.
await sleep(1700);
const tTake = Date.now(), idA = await A.evaluate(() => window.__game.net.id);
// Bob câline Alice : en léthargie, elle ne peut pas être plaquée (le délai de Chloé est passé, Alice est à portée et en vue)
const aw0 = await A.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await B.evaluate(([x, y]) => window.__game.setWalker({ x: x - 1.3, y, vx: 0, vy: 0 }), [aw0.x, aw0.y]); await sleep(900);
await B.evaluate(id => window.__game.sendHug(id), idA); await sleep(300);
const rawDuo = (P, to, o = {}) => P.evaluate(([to, o]) => { const g = window.__game, r = g.remotes().find(q => q.id === to), me = g.walker; const ox = o.ox ?? r.x, oy = o.oy ?? r.y, sx = o.sx ?? me.x, sy = o.sy ?? me.y; g.sendDuo({ to, ox, oy, sx, sy, h: o.h ?? Math.atan2(oy - sy, ox - sx), dh: 0 }); }, [to, o]);
const aw = await A.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.3, y, vx: 0, vy: 0, h: Math.PI }, Math.PI), [aw.x, aw.y]); await sleep(900);
await rawDuo(C, idA); await sleep(600);
check('une joueuse en léthargie ne peut pas être plaquée (aucune prise au sol)', await A.evaluate(() => { const g = window.__game; return g.lulled() && g.meBody.down === 0 && g.duoAll().length === 0; }) && await C.evaluate(() => window.__game.duoAll().length === 0), JSON.stringify([await A.evaluate(() => [window.__game.lulled(), window.__game.walker.x, window.__game.walker.y]), await C.evaluate(() => [window.__game.walker.x, window.__game.walker.y, window.__game.duoAll().length]), await B.evaluate(() => [window.__game.walker.x, window.__game.walker.y])]));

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
// ===== Prise au sol à deux, en ligne (T18, partie 2) =====
// Deux prises en parallèle : D plaque E (avec étranglement), F plaque G (sans). Alice, Bob et Chloé sont des tierces personnes.
const mkPlayer = async (name, color) => {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e));
  await p.goto(`http://localhost:${PORT}/#test`); await p.waitForFunction(() => window.__game);
  await p.evaluate(([n, c]) => { const g = window.__game; g.begin(n, c); window.__loop = setInterval(() => g.run(1), 16); }, [name, color]);
  return p;
};
const put = (P, x, y, h = 0) => P.evaluate(([x, y, h]) => { const g = window.__game; g.setCrowd(0); g.setWalker({ x, y, vx: 0, vy: 0, h }, h); }, [x, y, h]);
const D = await mkPlayer('Dora', 0xe07fa5), E = await mkPlayer('Eli', 0x8e6fc9), F = await mkPlayer('Fay', 0x3fb3a6), G = await mkPlayer('Gus', 0xf2f2f2);
await sleep(1500);
const id = P => P.evaluate(() => window.__game.net.id);
const [iD, iE, iF, iG] = [await id(D), await id(E), await id(F), await id(G)], iB = await id(B), iC = await id(C);
const nDuo = P => P.evaluate(() => window.__game.duoAll().length);
const wk = P => P.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// Refus : chaque demande fautive est envoyée telle quelle au serveur ; personne ne doit se retrouver dans une prise
const none = async (label, ...ps) => { await sleep(700); const n = await Promise.all(ps.map(nDuo)); check(label, n.every(v => v === 0), JSON.stringify(n)); };
// Tout le monde ailleurs, à pied, le temps des refus
for (const [P, x, y] of [[A, 40, 100], [B, 45, 100], [C, 50, 100], [D, 60, -10], [E, 66, -10], [F, 60, 12], [G, 61.3, 12]]) await put(P, x, y);
await sleep(900);
await rawDuo(D, iE); await none('hors de portée (6 m) : refusé, personne dans une prise', D, E, A);
await put(E, 88.7, 91.0); await put(D, 89.6, 89.4); await sleep(1100);
await rawDuo(D, iE); await none('derrière le coin d\'un pavillon (1,84 m) : refusé', D, E, A);
await put(E, 105.2, -10); await put(D, 103.9, -10); await sleep(1100);
const okEdge = await D.evaluate(id => window.__game.duoRequest(id), iE); await sleep(300); await rawDuo(D, iE);
await none('au bord de la carte : pas de place, refusé (client puis serveur forcé)', D, E, A); check('le client refuse de lui-même (pas de place)', okEdge === false);
// Cible en voiture
await put(E, 21.7, 30); await E.evaluate(async () => { const g = window.__game; for (let k = 0; k < 6; k++) { g.run(4); await new Promise(r => setTimeout(r, 120)); } g.enter(); await new Promise(r => setTimeout(r, 500)); });
check('Eli est monté en voiture', await E.evaluate(() => window.__game.mode() === 'car'), await E.evaluate(() => [window.__game.near(), window.__game.walker.x, window.__game.walker.y, window.__game.net.carOwner.join()]));
await put(D, 24, 28.5); await sleep(900); await D.evaluate(i => { const g = window.__game, r = g.remotes().find(q => q.id === i); g.sendDuo({ to: i, ox: r.x, oy: r.y, sx: g.walker.x, sy: g.walker.y, h: Math.atan2(r.y - g.walker.y, r.x - g.walker.x), dh: 0 }); }, iE);
await none('cible en voiture : refusé', D, E, A);
await E.evaluate(async () => { const g = window.__game; if (g.mode() !== 'car') return; const c = g.cars[g.driving()]; c.vx = c.vy = c.vf = 0; g.exit(); await new Promise(r => setTimeout(r, 400)); });
// Mise en place des deux prises : D (60,-10) face à E (61,3 ; -10) ; F (60, 12) face à G ; Alice à 5 m derrière D, Bob au nord de D (hors du cône), Chloé au sud d'Eli
await put(D, 60, -10); await put(E, 61.3, -10, Math.PI); await put(A, 55, -10); await put(B, 60, -8.7); await put(C, 61.3, -11.3); await put(F, 60.9, 10.4, 0); await put(G, 60, 12, 0); await sleep(1500);
const all5 = [D, E, A, B, C], pos0 = [await wk(D), await wk(E)];
const tS = Date.now(), at = ms => sleep(Math.max(0, tS + ms - Date.now()));
await D.evaluate(() => window.__game.takedown());
await rawDuo(F, iG);   // F plaque G depuis 1,84 m (même géométrie que le coin de pavillon, mais en terrain dégagé : le témoin de ce refus)
await at(450);
const d0 = await Promise.all([D, E, F, G, A, B, C].map(P => P.evaluate(() => window.__game.duoAll().map(q => [q.from, q.to, q.ox, q.oy, q.h]))));
check('prise D→E et prise F→G vues par tous (deux prises en parallèle), même ancrage partout', d0.every(l => l.length === 2) && d0.every(l => JSON.stringify(l.sort()) === JSON.stringify(d0[0].sort())), JSON.stringify(d0[0]));
check('témoin du coin de pavillon : même géométrie en terrain dégagé, acceptée', d0[3].some(q => q[0] === iF && q[1] === iG));
check('chaque auteur et chaque cible sont dans leur prise, les tierces non', await D.evaluate(() => !!window.__game.duo()) && await E.evaluate(() => !!window.__game.duo()) && await F.evaluate(() => !!window.__game.duo()) && !(await A.evaluate(() => !!window.__game.duo())) && !(await C.evaluate(() => !!window.__game.duo())));
const rootsOf = async code => Promise.all(all5.map(P => P.evaluate(c => window.__game.duoRoot(c), code)));
const agree = async label => {
  const rd = await rootsOf(iD), re = await rootsOf(iE), tc = await Promise.all(all5.map(P => P.evaluate(i => window.__game.duoAll().find(q => q.from === i)?.t ?? -1, iD)));
  const okA = rd.every(r => r && r.act === 8 && dist(r, rd[0]) < 0.1), okB = re.every(r => r && r.act === 9 && dist(r, re[0]) < 0.1), okT = Math.max(...tc) - Math.min(...tc) < 0.12 && Math.min(...tc) > 0;
  check(label, okA && okB && okT, JSON.stringify([rd.map(r => r && [+r.x.toFixed(2), +r.y.toFixed(2)]), re.map(r => r && [+r.x.toFixed(2), +r.y.toFixed(2)]), tc]));
};
await at(750); await agree('instant 1 (0,75 s) : mêmes racines de l\'auteur et de la cible sur les cinq téléphones (0,1 m)');
await E.evaluate(() => window.__game.render()); await E.screenshot({ path: '../qa/t18o-cible-1.jpg', type: 'jpeg', quality: 78 }); await A.evaluate(() => window.__game.render()); await A.screenshot({ path: '../qa/t18o-tierce-1.jpg', type: 'jpeg', quality: 78 });
// Faux étranglements : la cible, une tierce personne et un attaquant dont la fenêtre n'est pas ouverte
await at(1000); await E.evaluate(() => window.__game.sendChoke()); await A.evaluate(() => window.__game.sendChoke()); await at(1300);
check('étranglement forgé par la cible ou par une tierce personne : ignoré', (await Promise.all(all5.map(P => P.evaluate(() => window.__game.duoAll().some(q => q.press))))).every(v => !v));
await at(1600);
check('le bouton ÉTRANGLER est offert à l\'auteur seul', await D.evaluate(() => window.__game.duo().choke) && !(await E.evaluate(() => window.__game.duo().choke)));
await D.evaluate(() => window.__game.takedown());   // l'auteur presse : relayé par le serveur
await at(1900);
check('l\'étranglement est relayé : tous les téléphones le jouent', (await Promise.all(all5.map(P => P.evaluate(i => window.__game.duoAll().some(q => q.from === i && q.press), iD)))).every(Boolean));
await at(2600); await agree('instant 2 (2,6 s, début de la tenue) : mêmes racines sur les cinq téléphones');
await E.evaluate(() => window.__game.render()); await E.screenshot({ path: '../qa/t18o-cible-2.jpg', type: 'jpeg', quality: 78 }); await A.evaluate(() => window.__game.render()); await A.screenshot({ path: '../qa/t18o-tierce-2.jpg', type: 'jpeg', quality: 78 });
const onGround = await Promise.all([D, A, B].map(P => P.evaluate(i => { const r = window.__game.remotes().find(q => q.id === i) ?? window.__game.meBody; return (r.tilt ?? 0); }, iE)));
check('la cible est au sol (inclinaison > 1,3 rad) sur son téléphone et vue ainsi par les autres', (await E.evaluate(() => window.__game.meBody.tilt)) > 1.3 && onGround.every(t => t > 1.3), JSON.stringify(onGround));
// Intouchables : poing, pied, câlin, plaquage forgés sur les deux, depuis des tierces personnes
await A.evaluate(([e, d]) => { const g = window.__game; g.sendPunch(e, 0); g.sendKick(d); g.sendHug(e); }, [iE, iD]); await rawDuo(C, iE); await rawDuo(B, iD); await sleep(600);
check('pendant la prise, poing / pied / câlin / plaquage sur l\'un ou l\'autre sont sans effet', await E.evaluate(() => { const g = window.__game; return !g.meBody.stun && !g.lulled() && g.acts.get(g.net.id)?.kind !== 3; }) && await D.evaluate(() => { const g = window.__game; return !g.meBody.stun && !g.lulled() && g.acts.get(g.net.id)?.kind !== 3 && g.acts.get(g.net.id)?.kind !== 9; }) && (await nDuo(C)) === 2 && await C.evaluate(() => !window.__game.duo()) && await B.evaluate(() => !window.__game.duo()));
// Entrée en voiture impossible pendant la prise ; commandes ignorées
const p1 = [await wk(D), await wk(E)];
await Promise.all([D, E].map(P => P.evaluate(() => { const g = window.__game; g.stick(0, 1); g.enter(); }))); await at(3900);
const p2 = [await wk(D), await wk(E)];
check('pendant la prise, le joystick et « monter en voiture » sont ignorés (auteur et cible immobiles)', dist(p1[0], p2[0]) < 0.05 && dist(p1[1], p2[1]) < 0.05 && await D.evaluate(() => window.__game.mode() === 'foot') && await E.evaluate(() => window.__game.mode() === 'foot'), JSON.stringify([p1, p2]));
await Promise.all([D, E].map(P => P.evaluate(() => window.__game.stick(0, 0))));
await at(5400); await agree('instant 3 (5,4 s, après les trois frappes) : mêmes racines sur les cinq téléphones');
check('les trois frappes au sol sont jouées partout', (await Promise.all(all5.map(P => P.evaluate(i => window.__game.duoAll().find(q => q.from === i)?.taps ?? -1, iD)))).every(n => n === 3));
await E.evaluate(() => window.__game.render()); await E.screenshot({ path: '../qa/t18o-cible-3.jpg', type: 'jpeg', quality: 78 }); await A.evaluate(() => window.__game.render()); await A.screenshot({ path: '../qa/t18o-tierce-3.jpg', type: 'jpeg', quality: 78 });
// Fins : D→E à 7,1 s (pression à 1,6 s), F→G à 6,9 s (sans pression) ; tant qu'elles ne sont pas finies, les deux sont encore pris
const e49 = Date.now() - tS;   // les captures retardent le calendrier : on juge à l'instant réellement atteint (fin attendue de F→G à 5,3 s, de D→E à 7,1 s)
await at(4900);
check(`à ${((Date.now() - tS) / 1000).toFixed(1)} s (avant 5,3 s) les deux prises sont encore en cours : pas de fin anticipée`, Date.now() - tS > 5100 || await D.evaluate(() => !!window.__game.duo()) && await F.evaluate(() => !!window.__game.duo()) && await G.evaluate(() => !!window.__game.duo()), JSON.stringify(await Promise.all([D, E, F, G].map(P => P.evaluate(() => window.__game.duo())))));
await at(5900);
check(`F→G (sans étranglement) est finie à ${((Date.now() - tS) / 1000).toFixed(1)} s (fin attendue à 5,3 s), D→E toujours en cours`, Date.now() - tS < 5600 || await F.evaluate(() => !window.__game.duo()) && await G.evaluate(() => !window.__game.duo()) && await D.evaluate(() => !!window.__game.duo()) && await F.evaluate(() => window.__game.meBody.down === 0));
await at(7900);
check('à 7,9 s : plus aucune prise nulle part, les deux auteurs libres', (await Promise.all([D, E, F, G, A, B, C].map(nDuo))).every(n => n === 0) && await D.evaluate(() => !window.__game.duo() && window.__game.meBody.down === 0) && await F.evaluate(() => !window.__game.duo() && window.__game.meBody.down === 0));
// Refus pendant le délai de l'auteur (D, 1,4 s après la fin) sur Bob ; Eli (protégé 5 s après la fin) visé par Chloé
await rawDuo(D, iB); await rawDuo(C, iE); await sleep(600);
check('délai de l\'auteur et cible protégée : refusés', (await Promise.all([B, E, D, C].map(nDuo))).every(n => n === 0));
await at(9200); const e1 = await wk(E); await E.evaluate(() => window.__game.stick(0, 1)); await sleep(700); const e2 = await wk(E); await E.evaluate(() => window.__game.stick(0, 0));
check('Eli, la cible, est debout et reprend la main', dist(e1, e2) > 0.5 && await E.evaluate(() => window.__game.meBody.tilt === 0 && window.__game.meBody.down === 0));
// Voiture de la circulation sur la personne tenue : la prise s'arrête pour tous, les deux sont projetés (D→B ; le délai de D est passé)
await put(D, 60, -10, 0); await put(B, 60, -8.7); await sleep(900);
const tH = Date.now(); await rawDuo(D, iB); await sleep(1300);
check('D→B acceptée (le délai est passé, Bob n\'est pas protégé)', (await nDuo(A)) === 1);
await B.evaluate(() => window.__game.sendDuoEnd(8, 0, true)); await sleep(800);   // ce que Bob envoie quand une voiture de la circulation le touche (la détection elle-même : duo.mjs, hors ligne)
check('choc de voiture signalé par la personne tenue : la prise s\'arrête pour tous, les deux sont projetés', (await Promise.all([A, C, D, B].map(nDuo))).every(n => n === 0) && await D.evaluate(() => window.__game.meBody.down > 0 || window.__game.meBody.tilt > 0) && await B.evaluate(() => window.__game.meBody.down > 0));
await sleep(6500);
check('puis les deux se relèvent', await D.evaluate(() => window.__game.meBody.down === 0 && window.__game.meBody.tilt === 0) && await B.evaluate(() => window.__game.meBody.down === 0 && window.__game.meBody.tilt === 0));
// Chloé plaque Eli (protection passée) ; Hugo arrive en cours de prise ; Chloé se déconnecte au milieu : Eli est libéré, debout
await sleep(Math.max(0, tS + 14000 - Date.now()));
const H = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }).then(async ctx => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push('Hugo: ' + e)); await p.goto(`http://localhost:${PORT}/#test`); await p.waitForFunction(() => window.__game); return p; });   // page chargée, pas encore connectée
await put(C, 61.3, -11.3, Math.PI / 2); await put(E, 61.3, -10, 0); await sleep(900);
await rawDuo(C, iE); await sleep(500);
check('Chloé→Eli acceptée une fois la protection d\'Eli passée (témoin du refus précédent)', (await nDuo(A)) === 1);
await H.evaluate(([n, c]) => { const g = window.__game; g.begin(n, c); window.__loop = setInterval(() => g.run(1), 16); }, ['Hugo', 0xd8583f]); await H.waitForFunction(() => window.__game.net.online); await sleep(400); const iH = await id(H);
const lj = await Promise.all([H, E, A].map(P => P.evaluate(i => ({ n: window.__game.duoAll().length, t: window.__game.duoAll()[0]?.t ?? -1, root: window.__game.duoRoot(i) }), iE)));
check('Hugo, arrivé en cours de prise, voit la prise au bon instant et au bon endroit', lj[0].n === 1 && Math.abs(lj[0].t - lj[1].t) < 0.3 && lj[0].root && dist(lj[0].root, lj[1].root) < 0.1, JSON.stringify([lj, await H.evaluate(() => [window.__game.net.online, window.__game.net.id, window.__game.remotes().length, JSON.stringify(window.__game.duoAll())])]));
await H.evaluate(() => window.__game.render()); await H.screenshot({ path: '../qa/t18o-arrivee-tardive.jpg', type: 'jpeg', quality: 78 });
await C.close(); await sleep(900);
check('l\'auteur se déconnecte : la prise s\'arrête pour tous, Eli est libéré', (await Promise.all([A, E, H].map(nDuo))).every(n => n === 0) && await E.evaluate(() => !window.__game.duo()));
await sleep(3500);
check('Eli se relève et reprend la main', await E.evaluate(() => window.__game.meBody.down === 0 && window.__game.meBody.tilt === 0));
// Deux plaquages simultanés sur Hugo (par Fay et Gus) : un seul est accepté ; puis Hugo se déconnecte au milieu : le gagnant est libéré
await put(H, 61.3, -10); await put(F, 60, -10, 0); await put(G, 61.3, -11.3, Math.PI / 2); await sleep(1300);
await Promise.all([rawDuo(F, iH), rawDuo(G, iH)]); await sleep(900);
const win = await Promise.all([F, G].map(P => P.evaluate(() => !!window.__game.duo())));
check('deux plaquages simultanés sur la même cible : un seul accepté', win.filter(Boolean).length === 1 && (await nDuo(A)) === 1 && (await nDuo(H)) === 1, JSON.stringify(win));
const W = win[0] ? F : G; await sleep(900); await H.close(); await sleep(900);
check('la cible se déconnecte en pleine prise : le gagnant est libéré, personne ne reste bloqué', (await nDuo(A)) === 0 && await W.evaluate(() => !window.__game.duo() && window.__game.meBody.down === 0));
await W.evaluate(() => window.__game.stick(0, 1)); await sleep(600); const w1 = await wk(W); await sleep(500); const w2 = await wk(W); await W.evaluate(() => window.__game.stick(0, 0));
check('le gagnant reprend la main', dist(w1, w2) > 0.5);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); killSrv(); process.exit(fail ? 1 : 0);
