// Prise au sol à deux (T18) : la place, l'intouchabilité des deux personnes, le choc d'une voiture, les boutons, la caméra rapprochée et les trois frappes. Hors ligne, sur un promeneur et le Mannequin.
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
  window.rnd = (() => { let q = 12345; return () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; }; })();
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
  const k0 = g.duoCam().k; a.cruise = 9.5; a.v = 9; a.s += 5.5; run(2); const ended = !g.duo(); let k = g.duoCam().k, jump = Math.abs(k - k0);
  for (let j = 0; j < 45; j++) { run(1); const n = g.duoCam().k; jump = Math.max(jump, Math.abs(n - k)); k = n; }
  return { before, d0: +d0.toFixed(1), ended, camK0: k0, camJump: +jump.toFixed(3), camEnd: k, meDown: g.meBody.down, pedDown: g.peds[0].down, pedTake: g.peds[0].take }; });
check('voiture sur le couple : prise arrêtée, les deux projetés', car.before && car.ended && car.meDown > 2 && car.pedDown > 2 && car.pedTake === 0, JSON.stringify(car));
check('voiture sur le couple : la caméra rapprochée repart en fondu, sans saut', car.camK0 > 0.8 && car.camJump < 0.07 && car.camEnd === 0, JSON.stringify(car));
// F : la caméra de la prise et les trois frappes. Dégagé : elle vient du côté de la main qui tape, à 2,25 m, reste pendant la tenue, repart au relâchement,
// toujours en fondu. Une voiture garée à cet endroit (hors de l'empreinte) : la prise part et la caméra prend un autre point de vue, loin de la voiture.
for (const [name, block] of [['dégagé', false], ['voiture garée du côté de la main qui tape', true]]) {
  const r = await p.evaluate(block => { const g = window.__game; reset(60, 0, 1.2); if (block) g.setCar(0, { x: 58, y: -2.6, h: 0, vx: 0, vy: 0, vf: 0 }); run(2); g.takedown(); const started = !!g.duo();
    let k = 0, jump = 0, top = 0, hold = 1, taps = 0, press = false, eye = null;
    for (let j = 0; j < 60 * 9; j++) { run(1); const d = g.duo(), c = g.duoCam(); jump = Math.max(jump, Math.abs(c.k - k)); k = c.k; top = Math.max(top, k);
      if (d && !press && d.choke) { g.takedown(); press = true; } if (d) taps = Math.max(taps, d.taps); if (d && d.t > 1.8 && d.t < 4.9) { hold = Math.min(hold, k); eye = [c.x, c.y, c.z]; } }
    return { started, press, top, hold, end: k, jump: +jump.toFixed(3), taps, eye: eye && eye.map(v => +v.toFixed(2)) }; }, block);
  check(`caméra de la prise, ${name} : proche pendant toute la tenue, revenue à la fin, en fondu`, r.started && r.press && r.hold === 1 && r.end === 0 && r.jump < 0.07, JSON.stringify(r));
  check(`${name} : trois frappes comptées`, r.taps === 3, JSON.stringify(r));
  if (!block) check('dégagé : point de vue du côté de la main qui tape (candidat de moindre écart avec la vue actuelle), près du sol', !!r.eye && Math.hypot(r.eye[0] - 60.81, r.eye[1] + 0.92) < 0.06 && r.eye[2] > 0.9 && r.eye[2] < 1.2, JSON.stringify(r));
  else check('voiture garée : point de vue à plus de 1,2 m de la voiture', !!r.eye && Math.hypot(Math.max(0, Math.abs(r.eye[0] - 58) - 1.6), r.eye[1] + 2.6) > 1.2, JSON.stringify(r));
}
// G : la caméra rapprochée ne se loge jamais contre le décor : l'œil garde 0,9 m de tout plein, sinon la caméra normale reste en place (aucun fondu)
await p.evaluate(() => { const g = window.__game;
  window.clr = (x, y) => { let m = 1e9; for (const s of g.statics) m = Math.min(m, s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) - s.r : Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hw), Math.max(0, Math.abs(y - s.y) - s.hh)));
    for (const q of g.world.props) if (!q.down) m = Math.min(m, Math.hypot(x - q.x, y - q.y) - q.r); return m; };
  // prise complète sur le promeneur 0 déjà placé : { started, k (plus petit k pendant la tenue), eye, jump }
  window.hold = () => { g.takedown(); const started = !!g.duo(); let k = 0, jump = 0, kmin = 1, press = false, eye = null;
    for (let j = 0; j < 60 * 9 && (j < 5 || g.duo()); j++) { run(1); const d = g.duo(), c = g.duoCam(); jump = Math.max(jump, Math.abs(c.k - k)); k = c.k;
      if (d && !press && d.choke) { g.takedown(); press = true; } if (d && d.t > 2.0 && d.t < 4.8) { kmin = Math.min(kmin, k); eye = [c.x, c.y]; } }
    return { started, kmin, eye, jump, end: k }; };
});
const pav = await p.evaluate(() => { reset(68.01, 125.3, 1.2); const r = hold(); r.clr = r.eye && clr(r.eye[0], r.eye[1]); return r; });
check('pavillon du relecteur : la prise part', pav && pav.started, JSON.stringify(pav));
check('pavillon du relecteur : œil à 0,9 m du décor, ou caméra normale sans aucun fondu', pav && pav.started && (pav.kmin === 0 ? pav.jump === 0 && pav.end === 0 : pav.clr >= 0.9), JSON.stringify(pav));
// balayage : 40 prises lancées contre les pavillons, l'obélisque, les kiosques et les fontaines, dans tous les angles
const sw = await p.evaluate(() => { const g = window.__game, S = g.statics.filter(s => ['pavilion', 'obelisk', 'kiosk', 'fountain'].includes(s.tag)); let n = 0, started = 0, close = 0, off = 0, worst = 9, badJump = 0, bad = null; const per = {};
  for (let t = 0; t < 200 && started < 60; t++) { const s = S[t % S.length], r = s.kind === 'circle' ? s.r : Math.max(s.hw, s.hh), a = rnd() * 6.283, d = r + 0.9 + rnd() * 1.6, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d, ang = rnd() * 6.283; n++;
    if (clr(x, y) < 0.6 || clr(x + Math.cos(ang) * 1.2, y + Math.sin(ang) * 1.2) < 0.6) continue;
    reset(x, y, 1.2); g.setWalker({ x: x + Math.cos(ang) * 1.2, y: y + Math.sin(ang) * 1.2, vx: 0, vy: 0, h: ang + Math.PI }, ang + Math.PI); run(3);
    const r1 = hold(); if (!r1.started) continue; started++; per[s.tag] = (per[s.tag] || 0) + 1;
    if (r1.kmin === 1) { close++; const c = clr(r1.eye[0], r1.eye[1]); if (c < worst) worst = c; if (c < 0.9 && !bad) bad = { x, y, ang, eye: r1.eye, c }; } else { off++; if (r1.jump > 0.001 || r1.end !== 0) badJump++; }
    if (r1.jump > 0.07) badJump++; }
  return { n, started, close, off, worst: +worst.toFixed(2), badJump, per, bad }; });
