// Prise au sol à deux (T18) : la place, l'intouchabilité des deux personnes, le choc d'une voiture, les boutons. Hors ligne, sur un promeneur et le Mannequin.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (n, ok, d = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + d)); if (!ok) fail++; };
await p.evaluate(() => { window.__t = 50000; const g = window.__game;
  window.run = n => { for (let k = 0; k < n; k++) { window.__t += 1000 / 60; g.clock(window.__t); g.tick(); g.step(1); } };
  // tout le monde loin ; le promeneur 0 immobile en (x, y) ; je me place à 1,2 m de lui, côté est, face à l'ouest
  window.reset = (x = 60, y = 0, gap = 1.2) => { for (let k = 0; k < 900 && g.duo(); k++) run(1); window.__t += 40000; g.clock(window.__t);
    for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; pd.st.vx = pd.st.vy = 0; pd.speed = 0; pd.amp = 0; pd.stun = 0; pd.down = 0; pd.tilt = 0; pd.take = 0; pd.wait = 99; pd.hold = 0; }
    g.pedHitAt.fill(-1e9); for (let i = 0; i < g.cars.length; i++) g.setCar(i, { x: -90, y: -150 - i * 4, vx: 0, vy: 0, vf: 0 });
    const d = g.dummyBody; d.st.x = 22.5; d.st.y = -30; d.down = 0; d.tilt = 0; d.stun = 0; d.take = 0;
    for (const a of g.ai) { a.v = 0; a.st.x = -90; a.st.y = 150; a.st.vx = a.st.vy = 0; }
    const pd = g.peds[0]; pd.st.x = x; pd.st.y = y; pd.st.h = Math.PI; pd.wait = 99; g.meBody.down = 0; g.meBody.tilt = 0; g.meBody.stun = 0;
    g.setWalker({ x: x + gap, y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(40); g.setWalker({ x: x + gap, y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(3); };
  window.vis = id => getComputedStyle(document.getElementById(id)).visibility;
  window.free = () => { const m = g.meBody; return m.down === 0 && !m.stun && m.tilt === 0; };
});
// A : la place. Aucun trou : un potelet debout contre la cible (cas du relecteur), une voiture en travers au-delà, un cas dégagé
const bol = await p.evaluate(() => window.__game.world.props.map(q => [q.x, q.y]).find(([x, y]) => Math.abs(x + 10.31) < 0.05 && Math.abs(y - 73.58) < 0.05));
check('le potelet du relecteur existe', !!bol);
if (bol) {
  const r = await p.evaluate(([bx, by]) => { reset(bx + 0.4, by, 1.2); window.__game.takedown(); run(5); return { duo: !!window.__game.duo(), act: window.__game.acts.get(window.__game.net.id)?.kind ?? 0 }; }, bol);
  check('potelet contre la cible : prise refusée', !r.duo, JSON.stringify(r));
  check('refus : aucun geste dans le vide', r.act === 0, JSON.stringify(r));
}
for (const [name, cx, cy, h, want] of [['voiture en travers 1,8 m derrière la cible', 58.2, 0, Math.PI / 2, false], ['voiture en travers à côté du bassin', 60.9, 2.2, 0, false], ['voiture loin', 50, 12, Math.PI / 2, true]]) {
  const r = await p.evaluate(([cx, cy, h]) => { reset(60, 0, 1.2); window.__game.setCar(0, { x: cx, y: cy, h, vx: 0, vy: 0, vf: 0 }); window.__game.takedown(); run(3); return !!window.__game.duo(); }, [cx, cy, h]);
  check(`${name} : ${want ? 'acceptée' : 'refusée'}`, r === want);
}
// Aucune poussée à la fin : la place vérifiée est sans collision, l'auteur ne bouge pas de plus de 5 cm au relevé (pas de « pop »)
const pop = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); g.takedown(); let max = 0, px = g.walker.x, py = g.walker.y, started = !!g.duo();
  for (let k = 0; k < 60 * 9; k++) { run(1); max = Math.max(max, Math.hypot(g.walker.x - px, g.walker.y - py)); px = g.walker.x; py = g.walker.y; } return { started, max, still: !g.duo() }; });
check(`prise dégagée : partie, finie, sans saut de position (${pop.max.toFixed(3)} m par pas)`, pop.started && pop.still && pop.max < 0.12, JSON.stringify(pop));
// B : intouchables. Coups, coups de pied et plaquage envoyés pendant la prise (relais), puis après : personne ne tombe ni ne titube
const sol = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); g.takedown(); run(30);
  const code = -1000, me = g.net.id; g.punch(); g.kick(); g.takedown(); const pressed = g.duo().press;   // la seconde pression de takedown() est l'étranglement (trop tôt : gardée)
  g.net.onPunch(g.dummyBody === null ? 0 : -99, me, 0); g.net.onKick(-99, me); g.net.onTake(-99, me); g.net.onPunch(me, code, 0); g.net.onKick(me, code); g.net.onTake(me, code);
  let worst = { meDown: 0, meStun: 0, pedStun: 0, act: 0 };
  for (let k = 0; k < 60 * 9; k++) { run(1); const m = g.meBody; worst.meDown = Math.max(worst.meDown, g.duo() ? m.down : 0); worst.meStun = Math.max(worst.meStun, m.stun || 0); worst.pedStun = Math.max(worst.pedStun, g.peds[0].stun || 0); }
  run(240); return { pressed, ...worst, free: window.free(), duoOver: !g.duo(), kickAct: g.acts.get(me)?.kind === 9 }; });
