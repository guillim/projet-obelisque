import { chromium } from 'playwright';
// Concert (T24), hors ligne : la scène et la chanteuse, la foule de loin et de près (caméra du jeu), la foule qui s'ouvre devant le
// joueur puis se referme, un coup de poing, un coup de pied, un plaquage et un câlin sur des spectateurs (ils sortent de la foule
// le temps de l'action puis y retournent), un promeneur et une voiture qui poussent, la foule réduite par le garde-fou.
// Images : qa/k-*.jpg (la séquence de la traversée et celle du coup de poing sont assemblées en planches qa/k-seq-*.jpg).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = (n, draw = true) => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); if (draw && i % 6 === 5) g.render(); } return g.render(); }; });
const tick = (n, draw) => p.evaluate(([n, d]) => window.__tick(n, d), [n, draw]);
const snap = async name => { await p.screenshot({ path: `../qa/k-${name}.jpg`, type: 'jpeg', quality: 82 }); return `../qa/k-${name}.jpg`; };
// État de la foule : sortis, écartés de leur place, plus petit écart entre deux spectateurs et entre un spectateur et un point
// T39 : la foule d'ambiance partage la structure de la foule du concert (indices à partir de g.AMB0) : ces contrôles ne
// regardent que les 150 spectateurs.
const crowdState = (o = {}) => p.evaluate(({ x, y }) => { const g = window.__game, c = g.concertCrowd, s = g.specPos; let gap = 1e9, me = 1e9, moved = 0, out = 0;
  for (let i = 0; i < g.AMB0; i++) { if (c.out[i]) { out++; continue; } if (Math.hypot(c.ox[i], c.oy[i]) > 0.05) moved++;
    if (x !== undefined) me = Math.min(me, Math.hypot(s[i].x - x, s[i].y - y));
    for (let j = i + 1; j < g.AMB0; j++) if (!c.out[j]) gap = Math.min(gap, Math.hypot(s[i].x - s[j].x, s[i].y - s[j].y)); }
  return { out, moved, gap: +gap.toFixed(3), me: +me.toFixed(3) }; }, o);
const hud = on => p.evaluate(v => { for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = v ? '' : 'hidden'; }, on);
const place = (x, y, h) => p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, h, vx: 0, vy: 0 }, h), [x, y, h]);

// 1. Vues fixes (caméra libre) : la scène, la chanteuse, la foule de loin
await hud(false);
await place(71, -55, -Math.PI / 2); await tick(30);
const free = async (name, cam) => { await p.evaluate(c => window.__game.shot(...c), cam); return snap(name); };
await free('scene', [71, 2.2, 62, 71, 2.5, 77, 45]);
await free('chanteuse', [71, 3.1, 70.6, 71, 2.6, 74.7, 28]);
await free('large', [50, 10, 45, 71, 2, 74, 55]);
// 2. Caméra du jeu : derrière la foule, au bord de la foule, de côté ; budgets de triangles et d'appels de dessin
const views = { 'vue-foule': [71, -55, -Math.PI / 2], 'vue-bord': [71, -63, -Math.PI / 2], 'vue-cote': [84, -62, -2.4], 'vue-biais': [62, -60, -0.75] };
for (const [n, [x, y, h]] of Object.entries(views)) {
  await place(x, y, h); await tick(2);
  const r = await p.evaluate(() => { const g = window.__game, i = g.render(), on = { calls: i.calls, tris: i.triangles }; g.specShown(0); const o = g.render(), sans = { calls: o.calls, tris: o.triangles }; g.specShown(150); g.render(); return { ...on, sans }; });
  await snap(n);
  check(`${n} : ≤ 350 k triangles, ≤ 140 appels, foule ≤ 12 appels de plus (3 niveaux × 4 profils)`, r.tris <= 350000 && r.calls <= 140 && r.calls - r.sans.calls <= 12, JSON.stringify(r));
}
await hud(true);

