// T43 : promeneurs qui prennent des selfies devant les monuments, vus par la caméra de jeu (et de près) : seul, en groupe serré,
// pose interrompue par une bousculade, un coup de poing, un câlin ; téléphones dans le maillage des crêpes (aucun appel de dessin de plus).
// Images : qa/t43/jeu.jpg (caméra de jeu), qa/t43/pres.jpg (de près) ; contrôles chiffrés en sortie.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const page = process.argv[2] ?? 'dist/index.html';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't43-'));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + path.resolve(page) + '#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); };
  // Selfie imposé au promeneur i : point (x, y) devant le lieu (mx, my), une ou deux photos de a secondes ; les autres buts suspendus (cd)
  window.__selfie = (i, x, y, mx, my, sn = 1, a = 3.5) => { const G = g.goals, q = g.peds[i]; for (let j = 0; j < G.n; j++) G.cd[j] = Math.max(G.cd[j], 600);
    G.kind[i] = 4; G.ph[i] = 0; G.x[i] = x; G.y[i] = y; G.fx[i] = Math.atan2(y - my, x - mx); G.t[i] = 0; G.stuck[i] = 0; G.sn[i] = sn; G.sa[i] = a; q.wait = 0; };
  window.__place = (i, x, y) => { const q = g.peds[i]; q.st.x = q.tx = x; q.st.y = q.ty = y; q.st.vx = q.st.vy = 0; };
  // Caméra de jeu : le joueur à d m du sujet (sx, sy), dans la direction (ux, uy), tourné vers lui
  window.__cam = (sx, sy, ux, uy, d, side = 0) => { const x = sx + ux * d - uy * side, y = sy + uy * d + ux * side, h = Math.atan2(sy - y, sx - x); g.setWalker({ x, y, vx: 0, vy: 0, h }, h); };
  window.__st = i => { const G = g.goals, q = g.peds[i]; return { kind: G.kind[i], ph: G.ph[i], sf: G.sf[i], hd: G.hd[i], x: q.st.x, y: q.st.y, h: q.st.h, v: Math.hypot(q.st.vx, q.st.vy), selfies: G.selfies }; };
  window.__hand = i => { const V = g.scene.position.constructor, h = new V(), e = new V(); g.people.hand(i, h, e); return { hx: h.x, hy: h.y, hz: h.z, ex: e.x, ey: e.y, ez: e.z }; };
});
const close = async (name, sx, sy, ux, uy, side = 0.5) => { await p.evaluate(([sx, sy, ux, uy, side]) => { const x = sx + ux * 2.8 - uy * side, y = sy + uy * 2.8 + ux * side; window.__game.shot(x, 1.75, -y, sx, 1.4, -sy, 42); }, [sx, sy, ux, uy, side]); await p.screenshot({ path: `${tmp}/${name}.png` }); };
const shot = async name => { await p.evaluate(() => window.__tick(1)); await p.screenshot({ path: `${tmp}/${name}.png` }); };
const tick = n => p.evaluate(n => window.__tick(n), n);
const st = i => p.evaluate(i => window.__st(i), i);
const ang = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
// 1. Seul, devant l'obélisque (côté est), vu par la caméra de jeu à 8 m puis de près
const L = 12, S = { x: 9, y: 12 }, U = { x: 0.6, y: 0.8 };
await p.evaluate(([L, S]) => { window.__place(L, S.x + 3, S.y + 4); window.__selfie(L, S.x, S.y, 0, 0, 2, 3.5); }, [L, S]);
await p.evaluate(([S, U]) => window.__cam(S.x, S.y, U.x, U.y, 4.5, 1.6), [S, U]);
let s = await st(L); for (let k = 0; k < 40 && s.sf !== 2; k++) { await tick(15); s = await st(L); }
await tick(60); s = await st(L); await shot('1-seul-jeu');
const hd = await p.evaluate(L => window.__hand(L), L), dist = Math.hypot(hd.hx - hd.ex, hd.hy - hd.ey, hd.hz - hd.ez);
check('seul : arrivé, immobile, dos à l\'obélisque, bras levé', s.kind === 4 && s.ph === 1 && s.sf === 2 && s.v < 0.05 && ang(s.h - Math.atan2(S.y, S.x)) < 0.3, JSON.stringify(s));
check('bras levé : la main à hauteur des yeux (à 10 cm près) et à bout de bras du visage (35–75 cm)', hd.hy > hd.ey - 0.1 && dist > 0.35 && dist < 0.75, `main ${hd.hy.toFixed(2)} m, yeux ${hd.ey.toFixed(2)} m, écart ${dist.toFixed(2)} m`);
{ const q = await st(L); await close('2-seul-pres', q.x, q.y, U.x, U.y, 0.9); }
// deux photos : le bras redescend puis remonte, puis il repart et le selfie est compté
let seq = []; for (let k = 0; k < 60; k++) { await tick(10); const q = await st(L); seq.push(q.sf); if (q.kind !== 4) break; }
const ch = seq.filter((v, k) => k && v !== seq[k - 1]);
const fin = await st(L);
check('deux photos : levé, baissé, relevé, puis il repart', ch.join('') === '1210' && fin.kind !== 4 && fin.selfies === 1, `étapes ${ch.join('')} selfies ${fin.selfies}`);
// 2. Groupe de trois devant la fontaine nord : les deux voisins se serrent contre le meneur, tournés comme lui
const GS = { x: 13, y: -8 }, GU = { x: 13 / 15.26, y: -8 / 15.26 };
await p.evaluate(GS => { window.__place(0, GS.x + 2, GS.y - 1.5); window.__place(1, GS.x + 2.4, GS.y - 0.7); window.__place(2, GS.x + 1.6, GS.y - 2.3); window.__selfie(0, GS.x, GS.y, 0, 0, 1, 30); }, GS);
await p.evaluate(([S, U]) => window.__cam(S.x, S.y, U.x, U.y, 4.5, -1.6), [GS, GU]);
let g0 = await st(0); for (let k = 0; k < 40 && g0.sf !== 2; k++) { await tick(15); g0 = await st(0); }
await tick(90); await shot('3-groupe-jeu');
const m = await p.evaluate(() => [1, 2].map(j => window.__st(j))); g0 = await st(0);
const lean = await p.evaluate(() => { const g = window.__game, L = g.peds[0].st; return [1, 2].map(j => { const q = g.peds[j].st, lat = (L.y - q.y) * Math.cos(q.h) - (L.x - q.x) * Math.sin(q.h); return g.goals.hd[j] === (lat < 0 ? 1 : -1); }); });
check('groupe : chaque voisin penche du côté où se trouve le meneur', lean.every(Boolean), JSON.stringify(lean));
check('groupe : les deux voisins serrés à moins de 0,7 m du meneur, tournés comme lui et penchés vers lui', m.every(q => Math.hypot(q.x - g0.x, q.y - g0.y) < 0.7 && ang(q.h - g0.h) < 0.35 && q.hd !== 0) && g0.sf === 2, JSON.stringify(m.map(q => [Math.hypot(q.x - g0.x, q.y - g0.y).toFixed(2), ang(q.h - g0.h).toFixed(2), q.hd])));
await close('4-groupe-pres', g0.x, g0.y, GU.x, GU.y, -0.6);
// 3. Bousculé : le joueur marche sur le meneur ; la pose cesse
await p.evaluate(GS => window.__place(0, GS.x + 0.7, GS.y + 0.3), GS); await tick(3);
const bo = await st(0);
check('bousculé (déplacé de 0,76 m) : la pose cesse, plus de téléphone', bo.kind !== 4 && bo.sf === 0, JSON.stringify(bo));
// 4. Coup de poing et câlin pendant la pose (mêmes règles que pour tous : il titube ou est engourdi, la pose cesse)
for (const [nm, L, act] of [['coup', 15, q => { q.stag = 0.8; }], ['câlin', 16, q => { q.lull = 2; }], ['chute', 21, q => { q.down = 1; }]]) {
  const P = { x: S.x + (L - 15) * 1.6 * 0.8, y: S.y - (L - 15) * 1.6 * 0.6 };
  await p.evaluate(([L, P]) => { window.__place(L, P.x, P.y); window.__selfie(L, P.x, P.y, 0, 0, 1, 20); }, [L, P]);
  await tick(240); const a = await st(L);
  await p.evaluate(([L, f]) => { (0, eval)(f)(window.__game.peds[L]); }, [L, act.toString()]); await tick(2); const z = await st(L);
  check(`${nm} pendant la pose : elle cesse`, a.sf === 2 && z.kind !== 4 && z.sf === 0, JSON.stringify([a.sf, z.kind, z.sf]));
}
// 5. Le joueur, au clavier, marche sur un promeneur qui pose : la pose cesse, sans le traverser ; puis un câlin du joueur sur un autre
const pose = async (L, P, dir) => { await p.evaluate(([L, P]) => { window.__place(L, P.x, P.y); window.__selfie(L, P.x, P.y, 0, 0, 1, 30); }, [L, P]); await tick(150); return st(L); };
{ const L = 30, P = { x: S.x - 2.4, y: S.y + 1.8 }, a = await pose(L, P);
  const h = a.h; await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [a.x + Math.cos(h) * 2.5, a.y + Math.sin(h) * 2.5, h + Math.PI]);
  await p.keyboard.down('KeyW'); let near = 9, z = a; for (let k = 0; k < 24; k++) { await tick(5); z = await st(L); const w = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })); near = Math.min(near, Math.hypot(w.x - z.x, w.y - z.y)); }
  await p.keyboard.up('KeyW');
  check('le joueur marche sur un promeneur qui pose : la pose cesse et il ne le traverse pas', a.sf === 2 && z.kind !== 4 && z.sf === 0 && near > 0.5, JSON.stringify({ avant: a.sf, apres: [z.kind, z.sf], ecart: +near.toFixed(2) })); }
{ const L = 25, P = { x: S.x + 2.4, y: S.y - 1.8 }, a = await pose(L, P);
  await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [a.x + Math.cos(a.h) * 0.9, a.y + Math.sin(a.h) * 0.9, a.h + Math.PI]);
  const hug = await p.evaluate(L => { const g = window.__game; g.step(1); const n = g.nearPlayer(); g.hug(); for (let k = 0; k < 30; k++) window.__tick(1); return { n, lull: g.peds[L].lull }; }, L); const z = await st(L);
  check('le joueur câline un promeneur qui pose : la pose cesse', a.sf === 2 && hug.lull > 0 && z.kind !== 4 && z.sf === 0, JSON.stringify({ avant: a.sf, ...hug, apres: [z.kind, z.sf] })); }
