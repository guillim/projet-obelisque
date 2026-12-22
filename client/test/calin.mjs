import fs from 'node:fs';
import { lancer } from './navigateur.mjs';
import { etreinte } from './etreinte.mjs';
// Câlin à la vraie distance, face à face (T33b), hors ligne : pour chaque paire (qui câline → qui reçoit : moi, promeneur), l'écart
// final entre les centres (attendu 0,45 ± 0,05 m), le temps de demi-tour (≤ 0,25 s), puis les cas limites : pas de place (poteau entre les deux),
// interrompu par un coup ou un renversement, contrôle rendu en temps borné. Planches : qa/t33b-calin-{jeu,pres}.jpg (caméra du jeu, plan serré).
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => {
  const g = window.__game; window.__t = 1e6; window.__tk = [];
  g.npcCalm(true);
  // Corps d'une clé : -2 moi, ≥ 0 promeneur
  window.__st = k => k === -2 ? g.walker : g.peds[k].st;
  window.__put = (k, x, y, h) => { if (k === -2) g.setWalker({ x, y, vx: 0, vy: 0, h }, h); else { const q = g.peds[k]; Object.assign(q.st, { x, y, h, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, tx: x, ty: y, stag: 0, down: 0, tilt: 0, safe: 0, tk: 0, lull: 0, amp: 0 }); } };
  // n pas de 1/60 s ; relevé à chaque pas : écart, erreur de cap de chacun vers l'autre
  window.__run = (n, a, c) => { const out = []; for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.sync(); g.step(1); const A = window.__st(a), B = window.__st(c);
    const ea = Math.abs(Math.atan2(Math.sin(Math.atan2(B.y - A.y, B.x - A.x) - A.h), Math.cos(Math.atan2(B.y - A.y, B.x - A.x) - A.h))), eb = Math.abs(Math.atan2(Math.sin(Math.atan2(A.y - B.y, A.x - B.x) - B.h), Math.cos(Math.atan2(A.y - B.y, A.x - B.x) - B.h)));
    out.push([Math.hypot(A.x - B.x, A.y - B.y), ea, eb, 0, A.x, B.x]); } return out; };
});
// Un couple : a câline c, départ à `gap` m l'un de l'autre, dos à dos au départ (pour mesurer le demi-tour)
let nextPed = 0;
async function pair(a0, c0, gap, label) {
  const a = a0 === 3 ? (10 + (nextPed++ % 4)) : a0, c = c0 === 3 ? (10 + (nextPed++ % 4)) : c0 === 4 ? (10 + (nextPed++ % 4)) : c0;
  await p.evaluate(([a, c, gap]) => { const g = window.__game; g.hugged.clear(); g.npcCalm(true); for (const m of g.minds) m.fr = 0; window.__t += 20000; g.clock(window.__t); g.posing.clear(); g.hugPair.clear();
    if (a !== -2 && c !== -2) window.__put(-2, -25, -60, 0);
    window.__put(a, -40, -50, Math.PI); window.__put(c, -40 + gap, -50, 0); g.step(1); g.render(); g.step(1); }, [a, c, gap]);
  if (process.env.ONLY) console.log(JSON.stringify(await p.evaluate(() => { const g = window.__game; return { near: g.nearPlayer(), me: [g.walker.x, g.walker.y], lulled: g.lulled() } })));
  await p.evaluate(([a, c]) => { const g = window.__game; if (a === -2) g.hug(); else g.npcAct(a, g.A_HUG, c); }, [a, c]);
  const tr = await p.evaluate(([a, c]) => { const g = window.__game, out = []; for (let i = 0; i < 150; i++) { const r = window.__run(1, a, c)[0]; out.push([r[0], r[1], r[2], g.posing.size > 0 ? 1 : 0, r[4], r[5]]); } return out; }, [a, c]);
  await p.evaluate(([a, c]) => { for (const k of [a, c]) if (k >= 0) window.__put(k, 60, 100 + k * 3, 0); }, [a, c]);   // rangés loin du terrain d'essai
  const on = tr.map((r, i) => r[3] ? i : -1).filter(i => i >= 0), i0 = on[0], i1 = on[on.length - 1];
  if (i0 === undefined) { check(`${label}, départ ${gap} m : le câlin a eu lieu (corps ${a} → ${c})`, false, JSON.stringify(await p.evaluate(([a, c]) => ({ a: [window.__st(a).x, window.__st(a).y], c: [window.__st(c).x, window.__st(c).y], on: c >= 0 ? window.__game.peds[c].lull : 0 }), [a, c]))); return { turn: -1 }; }
  const dEnd = tr[i1][0], turn = tr.findIndex((r, i) => i >= i0 && r[1] < 0.06 && r[2] < 0.06) - i0, minD = Math.min(...tr.slice(i0).map(r => r[0]));
  if (process.env.TR) console.log(tr.filter((r, i) => i <= i1 + 2 && i % 5 === 0).map(r => r[0].toFixed(2) + '[' + r[4].toFixed(2) + ',' + r[5].toFixed(2) + ']').join(' '));
  check(`${label}, départ ${gap} m : écart final ${dEnd.toFixed(3)} m (min ${minD.toFixed(3)}), demi-tour en ${(turn / 60).toFixed(3)} s`, Math.abs(dEnd - 0.45) <= 0.05 && minD > 0.4 && turn >= 0 && turn / 60 <= 0.25 + 1 / 60 + 1e-9);
  return { turn };
}
const results = {};
for (const [a, c, lab] of (process.env.ONLY ? [[-2, 3, 'moi → promeneur']] : [[-2, 3, 'moi → promeneur'], [3, -2, 'promeneur → moi'], [3, 4, 'promeneur → promeneur']])) {
  for (const gap of [1.0, 2.0]) { const r = await pair(a, c, gap, lab); results[`${lab} ${gap}`] = r; }
}

