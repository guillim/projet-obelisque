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
const carA = await A.evaluate(async () => { const g = window.__game; g.setWalker({ x: -17.1, y: -40, vx: 0, vy: 0 }); for (let k = 0; k < 6; k++) { g.run(4); await new Promise(r => setTimeout(r, 120)); } const i = g.near(); g.enter(); await new Promise(r => setTimeout(r, 400)); return { i, mode: g.mode() }; });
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
// B20 : pendant le geste, Chloé a marché vers Bob (et Bob d'un pas vers elle, sur son téléphone) : de 1,2 m, le couple se retrouve à ~0,45 m
const dHug = await C.evaluate(id => { const g = window.__game, r = g.remotes().find(q => q.id === id); return r ? Math.hypot(r.x - g.walker.x, r.y - g.walker.y) : 99; }, bobPos.id);
check('le couple s\'est rapproché pour le câlin (< 0,8 m)', dHug < 0.8, dHug.toFixed(2));
// Personne câlinée ne se fait balayer ni frapper : le bouton PRISE de Chloé ne vise pas Bob (client), et une prise forgée est refusée (serveur)
await C.evaluate(() => window.__game.takedown()); await sleep(350);
check('prise sur un joueur câliné : le client ne vise pas Bob', await C.evaluate(() => window.__game.meBody.lunge === 0) && await B.evaluate(() => window.__game.meBody.down === 0));
await C.evaluate(id => window.__game.raw({ t: 'take', to: id, dx: 1, dy: 0 }), bobPos.id); await C.evaluate(id => window.__game.raw({ t: 'punch', to: id, dx: 1, dy: 0 }), bobPos.id); await sleep(400);
check('prise et coup forgés sur un joueur câliné : refusés par le serveur', await B.evaluate(() => { const g = window.__game; return g.meBody.down === 0 && g.meBody.stagger === 0 && g.lulled(); }));
const x0 = await B.evaluate(() => window.__game.walker.x);
await B.evaluate(() => { const g = window.__game; window.__w = setInterval(() => { g.walker.vx = 0.74; }, 16); }); await sleep(1000);
check('Bob engourdi avance à peine', (await B.evaluate(() => window.__game.walker.x)) - x0 < 1.2);
await C.evaluate(() => window.__game.hug()); await sleep(300);
check('pas de second câlin immédiat (délai serveur)', await B.evaluate(() => { const g = window.__game; return (g.hugged.get(g.net.id) ?? 0) - performance.now() < 4300; }));
await sleep(4200);
check('léthargie terminée après 5 s', await B.evaluate(() => !window.__game.lulled()));
// Coup de poing (T13) : Chloé rejoint Bob et le frappe ; Bob recule sur son propre téléphone (stagger), Alice voit le geste relayé par le serveur.
// Les deux sur l'esplanade est, loin de la circulation (Bob a dérivé jusqu'à la chaussée ouest pendant le câlin).
await B.evaluate(() => { clearInterval(window.__w); window.__game.setWalker({ x: 70, y: -45, vx: 0, vy: 0, h: Math.PI }); });
await C.evaluate(() => window.__game.setWalker({ x: 68.9, y: -45, vx: 0, vy: 0, h: 0 })); await sleep(900);
const bobNow = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await C.evaluate(() => window.__game.punch()); await sleep(350);
const bobHit = await B.evaluate(() => { const g = window.__game; return { stagger: +g.meBody.stagger.toFixed(2), down: g.meBody.down, x: +g.walker.x.toFixed(2) }; });
const seenByAlice = await A.evaluate(id => window.__game.punched.has(id), bobPos.id);
check('coup de poing relayé : Bob recule, Alice voit le geste', bobHit.stagger > 0 && bobHit.x > bobNow.x + 0.05 && seenByAlice, JSON.stringify({ bobHit, bobNow, seenByAlice }));
// Immunité (serveur) : 1 s plus tard Bob est debout mais ne peut pas être refrappé avant 2,5 s ; puis un k=1 forgé par le client est ignoré
// (Chloé est immobile : le serveur décide la force d'après la vitesse qu'il lui connaît) ; enfin un vrai sprint de 0,4 s renverse.
await sleep(1000);
const near = async () => { const bx = await B.evaluate(() => window.__game.walker.x); await C.evaluate(x => window.__game.setWalker({ x: x - 1.1, y: -45, vx: 0, vy: 0, h: 0 }), bx); await sleep(250); return bx; };
await near(); await C.evaluate(() => window.__game.punch()); await sleep(350);
const bob2 = await B.evaluate(() => { const g = window.__game; return { stagger: g.meBody.stagger, down: g.meBody.down }; });
check('immunité : pas de second coup avant 2,5 s', bob2.stagger === 0 && bob2.down === 0, JSON.stringify(bob2));
await sleep(1300); const bx3 = await near();
await C.evaluate(id => window.__game.raw({ t: 'punch', to: id, dx: 1, dy: 0, k: 1 }), bobPos.id); await sleep(350);
const bob3 = await B.evaluate(() => { const g = window.__game; return { stagger: +g.meBody.stagger.toFixed(2), down: g.meBody.down, x: +g.walker.x.toFixed(2) }; });
check('force décidée par le serveur : k forgé à l\'arrêt ne renverse pas, Bob recule seulement', bob3.stagger > 0 && bob3.down === 0 && bob3.x > bx3 + 0.02, JSON.stringify({ bob3, bx3 }));
await sleep(2700); const bx4 = await B.evaluate(() => window.__game.walker.x);
await C.evaluate(x => { const g = window.__game; g.setWalker({ x: x - 7.2, y: -45, vx: 6.2, vy: 0, h: 0 }); window.__s = setInterval(() => { g.walker.vx = 6.2; g.walker.vy = 0; }, 16); }, bx4); await sleep(1000);
await C.evaluate(() => { clearInterval(window.__s); window.__game.punch(); }); await sleep(400);
const bob4 = await B.evaluate(() => { const g = window.__game; return { stagger: g.meBody.stagger, down: +g.meBody.down.toFixed(2), z: +g.meBody.z.toFixed(2) }; });
const chloe4 = await C.evaluate(() => ({ x: +window.__game.walker.x.toFixed(2) }));
check('coup en plein sprint (≥ 5,4 m/s depuis 0,4 s) : Bob est renversé', bob4.down > 0, JSON.stringify({ bob4, chloe4, bx4 }));
// Prise (T14) : Bob se relève du renversement (≈ 4 s) puis est immunisé 2,5 s. D'abord une prise forgée de loin (5 m) : refusée ;
// puis Chloé, à 1 m devant Bob, balaie : Bob tombe sur son téléphone, Chloé glisse au sol sur le sien, Alice voit les deux à terre ;
// aussitôt après, une seconde prise forgée (cadence, cible au sol) est refusée : Bob n'est pas remis au sol, et Chloé se relève la première.
await sleep(7200);
const bobUp = await B.evaluate(() => { const g = window.__game; return { down: g.meBody.down, tilt: +g.meBody.tilt.toFixed(2), immune: +g.meBody.immune.toFixed(2) }; });
check('Bob est debout avant la prise', bobUp.down === 0 && bobUp.tilt === 0, JSON.stringify(bobUp));
const bx5 = await B.evaluate(() => window.__game.walker.x);
await C.evaluate(x => window.__game.setWalker({ x: x - 5, y: -45, vx: 0, vy: 0, h: 0 }), bx5); await sleep(300);
await C.evaluate(id => window.__game.raw({ t: 'take', to: id, dx: 1, dy: 0 }), bobPos.id); await sleep(350);
check('prise forgée hors de portée (5 m) : refusée', await B.evaluate(() => window.__game.meBody.down === 0));
await C.evaluate(x => window.__game.setWalker({ x: x - 1.0, y: -45, vx: 0, vy: 0, h: 0 }, 0), bx5); await sleep(300);
await C.evaluate(() => window.__game.takedown()); await sleep(450);
const bobT = await B.evaluate(() => { const g = window.__game; return { down: +g.meBody.down.toFixed(2), tilt: +g.meBody.tilt.toFixed(2), x: +g.walker.x.toFixed(2) }; });
const chloeT = await C.evaluate(() => { const g = window.__game; return { lunge: +g.meBody.lunge.toFixed(2), x: +g.walker.x.toFixed(2), h: +g.walker.h.toFixed(2) }; });
check('prise relayée : Bob tombe sur son téléphone, Chloé glisse au sol sur le sien', bobT.down > 0 && bobT.tilt > 0.3 && chloeT.lunge > 0 && chloeT.x > bx5 - 1.0 + 0.03, JSON.stringify({ bobT, chloeT, bx5 }));
await C.evaluate(id => window.__game.raw({ t: 'take', to: id, dx: 1, dy: 0 }), bobPos.id); await sleep(500);
const chloeId = await C.evaluate(() => window.__game.net.id);   // (les identifiants ont changé au redémarrage du serveur)
const seenA = await A.evaluate(([b, c]) => { const g = window.__game, R = g.remotes(); const rb = R.find(r => r.id === b), rc = R.find(r => r.id === c); return { bobTilt: rb ? +rb.tilt.toFixed(2) : -1, chloeTake: g.takers.has(c), chloeOnFoot: rc ? rc.m === 0 : false }; }, [bobPos.id, chloeId]);
check('Alice voit Bob au sol et le geste de Chloé', seenA.bobTilt > 0.5 && seenA.chloeTake && seenA.chloeOnFoot, JSON.stringify(seenA));
const bobT2 = await B.evaluate(() => +window.__game.meBody.down.toFixed(2));
check('seconde prise forgée aussitôt (cadence, cible au sol) : refusée, le temps au sol de Bob n\'est pas remis à 3 s', bobT2 < bobT.down - 0.3 && bobT2 > 0, JSON.stringify({ bobT2, bobT }));
await sleep(1200);
const upOrder = await Promise.all([B.evaluate(() => window.__game.meBody.down > 0), C.evaluate(() => window.__game.meBody.lunge === 0)]);
check('Chloé est relevée (≈ 1,7 s) alors que Bob est encore au sol (≈ 3,5 s)', upOrder[0] && upOrder[1], JSON.stringify(upOrder));
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); srv.kill(); process.exit(fail ? 1 : 0);