// 3. Traversée : le joueur entre dans la foule par l'arrière jusqu'à 3 m de la scène, puis ressort ; personne ne le traverse
const seq = [];
await place(71, -61, -Math.PI / 2); await tick(10);
let worst = { me: 9, gap: 9 }, opened = 0;
for (let k = 0; k < 40; k++) {
  await p.evaluate(k => { const g = window.__game, y = -61 - k * 0.2; g.setWalker({ x: 71, y, h: -Math.PI / 2, vx: 0, vy: -1.2 }, -Math.PI / 2); }, k);
  await tick(10, false);
  const s = await crowdState(await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })));
  worst.me = Math.min(worst.me, s.me); worst.gap = Math.min(worst.gap, s.gap); opened = Math.max(opened, s.moved);
  if (k % 8 === 7) seq.push(await snap(`traverse-${seq.length}`));
}
check('la foule s\'ouvre devant le joueur', opened >= 6, `écartés ${opened}`);
check('personne ne traverse le joueur (centres à ≥ 0,48 m)', worst.me >= 0.48, `plus près ${worst.me}`);
check('les spectateurs ne se traversent pas (centres à ≥ 0,40 m)', worst.gap >= 0.40, `plus petit écart ${worst.gap}`);
await place(71, -50, -Math.PI / 2); await tick(60 * 12, false);
const closed = await crowdState();
check('la foule se referme derrière lui', closed.moved === 0, JSON.stringify(closed));

// 4. Coup de poing sur un spectateur à l'arrière de la foule : il sort, titube, puis reprend sa place
const tgt = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd; let best = -1;
  for (let i = 0; i < g.AMB0; i++) if (Math.abs(c.hx[i] - 71) < 1.5 && (best < 0 || c.hy[i] > c.hy[best])) best = i;
  g.setWalker({ x: c.hx[best], y: c.hy[best] + 1.05, h: -Math.PI / 2, vx: 0, vy: 0 }, -Math.PI / 2 + 0.6); return { i: best, x: c.hx[best], y: c.hy[best] }; });
await tick(20);
await p.evaluate(() => window.__game.punch());
const pseq = [];
for (let k = 0; k < 6; k++) { await tick(7); pseq.push(await snap(`poing-${k}`)); }
const hit = await p.evaluate(i => { const g = window.__game, k = g.promo.indexOf(i); if (k < 0) return { k }; const q = g.peds[g.PED_AMB + k]; return { k, out: g.concertCrowd.out[i], stag: q.stag, x: q.st.x, y: q.st.y }; }, tgt.i);
check('coup de poing : le spectateur sort de la foule et titube', hit.k >= 0 && hit.out === 1 && (hit.stag > 0 || Math.hypot(hit.x - tgt.x, hit.y - tgt.y) > 0.5), JSON.stringify(hit));
await place(71, -45, -Math.PI / 2); await tick(60 * 18, false);
const back = await p.evaluate(i => { const g = window.__game, c = g.concertCrowd, k = g.promo.indexOf(i), q = k >= 0 ? g.peds[g.PED_AMB + k] : null, m = k >= 0 ? g.minds[g.PED_AMB + k] : null;
  return { out: c.out[i], promo: k, d: +Math.hypot(g.specPos[i].x - c.hx[i], g.specPos[i].y - c.hy[i]).toFixed(2), ...(q ? { x: q.st.x, y: q.st.y, hx: c.hx[i], hy: c.hy[i], down: q.down, stag: q.stag, tk: q.tk, lull: q.lull, tilt: q.tilt, lg: q.lg.dur, lock: q.lock, fr: m.fr, mode: m.mode } : {}) }; }, tgt.i);
check('il reprend sa place dans la foule', back.out === 0 && back.promo < 0 && back.d < 0.3, JSON.stringify(back));

// 5. Coup de pied, plaquage, câlin : chacun fait sortir un spectateur, comme sur un promeneur
const front = async (dx, settle = 20) => { await p.evaluate(dx => { const g = window.__game, c = g.concertCrowd; let best = -1;
  for (let i = 0; i < g.AMB0; i++) if (!c.out[i] && Math.abs(c.hx[i] - (71 + dx)) < 1.2 && (best < 0 || c.hy[i] > c.hy[best])) best = i;
  window.__tgt = best; g.setWalker({ x: c.hx[best], y: c.hy[best] + 1.0, h: -Math.PI / 2, vx: 0, vy: 0 }, -Math.PI / 2 + 0.6); }, dx); await tick(settle); };