// --- Cas limites ---
const reset = () => p.evaluate(() => { const g = window.__game; g.hugged.clear(); g.npcCalm(true); for (const m of g.minds) m.fr = 0; window.__t += 20000; g.clock(window.__t); g.posing.clear(); g.hugPair.clear(); g.meBody.down = g.meBody.stag = 0; g.meBody.tilt = 0; });
const park = k => p.evaluate(k => window.__put(k, 60, 100 + k * 3, 0), k);
// 1. Pas de place : un lampadaire (r 0,6) entre moi (qui câline) et le promeneur, écart 2 m. Le câlineur ne passe pas à travers ; contrôle en terrain libre : 0,45
for (const [name, cx, cy] of [['avec lampadaire', -85.15, 30.06], ['sans lampadaire (contrôle)', -40, -50]]) {
  await reset();
  await p.evaluate(([cx, cy]) => { window.__put(-2, cx - 1, cy, 0); window.__put(12, cx + 1, cy, Math.PI); window.__game.step(1); window.__game.render(); window.__game.step(1); window.__game.hug(); }, [cx, cy]);
  const tr = await p.evaluate(() => window.__run(70, -2, 12));
  const f = await p.evaluate(([cx, cy]) => ({ a: Math.hypot(window.__st(-2).x - cx, window.__st(-2).y - cy), c: Math.hypot(window.__st(12).x - cx, window.__st(12).y - cy) }), [cx, cy]);
  const dEnd = tr[50][0];
  if (name.startsWith('avec')) check(`pas de place (${name}) : personne dans le lampadaire (${f.a.toFixed(2)} / ${f.c.toFixed(2)} m du centre), écart ${dEnd.toFixed(2)} m > 0,6`, f.a >= 0.6 + 0.42 - 0.02 && f.c >= 0.6 + 0.42 - 0.02 && dEnd > 0.6);
  else check(`pas de place (${name}) : écart ${dEnd.toFixed(3)} m`, Math.abs(dEnd - 0.45) <= 0.05);
  await park(12);
}
// 2. Bord de la carte : je suis collé au bord est (x = 106,5 − 0,42), le promeneur à 1,2 m vers l'intérieur : je ne sors pas, écart 0,45
await reset();
await p.evaluate(() => { window.__put(-2, 106.5 - 0.42, 0, Math.PI); window.__put(12, 106.5 - 0.42 - 1.2, 0, 0); window.__game.step(1); window.__game.render(); window.__game.step(1); window.__game.hug(); });
{ const tr = await p.evaluate(() => window.__run(60, -2, 12)), mx = await p.evaluate(() => window.__st(-2).x);
  check(`bord de la carte : je reste dedans (x ${mx.toFixed(2)} ≤ 106,08), écart ${tr[50][0].toFixed(3)} m`, mx <= 106.5 - 0.42 + 1e-6 && Math.abs(tr[50][0] - 0.45) <= 0.05); await park(12); }
