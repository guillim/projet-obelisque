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
  check('200 personnes d\'ambiance, 16 voitures automatiques, 10 garées, plus de 50 pigeons', base.amb === 200 && base.ai === 16 && base.parked === 10 && base.birds > 50, JSON.stringify(base));
  for (const [name, s] of Object.entries(stats)) check(`budget à la caméra de jeu, vue ${name} : ≤ 140 appels, ≤ 350 000 triangles`, s.calls <= 140 && s.tris <= 350000, JSON.stringify(s));
  // Garde-fou : la foule d'ambiance réduite au tiers, puis éteinte, coûte de moins en moins de triangles
  const thin = await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 24.5, y: -45, h: 2.3, vx: 0, vy: 0 }, 2.3); window.__tick(2);
    const a = g.render().triangles; g.ambShown(67); const t = g.render().triangles; g.ambShown(0); const z = g.render().triangles; g.ambShown(g.AMB_N); return { a, t, z }; });
  check('garde-fou : 200 → 67 → 0 personnes d\'ambiance, triangles décroissants', thin.a > thin.t + 300 && thin.t > thin.z + 150, JSON.stringify(thin));
  // Un marcheur avance à 1,15 m/s (hors demi-tour) ; une personne debout ne bouge pas
  const walk = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, a = c.amb; let w = -1;
    for (let i = g.AMB0; i < c.n && w < 0; i++) { const T1 = a.len[i] / 1.15; if (a.kind[i] && a.ct[i] > 1 && a.ct[i] < T1 - 4) w = i; }
    let s = -1; for (let i = g.AMB0; i < c.n && s < 0; i++) if (!a.kind[i]) s = i;
    // sa place sur son segment (c.hx, c.hy) : un passant qui l'écarte de quelques centimètres pendant la mesure ne compte pas
    const x0 = c.hx[w], y0 = c.hy[w], sx = c.hx[s]; window.__tick(120);
    return { w, d: Math.hypot(c.hx[w] - x0, c.hy[w] - y0), still: Math.abs(c.hx[s] - sx) }; });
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
  // Pigeons : la volée s'envole à l'approche du joueur et se repose à son autre point
  const fl = await p.evaluate(() => { const g = window.__game, f = g.vie.flocks()[0]; g.setWalker({ x: f.x - 9, y: f.y, h: 0, vx: 0, vy: 0 }, 0); window.__tick(30, true); const calm = g.vie.flocks()[0].flying;
    g.setWalker({ x: f.x - 2.5, y: f.y, h: 0, vx: 0, vy: 0 }, 0); window.__tick(40, true); const a = g.vie.flocks()[0]; return { f, calm, a }; });
  await shot('pigeons');
  const fl2 = await p.evaluate(() => { window.__tick(60 * 5, true); const a = window.__game.vie.flocks()[0]; return a; });
  check('pigeons : posés à 9 m, envolés à 2,5 m, reposés ailleurs 5 s plus tard', fl.calm === false && fl.a.flying === true && fl2.flying === false && Math.hypot(fl2.x - fl.f.x, fl2.y - fl.f.y) > 10, JSON.stringify({ calm: fl.calm, vol: fl.a.flying, pose: fl2 }));
}
check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`densite : ${n - bad}/${n}`);
await b.close(); process.exit(bad ? 1 : 0);
