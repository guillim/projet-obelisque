// Test multijoueur : 3 téléphones émulés sur le serveur local, puis redémarrage du serveur (reconnexion).
import { lancer } from './navigateur.mjs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { portLibre, surveiller } from './port.mjs';
const PORT = Number(process.env.MULTI_PORT ?? 2599),   // MULTI_PORT : plusieurs worktrees en parallèle
  sleep = ms => new Promise(r => setTimeout(r, ms));
const startServer = () => surveiller(spawn('node', [process.env.LIGHT ? '../server/dist/server-all.cjs' : '../server/dist/server.mjs'], { env: { ...process.env, PORT: String(PORT), ABSENT_MS: '3600000', CLIENT_DIST: process.cwd() + (process.env.LIGHT ? '/dist-cdn' : '/dist'), THREE_DIR: process.cwd() + '/node_modules/three' }, stdio: 'inherit' }));
await portLibre(PORT);
let srv = startServer();
// B89 : quoi qu'il arrive, le serveur de l'essai (ce processus-là seulement) est arrêté
try {
await sleep(700);
// rendu logiciel par défaut : sur la puce graphique, la prise à deux et le coup de pied échouent (T71, B154)
const b = await lancer({ logiciel: true });
const errs = [], pages = [];
// T35 : chaque téléphone rejoint par l'écran d'accueil (caché en mode test, affiché ici) : SE CONNECTER, pseudo tapé, REJOINDRE.
// Le pseudo est tapé tel quel (`typed`) ; `name` est ce que tous doivent lire une fois nettoyé (shared/names.ts).
const sockets = new Map();
const open = async (name) => {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e)); sockets.set(p, 0); p.on('websocket', () => sockets.set(p, sockets.get(p) + 1));
  await p.goto(`http://localhost:${PORT}/#test`); await p.waitForFunction(() => window.__game);
  await p.evaluate(() => { document.getElementById('start').style.display = 'flex'; });
  return p;
};
const join = async (name, color, typed = name) => {
  const p = await open(name);
  await p.evaluate(c => { const g = window.__game; g.setColor(c); g.npcCalm(true); g.balloons.pedCd = 1e9; window.__loop = setInterval(() => g.run(1), 16); }, color);
  await p.tap('#connect'); await p.fill('#pseudo', typed); await p.tap('#valider');
  await p.waitForFunction(() => window.__game.net.online && getComputedStyle(document.getElementById('start')).display === 'none', null, { timeout: 8000 });
  return p;
};
for (const [name, color, typed] of [['Alice', 0xd8583f], ['Bob', 0x3f78c9], ['Chloé', 0x5aa469, '  Chloé ']]) pages.push(await join(name, color, typed));
const [A, B, C] = pages; let fail = 0;
const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
// B105 / T33b : attendre un état posé plutôt qu'un délai fixe (sous charge, les minuteries s'espacent et les instantanés arrivent tard).
// pos(P, id) : position de id vue par le téléphone P (le sien ou un distant interpolé)
const pos = (P, id) => P.evaluate(id => { const g = window.__game, u = id === g.net.id ? g.walker : g.remotes().find(r => r.id === id); return u ? { x: u.x, y: u.y } : null; }, id);
// vuPartout : chaque téléphone voit chaque joueur posé à sa place (5 cm) ; borné à 10 s
const vuPartout = async (want) => { for (let t0 = Date.now(); Date.now() - t0 < 10000; await sleep(50)) {
  const ok = (await Promise.all(pages.flatMap(P => want.map(async ([id, x, y]) => { const q = await pos(P, id); return !!q && Math.hypot(q.x - x, q.y - y) < 0.05; })))).every(Boolean);
  if (ok) return true; } return false; };
// ecartPose : distance entre a et b vue par P une fois le rapprochement commencé (écart à d0, l'écart de départ, de plus de 5 cm) puis
// stable (deux lectures à 150 ms près à 5 mm) ; null si le couple ne bouge pas ou ne se pose pas en 4 s (sinon l'écart de départ, immobile
// avant que le câlin ne déplace personne, passait pour « posé »)
const ecartPose = async (P, a, b, d0) => { let prev = null, parti = false; for (let t0 = Date.now(); Date.now() - t0 < 4000; await sleep(150)) {
  const [u, v] = await Promise.all([pos(P, a), pos(P, b)]); if (!u || !v) continue; const d = Math.hypot(u.x - v.x, u.y - v.y);
  parti ||= Math.abs(d - d0) > 0.05; if (parti && prev && Math.abs(d - prev.d) < 0.005) return { d, x: [u.x, v.x] }; prev = parti ? { d } : null; } return null; };
await sleep(1200);
check('3 joueurs connectés', await C.evaluate(() => window.__game.net.roster.size) === 3);
const namesOn = P => P.evaluate(() => [...window.__game.net.roster.values()].map(r => r.name).sort());
{ const l = await Promise.all(pages.map(namesOn));
  check('T35 : les pseudos tapés (accent compris) sont lus tels quels sur les trois téléphones', l.every(n => JSON.stringify(n) === JSON.stringify(['Alice', 'Bob', 'Chloé'])), JSON.stringify(l)); }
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
const carA = await A.evaluate(async () => { const g = window.__game; g.setWalker({ x: g.cars[0].x + 2.2, y: g.cars[0].y, vx: 0, vy: 0 }); for (let k = 0; k < 6; k++) { g.run(4); await new Promise(r => setTimeout(r, 120)); } const i = g.near(); g.enter(); await new Promise(r => setTimeout(r, 400)); return { i, mode: g.mode() }; });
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
const ouC = () => C.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })), avis = () => C.evaluate(() => document.getElementById('avis').textContent);
const avant = await ouC();
srv.kill(); await sleep(600);
check('T156 : coupure annoncée en une ligne, la partie continue sur place', /Connexion perdue/.test(await avis()), await avis());
check('clients hors ligne après coupure', await A.evaluate(() => !window.__game.net.online));
srv = startServer(); await sleep(4500);
check('reconnexion automatique', await C.evaluate(() => window.__game.net.online && window.__game.net.roster.size === 3), await C.evaluate(() => window.__game.net.roster.size));
{ const apres = await ouC(), d = Math.hypot(apres.x - avant.x, apres.y - avant.y);
  check('T156 : revenue d\'elle-même sans saut, et elle le dit', d < 1 && /revoilà/.test(await avis()), `${d.toFixed(2)} m, ${await avis()}`); }