// 3. Cible en mouvement : un promeneur qui marche dont je suis sûr que c'est la plus proche cible (nearPlayer) (vitesse mesurée au moment du câlin), je câline depuis 1,5 m derrière lui
await reset();
const mv = await p.evaluate(() => { const g = window.__game; for (let n = 0; n < 900; n++) { g.step(1); if (n % 5) continue; g.render(); for (let i = 20; i < 36; i++) { const q = g.peds[i], v = Math.hypot(q.st.vx, q.st.vy); if (v > 1 && q.down <= 0 && q.stag <= 0) { const ux = q.st.vx / v, uy = q.st.vy / v; g.setWalker({ x: q.st.x - ux * 1.5, y: q.st.y - uy * 1.5, vx: 0, vy: 0, h: Math.atan2(uy, ux) }, Math.atan2(uy, ux)); g.step(1); g.render(); if (g.nearPlayer() !== -1000 - i) continue; window.__mi = i; const d0 = Math.hypot(q.st.x - g.walker.x, q.st.y - g.walker.y); g.hug(); return { i, v, d0, near: g.hugPair.size }; } } } return null; });
{ const tr = mv ? await p.evaluate(i => window.__run(60, -2, i), mv.i) : [[9]]; const dEnd = tr[50][0];
  check(`cible en mouvement (promeneur ${mv?.i} à ${mv?.v.toFixed(2)} m/s, ${mv?.d0.toFixed(2)} m derrière) : écart ${dEnd.toFixed(3)} m`, !!mv && mv.near > 0 && Math.abs(dEnd - 0.45) <= 0.07); }
// 4. Interrompu par une voiture (net.onHit) à 0,1 s du début : mon geste s'arrête, personne n'est tiré, je me relève et je reprends la main en temps borné
await reset();
await p.evaluate(() => { window.__put(-2, -40, -50, 0); window.__put(12, -38, -50, Math.PI); window.__game.step(1); window.__game.render(); window.__game.step(1); window.__game.hug(); });
await p.evaluate(() => window.__run(6, -2, 12));
await p.evaluate(() => { window.__game.net.onHit(0, -4); });
const before = await p.evaluate(() => ({ c: window.__st(12).x }));
await p.evaluate(() => window.__run(12, -2, 12));
const mid = await p.evaluate(() => { const g = window.__game; return { posing: g.posing.size, down: g.meBody.down, c: window.__st(12).x }; });
check(`interrompu par une voiture : le geste s'arrête (posing ${mid.posing}), le promeneur n'est plus tiré (${Math.abs(mid.c - before.c).toFixed(3)} m en 0,2 s)`, mid.posing === 0 && Math.abs(mid.c - before.c) < 0.12 && mid.down > 0);
let tBack = -1; for (let i = 0; i < 600; i++) { await p.evaluate(() => window.__run(1, -2, 12)); const d = await p.evaluate(() => window.__game.meBody.down); if (d <= 0) { tBack = i / 60; break; } }
check(`après la chute je me relève en ${tBack.toFixed(1)} s (borné, ≤ 8 s)`, tBack >= 0 && tBack <= 8);
await p.evaluate(() => { const g = window.__game; window.__x0 = g.walker.x; window.__y0 = g.walker.y; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })); });
await p.evaluate(() => window.__run(90, -2, 12)); await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })));
check('puis le stick marche de nouveau', await p.evaluate(() => Math.hypot(window.__game.walker.x - window.__x0, window.__game.walker.y - window.__y0) > 1.5));
await park(12);
// 5. Le stick est gelé pendant le geste (0,9 s), puis rendu : je marche vers +x puis, geste fini, j'avance
await reset();
await p.evaluate(() => { window.__put(-2, -40, -50, 0); window.__put(12, -38.8, -50, Math.PI); window.__game.step(1); window.__game.render(); window.__game.step(1); window.__game.hug(); window.__x0 = window.__game.walker.y; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', key: 'a' })); });
const t5 = await p.evaluate(() => { const g = window.__game; let free = -1; for (let i = 0; i < 150; i++) { window.__run(1, -2, 12); if (free < 0 && g.posing.size === 0) free = i; } return { free, moved: Math.abs(g.walker.y - window.__x0) }; });
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA', key: 'a' })));
check(`stick gelé le temps du geste (rendu après ${(t5.free / 60).toFixed(2)} s ≈ 0,9 s) puis la main revient (déplacé de ${t5.moved.toFixed(2)} m)`, t5.free >= 50 && t5.free <= 58 && t5.moved > 1);
await park(12);
// 5b. Rien ne se traverse après le câlin (revue T33b) : je pousse le stick vers celui que je viens de câliner (deux promeneurs distincts), à 1,3 s, 3 s et 5,5 s
// du début du geste. Attendu : jamais plus près que 0,75 m, jamais de l'autre côté. Contrôle : sans câlin, même test (arrêt à 0,8 m).
for (const [who, k] of [['promeneur', 12], ['autre promeneur', 16]]) for (const [name, doHug, wait] of [['témoin sans câlin', 0, 80], ['câlin puis stick à 1,3 s', 1, 80], ['câlin puis stick à 3 s', 1, 180], ['câlin puis stick à 5,5 s', 1, 330]]) {
  await reset();
  const r = await p.evaluate(([k, doHug, wait]) => { const g = window.__game; window.__put(-2, -40, -50, Math.PI / 2); window.__put(k, -40, -48.8, -Math.PI / 2); if (k >= 0) g.peds[k].wait = 30; g.step(1); g.render(); g.step(1);
    if (k >= 0) { window.__put(k, -40, -48.8, -Math.PI / 2); g.peds[k].wait = 30; g.render(); }   // sur la chaussée un promeneur libre part vers le trottoir (T51) : on le remet sur l'axe de la poussée
    if (doHug) g.hug(); else if (k >= 0) g.peds[k].lull = 5; window.__run(wait, -2, k); const side0 = Math.sign(window.__st(k).y - g.walker.y);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })); let min = 9, crossed = false;
    for (let i = 0; i < 72; i++) { const o = window.__run(1, -2, k)[0]; min = Math.min(min, o[0]); if (Math.sign(window.__st(k).y - g.walker.y) !== side0) crossed = true; }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); window.__run(5, -2, k); return { min, crossed }; }, [k, doHug, wait]);
  check(`${who}, ${name} : plus près ${r.min.toFixed(3)} m (≥ 0,75), de l'autre côté : ${r.crossed}`, r.min >= 0.75 && (wait > 200 || !r.crossed));   // à 5,5 s le promeneur n'est plus engourdi : il peut s'écarter de lui-même
  await park(k);
}
// 5c. Un autre promeneur me frappe 0,05 s après le début du câlin : le coup me projette, je ne dois pas traverser le promeneur
await reset();
{ const r = await p.evaluate(() => { const g = window.__game; window.__put(-2, -40, -50, 0); window.__put(12, -38.2, -50, Math.PI); window.__put(16, -42.2, -50, 0); g.step(1); g.render(); g.step(1); g.hug(); window.__run(3, -2, 12); window.__put(16, g.walker.x - 0.9, -50, 0); g.pedDo(16, 'punch', 0);
    let min = 9, crossed = false, stag = g.meBody.stag + g.meBody.down; for (let i = 0; i < 300; i++) { const o = window.__run(1, -2, 12)[0]; stag = Math.max(stag, g.meBody.stag + g.meBody.down); min = Math.min(min, o[0]); if (window.__st(12).x < g.walker.x - 0.05) crossed = true; } return { min, crossed, stag }; });
  check(`coup d'un autre promeneur au début du câlin : plus près ${r.min.toFixed(3)} m (≥ 0,38), traversé : ${r.crossed}, titube ${r.stag.toFixed(2)} (doit avoir été frappé)`, r.stag > 0 && r.min >= 0.38 && !r.crossed); }