const outOf = () => p.evaluate(() => { const g = window.__game, c = g.concertCrowd; return { tgt: window.__tgt, out: c.out[window.__tgt], promos: g.promo.filter(i => i >= 0).length }; });
await front(-3); await p.evaluate(() => window.__game.kick()); await tick(30);
const kk = await outOf(); await snap('pied');
check('coup de pied : un spectateur sort de la foule', kk.out === 1, JSON.stringify(kk));
await front(3, 90); await p.evaluate(() => window.__game.takedown()); await tick(40);
const tk = await outOf(); await snap('plaquage');
check('plaquage : le spectateur sort et tombe', tk.out === 1 && await p.evaluate(i => { const g = window.__game, k = g.promo.indexOf(i); return k >= 0 && (g.peds[g.PED_AMB + k].duo > 0 || g.peds[g.PED_AMB + k].down > 0 || g.peds[g.PED_AMB + k].tilt > 0.5); }, tk.tgt), JSON.stringify(tk));
await tick(300);   // la prise au sol (T28) dure environ 5,3 s : je ne peux rien faire d'autre avant
await front(0, 120); await p.evaluate(() => window.__game.hug()); await tick(40);
const hg = await outOf(); await snap('calin');
check('câlin : le spectateur sort et le rend', hg.out === 1, JSON.stringify(hg));
await place(71, -45, -Math.PI / 2); await tick(60 * 25, false);
const all = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd; return { promos: g.promo.filter(i => i >= 0).length, out: Array.from(c.out).slice(0, g.AMB0).reduce((a, b) => a + b, 0),
  left: Array.from(g.promo).map((i, k) => { if (i < 0) return null; const q = g.peds[g.PED_AMB + k], m = g.minds[g.PED_AMB + k]; return { i, d: +Math.hypot(q.st.x - c.hx[i], q.st.y - c.hy[i]).toFixed(2), down: q.down, stag: q.stag, tk: q.tk, lull: q.lull, tilt: q.tilt, lg: q.lg.dur, lock: q.lock, fr: m.fr, mode: m.mode }; }).filter(Boolean) }; });
// le câliné est devenu un ami (T22, même règle que pour un promeneur) : il suit le joueur et ne rejoindra la foule qu'après
check('les spectateurs frappé, plaqué et renversé sont revenus ; le câliné est devenu un ami et suit le joueur', all.left.length === 1 && all.left[0].i === hg.tgt && all.left[0].fr > 0 && all.out === 1, JSON.stringify(all));
await p.evaluate(i => { const g = window.__game, k = Array.from(g.promo).indexOf(i); g.minds[g.PED_AMB + k].fr = 0.05; }, hg.tgt);   // fin de l'amitié
await tick(60 * 30, false);
const fin = await p.evaluate(() => { const g = window.__game; return { promos: Array.from(g.promo).filter(i => i >= 0).length, out: Array.from(g.concertCrowd.out).slice(0, g.AMB0).reduce((a, b) => a + b, 0) }; });
check('l\'amitié finie, il rejoint lui aussi sa place', fin.promos === 0 && fin.out === 0, JSON.stringify(fin));

// 6. Un promeneur qui traverse la foule l'écarte aussi
const pw = await p.evaluate(() => { const g = window.__game, pd = g.peds[0]; let me = 9;
  for (let k = 0; k < 120; k++) { pd.st.x = 66 + k * 0.08; pd.st.y = -68; pd.st.vx = 1.2; pd.st.vy = 0; pd.wait = 5; g.step(1);
    for (let i = 0; i < 150; i++) if (!g.concertCrowd.out[i]) me = Math.min(me, Math.hypot(g.specPos[i].x - pd.st.x, g.specPos[i].y - pd.st.y)); }
  const moved = Array.from(g.concertCrowd.ox).filter((v, i) => i < g.AMB0 && Math.hypot(v, g.concertCrowd.oy[i]) > 0.05).length; pd.st.x = -60; pd.st.y = 40; return { me: +me.toFixed(3), moved }; });
