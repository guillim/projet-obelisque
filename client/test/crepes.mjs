// Camion à crêpes (T26) : vue à hauteur d'œil, vue d'ensemble, crêpe à la main, le joueur dans la file puis servi.
// Usage : node test/crepes.mjs [suffixe]  → ../qa/crepes-*.jpg ; sort en erreur si la file ne se forme pas ou si personne n'est servi.
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); }; });
// Le joueur regarde le camion de loin, hors de la file ; 100 s de simulation
await p.evaluate(() => window.__game.setWalker({ x: 40, y: -30, vx: 0, vy: 0, h: -0.6 }, -0.6));
await p.evaluate(() => { for (let k = 0; k < 20; k++) window.__tick(300); });   // file, crêpe en main, vendeur frappé ou câliné : test/crepes.test.ts (T62b)
const shot = async (name, cam) => { const r = await p.evaluate(c => { const g = window.__game, i = g.render(); const n = g.shot(...c); return { calls: i.calls, tri: i.triangles, drawn: n }; }, cam); await p.screenshot({ path: `../qa/crepes-${name}${suf}.jpg`, type: 'jpeg', quality: 85 }); console.log(name, JSON.stringify(r)); return r; };
// [x, hauteur, -y] caméra puis cible, fov
await shot('oeil', [44.5, 1.65, 33.5, 52, 1.5, 39.4, 55]);
await shot('large', [40, 9, 29, 51.5, 0.8, 40.5, 50]);
await shot('cote-fosse', [60.5, 3.2, 46.5, 52, 1.6, 39.5, 55]);
// Une crêpe à la main : le plus proche des servis
const h = await p.evaluate(() => { const g = window.__game, q = g.crepes; let best = -1, bd = 1e9; for (let i = 0; i < 36; i++) if (q.hold[i] > 0) { const s = g.peds[i].st, d = Math.hypot(s.x - 50, s.y + 39); if (d < bd) { bd = d; best = i; } } if (best < 0) return null; const s = g.peds[best].st; return { i: best, x: s.x, y: s.y, h: s.h }; });
if (h) await shot('main', [h.x + Math.cos(h.h) * 1.6 - Math.sin(h.h) * 0.9, 1.45, -(h.y + Math.sin(h.h) * 1.6 + Math.cos(h.h) * 0.9), h.x, 1.0, -h.y, 45]);
// Le joueur arrive à pied (touche Z, cap vers sa place) de 12 m, se place derrière le dernier arrivé, avance avec la file, est servi
await p.evaluate(() => window.__game.setWalker({ x: 38, y: -45, vx: 0, vy: 0, h: 0.4 }, 0.4));
const me = { joined: -1, served: -1, walked: 0, teleport: false, hold: 0 }; let down = false;
for (let s = 0; s < 120 * 15 && me.served < 0; s++) {
  const r = await p.evaluate(([s]) => {
    const g = window.__game, q = g.crepes, w = g.walker, idx = q.line.indexOf(36);
    let a = idx; if (a < 0) { a = 0; while (a < q.line.length && q.arr[q.line[a]] >= 0) a++; }
    const t = { x: 50.6 - a * 1.0, y: -39.3 - 0.06 * a * a }, d = Math.hypot(t.x - w.x, t.y - w.y);
    if (d > 0.35) g.setWalker({}, Math.atan2(t.y - w.y, t.x - w.x));
    let moved = 0, jump = 0;
    for (let k = 0; k < 4; k++) { const x0 = w.x, y0 = w.y; window.__t += 1000 / 60; g.clock(window.__t); g.step(1); const m = Math.hypot(w.x - x0, w.y - y0); moved += m; jump = Math.max(jump, m); }
    return { d, idx, moved, jump, hold: q.hold[36] };
  }, [s]);
  const want = r.d > 0.35; if (want !== down) { if (want) await p.keyboard.down('KeyW'); else await p.keyboard.up('KeyW'); down = want; }
  if (me.joined < 0) me.walked += r.moved;
  if (r.jump > 0.2) me.teleport = true;                                         // plus de 12 m/s : téléporté
  if (r.idx >= 0 && me.joined < 0) me.joined = s / 15;
  if (me.joined >= 0 && r.hold > 0) me.served = s / 15;
}
if (down) await p.keyboard.up('KeyW');
me.hold = await p.evaluate(() => window.__game.crepes.hold[36]);
check('le joueur arrive à pied et rejoint la file (sans téléportation)', me.joined >= 0 && me.walked > 4 && !me.teleport, JSON.stringify(me));
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 47, y: -40.5, vx: 0, vy: 0, h: -2.6 }, Math.PI * 0.8); window.__tick(2); });
await shot('joueur', [45.6, 1.75, 38.6, 47, 1.0, 40.5, 50]);
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
await b.close();
process.exit(fail ? 1 : 0);
