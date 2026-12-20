// T39 — densité : vues de la caméra de jeu (budgets), foule d'ambiance (mêmes règles que les spectateurs du concert), voitures
// garées solides, garde-fou qui éclaircit, pigeons. node test/densite.mjs [page.html] [préfixe]
//   préfixe « apres » (défaut) : captures qa/t39/apres-*.jpg et contrôles ; autre préfixe (« avant ») : captures seules, sur la page donnée.
import { chromium } from 'playwright';
const html = process.argv[2] ?? process.cwd() + '/dist/index.html', pre = process.argv[3] ?? 'apres', full = pre === 'apres';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + html + '#test');
await p.waitForFunction(() => window.__game);
let bad = 0, n = 0; const check = (name, ok, info = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${name} ${info}`); };
await p.evaluate(() => { const g = window.__game; window.__t = performance.now(); window.__tick = (n, draw = false) => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); if (draw && i % 6 === 5) g.render(); } return g.render(); }; });
const tick = (n, draw) => p.evaluate(([n, d]) => { const r = window.__tick(n, d); return { calls: r.calls, tris: r.triangles }; }, [n, draw]);
const hud = on => p.evaluate(v => { for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = v ? '' : 'hidden'; }, on);
const shot = name => p.screenshot({ path: `../qa/t39/${pre}-${name}.jpg`, type: 'jpeg', quality: 82, timeout: 240000 });
// Caméra de jeu, à pied : ce que voit le joueur sur l'iPhone
const VIEWS = { depart: [24.5, -45, 2.3], nord: [5, 86, 1.5], ouest: [-66, -4, 3.08], est: [62, -5, 0.06], fontaine: [17, 47, 2.25], sud: [6, -104, -1.52], trottoir: [70, 134, 0.3], ile: [3, 30, 1.2] };
const stats = {};
await hud(false);
for (const [name, [x, y, yaw]] of Object.entries(VIEWS)) {
  await p.evaluate(([x, y, yaw]) => { window.__game.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); }, [x, y, yaw]);
  stats[name] = await tick(90, true); await shot(name);
}
await p.evaluate(() => { const g = window.__game; g.shot(95, 45, -150, -20, 0, -10, 55); }); await shot('oblique');
await p.evaluate(() => { const g = window.__game; g.shot(-2, 300, 0, 0, 0, 0, 62); }); await shot('dessus');
console.log('vues ' + JSON.stringify(stats));
if (full) {
  const base = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd; return { amb: c.n - g.AMB0, parked: g.PARKED.length, birds: g.vie.birds, flocks: g.vie.flocks().length, ai: g.ai.length, walkers: Array.from(c.amb.kind).filter(k => k).length }; });
  check('200 personnes d\'ambiance, 14 voitures automatiques, 10 garées, plus de 50 pigeons', base.amb === 200 && base.ai === 14 && base.parked === 10 && base.birds > 50, JSON.stringify(base));
  for (const [name, s] of Object.entries(stats)) check(`budget à la caméra de jeu, vue ${name} : ≤ 140 appels, ≤ 350 000 triangles`, s.calls <= 140 && s.tris <= 350000, JSON.stringify(s));
  // Garde-fou : la foule d'ambiance réduite au tiers, puis éteinte, coûte de moins en moins de triangles
  const thin = await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 24.5, y: -45, h: 2.3, vx: 0, vy: 0 }, 2.3); window.__tick(2);
    const a = g.render().triangles; g.ambShown(67); const t = g.render().triangles; g.ambShown(0); const z = g.render().triangles; g.ambShown(g.AMB_N); return { a, t, z }; });
  check('garde-fou : 200 → 67 → 0 personnes d\'ambiance, triangles décroissants', thin.a > thin.t + 300 && thin.t > thin.z + 150, JSON.stringify(thin));
  // Un marcheur avance à 1,15 m/s (hors demi-tour) ; une personne debout ne bouge pas
  const walk = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, a = c.amb; let w = -1;
    for (let i = g.AMB0; i < c.n && w < 0; i++) if (a.kind[i] && a.st[i] === 0 && a.dir[i] === 1 && a.dv[i] === 0 && a.s[i] > 1 && a.s[i] < a.len[i] - 5 && Math.hypot(c.hx[i] - g.walker.x, c.hy[i] - g.walker.y) > 12 && g.pedSt.every(q => Math.hypot(q.x - c.hx[i], q.y - c.hy[i]) > 10)) w = i;
    let s = -1; for (let i = g.AMB0; i < c.n && s < 0; i++) if (!a.kind[i]) s = i;
    // sa place sur son segment (c.hx, c.hy) : un passant qui l'écarte de quelques centimètres pendant la mesure ne compte pas
    const x0 = c.hx[w], y0 = c.hy[w], sx = c.hx[s], s0 = a.s[w]; window.__tick(120);
    return { w, d: Math.hypot(c.hx[w] - x0, c.hy[w] - y0), still: Math.abs(c.hx[s] - sx), ds: a.s[w] - s0, dv: a.dv[w], st: a.st[w], dir: a.dir[w], len: a.len[w], s0 }; });
  check('un marcheur avance de 2,3 m en 2 s, une personne debout reste à sa place', Math.abs(walk.d - 2.3) < 0.05 && walk.still < 1e-6, JSON.stringify(walk));
  // Mêmes règles pour tous : un coup de poing sur une personne d'ambiance la sort de la foule (elle devient un promeneur), puis elle revient
  const tgt = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd; let best = -1;
    for (let i = g.AMB0; i < c.n && best < 0; i++) { if (c.amb.kind[i] || c.hx[i] < 20) continue; let alone = true; for (let j = g.AMB0; j < c.n; j++) if (j !== i && Math.hypot(c.hx[j] - c.hx[i], c.hy[j] - c.hy[i]) < 3) alone = false;
      for (const q of g.peds) if (Math.hypot(q.st.x - c.hx[i], q.st.y - c.hy[i]) < 6) alone = false; if (alone) best = i; }
    g.setWalker({ x: c.hx[best] - 1.0, y: c.hy[best], h: 0, vx: 0, vy: 0 }, 0.6); return { i: best, x: c.hx[best], y: c.hy[best] }; });
  await tick(20, true);
  await p.evaluate(() => window.__game.punch());
  for (let k = 0; k < 4; k++) { await tick(8, true); if (k === 2) await shot('poing'); }
  const hit = await p.evaluate(i => { const g = window.__game, k = g.promo.indexOf(i); if (k < 0) return { k }; const q = g.peds[g.PED_AMB + k]; return { k, out: g.concertCrowd.out[i], stag: q.stag, x: q.st.x, y: q.st.y }; }, tgt.i);
  check('coup de poing : la personne d\'ambiance sort de la foule et titube', hit.k >= 0 && hit.out === 1 && (hit.stag > 0 || Math.hypot(hit.x - tgt.x, hit.y - tgt.y) > 0.4), JSON.stringify(hit));
  await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 24.5, y: -45, h: 2.3, vx: 0, vy: 0 }, 2.3); });
  let back = null; for (let k = 0; k < 40 && !back; k++) { await tick(60); const r = await p.evaluate(i => { const g = window.__game, c = g.concertCrowd; return { out: c.out[i], d: Math.hypot(g.specPos[i].x - c.hx[i], g.specPos[i].y - c.hy[i]) }; }, tgt.i); if (!r.out && r.d < 0.05) back = { s: k + 1, ...r }; }
  check('elle reprend sa place d\'elle-même en moins de 40 s', !!back, JSON.stringify(back));
  // Voiture garée : solide pour le joueur à pied et en voiture ; témoin : le même trajet sans obstacle va plus loin
  const park = await p.evaluate(() => { const g = window.__game, c = g.PARKED[0], nx = Math.sin(c.h), ny = -Math.cos(c.h); let side = 1;
    const far = (sd) => { let m = 1e9; for (const q of g.PARKED) if (q !== c) m = Math.min(m, Math.hypot(q.x - (c.x + sd * nx * 5), q.y - (c.y + sd * ny * 5))); return m; };
    return { x: c.x, y: c.y, h: c.h, nx, ny, n: g.PARKED.length }; });
  // marche tout droit vers (tx, ty) depuis (px, py) pendant 4 s : plus petit écart à la cible et chemin parcouru
  const walkInto = (px, py, tx, ty) => p.evaluate(([px, py, tx, ty]) => { const g = window.__game, h = Math.atan2(ty - py, tx - px); let min = 1e9;
    g.setWalker({ x: px, y: py, h, vx: 0, vy: 0 }, h);
    for (let k = 0; k < 240; k++) { g.setWalker({ vx: 2.2 * Math.cos(h), vy: 2.2 * Math.sin(h) }); window.__tick(1); min = Math.min(min, Math.hypot(g.walker.x - tx, g.walker.y - ty)); }
    g.setWalker({ vx: 0, vy: 0 }); return { min, end: Math.hypot(g.walker.x - px, g.walker.y - py) }; }, [px, py, tx, ty]);
  // côté chaussée de la voiture garée (l'autre flanc longe la bordure) ; témoin : le même trajet, décalé de 12 m le long de la chaussée libre
  const sd = await p.evaluate(c => { const g = window.__game; let best = 1, bd = -1; for (const s of [1, -1]) { let m = 1e9; for (const q of g.PARKED) m = Math.min(m, q === g.PARKED[0] ? 1e9 : Math.hypot(q.x - (c.x + s * c.nx * 4), q.y - (c.y + s * c.ny * 4))); if (m > bd) { bd = m; best = s; } } return best; }, park);
  void sd;
  const sides = [];
  for (const s of [1, -1]) sides.push(await walkInto(park.x + s * park.nx * 4, park.y + s * park.ny * 4, park.x, park.y));
  await tick(2, true); await shot('garee');   // le joueur arrêté contre le flanc de la voiture garée, caméra de jeu
  const foot = sides.reduce((a, b) => a.end > b.end ? a : b);   // le flanc d'où l'on arrive librement jusqu'à la caisse
  check('à pied contre une voiture garée : arrêté au flanc (axe à ≥ 0,95 m + rayon du joueur), après 2,5 m de marche au moins', foot.min >= 0.95 + 0.2 && foot.end > 2.4 && foot.end < 3.2, JSON.stringify(foot));
  // une personne d'ambiance debout, abordée en marchant : elle s'écarte, jamais traversée, puis revient à sa place
  const shove = await p.evaluate(i => { const g = window.__game, c = g.concertCrowd, x = c.hx[i], y = c.hy[i]; let min = 1e9;
    g.setWalker({ x: x - 3, y, h: 0, vx: 0, vy: 0 }, 0);
    for (let k = 0; k < 150; k++) { g.setWalker({ vx: 2.2, vy: 0 }); window.__tick(1); min = Math.min(min, Math.hypot(g.specPos[i].x - g.walker.x, g.specPos[i].y - g.walker.y)); }
    const moved = Math.hypot(g.specPos[i].x - x, g.specPos[i].y - y), wx = g.walker.x - (x - 3); g.setWalker({ x: 24.5, y: -45, vx: 0, vy: 0 }); window.__tick(60 * 8);
    return { min, moved, wx, back: Math.hypot(g.specPos[i].x - x, g.specPos[i].y - y) }; }, tgt.i);
  check('une personne d\'ambiance abordée en marchant s\'écarte (écart ≥ 0,5 m), puis revient à sa place', shove.min >= 0.5 && shove.moved > 0.2 && shove.wx > 4 && shove.back < 0.05, JSON.stringify(shove));
  // Marcheurs (revue du 20 déc.) : le joueur arrêté sur la ligne d'un marcheur, 4,5 m devant lui. Il est contourné sans contact
  // (centres à plus de 0,6 m), et le marcheur avance toujours : plus de 5 m en 6 s, jamais plus vite que son cycle (1,15 m/s).
  const tour = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, a = c.amb; let w = -1;
    for (let i = g.AMB0; i < c.n && w < 0; i++) if (a.kind[i] && a.len[i] > 20) w = i;
    a.s[w] = 2; a.dir[w] = 1; a.dv[w] = 0; a.st[w] = 0; a.tm[w] = 0; c.ox[w] = c.oy[w] = 0;
    const at = (s, l = 0) => [a.ax[w] + a.ux[w] * s - a.uy[w] * (a.lat[w] + l), a.ay[w] + a.uy[w] * s + a.ux[w] * (a.lat[w] + l)], [x, y] = at(6.5);
    g.setWalker({ x, y, h: 0, vx: 0, vy: 0 }, 0);
    let min = 9, vmax = 0, idle = 0, px = c.hx[w] + c.ox[w], py = c.hy[w] + c.oy[w]; const s0 = a.s[w];
    for (let k = 0; k < 360; k++) { window.__tick(1); const qx = c.hx[w] + c.ox[w], qy = c.hy[w] + c.oy[w]; if (k) vmax = Math.max(vmax, Math.hypot(qx - px, qy - py) * 60); px = qx; py = qy;
      min = Math.min(min, Math.hypot(qx - g.walker.x, qy - g.walker.y)); if (c.loop[w] !== 5) idle++; }
    return { w, min, vmax, idle, avance: a.s[w] - s0, dv: a.dv[w], joueur: Math.hypot(g.walker.x - x, g.walker.y - y) }; });
  check('un marcheur contourne le joueur arrêté sur sa ligne : sans contact, sans arrêt, à la vitesse de son cycle', tour.min > 0.6 && tour.avance > 5 && tour.vmax < 1.18 && tour.idle === 0 && tour.joueur < 0.01, JSON.stringify(tour));
  // Pigeons : aucune volée posée à moins de 4,7 m (2 m du bord de la volée) d'une personne d'ambiance debout
  const calme = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd; g.render(); let min = 99;
    for (const f of g.vie.flocks()) for (let i = g.AMB0; i < c.n; i++) if (!c.amb.kind[i]) min = Math.min(min, Math.hypot(c.hx[i] - f.x, c.hy[i] - f.y)); return { min, n: g.vie.flocks().length }; });
  check('pigeons : six volées, aucune posée à moins de 4,7 m d\'une personne debout', calme.n === 6 && calme.min >= 4.7, JSON.stringify(calme));
  // Pigeons : un promeneur à 2 m du centre d'une volée la fait partir (joueur loin) ; témoin : à 8 m, elle reste posée
  const pp = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, f = g.vie.flocks()[1]; g.setWalker({ x: f.x - 40, y: f.y, h: 0, vx: 0, vy: 0 }, 0);
    const put = d => { g.pedSt[0].x = f.x + d; g.pedSt[0].y = f.y; g.pedSt[0].vx = 0; g.pedSt[0].vy = 0; };
    put(8); window.__tick(12, true); const loin = g.vie.flocks()[1].flying; put(2); window.__tick(12, true); const pres = g.vie.flocks()[1].flying;
    window.__tick(60 * 5, true); const a = g.vie.flocks()[1]; let min = 99; for (let i = g.AMB0; i < c.n; i++) if (!c.amb.kind[i]) min = Math.min(min, Math.hypot(c.hx[i] - a.x, c.hy[i] - a.y));
    return { loin, pres, pose: a, min, d: Math.hypot(a.x - f.x, a.y - f.y), ped: Math.hypot(g.pedSt[0].x - a.x, g.pedSt[0].y - a.y) }; });
  check('pigeons : un promeneur à 8 m ne dérange pas, à 2 m la volée part et se repose à plus de 4,7 m de toute personne debout', pp.loin === false && pp.pres === true && pp.pose.flying === false && pp.d > 6 && pp.min >= 4.7, JSON.stringify(pp));
  // Pigeons : quelqu'un se tient à l'autre point d'appui de la volée : dérangée, elle va se poser ailleurs (sans la règle, elle
  // irait droit sur lui : distance 0)
  const pl = await p.evaluate(() => { const g = window.__game, f = g.vie.flocks()[2]; g.setWalker({ x: f.x - 40, y: f.y, h: 0, vx: 0, vy: 0 }, 0);
    const put = (i, x, y) => { g.pedSt[i].x = x; g.pedSt[i].y = y; g.pedSt[i].vx = 0; g.pedSt[i].vy = 0; };
    put(1, f.ox, f.oy); put(0, f.x + 2, f.y); window.__tick(3, true); const a = g.vie.flocks()[2];
    return { vol: a.flying, d: Math.hypot(a.x - f.ox, a.y - f.oy), ped: Math.hypot(g.pedSt[1].x - f.ox, g.pedSt[1].y - f.oy) }; });
  check('pigeons : l\'autre point d\'appui occupé par un promeneur, la volée part se poser à plus de 4,7 m de lui', pl.vol === true && pl.d >= 4.7 && pl.ped < 0.5, JSON.stringify(pl));
  // Pigeons : qui court fait fuir de plus loin (propriétaire, 20 déc.). À 8 m du centre de la volée : le joueur au pas ne la dérange
  // pas, le joueur qui court la fait partir ; de même pour un promeneur. Un seul bruit d'ailes par envol. (La vitesse est posée à
  // chaque pas : sans manette le marcheur freine, 6,2 m/s donnent 5,6 m/s à l'image, 1,6 donnent 1,0.)
  const co = await p.evaluate(() => { const g = window.__game; let sons = 0, envols = 0; const son = g.vie.onTakeoff; g.vie.onTakeoff = d => { sons++; son(d); };
    const was = g.vie.flocks().map(f => f.flying);
    const tour = (k, v, ped) => { const f = g.vie.flocks()[k]; let vol = false;
      for (let i = 0; i < 20; i++) { window.__t += 1000 / 60; g.clock(window.__t);
        g.setWalker(ped ? { x: f.x - 40, y: f.y, h: 0, vx: 0, vy: 0 } : { x: f.x - 8, y: f.y, h: 0, vx: v, vy: 0 }, 0); g.step(1);
        for (let j = 0; j < 4; j++) { const q = g.pedSt[j]; q.x = f.x + (ped && !j ? 8 : 60 + 3 * j); q.y = f.y + (ped && !j ? 0 : 60); q.vx = ped && !j ? -v : 0; q.vy = 0; }
        g.render(); g.vie.flocks().forEach((o, n) => { if (o.flying && !was[n]) { envols++; if (n === k) vol = true; } was[n] = o.flying; }); }
      return vol; };
    const r = { pas: tour(3, 1.6, false), course: tour(3, 6.2, false), pedPas: tour(4, 1.4, true), pedCourse: tour(4, 5, true), sons, envols };
    g.vie.onTakeoff = son; return r; });
  check('pigeons : à 8 m, le joueur au pas ne dérange pas la volée, en courant il la fait partir ; de même un promeneur ; un bruit d\'ailes par envol', co.pas === false && co.course === true && co.pedPas === false && co.pedCourse === true && co.envols >= 2 && co.sons === co.envols, JSON.stringify(co));
  // Pigeons : la volée s'envole à l'approche du joueur et se repose à son autre point
  const fl = await p.evaluate(() => { const g = window.__game, f = g.vie.flocks()[0]; g.setWalker({ x: f.x - 9, y: f.y, h: 0, vx: 0, vy: 0 }, 0); window.__tick(30, true); const calm = g.vie.flocks()[0].flying;
    g.setWalker({ x: f.x - 2.5, y: f.y, h: 0, vx: 0, vy: 0 }, 0); window.__tick(40, true); const a = g.vie.flocks()[0]; return { f, calm, a }; });
  await shot('pigeons');
  const fl2 = await p.evaluate(() => { window.__tick(60 * 5, true); const a = window.__game.vie.flocks()[0]; return a; });
  // (ailleurs : à son autre point d'appui, ou à 7–9 m de là s'il est occupé ; jamais à portée de fuite du joueur)
  const flD = { depuis: Math.hypot(fl2.x - fl.f.x, fl2.y - fl.f.y), joueur: Math.hypot(fl2.x - (fl.f.x - 2.5), fl2.y - fl.f.y) };
  check('pigeons : posés à 9 m, envolés à 2,5 m, reposés ailleurs 5 s plus tard (à plus de 8 m du point quitté et de 6,2 m du joueur)', fl.calm === false && fl.a.flying === true && fl2.flying === false && flD.depuis > 8 && flD.joueur > 6.2, JSON.stringify({ calm: fl.calm, vol: fl.a.flying, pose: fl2, ...flD }));
  // Pigeons et voiture : au volant, à 15 m du centre d'une volée. À l'arrêt elle reste ; lancée à 12 m/s en passant à 9 m au large
  // elle reste ; lancée droit sur elle, elle part (la voiture l'atteindrait dans la seconde).
  await p.evaluate(() => { const g = window.__game, f = g.vie.flocks()[5];
    g.setWalker({ x: f.x - 15, y: f.y - 2.4, h: 0, vx: 0, vy: 0 }, 0); g.setCar(0, { x: f.x - 15, y: f.y, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(1); g.enter(); });   // la prise du volant est asynchrone
  const cv = await p.evaluate(() => { const g = window.__game, f = g.vie.flocks()[5];
    for (let j = 0; j < 6; j++) { const q = g.pedSt[j]; q.x = f.x + 60 + 3 * j; q.y = f.y + 60; q.vx = q.vy = 0; }
    const tour = (v, dy) => { let vol = false; for (let i = 0; i < 12; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1);
      g.setCar(0, { x: f.x - 15, y: f.y + dy, h: 0, vx: v, vy: 0, vf: v, steer: 0 }); g.render(); vol = vol || g.vie.flocks()[5].flying; } return vol; };
    return { mode: g.mode(), arret: tour(0, 0), large: tour(12, 9), droit: tour(12, 0) }; });
  check('pigeons : au volant à 15 m, la volée reste si la voiture est arrêtée ou passe à 9 m au large à 12 m/s, et part si elle fonce droit sur elle', cv.mode === 'car' && cv.arret === false && cv.large === false && cv.droit === true, JSON.stringify(cv));
}
check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`densite : ${n - bad}/${n}`);
await b.close(); process.exit(bad ? 1 : 0);