// 6. Spectateur du concert promu en promeneur (rang ≥ PED_AMB, hors des buts) : pas de sourire de selfie
const sm = await p.evaluate(() => { const g = window.__game, j = g.promote(3); for (let k = 0; k < 60; k++) window.__tick(1); return { j, smile: g.people.expr(j)[1] }; });
check('un spectateur promu ne sourit pas sans raison (buts limités aux promeneurs d\'ambiance)', sm.j >= 36 && sm.smile < 0.05, JSON.stringify(sm));
check('aucune erreur de page', errs.length === 0, errs.join('|'));
await b.close();
fs.mkdirSync('../qa/t43', { recursive: true });
const sheet = (names, out) => { execFileSync('node', ['test/sheet.mjs', ...names.map(n => `${tmp}/${n}.png`), '--width', '1400', '--cols', '2'], { stdio: 'inherit' });
  const f = fs.readdirSync('../qa/.sheets').filter(f => f.startsWith('sheet-' + names[0])).map(f => `../qa/.sheets/${f}`).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; fs.copyFileSync(f, `../qa/t43/${out}`); };
sheet(['1-seul-jeu', '3-groupe-jeu'], 'jeu.jpg'); sheet(['2-seul-pres', '4-groupe-pres'], 'pres.jpg');
process.exit(fail ? 1 : 0);