await park(12); await park(16);
// 6. Planches : moi → promeneur de 2 m, aux instants 0 / 0,15 / 0,3 / 0,8 s ; caméra du jeu puis plan serré de côté (qa/t33b-calin-jeu.jpg, -pres.jpg)
await reset();
await p.evaluate(() => { window.__put(-2, -40, -50, 0); window.__put(12, -38, -50, Math.PI); window.__game.step(1); window.__game.render(); window.__game.step(1); });
const shots = { jeu: [], pres: [] };
let tNow = 0; const at = [0, 9, 18, 48];
for (const [n, k] of at.map((k, n) => [n, k])) {
  if (n === 0) await p.evaluate(() => window.__game.hug());
  await p.evaluate(m => { window.__run(m, -2, 12); }, k - tNow); tNow = k;
  await p.evaluate(() => window.__game.render()); const f1 = `../qa/t33b-calin-jeu-${n}.jpg`; await p.screenshot({ path: f1, type: 'jpeg', quality: 80 }); shots.jeu.push(f1);
  await p.evaluate(() => { const g = window.__game, a = g.walker, c = g.peds[12].st, cx = (a.x + c.x) / 2, cy = (a.y + c.y) / 2; g.shot(cx, 1.5, -(cy - 3.2), cx, 1.15, -cy, 34); });
  const f2 = `../qa/t33b-calin-pres-${n}.jpg`; await p.screenshot({ path: f2, type: 'jpeg', quality: 80 }); shots.pres.push(f2);
}
console.log(JSON.stringify(shots));
// 7. Étreinte image par image (T76) : mains sur le dos de l'autre, rien dedans, têtes côte à côte, aucun saut ; toutes les paires de modèles
await etreinte(p, check, JSON.parse(fs.readFileSync(new URL('./etreinte-seuils.json', import.meta.url), 'utf8')));
check('aucune erreur de page', errs.length === 0, errs.join('|'));
console.log(JSON.stringify(Object.fromEntries(Object.entries(results).map(([k, v]) => [k, +(v.turn / 60).toFixed(3)]))));
await b.close(); process.exit(fail ? 1 : 0);