check('Alice a repris sa voiture', await A.evaluate(() => window.__game.mode() === 'car') && await C.evaluate(i => window.__game.net.carOwner[i] !== -1, carA.i));
// Alice sort : la voiture redevient libre pour tous
await A.evaluate(() => { const g = window.__game; const c = g.cars[g.driving()]; c.vx = c.vy = c.vf = 0; g.exit(); }); await sleep(500);
check('voiture libérée', await C.evaluate(i => window.__game.net.carOwner[i] === -1, carA.i));
// T64 : la prise d'une voiture en ligne est en attente (le serveur n'a pas répondu) quand Alice gagne la porte du passage : ENTRER
// ne part pas, elle finit au volant et peut en sortir
await A.evaluate(i => { const g = window.__game, c = g.cars[i]; g.setWalker({ x: c.x + 1.6, y: c.y + 0.4, vx: 0, vy: 0 }); }, carA.i); await sleep(400);
const demande = await A.evaluate(() => { const g = window.__game, c = g.cabines[g.secrete], q = g.devantPorte(c, 0.66); g.step(2); g.enter(); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); g.step(1); g.enter(); return g.passage().e; });
await sleep(1500);
const pris = await A.evaluate(() => ({ mode: window.__game.mode(), e: window.__game.passage().e, cls: document.body.className }));
check('T64 : demande de voiture en attente, ENTRER ne part pas ; au volant, sans passage', demande === null && pris.mode === 'car' && pris.e === null && !pris.cls.includes('passage'), JSON.stringify([demande, pris]));
await A.evaluate(() => { const g = window.__game; const c = g.cars[g.driving()]; c.vx = c.vy = c.vf = 0; g.exit(); }); await sleep(500);
check('T64 : puis la voiture se libère chez les autres', await C.evaluate(i => window.__game.net.carOwner[i] === -1, carA.i));
// B154 : la voiture qu'Alice vient de lâcher s'arrête à un endroit qui dépend du rythme de la machine (elle roule, heurte la suivante), parfois
// contre Bob : pas la place d'aller au sol, ni de reculer. Le câlin et les coups se jouent donc à un endroit libre et fixe : dans x 24 à 38,
// y -16 à -1, ni décor ni mobilier à moins de 1,5 m, aucune voie de circulation à moins de 3 m ; les voitures, elles, se vérifient ici.
// À x 30, la foule d'ambiance est loin aussi : 2,5 m de Chloé au plus près ; à x 34, trois personnes sont plus près d'elle que Bob (T706).
await B.evaluate(() => window.__game.setWalker({ x: 30, y: -13, vx: 0, vy: 0 })); await sleep(700);
const autour = await B.evaluate(() => { const g = window.__game, w = g.walker; return Math.min(...[...g.cars, ...g.ai.map(c => c.st)].map(c => Math.hypot(c.x - w.x, c.y - w.y))); });
check('Bob posé à un endroit libre : aucune voiture à moins de 9 m', autour > 9, autour.toFixed(1) + ' m');
// Câlin : Chloé rejoint Bob et le câline ; Bob est en léthargie 5 s, Alice voit les cœurs.
const bobPos = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y, id: window.__game.net.id }));
const chloeId0 = await C.evaluate(() => window.__game.net.id);
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.2, y, vx: 0, vy: 0 }), [bobPos.x, bobPos.y]);
// sur le téléphone de Bob, Chloé va de son ancienne place à la nouvelle en 130 ms (interpolation) et peut le bousculer au passage
// (0,32 m mesurés) : une fois arrivée, Bob est reposé à sa place
await sleep(600); await B.evaluate(([x, y]) => window.__game.setWalker({ x, y, vx: 0, vy: 0 }), [bobPos.x, bobPos.y]);
const posee = await vuPartout([[chloeId0, bobPos.x + 1.2, bobPos.y], [bobPos.id, bobPos.x, bobPos.y]]);
// en cas d'échec : qui voit qui où, et le promeneur le plus proche de chacun (ils sont locaux à chaque téléphone et poussent les joueurs)
check('Chloé posée près de Bob, vue ainsi par les trois téléphones', posee, posee ? '' : JSON.stringify({ bobPos, vus: await Promise.all(pages.map(async P => [await pos(P, chloeId0), await pos(P, bobPos.id), await P.evaluate(() => { const g = window.__game, w = g.walker; return +Math.min(...g.peds.map(q => Math.hypot(q.st.x - w.x, q.st.y - w.y))).toFixed(2); })])) }));
await C.evaluate(() => window.__game.hug());
check('Bob est en léthargie', await B.waitForFunction(() => window.__game.lulled(), null, { timeout: 3000 }).then(() => true, () => false));
check('Alice voit le câlin', await A.waitForFunction(id => window.__game.hugged.has(id), bobPos.id, { timeout: 3000 }).then(() => true, () => false));
// Écart des centres pendant l'étreinte (T76, shared/hug.ts : HUG_NEAR 0,33 m le long de l'axe, HUG_SIDE 0,1 m de côté ; 0,45 m avant)
const SERRES = Math.hypot(0.33, 0.1);
// T33b : le couple s'est rejoint (serrés, T76) sur les trois téléphones (celle qui câline a fait la plus grande part), et fait face à l'autre
{
  const chloeId = await C.evaluate(() => window.__game.net.id);
  const [sC, sB, sA] = await Promise.all([C, B, A].map(P => ecartPose(P, chloeId, bobPos.id, 1.2)));   // écart une fois le couple posé, sur chaque téléphone
  check(`câlin : écart final ${SERRES.toFixed(3)} ± 0,07 m sur les trois téléphones (Chloé, Bob, Alice)`, [sC, sB, sA].every(q => q && Math.abs(q.d - SERRES) <= 0.07), JSON.stringify([sC?.d, sB?.d, sA?.d]));
  const bobMoved = Math.abs(sC.x[1] - bobPos.x), chloeMoved = Math.abs(sC.x[0] - (bobPos.x + 1.2));
  check('câlin : celle qui câline fait la plus grande part du chemin (Chloé ' + chloeMoved.toFixed(2) + ' m, Bob ' + bobMoved.toFixed(2) + ' m)', chloeMoved > bobMoved + 0.1 && bobMoved > 0.05);
}
// Pendant la léthargie, le serveur refuse coup de poing et plaquage sur Bob (Alice oublie ce qu'elle sait du câlin pour que la demande parte)
await A.evaluate(([x, y, id]) => { const g = window.__game; g.setWalker({ x: x - 1.1, y, vx: 0, vy: 0, h: 0 }); g.hugged.delete(id); }, [bobPos.x, bobPos.y, bobPos.id]); await sleep(300);
await A.evaluate(id => { const g = window.__game; g.hugged.delete(id); g.punch(); }, bobPos.id); await sleep(400);
await A.evaluate(id => { const g = window.__game; g.hugged.delete(id); g.takedown(); }, bobPos.id); await sleep(700);
check('Bob engourdi par un câlin : le serveur refuse coup et plaquage', await B.evaluate(() => { const b = window.__game.meBody; return b.stag === 0 && b.down === 0 && b.tk === 0 && b.duo === 0; }));
check('plaquage refusé : la prise commencée chez Alice s\'arrête', await A.evaluate(() => window.__game.duo() === null && window.__game.meBody.duo === 0));
await A.evaluate(() => window.__game.setWalker({ x: window.__game.walker.x - 6, vx: 0, vy: 0 }));
const x0 = await B.evaluate(() => window.__game.walker.x);
await B.evaluate(() => { const g = window.__game; window.__w = setInterval(() => { g.walker.vx = 0.74; }, 16); }); await sleep(1000);
check('Bob engourdi avance à peine', (await B.evaluate(() => window.__game.walker.x)) - x0 < 1.2);
await C.evaluate(() => window.__game.hug()); await sleep(300);
check('pas de second câlin immédiat (délai serveur)', await B.evaluate(() => { const g = window.__game; return (g.hugged.get(g.net.id) ?? 0) - performance.now() < 4300; }));
await sleep(4200);
check('léthargie terminée après 5 s', await B.evaluate(() => !window.__game.lulled()));
// Coup de poing (T13) : Chloé frappe Bob ; le serveur vérifie et relaie, Bob titube, Alice voit le geste ; au troisième coup en 3 s, Bob tombe.
await B.evaluate(() => clearInterval(window.__w)); await sleep(300);
const punchBob = async () => { const bp = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })); await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.1, y, vx: 0, vy: 0, h: Math.PI }), [bp.x, bp.y]); await sleep(450);   // du côté où elle était pour le câlin : elle ne traverse pas Bob
  const b0 = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })); await C.evaluate(() => window.__game.punch()); await sleep(350); return b0; };   // b0 : Bob une fois Chloé arrivée (elle a pu le bousculer en passant)