check('un promeneur écarte la foule sans traverser personne', pw.moved >= 4 && pw.me >= 0.45, JSON.stringify(pw));
await tick(60 * 12, false);

// 7. En voiture : à l'allure d'un pas, la foule s'écarte ; plus vite, les spectateurs touchés sont renversés (sortis), puis se relèvent
const car = await p.evaluate(async () => { const g = window.__game; g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 50));
  g.setCar(0, { x: 71, y: -61, h: -Math.PI / 2, vx: 0, vy: -4, vf: 4 }); let hit = 0;
  for (let k = 0; k < 70; k++) { g.step(1); hit = Math.max(hit, g.promo.filter(i => i >= 0).length); }
  return { mode: g.mode(), hit }; });
await tick(1); await snap('voiture');
check('une voiture qui entre dans la foule renverse ceux qu\'elle touche (ils sortent de la foule)', car.mode === 'car' && car.hit >= 1, JSON.stringify(car));
await p.evaluate(async () => { const g = window.__game; g.setCar(0, { vx: 0, vy: 0, vf: 0 }); g.step(1); g.exit(); await new Promise(r => setTimeout(r, 50)); g.setWalker({ x: 71, y: -45, vx: 0, vy: 0, h: -Math.PI / 2 }, -Math.PI / 2); });
await p.evaluate(() => { const g = window.__game; g.setCar(0, { x: 40, y: -30, vx: 0, vy: 0, vf: 0 }); });
await tick(60 * 30, false);
const after = await p.evaluate(() => { const g = window.__game; return { promos: g.promo.filter(i => i >= 0).length, mode: g.mode() }; });
check('les spectateurs renversés se relèvent et rejoignent la foule', after.promos === 0 && after.mode === 'foot', JSON.stringify(after));

// 8. Garde-fou de fluidité : la foule réduite aux 60 plus proches de la scène
await place(71, -55, -Math.PI / 2); await tick(2);
const thin = await p.evaluate(() => { const g = window.__game, full = g.render().triangles; g.specShown(60); const thin = g.render().triangles; g.specShown(150); g.render(); return { full, thin }; });
check('foule réduite à 60 : moins de triangles', thin.full - thin.thin > 5000, JSON.stringify(thin));

// 9. De loin (plus de 16 m), toute la foule passe au niveau du fond (~100 triangles par personne), sans appel de plus
await place(40, -40, -0.9); await tick(2);
const loin = await p.evaluate(() => { const g = window.__game, a = g.render(), on = { calls: a.calls, tris: a.triangles }; g.specShown(0); const b = g.render(), off = { calls: b.calls, tris: b.triangles }; g.specShown(150); g.render(); return { on, off, foule: on.tris - off.tris }; });
await hud(false); await snap('loin'); await hud(true);
check('foule vue de loin : niveau du fond (moins de 25 k triangles pour 150)', loin.foule > 8000 && loin.foule < 25000 && loin.on.calls - loin.off.calls <= 4, JSON.stringify(loin));

// Planches
const sheet = async (name, fs) => {
  const imgs = await Promise.all(fs.map(async f => 'data:image/jpeg;base64,' + (await import('fs')).readFileSync(f).toString('base64')));
  const q = await b.newPage({ viewport: { width: 420 * imgs.length, height: 390 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map(s => `<div style="width:420px;height:390px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:-634px;top:-195px;width:1688px"></div>`).join('')}</body>`);
  await q.screenshot({ path: `../qa/k-seq-${name}.jpg`, type: 'jpeg', quality: 80 }); await q.close();
};
await sheet('traverse', seq); await sheet('poing', pseq);
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
console.log(fail ? `${fail} échec(s)` : 'tout est bon');
await b.close(); process.exit(fail ? 1 : 0);