check('pendant la prise : ni coup, ni coup de pied, ni plaquage ne passe, et rien n\'est rejoué après', sol.meDown === 0 && sol.meStun === 0 && sol.pedStun === 0 && sol.free && sol.duoOver && !sol.kickAct, JSON.stringify(sol));
check('ÉTRANGLER pressé trop tôt est gardé', sol.pressed === true, JSON.stringify(sol));
// C : le scénario du relecteur : le Mannequin plaqué sans étranglement, puis un promeneur plaqué près de lui ; sa riposte ne doit pas tomber pendant la seconde prise
const rv = await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; reset(60, 0, 1.2); d.x = 70; d.y = 60; d.h = 0;   // le Mannequin loin du promeneur ; moi à lui
  g.setWalker({ x: d.x + 1.4, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(3); g.takedown(); const first = !!g.duo(); let ended = -1;
  for (let k = 0; k < 60 * 8 && g.duo(); k++) run(1);   // sans étranglement : debout après la prise
  run(95);   // environ 1,6 s plus tard
  const pd = g.peds[0]; pd.st.x = d.x - 1.4; pd.st.y = d.y + 2; pd.st.h = 0; pd.wait = 99; g.setWalker({ x: pd.st.x + 1.2, y: pd.st.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(3);
  g.takedown(); const second = !!g.duo(); const log = []; let t0 = window.__t, press = false;
  for (let k = 0; k < 60 * 14; k++) { run(1); const e = (window.__t - t0) / 1000; if (!press && g.duo()?.choke) { g.takedown(); press = true; } if (g.duo() && (g.meBody.down > 0 || g.meBody.stun)) log.push(e.toFixed(1)); if (!g.duo() && ended < 0) ended = e; }
  return { first, second, press, ended: +ended.toFixed(1), hitMidSequence: log.length, free: window.free() }; });
check('Mannequin puis promeneur : les deux prises partent', rv.first && rv.second, JSON.stringify(rv));
check('la riposte du Mannequin est annulée : personne ne me touche pendant la seconde prise ni après', rv.hitMidSequence === 0 && rv.free && rv.ended > 0 && rv.ended < 9, JSON.stringify(rv));
// D : une voiture de la circulation qui fonce sur le couple : la séquence s'arrête, les deux sont projetés (code normal des chocs)
const car = await p.evaluate(() => { const g = window.__game, a = g.ai[0]; for (const c of g.ai) { c.cruise = 0; c.v = 0; } run(2);
  const P = { x: a.st.x, y: a.st.y }; a.s -= 6; run(2);   // la voiture reste immobile à 6 m derrière le point P de sa voie
  reset(P.x, P.y, 1.2); g.takedown(); run(60); const before = !!g.duo(), d0 = Math.hypot(a.st.x - P.x, a.st.y - P.y);
  a.cruise = 9.5; a.v = 9; a.s += 5.5; run(2);
  return { before, d0: +d0.toFixed(1), ended: !g.duo(), meDown: g.meBody.down, pedDown: g.peds[0].down, pedTake: g.peds[0].take }; });
check('voiture sur le couple : prise arrêtée, les deux projetés', car.before && car.ended && car.meDown > 2 && car.pedDown > 2 && car.pedTake === 0, JSON.stringify(car));
// E : les boutons pendant la prise, et le geste dans le vide
const bt = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); g.setCar(1, { x: 63.8, y: 0, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); run(3); g.render();
  const near0 = document.body.classList.contains('near'); g.takedown(); run(40); g.render(); return { near0, duo: !!g.duo(), near: document.body.classList.contains('near'), kick: vis('kick') }; });
check('« monter en voiture » est masqué pendant la prise', bt.duo && !bt.near, JSON.stringify(bt));
check('le coup de pied est masqué pendant la prise', bt.kick === 'hidden', JSON.stringify(bt));
const vide = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); g.setWalker({ x: 61.2, y: 0, vx: 0, vy: 0, h: 0 }, 0); run(3); g.takedown(); run(5); return { duo: !!g.duo(), act: g.acts.get(g.net.id)?.kind ?? 0 }; });   // je tourne le dos au promeneur
check('PLAQUER dans le vide (cible derrière) : aucun geste joué', !vide.duo && vide.act === 0, JSON.stringify(vide));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