console.log('  balayage :', JSON.stringify(sw));
check('balayage : au moins 40 prises lancées près du décor', sw.started >= 40, JSON.stringify(sw));
check('balayage : œil à 0,9 m de tout plein chaque fois que la caméra rapprochée est utilisée', sw.close > 0 && sw.worst >= 0.9 && !sw.bad, JSON.stringify(sw));
check('balayage : jamais de saut, repli sans aucun fondu', sw.badJump === 0, JSON.stringify(sw));
// un promeneur devant l'objectif : le point de vue libre, sans lui, est celui du cas dégagé ; avec lui à 0,6 m de cet œil, le point choisi s'en écarte
const lens = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); const free = hold(); reset(60, 0, 1.2); const q = g.peds[1]; q.st.x = free.eye[0] + 0.3; q.st.y = free.eye[1] - 0.3; q.st.vx = q.st.vy = 0; q.wait = 99;
  const w = hold(); return { free, w, dist: w.eye && Math.hypot(w.eye[0] - q.st.x, w.eye[1] - q.st.y), same: w.eye && Math.hypot(w.eye[0] - free.eye[0], w.eye[1] - free.eye[1]) }; });
check('passant à 0,4 m de l\'œil : un autre point de vue (ou la caméra normale), à plus de 0,9 m de lui', lens.free.kmin === 1 && lens.w.started && (lens.w.kmin === 0 || (lens.dist >= 0.9 && lens.same > 0.3)), JSON.stringify(lens));
// passant planté dans le couloir de vue (entre l'œil libre et la prise) : même chose
const cor = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); const free = hold(); reset(60, 0, 1.2); const q = g.peds[1]; q.st.x = (free.eye[0] + 58.8) / 2; q.st.y = (free.eye[1] + 0.1) / 2 + 0.05; q.st.vx = q.st.vy = 0; q.wait = 99;
  const w = hold(); return { w, same: w.eye && Math.hypot(w.eye[0] - free.eye[0], w.eye[1] - free.eye[1]) }; });
