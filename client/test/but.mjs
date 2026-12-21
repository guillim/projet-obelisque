// T51 : promeneurs avec un but, vus par la caméra de jeu : attente au bord puis traversée, groupe qui bavarde, regard sur l'obélisque.
// Image : qa/t51/planche.jpg (4 vues de la caméra de jeu à 8–12 m du sujet) ; contrôles chiffrés en sortie.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't51-'));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); }; });
const shot = async name => { await p.evaluate(() => window.__tick(1)); await p.screenshot({ path: `${tmp}/${name}.png` }); };
// 2. Groupe qui bavarde (joué en premier : plus tard, la file du camion ou un geste spontané peut déjà avoir pris le trio) (trio 0, 1, 2 près de l'obélisque côté est, le joueur à 6 m)
const G2 = await p.evaluate(() => { const g = window.__game, L = g.peds[0]; g.goals.kind[0] = 0; g.goals.cd[0] = 600; /* pas de selfie (T43) pendant la causette */ L.st.x = 14; L.st.y = -30; L.st.vx = L.st.vy = 0; L.st.h = 1; L.wait = 40; L.tx = 14; L.ty = -30; L.zone = 0;
  for (const j of [1, 2]) { g.peds[j].st.x = 14 + (j === 1 ? 0.8 : -0.8); g.peds[j].st.y = -30.5; g.peds[j].zone = 0; }
  g.setWalker({ x: 22, y: -34, vx: 0, vy: 0, h: Math.atan2(4, -8) }, Math.atan2(4, -8)); return true; });
await p.evaluate(() => window.__tick(240)); await shot('4-groupe-bavarde');
const ch = await p.evaluate(() => { const g = window.__game, L = g.peds[0]; return [1, 2].map(j => { const f = g.peds[j]; let e = f.st.h - Math.atan2(L.st.y - f.st.y, L.st.x - f.st.x); return Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); }); });
const gi = await p.evaluate(() => { const g = window.__game; return [0, 1, 2].map(j => [g.goals.kind[j], g.goals.sf[j], +g.peds[j].st.x.toFixed(2), +g.peds[j].st.y.toFixed(2), +g.peds[j].wait.toFixed(1), g.minds[j].mode, g.minds[j].fr, g.peds[j].lead, g.peds[j].grp, g.crepes.arr[j], g.peds[j].zone]); });
check('le groupe bavarde : les deux autres sont tournés vers le meneur', ch.every(e => e < 0.4), JSON.stringify({ ch, gi }));
// 1. Passage 4 -> 2 : un promeneur au bord, une voiture sur le passage, puis la voie se libère
const S = await p.evaluate(() => {
  const g = window.__game, k = g.pedx.findIndex(e => e.za === 4), e = g.pedx[k], i = g.peds.findIndex((q, j) => q.grp < 0 && j !== 8 && j < 36);
  const q = g.peds[i]; q.st.x = e.ax; q.st.y = e.ay; q.st.vx = q.st.vy = 0; q.zone = e.za; q.wait = 0;
  Object.assign(g.goals, {}); const G = g.goals;
  G.kind[i] = 1; G.ph[i] = 0; G.cr[i] = k; G.t[i] = 0; G.stuck[i] = 0; G.clear[i] = 0; G.x[i] = e.ax; G.y[i] = e.ay; G.ex[i] = e.bx; G.ey[i] = e.by; G.ez[i] = e.zb;
  const ux = (e.bx - e.ax) / e.len, uy = (e.by - e.ay) / e.len;
  g.setWalker({ x: e.ax + 8.5, y: e.ay - 3.5, vx: 0, vy: 0, h: Math.atan2(3.5, -8.5) }, Math.atan2(3.5, -8.5));
  return { i, k, e, ux, uy };
});
const car = (x, y) => p.evaluate(([x, y]) => window.__game.setCar(0, { x, y, vx: 0, vy: 0, h: 1.57 }), [x, y]);
const st = () => p.evaluate(i => { const q = window.__game.peds[i], G = window.__game.goals; return { zone: q.zone, crossed: G.crossed, x: q.st.x, y: q.st.y, kind: G.kind[i], ph: G.ph[i], v: Math.hypot(q.st.vx, q.st.vy) }; }, S.i);
const cx = S.e.cx, cy = S.e.cy;
for (let k = 0; k < 6; k++) { await car(cx, cy); await p.evaluate(() => window.__tick(60)); }
await shot('1-attend-au-bord'); const w = await st();
check('il attend au bord tant qu\'une voiture est sur le passage', w.ph === 1 && w.v < 0.1 && Math.hypot(w.x - S.e.ax, w.y - S.e.ay) < 1.2, JSON.stringify(w));
await car(cx + 300, cy);
let mid = await st(); for (let k = 0; k < 120 && mid.ph !== 2; k++) { await p.evaluate(() => window.__tick(60)); mid = await st(); }   // la circulation passe : il part quand une voie libre dure assez
for (let k = 0; k < 40 && mid.v < 1.5; k++) { await p.evaluate(() => window.__tick(15)); mid = await st(); }
await shot('2-traverse');
check('voie libre : il traverse en pressant le pas', mid.ph === 2 && mid.v > 1.5, JSON.stringify(mid));
await p.evaluate(() => window.__tick(1300)); const end = await st(); 
check('il arrive de l\'autre côté : sa zone est celle d\'en face et une traversée est comptée', end.zone === S.e.zb && end.crossed >= 1, JSON.stringify(end));
// 3. Regarder l'obélisque
const V = await p.evaluate(() => { const g = window.__game, i = 12, q = g.peds[i], G = g.goals; g.crepes.cd[i] = 600;   /* pas pris par la file du camion en chemin */ q.st.x = 14; q.st.y = 25; q.st.vx = q.st.vy = 0; q.zone = 0; q.wait = 0;
  G.kind[i] = 2; G.ph[i] = 0; G.x[i] = 9; G.y[i] = 12; G.fx[i] = 0; G.fy[i] = 0; G.t[i] = 20; G.stuck[i] = 0;
  g.setWalker({ x: 16, y: 20, vx: 0, vy: 0, h: Math.atan2(-8, -7) }, Math.atan2(-8, -7)); return i; });
await p.evaluate(() => window.__tick(1000)); await shot('5-regarde-obelisque');
const lk = await p.evaluate(i => { const q = window.__game.peds[i], G = window.__game.goals; let e = q.st.h - Math.atan2(-q.st.y, -q.st.x); return { kind: G.kind[i], ph: G.ph[i], v: Math.hypot(q.st.vx, q.st.vy), e: Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) }; }, V);
check('il regarde l\'obélisque, immobile et tourné vers lui', lk.kind === 2 && lk.ph === 1 && lk.v < 0.1 && lk.e < 0.35, JSON.stringify(lk));
check('aucune erreur de page', errs.length === 0, errs.join('|'));
await b.close();
execFileSync('node', ['test/sheet.mjs', ...['1-attend-au-bord', '2-traverse', '4-groupe-bavarde', '5-regarde-obelisque'].map(n => `${tmp}/${n}.png`), '--width', '1400', '--cols', '2'], { stdio: 'inherit' });
fs.mkdirSync('../qa/t51', { recursive: true });
for (const f of fs.readdirSync('../qa/.sheets')) if (f.startsWith('sheet-1-attend')) fs.copyFileSync(`../qa/.sheets/${f}`, '../qa/t51/planche.jpg'); process.exit(fail ? 1 : 0);