const bp1 = await punchBob();
// T44 : la variante du coup est relayée : Alice voit le même geste que Chloé joue chez elle, et la même réaction que Bob chez lui
const vC = await C.evaluate(() => [window.__game.net.id, window.__game.myAct()]), vB = await B.evaluate(() => window.__game.myAct());
const vA = await A.evaluate(([c, bo]) => [window.__game.acts.get(c)?.[0], window.__game.acts.get(bo)?.[0]], [vC[0], bobPos.id]);
check('coup varié relayé : Alice voit le geste de Chloé et la réaction de Bob tels qu\'ils les jouent', vA[0] === vC[1] && vA[1] === vB && vB >= 0, JSON.stringify({ chloe: vC[1], bob: vB, alice: vA }));
const b1 = await B.evaluate(() => ({ x: window.__game.walker.x, stag: window.__game.meBody.stag, down: window.__game.meBody.down }));
check('Bob titube et recule sous le coup de Chloé', b1.stag > 0 && b1.down === 0 && b1.x < bp1.x - 0.2, JSON.stringify({ bp1, b1 }));
await sleep(800); const b1e = await B.evaluate(() => window.__game.walker.x);
check('recul complet de Bob ≈ 1,1 m (mesuré après le titubement)', bp1.x - b1e > 0.95 && bp1.x - b1e < 1.35, (bp1.x - b1e).toFixed(2) + ' m');
const cId = await C.evaluate(() => window.__game.net.id);
check('Alice voit le geste de Chloé et la réaction de Bob', await A.evaluate(([c, bo]) => window.__game.acts.has(c) && window.__game.acts.has(bo), [cId, bobPos.id]));
await punchBob(); await sleep(300); await punchBob();   // (l'attente de 0,8 s pour mesurer le recul tient lieu de pause)
check('au troisième coup en 3 s, Bob tombe', await B.evaluate(() => window.__game.meBody.down > 0));
// Plaquage (T14) : une fois Bob relevé, Chloé le plaque ; le serveur vérifie et relaie, Bob est au sol, Alice voit les deux gestes.
// Puis Alice tente de le plaquer pendant son immunité (elle oublie ce qu'elle sait de l'immunité) : le serveur refuse.
// attend que Bob soit relevé (au plus 12 s : sous SwiftShader, trois pages ralentissent la boucle)
{ const t0 = Date.now(); await sleep(4000); while (Date.now() - t0 < 12000 && await B.evaluate(() => window.__game.meBody.down > 0 || window.__game.meBody.tilt > 0.05)) await sleep(250); await sleep(300); console.log('Bob relevé après', Date.now() - t0, 'ms'); }
const bp = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
await C.evaluate(([x, y]) => window.__game.setWalker({ x: x + 1.1, y, vx: 0, vy: 0, h: Math.PI }), [bp.x, bp.y]); await sleep(450);
await C.evaluate(() => window.__game.takedown()); await sleep(1000);
// Plaquage au sol à deux (T28) : même séquence chez les trois (ancrage relayé) ; Chloé enchaîne sur l'étranglement, relayé aussi
const duoB = await B.evaluate(() => window.__game.duo()), duoA = await A.evaluate(() => window.__game.duoAll());
check('Chloé met Bob au sol : prise à deux chez Bob (tenu) et chez Chloé (auteur)', duoB && !duoB.from && await C.evaluate(() => window.__game.meBody.duo === 1), JSON.stringify(duoB));
check('Alice voit la prise (même ancrage, même temps à 0,4 s près)', duoA.length === 1 && Math.abs(duoA[0].el - duoB.el) < 0.4, JSON.stringify(duoA));
await C.evaluate(() => window.__game.takedown()); await sleep(500);
check('l\'étranglement de Chloé est relayé à Bob et à Alice', await B.evaluate(() => window.__game.duo()?.choke) && await A.evaluate(() => window.__game.duoAll()[0]?.choke));
for (let n = 0; n < 200 && await B.evaluate(() => window.__game.meBody.duo > 0 || window.__game.meBody.down > 0); n++) await sleep(50);   // lâché, puis relevé (immunité d'1 s ensuite)
check('Bob a tapé trois fois au sol et il est lâché', await A.evaluate(() => window.__game.duoAll().length === 0 || window.__game.duoAll()[0].taps === 3) && await B.evaluate(() => window.__game.meBody.duo === 0));
for (let n = 0; n < 80 && await B.evaluate(() => window.__game.meBody.tilt > 0.3); n++) await sleep(50);
const bq = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y, down: window.__game.meBody.down }));
await A.evaluate(([x, y]) => { const g = window.__game; g.setWalker({ x: x - 1.1, y, vx: 0, vy: 0, h: 0 }); g.safeUntil.clear(); }, [bq.x, bq.y]); await sleep(450);
await A.evaluate(() => { window.__game.safeUntil.clear(); window.__game.takedown(); }); await sleep(900);
check('juste relevé (immunité), le serveur refuse un plaquage sur Bob', bq.down === 0 && await B.evaluate(() => window.__game.meBody.down === 0 && window.__game.meBody.duo === 0), JSON.stringify(bq));
// Coup de pied (T20) : Chloé donne un coup de pied à Bob ; le serveur vérifie et relaie, Bob recule d'environ 1,8 m, Alice voit le geste.
// Puis un coup de poing et, pendant que Bob titube encore, un coup de pied : le serveur le sait (dernier coup relayé), Bob tombe.
await sleep(2500);
const nearBob = async gap => { const p0 = await B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })); await C.evaluate(([x, y, gap]) => window.__game.setWalker({ x: x + gap, y, vx: 0, vy: 0, h: Math.PI }), [p0.x, p0.y, gap]); await sleep(450); return B.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })); };
await A.evaluate(() => { const g = window.__game; g.setWalker({ x: g.walker.x, y: g.walker.y + 9, vx: 0, vy: 0 }); }); await sleep(300);   // T33b : Alice (posée derrière Bob plus haut) l'arrêterait à 0,8 m : on ne traverse plus personne, même projeté
const kb0 = await nearBob(1.4);
const ownK = await C.evaluate(() => { window.__game.kick(); return window.__game.myAct(); }); await sleep(400);
const seenK = await A.evaluate(c => window.__game.acts.get(c)?.[0], cId); await sleep(1100);
const kb1 = await B.evaluate(() => ({ x: window.__game.walker.x, down: window.__game.meBody.down }));
check('Chloé donne un coup de pied à Bob : il recule d\'environ 1,8 m sans tomber', kb1.down === 0 && kb0.x - kb1.x > 1.3 && kb0.x - kb1.x < 2.3, JSON.stringify({ kb0, kb1 }));
check('Alice voit le coup de pied de Chloé (la même variante que chez elle, T44)', [7, 13, 14].includes(ownK) && seenK === ownK, JSON.stringify({ ownK, seenK }));
await sleep(3200);
await nearBob(1.1);
await C.evaluate(() => window.__game.punch()); await sleep(380);
await C.evaluate(() => window.__game.kick()); await sleep(700);
check('coup de pied pendant que Bob titube encore : il tombe', await B.evaluate(() => window.__game.meBody.down > 0 || window.__game.meBody.tilt > 0.5), JSON.stringify(await B.evaluate(() => ({ down: window.__game.meBody.down, stag: window.__game.meBody.stag }))));
{ const t0 = Date.now(); await sleep(4000); while (Date.now() - t0 < 12000 && await B.evaluate(() => window.__game.meBody.down > 0 || window.__game.meBody.tilt > 0.05)) await sleep(250); }
// Promeneurs (T19) : sur le téléphone d'Alice, un promeneur la frappe puis la câline ; Bob voit son promeneur au même endroit faire le même geste.
await sleep(6000);
const aId = await A.evaluate(() => window.__game.net.id);
// Le promeneur est posé à 1 m d'Alice du côté opposé à Bob (Bob se tient à ~0,8 m sur +x) : posé sur +x, il chevauchait Bob,
// dont le corps le repoussait chez Bob seulement (B44 : écart de 0,5–0,6 m entre les deux copies dès le coup)
const placePed = async (i, act) => { const ap = await A.evaluate(([i, act]) => { const g = window.__game, q = g.peds[i]; Object.assign(q.st, { x: g.walker.x, y: g.walker.y + 1.0, vx: 0, vy: 0, h: -Math.PI / 2 }); Object.assign(q, { wait: 3, stag: 0, down: 0, tilt: 0, lull: 0 }); g.npcAct(i, act, -2); return { x: q.st.x, y: q.st.y }; }, [i, act]); return ap; };
await A.evaluate(() => { window.__game.npcTrace.out = null; }); await B.evaluate(() => { window.__game.npcTrace.in = null; });
const t0P = Date.now(), pp = await placePed(4, 1);
// Au moment du coup : pose du promeneur d'Alice quand elle annonce le coup (npcTrace.out), contre celle de la copie de Bob une fois
// la pose relayée rejointe (fondu de 0,3 s ; il la tient ensuite au moins 1 s).
let sentP = null; for (let k = 0; k < 40 && !(sentP = await B.evaluate(() => window.__game.npcTrace.in)); k++) await sleep(25);
await sleep(350);
const outP = await A.evaluate(() => window.__game.npcTrace.out);
const atHit = await B.evaluate(([id, o]) => { const g = window.__game, q = g.peds[4].st; return { act: g.acts.has(id), ped: g.pedAct[4], d: o ? Math.hypot(q.x - o.x, q.y - o.y) : 99 }; }, [aId, outP]);
check('Bob voit le même promeneur frapper Alice, au même endroit (au moment du coup)', !!sentP && sentP.i === 4 && outP?.i === 4 && atHit.act && atHit.ped >= 0 && atHit.d < 0.6, JSON.stringify({ pp, outP, atHit }));
await sleep(Math.max(0, 900 - (Date.now() - t0P)));
check('un promeneur frappe Alice : elle titube', await A.evaluate(() => { const b = window.__game.meBody; return b.stag > 0 || b.pc.n > 0; }));
// Écart 900 ms après : les deux copies divergent par construction. Chez Alice, le promeneur la poursuit pendant qu'elle titube en
// arrière (sa simulation locale) ; chez Bob, la copie tient la pose relayée (le recul d'Alice lui arrive par ses instantanés, pas
// la poursuite). D'où une tolérance plus large que l'écart au moment du coup.
const pa = await A.evaluate(() => { const q = window.__game.peds[4].st; return { x: q.x, y: q.y }; });
const drift = await B.evaluate(([x, y]) => { const q = window.__game.peds[4].st; return Math.hypot(q.x - x, q.y - y); }, [pa.x, pa.y]);
check('900 ms après, la copie de Bob reste près du promeneur d\'Alice (dérive < 1 m)', drift < 1.0, JSON.stringify({ pa, drift }));
await sleep(1500); await placePed(9, 3); await sleep(1600);
check('un promeneur câline Alice : elle est engourdie, Bob voit les cœurs', await A.evaluate(() => window.__game.lulled()) && await B.evaluate(id => window.__game.hugged.has(id), aId));
// Voiture de la circulation (T21) : Chloé se plante devant une voiture automatique (le serveur la fait s'arrêter), va à la portière,
// monte ; le serveur lui attribue une place de réserve ; Alice la voit au volant de cette voiture, sortie de la circulation.
let kAi = -1;
for (let n = 0; n < 120 && kAi < 0; n++) { await sleep(250); kAi = await C.evaluate(() => window.__game.ai.findIndex(a => a.lane === 0 && a.gone === 0 && Math.abs(a.st.x + 101) < 4 && a.st.y < 95 && a.st.y > 45 && Math.abs(a.st.h + Math.PI / 2) < 0.1)); }
const ai0 = await C.evaluate(k => ({ x: window.__game.ai[k].st.x, y: window.__game.ai[k].st.y }), kAi);
await C.evaluate(([x, y]) => window.__game.setWalker({ x, y, h: Math.PI / 2, vx: 0, vy: 0 }, Math.PI / 2), [ai0.x, ai0.y - 30]);
await sleep(6500);
const aiStop = await C.evaluate(k => { const a = window.__game.ai[k].st; return { x: a.x, y: a.y, h: a.h, v: window.__game.ai[k].v }; }, kAi);
await C.evaluate(([x, y, h]) => window.__game.setWalker({ x: x - Math.sin(h) * 2, y: y + Math.cos(h) * 2 - 1.5, vx: 0, vy: 0 }), [aiStop.x, aiStop.y, aiStop.h]);
await sleep(1500);
const nearAi = await C.evaluate(() => window.__game.near() - window.__game.cars.length);
await C.evaluate(() => window.__game.enter()); await sleep(1500);
const cTook = await C.evaluate(() => ({ mode: window.__game.mode(), j: window.__game.driving(), id: window.__game.net.id }));
check('Chloé arrête une voiture de la circulation et y monte (place de réserve)', kAi >= 0 && aiStop.v < 0.2 && nearAi === kAi && cTook.mode === 'car' && cTook.j >= 6, JSON.stringify({ kAi, aiStop, nearAi, cTook }));
const seenAi = await A.evaluate(([j, id, k]) => { const g = window.__game, r = g.remotes().find(q => q.id === id); return { owner: g.net.carOwner[j], src: g.net.carSrc[j], gone: g.ai[k].gone > 0, car: r?.car }; }, [cTook.j, cTook.id, kAi]);
check('Alice voit Chloé au volant de la voiture prise, sortie de la circulation', seenAi.owner === cTook.id && seenAi.car === cTook.j && seenAi.gone && Math.floor(seenAi.src / 1000) === kAi, JSON.stringify(seenAi));
// Émoticône (T23) : l'émoji d'Alice est vu par Bob au-dessus d'elle ; une seconde émoticône dans la même seconde est refusée
const ok1 = await A.evaluate(() => window.__game.emote(1)), ok2 = await A.evaluate(() => window.__game.emote(5)); await sleep(600);
const seenE = await B.evaluate(id => window.__game.emotes().filter(([k]) => k === id), aId);
check('Bob voit l\'émoji d\'Alice (cœur), un seul par seconde', ok1 && !ok2 && seenE.length === 1 && seenE[0][1] === 1, JSON.stringify({ ok1, ok2, seenE }));
// Ami (T22) : Alice câline un promeneur, il devient son ami (Bob le voit la suivre) ; Bob frappe Alice, l'ami d'Alice frappe Bob
// (décidé chez Alice, vérifié par le serveur, Bob s'applique l'effet).
// Promeneur 2 et place à y = 12, pas un personnage (T856a) : le touriste tient son poste en (34 ; 20), où Alice câlinait, et un personnage
// (rangs RANGS, shared/comportements/caracteres/postes.ts) ne devient l'ami de personne.
const bId = await B.evaluate(() => window.__game.net.id);
for (const P of [A, B]) await P.evaluate(() => { const m = window.__game.minds[2]; m.calm = false; });
await A.evaluate(() => { const g = window.__game; g.setWalker({ x: 34, y: 12, vx: 0, vy: 0, h: Math.PI / 2 }, Math.PI / 2); const q = g.peds[2]; Object.assign(q.st, { x: 34, y: 13.2, vx: 0, vy: 0, h: -Math.PI / 2 }); Object.assign(q, { wait: 3, stag: 0, down: 0, tilt: 0, lull: 0 }); });
await B.evaluate(() => { const g = window.__game; Object.assign(g.meBody.fly, { ph: 0, alt: 0, t: 0 }); g.setWalker({ x: 45, y: 10, vx: 0, vy: 0, h: 0 }); });   // Bob a lâché son ballon (T25)
await sleep(300); await A.evaluate(() => { const g = window.__game; g.hugged.clear(); g.hug(); Object.assign(g.minds[2], { mode: 0, act: 0 }); }); await sleep(800);
const fA = await A.evaluate(() => window.__game.friends()), fB = await B.evaluate(() => window.__game.friends());
check('Alice câline un promeneur : il devient son ami, Bob le voit la suivre', fA.some(f => f.j === 2 && f.fl === -2) && fB.some(f => f.j === 2 && f.fl === -100 - aId), JSON.stringify({ fA, fB }));
await sleep(5200);                                                                  // fin de la léthargie du promeneur
await B.evaluate(() => { const g = window.__game; g.setWalker({ x: 35.1, y: 12, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.send(); }); await sleep(600);
const pcT = await B.evaluate(() => { const g = window.__game; for (const q of g.peds) if (Math.hypot(q.st.x - 35, q.st.y - 12) < 5) { q.st.x -= 30; q.tx = q.st.x; }   // chez Bob, aucun de ses promeneurs à portée : le coup vise Alice
  g.setWalker({ x: 35.1, y: 12, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.send(); g.punch(); return g.meBody.pc.t; });
let hitB = null; for (let n = 0; n < 24 && !hitB; n++) { await sleep(250); hitB = await B.evaluate(t => { const g = window.__game, b = g.meBody; return b.pc.t !== t || b.stag > 0 || b.tk > 0 || b.down > 0 ? { pc: b.pc.n, stag: b.stag, tk: b.tk, down: b.down } : null; }, pcT); }
const defA = await A.evaluate(() => { const m = window.__game.minds[2]; return { mode: m.mode, act: m.act, to: m.to, fr: m.fr, stag: window.__game.meBody.stag }; });
check('Bob frappe Alice : l\'ami d\'Alice le frappe (ou le plaque) en retour', !!hitB, JSON.stringify({ hitB, defA, bId }));
// Revue T22 : le serveur ne croit pas une défense ('guard') sur parole. Alice envoie des défenses forgées (message brut) ; Bob compte celles
// qui lui parviennent, et les messages 'npc' qu'il émet (recevoir une défense relayée ne doit rien renvoyer).
await A.evaluate(() => { window.__game.minds[2].calm = true; });                 // son ami ne défend plus de lui-même : seules les défenses forgées comptent
await B.evaluate(() => { const g = window.__game, o = g.net.onGuard; window.__gc = 0; window.__npcOut = 0; g.net.onGuard = (...a) => { if (a[2] === g.net.id) window.__gc++; o(...a); };
  const send = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { try { if (JSON.parse(d).t === 'npc') window.__npcOut++; } catch { /* binaire */ } return send.call(this, d); }; });
for (const P of [A, B]) await P.evaluate(() => { const g = window.__game, o = g.net.onPunch; window.__hit = 0; g.net.onPunch = (...a) => { if (a[1] === g.net.id && a[2] > 0) window.__hit++; o(...a); }; });   // coups de joueur reçus
await sleep(6500);                                                                  // Bob debout, hors immunité
const clearPeds = (P, keep) => P.evaluate(keep => { const g = window.__game; g.peds.forEach((q, j) => { if (j !== keep && Math.hypot(q.st.x - 35, q.st.y - 12) < 6) { q.st.x -= 30; q.tx = q.st.x; } }); }, keep);
const face = async () => {                                                          // Alice et Bob face à face, à 1,1 m
  await A.evaluate(() => { const g = window.__game; g.setWalker({ x: 34, y: 12, vx: 0, vy: 0, h: 0 }, 0); g.send(); });
  await B.evaluate(() => { const g = window.__game; g.setWalker({ x: 35.1, y: 12, vx: 0, vy: 0, h: Math.PI }, Math.PI); g.send(); });
  await clearPeds(A, 2); await clearPeds(B, -1); await sleep(500);
};
const bobHitsAlice = async () => { const t = await A.evaluate(() => window.__hit); await B.evaluate(() => { const g = window.__game; g.send(); g.punch(); }); await sleep(900); return A.evaluate(t => window.__hit > t, t); };
// Pose plausible d'une défense : depuis la position de l'ami chez Alice, 0,9 m vers Bob, tournée vers lui
const pose = async () => { const f = await A.evaluate(() => { const q = window.__game.peds[2].st; return [q.x, q.y]; }), w = await B.evaluate(() => [window.__game.walker.x, window.__game.walker.y]);
  const d = Math.hypot(w[0] - f[0], w[1] - f[1]) || 1, x = f[0] + (w[0] - f[0]) / d * 0.9, y = f[1] + (w[1] - f[1]) / d * 0.9; return { i: 2, to: bId, k: 1, c: 0, x, y, h: Math.atan2(w[1] - y, w[0] - x), reach: Math.hypot(w[0] - x, w[1] - y) }; };
const forge = o => A.evaluate(o => window.__game.wire({ t: 'guard', ...o }), o), gc = () => B.evaluate(() => window.__gc);
await face();
const hit1 = await bobHitsAlice();
let P0 = await pose(), g0 = await gc();
await forge({ ...P0, i: 20 }); await sleep(500);                                    // promeneur 20 : pas un ami d'Alice
await forge({ ...P0, h: P0.h + Math.PI }); await sleep(500);                        // dos tourné à Bob : hors du cône
const gA = await gc();
check('défense forgée refusée : pas son ami, ou dos tourné à la cible', hit1 && gA === g0, JSON.stringify({ hit1, g0, gA, P0 }));
P0 = await pose(); await forge(P0); await sleep(450);
const gB = await gc(), npcOut = await B.evaluate(() => window.__npcOut);
check('défense valide (son ami, à portée, Bob venait de la frapper) acceptée, et Bob ne la renvoie pas', gB === gA + 1 && npcOut === 0, JSON.stringify({ gA, gB, npcOut, P0 }));
await forge(await pose()); await sleep(500);                                        // 0,45 s après : délai du coup de poing de l'ami (comme tout le monde)
const gC = await gc();
check('deuxième coup de l\'ami avant son délai : refusé', gC === gB, JSON.stringify({ gB, gC }));
await sleep(600);
{ const q = await pose(), w = await B.evaluate(() => [window.__game.walker.x, window.__game.walker.y]);   // pose près de Bob mais à plus de 3 m de l'ami
  const far = { ...q, x: w[0] + 1.2, y: w[1], h: Math.PI }; await forge(far); await sleep(500);
  const gD = await gc(); check('défense annoncée loin de la position relayée de l\'ami : refusée', gD === gC, JSON.stringify({ gC, gD, far, q })); }
await sleep(7000);                                                                  // plus de 8 s depuis le coup de Bob
await face(); const gE0 = await gc(); await forge(await pose()); await sleep(500);
const gE = await gc();
check('plus de 8 s après l\'attaque : défense refusée', gE === gE0, JSON.stringify({ gE0, gE }));
// Alice frappe Bob, Bob riposte : Alice n'est pas une victime, son ami ne peut pas s'en mêler
await face();
const bt = await B.evaluate(() => window.__hit);
await A.evaluate(() => { const g = window.__game; g.send(); g.punch(); }); await sleep(900);
const aHit = await B.evaluate(t => window.__hit > t, bt);
await face(); const hit2 = await bobHitsAlice();
const gF0 = await gc(); await forge(await pose()); await sleep(500);
const gF = await gc();
check('Alice a frappé Bob la première : la défense de son ami est refusée', aHit && hit2 && gF === gF0, JSON.stringify({ aHit, hit2, gF0, gF }));
// Ballon cœur (T25), après les combats (Bob en l'air ne peut être ni frappé ni défendu) : Bob attrape le ballon du terre-plein ; Alice le voit monter et le ballon disparaître du poteau
await B.evaluate(() => { const g = window.__game; g.setWalker({ x: -8.5, y: 27, vx: 0, vy: 0, h: 0 }); }); await sleep(1500);   // Bob remis de ses coups plus haut (titubement)
const tPris3 = Date.now(); const bGrab = await B.evaluate(() => { const g = window.__game; g.grabBalloon(); return { ph: g.meBody.fly.ph, near: g.nearBal() }; });
await sleep(4000);
const bAlt = await B.evaluate(() => window.__game.meBody.fly.alt);
const seenBal = await A.evaluate(id => { const g = window.__game, r = g.remotes().find(q => q.id === id); return { fy: r?.fy ?? -1, bh: r?.bh ?? -1, left: g.balloons.left[3] }; }, bobPos.id);
check('Alice voit Bob monter au ballon (hauteur relayée) et le poteau vide', bGrab.ph === 1 && seenBal.fy > 2 && Math.abs(seenBal.fy - bAlt) < 2.5 && seenBal.bh === 1 && seenBal.left > 0, JSON.stringify({ bGrab, bAlt, seenBal }));
// Ballons tenus par le serveur (revue T25) : Alice prend le ballon du poteau 2 ; Chloé, qui le voit encore (message en route), le demande
// juste après : le serveur refuse, son envol est annulé aussitôt. Un seul ballon, un seul passager.
for (const P of [A, C]) await P.evaluate(() => { clearInterval(window.__d); const g = window.__game; if (g.mode() === 'car') g.exit(); });
await sleep(800);
await A.evaluate(() => window.__game.setWalker({ x: 71, y: 4, vx: 0, vy: 0, h: 0 })); await C.evaluate(() => { const g = window.__game; g.setWalker({ x: 73.1, y: 4.3, vx: 0, vy: 0, h: Math.PI }); });
await sleep(500);
const tPris2 = Date.now(); const aNear = await A.evaluate(() => { const g = window.__game; g.grabBalloon(); return { near: g.nearBal(), ph: g.meBody.fly.ph, mode: g.mode() }; });
await sleep(300);
const cTry = await C.evaluate(() => { const g = window.__game, seen = g.balloons.left[2]; g.balloons.left[2] = 0; g.run(1); const near = g.nearBal(); g.grabBalloon(); return { seen, near, ph: g.meBody.fly.ph }; });
await sleep(1500);
const race = await Promise.all([A, C].map(P => P.evaluate(() => ({ ph: window.__game.meBody.fly.ph, alt: +window.__game.meBody.fly.alt.toFixed(2), z: +window.__game.meBody.z.toFixed(2) }))));
check('même ballon demandé par Chloé après Alice : le serveur refuse, Chloé retombe, Alice monte', aNear.ph === 1 && cTry.seen > 0 && cTry.near === 2 && cTry.ph === 1 && race[0].ph !== 0 && race[0].alt > 1 && race[1].ph === 0 && race[1].alt === 0 && race[1].z === 0, JSON.stringify({ aNear, cTry, race }));
// Arrivée en cours de partie : le serveur donne l'état des poteaux (vides : 2 et 3 ; garnis : 0 et 1)
// T35 : pseudo refusé sur le téléphone de Denis (message, aucune connexion), puis pseudo avec accents, apostrophe, tiret et espaces en trop
const D = await open('Denis');
await D.evaluate(() => { const g = window.__game; g.setColor(0x9a6ad0); g.npcCalm(true); g.balloons.pedCd = 1e9; window.__loop = setInterval(() => g.run(1), 16); });
await D.tap('#connect'); await D.fill('#pseudo', '<b>Denis</b>'); await D.tap('#valider'); await sleep(700);
const refus = await D.evaluate(() => ({ msg: document.getElementById('pseudoMsg').textContent, step: document.getElementById('start').dataset.step, on: window.__game.net.online }));
check('T35 : pseudo non valable refusé avec un message, aucune connexion ouverte', /refusé/.test(refus.msg) && refus.step === 'pseudo' && !refus.on && sockets.get(D) === 0 && (await C.evaluate(() => window.__game.net.roster.size)) === 3, JSON.stringify({ refus, ws: sockets.get(D) }));
// 16 caractères tapés (le champ n'en accepte pas plus), 13 une fois nettoyé
await D.fill('#pseudo', " Denis  d'Été-2 "); await D.press('#pseudo', 'Enter');
await D.waitForFunction(() => window.__game.net.online, null, { timeout: 8000 });
await sleep(1200);
{ const l = await Promise.all([A, B, C, D].map(namesOn)), want = ['Alice', 'Bob', 'Chloé', "Denis d'Été-2"];
  check('T35 : pseudo tapé avec accents, apostrophe et tiret, validé par Entrée, lu nettoyé sur les quatre téléphones', l.every(n => JSON.stringify(n) === JSON.stringify(want)), JSON.stringify(l)); }
// T35 : le serveur applique la même règle à un client qui ne passerait pas par l'écran d'accueil (balise, texte trop long) : nom du générateur à la place
{ const got = [];
  for (const bad of ['<img src=x onerror=1>', 'x'.repeat(40)]) {
    const w = new WebSocket(`ws://localhost:${PORT}/ws`); let id = -1, nm = null;
    await new Promise(res => { w.onopen = () => w.send(JSON.stringify({ t: 'hello', v: 1, name: bad, color: 0, pf: 0 })); w.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'welcome') id = m.id; if (m.t === 'roster' && id >= 0) { const r = m.l.find(q => q[0] === id); if (r) { nm = r[1]; res(); } } }; setTimeout(res, 3000); });
    w.close(); got.push(nm);
  }
  check('T35 : le serveur remplace un pseudo non valable par un nom du générateur', got.every((n, k) => typeof n === 'string' && /^[\p{L}]+ [\p{L}]+$/u.test(n) && n.length <= 16), JSON.stringify(got));
  await sleep(600); }
// T57 : le reste attendu se compte depuis l'instant de chaque prise (60 s − temps écoulé, 1,5 s de marge pour le message), pas « plus de 30 s »
// (sous charge, plus de 30 s passaient entre la prise et l'arrivée de Denis) ; l'horloge de Denis ne peut que retarder, d'où ≤ 60
const dLeft = await D.evaluate(() => window.__game.balloons.left.map(v => +v.toFixed(1))), reste = t => 60 - (Date.now() - t) / 1000;
check('un joueur qui arrive voit les poteaux vides et garnis comme les autres', dLeft[0] === 0 && dLeft[1] === 0 && dLeft[2] >= reste(tPris2) - 1.5 && dLeft[3] >= reste(tPris3) - 1.5 && dLeft[2] > 0 && dLeft[3] > 0 && dLeft[2] <= 60 && dLeft[3] <= 60, JSON.stringify({ dLeft, attendu: [reste(tPris2), reste(tPris3)].map(v => +v.toFixed(1)) }));
// Un promeneur prend un ballon en ligne (mêmes règles pour tous) : accordé par le serveur, tout le monde le voit s'envoler au poteau 1
await A.evaluate(() => { const g = window.__game, q = g.peds[5].st; q.x = 35.9; q.y = -64.2; q.vx = q.vy = 0; g.pedFly(5, 1); });
await sleep(2500);
const pedSeen = await Promise.all([B, C, D].map(P => P.evaluate(() => { const g = window.__game, q = g.peds[5]; return { ph: q.fly.ph, alt: +q.fly.alt.toFixed(2), d: +Math.hypot(q.st.x - 35, q.st.y + 64).toFixed(2), left: g.balloons.left[1] > 0 }; })));
check('en ligne, un promeneur s\'envole au ballon, vu par tous au même poteau', pedSeen.every(r => r.ph !== 0 && r.alt > 0.3 && r.d < 2 && r.left), JSON.stringify(pedSeen));
// T33b (revue) : câlin en ligne, sans dépendre de l'ordre d'arrivée (rôles tournés), sur les trois téléphones : on ne traverse pas son partenaire après le câlin,
// un joueur qui court finit à 0,45 m (pas dedans), deux joueurs qui courent l'un vers l'autre ne se croisent pas, un promeneur qui câline un joueur est vu par les autres.
{
  await sleep(9000);
  for (let k = 0; k < 40 && (await Promise.all(pages.map(P => P.evaluate(() => window.__game.meBody.fly.ph !== 0 || window.__game.mode() !== 'foot')))).some(Boolean); k++) await sleep(1000);   // plus personne au ballon ni en voiture
  const ids3 = await Promise.all(pages.map(P => P.evaluate(() => window.__game.net.id)));
  await Promise.all(pages.map(P => P.evaluate(() => { const g = window.__game; g.npcCalm(true); for (let i = 0; i < g.peds.length; i++) { const q = g.peds[i]; Object.assign(q.st, { x: 60 + (i % 6) * 3, y: 100 + Math.floor(i / 6) * 3, vx: 0, vy: 0 }); q.wait = 60; }
    window.__keyOf = id => id <= -1000 ? g.peds[-1000 - id].st : id === g.net.id ? g.walker : g.remotes().find(r => r.id === id);
    window.__rec = (a, c, ms, n) => new Promise(res => { let fr = 0, l0 = performance.now(), raf = 0; const boucle = () => { const t1 = performance.now(); fr = Math.max(fr, t1 - l0); l0 = t1; raf = requestAnimationFrame(boucle); }; raf = requestAnimationFrame(boucle); const out = [], t = setInterval(() => { const u = window.__keyOf(a), v = window.__keyOf(c); out.push({ d: u && v ? Math.hypot(u.x - v.x, u.y - v.y) : null, s: u && v ? Math.sign(u.x - v.x) : 0, a: u && v ? Math.atan2(u.y - v.y, u.x - v.x) : 0, p: g.posing.size > 0, t: performance.now() }); if (out.length >= n) { clearInterval(t); cancelAnimationFrame(raf); out[out.length - 1].fr = fr; res(out); } }, ms); }); })));
  const place = (P, x, y, h) => P.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]);
  const park = P => P.evaluate(() => { const g = window.__game; for (let i = 0; i < g.peds.length; i++) Object.assign(g.peds[i].st, { x: 60 + (i % 6) * 3, y: 100 + Math.floor(i / 6) * 3, vx: 0, vy: 0 }); });
  const key = (P, down, code) => P.evaluate(([down, code]) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: 'w' })), [down, code]);
  const endOf = r => { let i = r.length - 1; while (i > 0 && !r[i].p) i--; return i; };           // dernier relevé du geste
  const ok = (v, lo, hi) => v !== null && v >= lo && v <= hi;
  // B105 : écart de fin de geste = dernier relevé du geste où le couple est posé (deux relevés de suite à 1 cm près), pas le dernier relevé
  // tout court : un relevé tardif (téléphone chargé) tombait en plein mouvement. Jamais posé pendant le geste : null, donc échec.
  const posé = r => { for (let i = endOf(r); i > 0; i--) if (r[i].p && r[i - 1].p && r[i].d !== null && r[i - 1].d !== null && Math.abs(r[i].d - r[i - 1].d) < 0.01) return r[i].d; return null; };
  const fire = (P, id) => P.evaluate(id => new Promise(res => { const g = window.__game, t0 = performance.now(), t = setInterval(() => { if (g.nearPlayer() === id) { g.hug(); clearInterval(t); res(true); } else if (performance.now() - t0 > 4000) { clearInterval(t); res(false); } }, 8); }), id);
  const roles = [[0, 2, 1], [2, 0, 1], [1, 2, 0]];           // [qui câline, qui est câliné, témoin] : tous les ordres d'arrivée jouent chaque rôle
  for (const [xi, yi, zi] of roles.slice(0, 2)) {
    const [X, Y, Z] = [pages[xi], pages[yi], pages[zi]], xid = ids3[xi], yid = ids3[yi], tag = `${['Alice', 'Bob', 'Chloé'][xi]}→${['Alice', 'Bob', 'Chloé'][yi]}`;
    // (a) coureur : X sprinte vers Y immobile et câline dès qu'il est à portée
    await place(Y, -30, -60, Math.PI); await place(X, -40, -60, 0); await place(Z, -35, -50, -1.57); await vuPartout([[yid, -30, -60], [xid, -40, -60], [ids3[zi], -35, -50]]);
    const rs = pages.map(P => P.evaluate(([a, c]) => window.__rec(a, c, 50, 70), [xid, yid]));
    await key(X, true, 'KeyW'); const f = await fire(X, yid); await sleep(1200); await key(X, false, 'KeyW');
    const [rX, rY, rZ] = await Promise.all([rs[xi], rs[yi], rs[zi]]), gap = posé, mn = r => Math.min(...r.slice(0, endOf(r) + 1).map(q => q.d ?? 9));
    check(`câlin d'un joueur qui court (${tag}) : écart en fin de geste ${SERRES.toFixed(3)} ± 0,07 m sur les trois téléphones (${gap(rX)?.toFixed(2)} / ${gap(rY)?.toFixed(2)} / ${gap(rZ)?.toFixed(2)}), jamais sous ${(SERRES - 0.09).toFixed(2)} m chez les deux (${mn(rX).toFixed(2)} / ${mn(rY).toFixed(2)})`, f && ok(gap(rX), SERRES - 0.07, SERRES + 0.07) && ok(gap(rY), SERRES - 0.07, SERRES + 0.07) && ok(gap(rZ), SERRES - 0.1, SERRES + 0.1) && mn(rX) >= SERRES - 0.09 && mn(rY) >= SERRES - 0.09);
    // (b) puis X pousse le stick vers Y juste après le geste : on ne le traverse pas, sur les trois téléphones
    await sleep(1000); await X.evaluate(id => { const g = window.__game, y = g.remotes().find(r => r.id === id); g.setWalker({ vx: 0, vy: 0, h: Math.atan2(y.y - g.walker.y, y.x - g.walker.x) }, Math.atan2(y.y - g.walker.y, y.x - g.walker.x)); }, yid);
    const rt = pages.map(P => P.evaluate(([a, c]) => window.__rec(a, c, 50, 28), [xid, yid])); await key(X, true, 'KeyW'); await sleep(1300); await key(X, false, 'KeyW');
    const [tX, tY, tZ] = await Promise.all([rt[xi], rt[yi], rt[zi]]);
    check(`${tag} : après le câlin, marcher sur son partenaire ne le traverse pas (plus près ${Math.min(...tX.map(q => q.d)).toFixed(2)} / ${Math.min(...tY.map(q => q.d)).toFixed(2)} / ${Math.min(...tZ.map(q => q.d)).toFixed(2)} m, ≥ 0,7 ; contourné au besoin, sans saut de côté)`, [tX, tY, tZ].every(r => Math.min(...r.map(q => q.d)) >= 0.7 && r.every((q, i) => !i || Math.abs(Math.atan2(Math.sin(q.a - r[i - 1].a), Math.cos(q.a - r[i - 1].a))) < 1)), JSON.stringify(await Promise.all(pages.map(P => P.evaluate(([a, c]) => [a, c].map(i => { const q = window.__keyOf(i); return q && [+q.x.toFixed(2), +q.y.toFixed(2)]; }), [xid, yid])))));
    await sleep(9000);
  }
  // (c) deux joueurs courent l'un vers l'autre, l'un câline à portée : ils ne se croisent pas et finissent près de 0,45 m
  for (const [xi, yi, zi] of roles.slice(0, 2)) {
    const [X, Y, Z] = [pages[xi], pages[yi], pages[zi]], xid = ids3[xi], yid = ids3[yi], tag = `${['Alice', 'Bob', 'Chloé'][xi]}↔${['Alice', 'Bob', 'Chloé'][yi]}`;
    await place(Y, -30, -60, Math.PI); await place(X, -40, -60, 0); await place(Z, -35, -50, -1.57); await vuPartout([[yid, -30, -60], [xid, -40, -60], [ids3[zi], -35, -50]]);
    const rs = pages.map(P => P.evaluate(([a, c]) => window.__rec(a, c, 50, 80), [xid, yid])); await key(X, true, 'KeyW'); await key(Y, true, 'KeyW');
    const f = await fire(X, yid); await sleep(1500); await key(X, false, 'KeyW'); await key(Y, false, 'KeyW');
    const [rX, rY, rZ] = await Promise.all([rs[xi], rs[yi], rs[zi]]), gap = posé, mn = r => Math.min(...r.slice(0, endOf(r) + 1).map(q => q.d ?? 9)), sw = r => r.slice(0, endOf(r) + 1).some(q => q.s > 0);
    check(`deux joueurs courent l'un vers l'autre (${tag}) : jamais sous ${(SERRES - 0.15).toFixed(2)} m (${mn(rX).toFixed(2)} / ${mn(rY).toFixed(2)}), pas de côtés échangés, fin de geste ${gap(rX)?.toFixed(2)} / ${gap(rY)?.toFixed(2)} / ${gap(rZ)?.toFixed(2)} m dans ${(SERRES - 0.07).toFixed(2)}–${(SERRES + 0.07).toFixed(2)} (T76 : place commune donnée par le serveur)`, f && mn(rX) >= SERRES - 0.15 && mn(rY) >= SERRES - 0.15 && !sw(rX) && !sw(rY) && [rX, rY, rZ].every(r => ok(gap(r), SERRES - 0.07, SERRES + 0.07)));
    await sleep(10000);
  }
  // (d) un promeneur câline un joueur (sur le téléphone du joueur) : les deux autres téléphones voient le geste et le couple à 0,45 m, que le promeneur y soit déjà (< 6 m) ou ailleurs (> 6 m)
  // promeneurs 18 et 19 : 14 et 15 jouent des personnages (RANGS), conduits à leur poste, ils ne câlinent pas sur ordre
  for (const [far, i] of [[false, 18], [true, 19]]) {
    const [yi, wi1, wi2] = far ? [1, 0, 2] : [2, 0, 1], Y = pages[yi], yid = ids3[yi];
    await place(Y, -40, -70, 0); await place(pages[wi1], -40, -64, -1.57); await place(pages[wi2], -36, -64, -1.57); await sleep(900);
    await Promise.all(pages.map((P, k) => P.evaluate(([i, far, owner]) => { const q = window.__game.peds[i]; Object.assign(q.st, { x: far && !owner ? -30 : -38.4, y: far && !owner ? -80 : -70, h: Math.PI, vx: 0, vy: 0 }); q.wait = 30; }, [i, far, k === yi])));
    const pk = -1000 - i, rs = pages.map(P => P.evaluate(([a, c]) => window.__rec(a, c, 50, 30), [pk, yid]));
    await Y.evaluate(i => { const g = window.__game; g.npcAct(i, g.A_HUG, -2); }, i); const rr = await Promise.all(rs);
    const gap = r => { const e = endOf(r); return r.some(q => q.p) ? r[e].d : null; };
    check(`un promeneur ${far ? 'éloigné (> 6 m)' : 'proche'} câline ${['Alice', 'Bob', 'Chloé'][yi]} : le geste est vu des trois téléphones, écart en fin de geste ${gap(rr[0])?.toFixed(2)} / ${gap(rr[1])?.toFixed(2)} / ${gap(rr[2])?.toFixed(2)} m (${SERRES.toFixed(3)} ± 0,07, égaux à 0,06 près)`, rr.every(r => ok(gap(r), SERRES - 0.07, SERRES + 0.07)) && Math.max(...rr.map(gap)) - Math.min(...rr.map(gap)) <= 0.06);
    await park(Y); await Promise.all(pages.map(P => park(P))); await sleep(10000);
  }
}
// --- T67 : chocs de voitures entre téléphones. Pour un même choc, les trois téléphones montrent la même dose (genre de mouvement et
// vitesse des deux voitures), une seule boule de feu par choc qui fait une épave, et les mêmes dégâts que hors ligne ; sans retard,
// puis avec 120 ms de retard sur les messages reçus par le conducteur. Couloirs dégagés (statiques, mobilier, voies, places de départ),
// cherchés une fois dans shared/world : (x, y, cap) de la voiture cible.
{
  const aPied = P => P.evaluate(() => { const g = window.__game; if (g.mode() === 'car') { g.setCar(g.driving(), { vx: 0, vy: 0, vf: 0 }); g.exit(); } });
  const auVolant = (P, i) => P.evaluate(async i => { const g = window.__game, c = g.cars[i]; for (let k = 0; k < 10; k++) { g.setWalker({ x: c.x + 2.2, y: c.y, vx: 0, vy: 0 }); await new Promise(r => setTimeout(r, 120)); }
    g.enter(); await new Promise(r => setTimeout(r, 500)); return g.mode() === 'car' && g.driving() === i; }, i);
  const pose = (P, x, y, h) => P.evaluate(async ([x, y, h]) => { const g = window.__game; for (let k = 0; k < 14; k++) { g.setCar(g.driving(), { x, y, h, vx: 0, vy: 0, vf: 0, slip: 0, steer: 0, hit: 0 }); await new Promise(r => setTimeout(r, 100)); } }, [x, y, h]);
  // devant la voiture i, dans son axe, à d mètres de centre à centre (vue du téléphone P)
  const devant = (P, i, d) => P.evaluate(([i, d]) => { const c = window.__game.cars[i]; return [c.x + Math.cos(c.h) * d, c.y + Math.sin(c.h) * d, c.h]; }, [i, d]);
  const etat = (P, l) => P.evaluate(l => { const e = window.__game.boom(); return { ex: e.explosions, deg: l.map(i => i + ':' + (e.degats.find(d => d[0] === i)?.[1] ?? 0)).join(' '),
    voit: l.map(i => { const v = e.voitures.find(v => v.i === i); return v ? `${i}:g${v.genre}:v${v.v.toFixed(1)}` : `${i}:-`; }).join(' ') }; }, l);
  const etats = l => Promise.all(pages.map(P => etat(P, l)));
  const pareil = (es, k) => es.every(e => e[k] === es[0][k]);
  // Alice se place 6,5 m derrière la voiture cible, décalée de lat, et fonce à v ; pendant ms : explosions montrées, lacet de la cible
  const coup = (cible, v, lat, ms) => A.evaluate(async ([cible, v, lat, ms]) => { const g = window.__game, c = g.cars[cible], i = g.driving(), h = c.h, x = c.x - Math.cos(h) * 6.5 - Math.sin(h) * lat, y = c.y - Math.sin(h) * 6.5 + Math.cos(h) * lat;
    for (let k = 0; k < 5; k++) { g.setCar(i, { x, y, h, vx: 0, vy: 0, vf: 0, slip: 0, steer: 0, hit: 0 }); await new Promise(r => setTimeout(r, 100)); }
    g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v });
    const t0 = performance.now(), ex0 = g.boom().explosions; let w = 0;
    while (performance.now() - t0 < ms) { await new Promise(r => setTimeout(r, 4)); for (const [j, wj] of g.boom().vrilles) if (j === cible) w = Math.max(w, Math.abs(wj)); }
    return { ex: g.boom().explosions - ex0, w }; }, [cible, v, lat, ms]);
  for (const [LAT, ia, ib, ic, x0, y0, h0] of [[0, 0, 3, 6, 32.5, 55, Math.PI / 2], [120, 1, 4, 5, 37.5, -37.5, Math.PI / 2]]) {
    const l = [ia, ib, ic], tag = `chocs, retard ${LAT} ms`;
    for (const P of pages) await aPied(P);
    // Bob amène la voiture cible dans le couloir et la laisse ; puis chacun sa voiture
    const v1 = await auVolant(B, ic); await pose(B, x0, y0, h0); await aPied(B); await sleep(600);
    const v2 = await auVolant(A, ia), v3 = await auVolant(B, ib), e0 = await etats(l);
    check(`${tag} : voitures neuves, Alice et Bob au volant`, v1 && v2 && v3 && e0.every(e => e.deg === l.map(i => i + ':0').join(' ')), JSON.stringify([v1, v2, v3, e0[0].deg]));
    if (LAT) await A.evaluate(L => { const n = window.__game.net, d = n.onDegats, o = n.onBoom; n.onDegats = (...a) => setTimeout(() => d(...a), L); n.onBoom = (...a) => setTimeout(() => o(...a), L); }, LAT);
    if (!LAT) {
      // deux conducteurs dans le même choc : Bob arrêté 20 m plus loin dans le couloir, Alice le heurte ; une seule annonce, une seule vitesse
      await pose(B, x0 + Math.cos(h0) * 20, y0 + Math.sin(h0) * 20, h0); await sleep(1300);
      await coup(ib, 10, 0, 1200); const e1 = await etats(l);
      check(`${tag} : deux conducteurs, la même dose et les mêmes dégâts sur les trois téléphones`, pareil(e1, 'voit') && !e1[0].voit.split(' ').slice(0, 2).some(v => v.endsWith(':-')) && e1.every(e => e.deg === `${ia}:1 ${ib}:1 ${ic}:0`), JSON.stringify(e1.map(e => e.voit + ' | ' + e.deg)));
      // voiture libre heurtée hors de son axe : le téléphone du conducteur la fait pivoter
      await pose(B, x0 + Math.cos(h0) * 20 - Math.sin(h0) * 9, y0 + Math.sin(h0) * 20 + Math.cos(h0) * 9, h0); await sleep(1500);
      const r2 = await coup(ic, 10, 0.9, 1200), e2 = await etats(l);
      check(`${tag} : voiture libre heurtée de biais, lacet donné par le téléphone du conducteur (${r2.w.toFixed(3)} rad/s)`, r2.w > 0);
      check(`${tag} : voiture libre, la même dose et les mêmes dégâts sur les trois téléphones`, pareil(e2, 'voit') && e2.every(e => e.deg === `${ia}:2 ${ib}:1 ${ic}:1`), JSON.stringify(e2.map(e => e.voit + ' | ' + e.deg)));
      await sleep(1500);
    } else {
      for (const n of [1, 2]) { await coup(ic, 9, 0, 1200); if (n === 1) await sleep(1700); }
      const e2 = await etats(l);
      check(`${tag} : deux chocs, les mêmes dégâts sur les trois téléphones`, e2.every(e => e.deg === `${ia}:2 ${ib}:0 ${ic}:2`), JSON.stringify(e2.map(e => e.deg)));
      await sleep(1500);
    }
    // carambolage : Bob garé 0,3 m devant la cible, Alice la heurte à 14 m/s ; sa voiture devient une épave, la cible part dans celle de Bob
    await pose(B, ...await devant(B, ic, 4.8)); await sleep(1300);
    const eA = await etats(l), r3 = await coup(ic, 14, 0, 2200); await sleep(300); const eB = await etats(l), feux = eB.map((e, k) => e.ex - eA[k].ex);
    // sans retard la cible en est à son deuxième choc : épave au suivant, dans la voiture de Bob (deux chocs, deux épaves, deux boules de feu) ;
    // avec retard elle en est au troisième comme celle d'Alice : un seul choc fait les deux épaves, une seule boule de feu
    const veut = LAT ? { feux: 1, deg: `${ia}:3 ${ib}:1 ${ic}:3` } : { feux: 2, deg: `${ia}:3 ${ib}:2 ${ic}:3` };
    check(`${tag} : carambolage, ${veut.feux} boule(s) de feu sur chaque téléphone (${feux.join(' / ')}), dont celui du conducteur pendant le choc (${r3.ex})`, feux.every(n => n === veut.feux) && r3.ex === veut.feux);
    check(`${tag} : carambolage, les mêmes dégâts qu'hors ligne sur les trois téléphones (${veut.deg})`, eB.every(e => e.deg === veut.deg), JSON.stringify(eB.map(e => e.deg)));
    await sleep(5000);
  }
  // --- Revue du 22 déc. : trois défauts en ligne, chacun avec son contrôle. Couloir du second tour (37,5 ; -37,5 ; cap au nord).
  {
    const x0 = 37.5, y0 = -37.5, h0 = Math.PI / 2, tous = [0, 1, 2, 3, 4, 5, 6];
    for (const P of pages) await aPied(P);
    // les épaves des tours précédents sont remplacées (20 s) : la voie est libre et les comptes connus (2 : neuve, 4 : un choc, 3 : deux)
    let e0; for (const t0 = Date.now(); Date.now() - t0 < 40000; await sleep(500)) { e0 = await etats(tous); if (e0.every(e => e.deg === '0:0 1:0 2:0 3:2 4:1 5:0 6:0')) break; }
    const vA = await auVolant(A, 2), vB = await auVolant(B, 4);
    check('chocs, revue : épaves remplacées, Alice dans la voiture 2 et Bob dans la 4', vA && vB && e0.every(e => e.deg === '0:0 1:0 2:0 3:2 4:1 5:0 6:0'), JSON.stringify([vA, vB, e0[0].deg]));
    const doses = l => Promise.all(pages.map(P => P.evaluate(l => l.map(i => window.__game.boom().voitures.find(v => v.i === i)?.v ?? 0), l)));
    // (2) Le conducteur heurté est à l'arrêt et sa voiture a le plus petit rang : celui qui fonce annonce, ses effets partent au contact
    await pose(A, x0, y0 + 20, h0); await sleep(1300);
    const r2 = await B.evaluate(async ([cible, v, ms]) => { const g = window.__game, c = g.cars[cible], i = g.driving(), h = c.h, x = c.x - Math.cos(h) * 6.5, y = c.y - Math.sin(h) * 6.5;
      for (let k = 0; k < 5; k++) { g.setCar(i, { x, y, h, vx: 0, vy: 0, vf: 0, slip: 0, steer: 0, hit: 0 }); await new Promise(r => setTimeout(r, 100)); }
      g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v });
      const t0 = performance.now(); let tc = null, tf = null;
      while (performance.now() - t0 < ms) { await new Promise(r => setTimeout(r, 4)); const s = g.cars[i], t = performance.now() - t0;
        if (tc === null && Math.hypot(s.vx, s.vy) < 0.8 * v) tc = t;
        if (tf === null && g.boom().voitures.some(q => q.i === cible && q.t < 1)) tf = t; }
      return { tc, tf }; }, [2, 10, 1800]);
    const d2 = await doses([2, 4]), e2 = await etats([2, 4]), retard = r2.tc !== null && r2.tf !== null ? Math.round(r2.tf - r2.tc) : null;
    check(`chocs, revue : conducteur heurté à l'arrêt et de plus petit rang, effets au contact chez celui qui fonce (retard ${retard} ms ≤ 150)`, retard !== null && retard <= 150);
    check('chocs, revue : ce choc, la même dose (choc moyen) et les mêmes dégâts sur les trois téléphones', d2.every(d => d[0] >= 8 && d[0] === d2[0][0] && d[1] === d2[0][0]) && e2.every(e => e.deg === '2:1 4:2'), JSON.stringify([d2, e2.map(e => e.deg)]));
    // (3) Choc frontal de deux joueurs à 20 m/s chacun : la vitesse de rapprochement compte les deux voitures (28 m/s et plus : deux épaves d'un coup)
    await pose(A, x0, y0 - 5, h0); await pose(B, x0, y0 + 27, h0 + Math.PI); await sleep(1500);
    const eA = await etats([2, 4]), lance = P => P.evaluate(v => { const g = window.__game, i = g.driving(), c = g.cars[i]; g.setCar(i, { vx: v * Math.cos(c.h), vy: v * Math.sin(c.h), vf: v }); }, 20);
    await Promise.all([lance(A), lance(B)]); await sleep(2800);
    const d3 = await doses([2, 4]), e3 = await etats([2, 4]), f3 = e3.map((e, k) => e.ex - eA[k].ex);
    check(`chocs, revue : choc frontal à 20 + 20 m/s, dosé à 28 m/s ou plus partout (${d3.map(d => d[0]).join(' / ')})`, d3.every(d => d[0] >= 28 && d[0] === d3[0][0] && d[1] === d3[0][0]));
    check(`chocs, revue : choc frontal, deux épaves d'un seul choc et une seule boule de feu sur chaque téléphone (${f3.join(' / ')})`, e3.every(e => e.deg === '2:3 4:3') && f3.every(n => n === 1), JSON.stringify(e3.map(e => e.deg)));
    // (1) Annonce refusée par le serveur (cadence épuisée par une rafale d'annonces) alors que mon téléphone a compté l'épave de ma
    // voiture et m'en a éjecté : je ne reste pas son conducteur fantôme, je peux reprendre une voiture. Bob amène la cible, Alice prend la 3.
    // (tous à pied d'abord : ce contrôle ne dépend pas de l'issue du précédent)
    await sleep(5000); for (const P of pages) await aPied(P); await sleep(600);
    const v0 = await auVolant(B, 0); await pose(B, 32.5, 72, h0); await aPied(B); await sleep(600);
    const v3 = await auVolant(A, 3);
    const r1 = await A.evaluate(async ([cible, v]) => { const g = window.__game, c = g.cars[cible], i = g.driving(), h = c.h, x = c.x - Math.cos(h) * 6.5, y = c.y - Math.sin(h) * 6.5, att = ms => new Promise(r => setTimeout(r, ms));
      for (let k = 0; k < 5; k++) { g.setCar(i, { x, y, h, vx: 0, vy: 0, vf: 0, slip: 0, steer: 0, hit: 0 }); await att(100); }
      // rafale : juste avant l'annonce du choc, sur la même connexion, 12 annonces d'une même paire de voitures garées (comptée une
      // seule fois : un choc léger chacune, sans suite)
      const g0 = g.cars.length + g.ai.length, envoi = WebSocket.prototype.send, faux = JSON.stringify({ t: 'boom', a: g0, b: g0 + 1, x: +x.toFixed(2), y: +y.toFixed(2), v: 4 });
      WebSocket.prototype.send = function (d) { if (typeof d === 'string' && d.includes('"t":"boom"')) for (let k = 0; k < 12; k++) envoi.call(this, faux); return envoi.call(this, d); };
      await att(400);
      g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v });
      for (const t0 = performance.now(); performance.now() - t0 < 2500 && g.mode() === 'car';) await att(10);
      await att(400); WebSocket.prototype.send = envoi; return g.mode(); }, [0, 10]);
    await sleep(600); const e1 = await etats([0, 3]);
    check(`chocs, revue : annonce refusée, Alice éjectée de l'épave que son téléphone a comptée (${r1}), le serveur garde ses comptes partout`, v0 && v3 && r1 === 'foot' && e1.every(e => e.deg === '0:0 3:2'), JSON.stringify([v0, v3, e1.map(e => e.deg)]));
    await sleep(3500); const repris = await auVolant(A, 3);
    check('chocs, revue : après ce refus, Alice reprend sa voiture (elle n\'en est plus la conductrice fantôme pour le serveur)', repris);
  }
  for (const P of pages) await aPied(P);
}
// T156 : la page publique (GitHub Pages, servie ici depuis le dossier construit) appelle le serveur public, mené au serveur d'essai
{ const VraiWS = createRequire(process.cwd() + '/../server/x.js')('ws'), html = fs.readFileSync('dist/index.html', 'utf8');
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const E = await ctx.newPage(); E.on('pageerror', e => errs.push('publique: ' + e));
  let reveils = 0; const adresses = [];
  await ctx.route('https://guillim.github.io/**', r => r.request().url().includes('/tex/') ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  await ctx.route('https://projet-obelisque.onrender.com/**', r => { reveils++; return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await E.routeWebSocket('wss://projet-obelisque.onrender.com/ws', page => {
    adresses.push(page.url());
    const s = new VraiWS(`ws://127.0.0.1:${PORT}/ws`, { headers: { origin: 'https://guillim.github.io' } }), file = [];
    page.onMessage(m => s.readyState === 1 ? s.send(m) : file.push(m)); s.on('open', () => { for (const m of file) s.send(m); });
    s.on('message', (d, binaire) => page.send(binaire ? d : d.toString())); s.on('close', () => page.close()); page.onClose(() => s.close());
  });
  await E.goto('https://guillim.github.io/projet-obelisque/#test'); await E.waitForFunction(() => window.__game);
  await E.evaluate(() => { document.getElementById('start').style.display = 'flex'; });
  await sleep(500);
  check('T156 : la page publique réveille le serveur dès l\'ouverture, SE CONNECTER actif', reveils === 1 && await E.evaluate(() => !document.getElementById('connect').disabled), String(reveils));
  await E.evaluate(() => { window.__loop = setInterval(() => window.__game.run(1), 16); });
  await E.tap('#connect'); await E.fill('#pseudo', 'Emma'); await E.tap('#valider');
  const entre = await E.waitForFunction(() => window.__game.net.online, null, { timeout: 15000 }).then(() => true, () => false);
  await sleep(1500);
  check('T156 : page sur un hôte, serveur sur un autre : Emma entre et les autres la voient', entre && adresses.length === 1 && (await C.evaluate(() => [...window.__game.net.roster.values()].some(r => r.name === 'Emma'))), JSON.stringify(adresses));
}
// T156 : aucun téléphone honnête n'a été coupé par les limites du serveur
check('T156 : tous les téléphones sont encore en ligne à la fin', (await Promise.all(pages.map(p => p.evaluate(() => window.__game.net.online)))).every(Boolean));
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); srv.kill(); process.exit(fail ? 1 : 0);
} finally { srv.kill(); }