check('passant dans le couloir de vue : l\'œil ne reste pas derrière lui', cor.w.started && (cor.w.kmin === 0 || cor.same > 0.3), JSON.stringify(cor));
// repli : un cercle de passants autour de la prise, aucun point de vue possible : la caméra normale reste, sans fondu, la prise se joue
const ring = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); let n = 1; for (const rr of [1.4, 1.8, 2.25]) for (let i = 0; i < 11; i++) { const q = g.peds[n++], a = (i + (rr > 2 ? 0.5 : 0)) / 11 * 6.283; q.st.x = 58.8 + Math.cos(a) * rr; q.st.y = 0.1 + Math.sin(a) * rr; q.st.vx = q.st.vy = 0; q.wait = 99; }
  const w = hold(); const near = g.peds.slice(1, 34).filter(q => Math.hypot(q.st.x - 58.8, q.st.y - 0.1) < 3.2).length; return { w, near }; });
check('cercle de passants : caméra normale conservée, sans fondu, prise jouée', ring.w.started && ring.near > 25 && ring.w.kmin === 0 && ring.w.jump === 0 && ring.w.end === 0, JSON.stringify(ring));
// la foule réduite à 12 pendant la prise : la cible (promeneur 20) reste visible jusqu'à la fin de la séquence, puis disparaît
const crowd = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); const t = g.peds[20], z = g.peds[0]; t.st.x = 60; t.st.y = 0; t.st.h = Math.PI; t.wait = 99; z.st.x = -70; z.st.y = 112; run(2);
  g.takedown(); const started = !!g.duo(); g.setCrowd(12); run(40); g.render(); const during = g.pedShown(20); let k = 0; while (g.duo() && k++ < 900) run(1); run(3); g.render(); const after = g.pedShown(20); g.setCrowd(36); return { started, during, after, other: null }; });
check('foule réduite à 12 en pleine prise : la cible reste visible, puis disparaît à la fin', crowd.started && crowd.during === true && crowd.after === false, JSON.stringify(crowd));
// E : les boutons pendant la prise, et le geste dans le vide
const bt = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); g.setCar(1, { x: 63.8, y: 0, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); run(3); g.render();
  const near0 = document.body.classList.contains('near'); g.takedown(); run(40); g.render(); return { near0, duo: !!g.duo(), near: document.body.classList.contains('near'), kick: vis('kick') }; });
check('« monter en voiture » est masqué pendant la prise', bt.duo && !bt.near, JSON.stringify(bt));
check('le coup de pied est masqué pendant la prise', bt.kick === 'hidden', JSON.stringify(bt));
const vide = await p.evaluate(() => { const g = window.__game; reset(60, 0, 1.2); g.setWalker({ x: 61.2, y: 0, vx: 0, vy: 0, h: 0 }, 0); run(3); g.takedown(); run(5); return { duo: !!g.duo(), act: g.acts.get(g.net.id)?.kind ?? 0 }; });   // je tourne le dos au promeneur
check('PLAQUER dans le vide (cible derrière) : aucun geste joué', !vide.duo && vide.act === 0, JSON.stringify(vide));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
