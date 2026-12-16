// Coup de pied (T19) : recalage de l'auteur, regard sur la cible jusqu'au contact, pas de glissade, cibles qui bougent, refus adossé à un obstacle, portée du bouton.
// Hors ligne, sur le Mannequin et un promeneur (pas de serveur).
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (n, ok, d = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + d)); if (!ok) fail++; };
await p.evaluate(() => { window.__t = 50000; const g = window.__game;
  window.run = n => { for (let k = 0; k < n; k++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } };
  window.reset = () => { for (const pd of g.peds) { pd.st.x = -70; pd.st.y = 112; pd.speed = 0; pd.stun = 0; } g.pedHitAt.fill(-1e9); const d = g.dummyBody.st; d.x = 22.5; d.y = -30; d.h = 0; g.dummyBody.stun = 0;
    g.setWalker({ x: d.x + 8, y: d.y + 8, vx: 0, vy: 0, h: Math.PI }, Math.PI); window.__t += 9000; run(40); };
  window.ang = (a, t) => { let e = Math.atan2(t.y - a.y, t.x - a.x) - a.h; return Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) * 180 / Math.PI; };
  window.vis = id => getComputedStyle(document.getElementById(id)).visibility;
});
// A : cible immobile à 0,8 / 1,0 / 1,45 / 1,7 m, deux phases d'horloge : regard à 10° près jusqu'au contact, 1,25 m ± 0,05 au bout du recalage, immobile ensuite, la cible est repoussée
for (const phase of [-3, 3]) for (const dist of [0.8, 1.0, 1.45, 1.7]) {
  const r = await p.evaluate(([dist, phase]) => { const g = window.__game, d = g.dummyBody.st; reset(); g.setWalker({ x: d.x + dist, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(2); window.__t += phase; g.clock(window.__t); g.render(); const dx0 = d.x; g.kick();
    let maxAng = 0, gap120 = 0, x120 = 0, maxMove = 0, prev = g.walker.x; for (let k = 1; k <= 44; k++) { run(1); if (k * 16.67 < 345) maxAng = Math.max(maxAng, ang(g.walker, d)); if (k === 8) { gap120 = Math.hypot(g.walker.x - d.x, g.walker.y - d.y); x120 = g.walker.x; } if (k > 8) maxMove = Math.max(maxMove, Math.abs(g.walker.x - x120)); }
    return { maxAng, gap120, maxMove, pushed: dx0 - d.x }; }, [dist, phase]);
  const tag = `${dist} m, horloge ${phase > 0 ? '+' : ''}${phase} ms`, j = JSON.stringify(r);
  check(`${tag} : regard sur la cible (au plus ${r.maxAng.toFixed(1)}°)`, r.maxAng < 10, j);
  check(`${tag} : recalage à 1,25 m (${r.gap120.toFixed(3)})`, Math.abs(r.gap120 - 1.25) < 0.03, j);
  check(`${tag} : ensuite immobile (${r.maxMove.toFixed(3)} m)`, r.maxMove < 0.01, j);
  check(`${tag} : la cible est repoussée de 0,6 à 1,1 m (${r.pushed.toFixed(2)})`, r.pushed > 0.6 && r.pushed < 1.1, j);
}
// B : promeneur qui s'éloigne, qui croise, qui vient : atteint à portée, ou coup dans le vide sans aucune poussée
for (const [name, px, py, ph, tx, ty, speed] of [['s\'éloigne', -1.0, 0, Math.PI, -15, 0, 1.5], ['s\'éloigne vite', -1.0, 0, Math.PI, -15, 0, 3], ['croise', -1.2, -0.3, Math.PI / 2, 0, 15, 1.5], ['vient', -1.45, 0, 0, 15, 0, 1.5]]) {
  const r = await p.evaluate(([px, py, ph, tx, ty, speed]) => { const g = window.__game, pd = g.peds[0]; reset(); const X = 60, Y = 40; g.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: Math.PI }, Math.PI);
    pd.speed = speed; pd.st.x = X + px - Math.cos(ph) * 0.25; pd.st.y = Y + py - Math.sin(ph) * 0.25; pd.st.h = ph; pd.st.vx = Math.cos(ph) * speed; pd.st.vy = Math.sin(ph) * speed; pd.tx = X + tx; pd.ty = Y + ty; pd.wait = 0; pd.zone = 1; run(10);
    g.kick(); let near = 1e9, nearAng = 0, stunSeen = false; for (let k = 1; k <= 30; k++) { run(1); if (k >= 20 && k <= 22) { const d = Math.hypot(pd.st.x - g.walker.x, pd.st.y - g.walker.y); if (d < near) { near = d; nearAng = ang(g.walker, pd.st); } } if (pd.stun > 0) stunSeen = true; }
    return { hit: stunSeen || g.pedHitAt[0] > 0, near, nearAng, maxAngStart: 0 }; }, [px, py, ph, tx, ty, speed]);
  const ok = r.hit ? r.near < 1.7 && r.nearAng < 30 : true;
  check(`promeneur qui ${name} : ${r.hit ? 'touché à ' + r.near.toFixed(2) + ' m' : 'coup dans le vide (écart ' + r.near.toFixed(2) + ' m, ' + r.nearAng.toFixed(0) + '°)'}`, ok, JSON.stringify(r));
  if (!r.hit) check(`promeneur qui ${name} : sans poussée quand le coup rate`, await p.evaluate(() => window.__game.peds[0].stun === 0 && window.__game.pedHitAt[0] < 0));
}
// C : adossé à la limite de la carte, cible à 0,8 m : pas de coup de pied à travers le corps ; témoin en terrain dégagé : le geste est joué
for (const [name, wx, wantPlayed] of [['dos au bord de la carte', 106.08, false], ['même cible en terrain dégagé', 70, true]]) {
  const r = await p.evaluate(([wx]) => { const g = window.__game, d = g.dummyBody.st; reset(); d.x = wx - 0.8; d.y = 20; d.h = 0; g.setWalker({ x: wx, y: 20, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(2); g.kick(); run(3); const a = g.acts.get(g.net.id);
    run(50); return { played: a?.kind === 9, moved: Math.hypot(g.walker.x - wx, g.walker.y - 20), pushed: Math.abs(d.x - (wx - 0.8)), btn: document.getElementById('kick').classList.contains('wait') }; }, [wx]);
  check(`${name} : coup de pied ${wantPlayed ? 'joué' : 'refusé'}`, r.played === wantPlayed && (wantPlayed || r.pushed < 0.01), JSON.stringify(r));
}
// D : le bouton est visible à 1,7 m (marge d'hystérésis) : le coup de pied part alors, l'auteur avance à 1,25 m et touche
{ const r = await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; reset(); g.setWalker({ x: d.x + 1.4, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(3); g.setWalker({ x: d.x + 1.7, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(3);
    const btn = vis('kick'), x0 = d.x; g.kick(); run(25); const gap = Math.hypot(g.walker.x - d.x, g.walker.y - d.y); run(25); return { btn, gap, pushed: x0 - d.x }; });
  check('bouton visible à 1,7 m : le coup de pied atteint', r.btn === 'visible' && r.pushed > 0.5, JSON.stringify(r)); }
// E : le Mannequin rend un coup de pied, une fois, après avoir été repoussé
{ const r = await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; reset(); g.setWalker({ x: d.x + 1.25, y: d.y, vx: 0, vy: 0, h: Math.PI }, Math.PI); run(2); g.kick(); let replies = 0, last = 0, hitMe = false;
    for (let k = 0; k < 330; k++) { run(1); const a = g.acts.get(-99); if (a && a.kind === 9 && a.t0 !== last) { replies++; last = a.t0; } if (g.meBody.stun) hitMe = true; } return { replies, hitMe, gap: Math.hypot(g.walker.x - d.x, g.walker.y - d.y) }; });
  check('le Mannequin rend un coup de pied, une seule fois', r.replies === 1 && r.hitMe, JSON.stringify(r)); }
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
