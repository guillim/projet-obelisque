import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
import { installer } from './tronc.mjs';
// T5 : poses du câlin, de la chute, du sol, du relevé et de la prise au sol, vues de près et à la caméra du jeu.
// Câlin (moi → promeneur, promeneur → promeneur) : mesures sur les os (aucune main ni avant-bras dans le tronc de l'autre, tronc.mjs,
// mains derrière son dos, têtes séparées, bras de l'un au-dessus de ceux de l'autre) ; chutes : rien sous le sol, pas de saut d'une image à l'autre.
// Usage : node test/t5.mjs [page] [--tag=avant|apres] [--vues=calin,chute,prise]   → qa/t5/<tag>-*.jpg
const arg = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')));
const page = process.argv.slice(2).find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html', TAG = arg.tag ?? 'apres', VUES = (arg.vues ?? 'calin,chute,prise').split(',');
fs.mkdirSync('../qa/t5', { recursive: true });
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + page + '#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig,.bubble{display:none!important}' });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
const shots = [];
const S = JSON.parse(fs.readFileSync(new URL('etreinte-seuils.json', import.meta.url)));
await p.evaluate(installer);
const snap = async name => { const f = `../qa/t5/${TAG}-${name}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 82 }); shots.push(f); };
await p.evaluate(tr => {
  const g = window.__game; window.__t = 1e6; window.__TR = tr; g.npcCalm(true);
  // Garage du joueur pendant les scènes entre promeneurs : hors de la chaussée. En (-30, -58) les voitures de la circulation passent à 1,3 m : l'une le
  // renversait, `__reset` remettait la simulation debout mais pas le corps dessiné, et le câlin suivant partait d'un corps à demi relevé (B218).
  window.__GARAGE = [-40, -58]; window.__renverse = 0;
  window.__st = k => k === -2 ? g.walker : g.peds[k].st;
  window.__slot = k => k === -2 ? 42 : k;   // SLOT_ME = PED_N (36 + 6)
  window.__put = (k, x, y, h) => { if (k === -2) g.setWalker({ x, y, vx: 0, vy: 0, h }, h); else { const q = g.peds[k]; Object.assign(q.st, { x, y, h, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, tx: x, ty: y, stag: 0, down: 0, tilt: 0, safe: 0, tk: 0, lull: 0, amp: 0 }); } };
  window.__run = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.sync(); g.step(1); g.render(); if (g.meBody.down > 0 || g.meBody.tilt > 0 || g.meBody.stag > 0) window.__renverse++; } };   // rendu à chaque image : la pose suit son horloge comme en jeu
  // Os du corps k en coordonnées du monde (x, hauteur, z = −y), relevés au rendu (sonde : une personne à la fois)
  window.__bones = k => { const P = g.people, J = P.probe(window.__slot(k)); g.render(); const s = window.__st(k), hr = J.length > 66 ? J[66] : s.h, c = Math.cos(hr), sn = Math.sin(hr), o = [];   // cap rendu (au sol : celui de la chute)
    for (let b = 0; b < 22; b++) { const x = J[b * 3], y = J[b * 3 + 1], z = J[b * 3 + 2]; o.push([s.x + c * x + sn * z, y, -s.y - sn * x + c * z]); } P.probe(-1); return o; };
  window.__reset = () => { g.hugged.clear(); g.npcCalm(true); for (const m of g.minds) m.fr = 0; window.__t += 20000; g.clock(window.__t); g.posing.clear(); g.hugPair.clear(); g.meBody.down = g.meBody.stag = 0; g.meBody.tilt = 0; };
}, !!process.env.TR);
// Caméras autour d'un point (x, y du jeu), axe du couple a (cap) : face, profil, trois-quarts, et caméra du jeu (derrière le joueur, ou à 5 m, 2 m de haut)
const cam = (cx, cy, ax, kind, d = 2.4, hy = 1.25) => p.evaluate(([cx, cy, ax, kind, d, hy]) => { const a = ax + (kind === 'face' ? Math.PI / 2 : kind === 'profil' ? 0 : kind === 'tq' ? Math.PI / 4 : kind === 'dos' ? -Math.PI / 2 : 0);
  window.__game.shot(cx + Math.cos(a) * d, hy + 0.2, -(cy + Math.sin(a) * d), cx, hy, -cy, 38); }, [cx, cy, ax, kind, d, hy]);

// --- Câlin ---
const B = { pelvis: 0, spine_03: 3, neck: 4, head: 5, upl: 7, lol: 8, hl: 9, upr: 11, lor: 12, hr: 13, foot_l: 16, foot_r: 20 };
// Distance de l'avant-bras (coude → poignet) de k à la surface du tronc de l'autre (m, négative dedans), et place de ses poignets devant (+)
// ou derrière (−) l'axe de ce tronc (tronc.mjs, comme etreinte.mjs)
const contre = (k, o) => p.evaluate(([k, o]) => {
  const g = window.__game, P = g.people, lire = i => { const slot = window.__slot(i), J = P.probe(slot); g.render(); const G = P.gabarit(slot), s = window.__st(i), h = J[66], pos = J.slice(0, 66); P.probe(-1);
    return { G: G.g, R: Array.from({ length: 22 }, (_, b) => G.R.slice(b * 3, b * 3 + 3)), pos, x: s.x, y: s.y, h }; };
  const X = lire(k), Y = lire(o), os = (Z, b) => [Z.pos[b * 3], Z.pos[b * 3 + 1], Z.pos[b * 3 + 2]];
  const chez = v => { const c = Math.cos(X.h), s = Math.sin(X.h), x = v[0] * c + v[2] * s + X.x, z = -v[0] * s + v[2] * c - X.y, cy = Math.cos(Y.h), sy = Math.sin(Y.h), dx = x - Y.x, dz = z + Y.y; return [dx * cy - dz * sy, v[1], dx * sy + dz * cy]; };
  let dedans = 9; const mains = [];
  for (const [lo, ha] of [[8, 9], [12, 13]]) { const a = os(X, lo), b = os(X, ha); let m = null;
    for (const f of [0, 0.25, 0.5, 0.75, 1]) { m = window.__tronc(Y, chez(a.map((v, d) => v + (b[d] - v) * f))); if (m) dedans = Math.min(dedans, m.d); }
    mains.push(m ? +m.x.toFixed(3) : 9); }
  // coude le plus tendu (180 = droit), bras du dessus et du dessous à part
  const coude = [0, 0];
  [7, 11].forEach((up, e) => { const u = os(X, up), l = os(X, up + 1), h = os(X, up + 2), a = u.map((v, d) => v - l[d]), b = h.map((v, d) => v - l[d]), deg = Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI, j = window.__dessous(e, X, Y) ? 1 : 0; coude[j] = Math.max(coude[j], Math.round(deg)); });
  return { dedans, mains, coude };
}, [k, o]);
async function hugMetrics(a, c) {
  const Ja = await p.evaluate(k => window.__bones(k), a), Jc = await p.evaluate(k => window.__bones(k), c);
  const ca = await contre(a, c), cc = await contre(c, a), seg = (J, i, j, n = 6) => Array.from({ length: n + 1 }, (_, k) => J[i].map((v, d) => v + (J[j][d] - v) * k / n));
  const hands = [...ca.mains, ...cc.mains], behind = hands.filter(u => u < 0.19).length;
  const heads = Math.hypot(Ja[B.head][0] - Jc[B.head][0], Ja[B.head][1] - Jc[B.head][1], Ja[B.head][2] - Jc[B.head][2]);
  // les bras qui se croisent : distance minimale entre les avant-bras de l'un et ceux de l'autre
  let arms = 9; for (const [s, e] of [[B.upl, B.lol], [B.lol, B.hl], [B.upr, B.lor], [B.lor, B.hr]]) for (const [s2, e2] of [[B.upl, B.lol], [B.lol, B.hl], [B.upr, B.lor], [B.lor, B.hr]])
    for (const p1 of seg(Ja, s, e)) for (const p2 of seg(Jc, s2, e2)) arms = Math.min(arms, Math.hypot(p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]));
  const feet = Math.min(...[Ja, Jc].flatMap(J => [J[B.foot_l][1], J[B.foot_r][1]]));
  return { dedans: +Math.min(ca.dedans, cc.dedans).toFixed(3), behind, hands, heads: +heads.toFixed(3), arms: +arms.toFixed(3), feet: +feet.toFixed(3), dessus: Math.max(ca.coude[0], cc.coude[0]), dessous: Math.max(ca.coude[1], cc.coude[1]) };
}
// Le corps du joueur est tiré au hasard à chaque chargement (monde.ts) : le test passait ou échouait selon ce tirage (5 profils sur 10 échouaient
// avant la correction du 23 déc.). Il est donc fixé ici aux pires profils mesurés sur cette page-là : 7 (même taille que le promeneur, bras du
// dessus à 136°), 8 (plus grand : bras du dessous du promeneur à 150°) et, image par image, 3 (poignet qui sautait de 0,117 m au câlin rendu).
if (VUES.includes('calin')) for (const [a, c, lab, pf] of [[-2, 12, 'moi', 7], [-2, 12, 'moi-grand', 8], [13, 14, 'pp', 8]]) {
  await p.evaluate(([a, c, pf]) => { const g = window.__game; g.setProfile(pf); window.__reset(); if (a !== -2) window.__put(-2, ...window.__GARAGE, Math.PI / 2); window.__put(a, -40, -50, 0); window.__put(c, -38.9, -50, Math.PI); g.step(1); g.render(); g.step(1);
    if (a === -2) g.hug(); else g.npcAct(a, g.A_HUG, c); }, [a, c, pf]);
  // le promeneur part vers l'autre : on attend le début du geste
  await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 240 && g.posing.size === 0; i++) window.__run(1); });
  const seen = [];
  for (const [n, fr] of [[0, 9], [1, 18], [2, 30], [3, 44]]) {
    await p.evaluate(m => window.__run(m), fr - (seen.length ? seen[seen.length - 1] : 0)); seen.push(fr);
    const m = await hugMetrics(a, c); console.log(`câlin ${lab} t=${(fr / 60).toFixed(2)} s`, JSON.stringify(m));
    if (n === 2 || n === 3) { check(`câlin ${lab} à ${(fr / 60).toFixed(2)} s : aucun avant-bras dans le tronc de l'autre (au plus près ${m.dedans} m de sa surface, ≥ −0,01)`, m.dedans >= -0.01);
      // mains : sur les côtés du dos ou derrière (au plus 19 cm devant l’axe du tronc de l’autre)
      check(`câlin ${lab} à ${(fr / 60).toFixed(2)} s : mains autour de l'autre (${m.behind}/4 à ≤ 19 cm devant l’axe de son tronc, ${JSON.stringify(m.hands)}), coudes pliés (dessus ${m.dessus}° ≤ ${S.plie}, dessous ${m.dessous}° ≤ ${S.plieDessous}), têtes à ${m.heads} m (≥ 0,2), pieds au sol (${m.feet}) ; bras de l'un aux bras de l'autre ${m.arms} m (mesuré, sans seuil)`, m.behind === 4 && m.dessus <= S.plie && m.dessous <= S.plieDessous && m.heads >= 0.2 && Math.abs(m.feet) < 0.12); }
    const pos = await p.evaluate(([a, c]) => { const A = window.__st(a), C = window.__st(c); return [(A.x + C.x) / 2, (A.y + C.y) / 2, Math.atan2(C.y - A.y, C.x - A.x)]; }, [a, c]);
    if (n === 2) for (const k of ['face', 'profil', 'tq', 'dos']) { await cam(pos[0], pos[1], pos[2], k); await snap(`calin-${lab}-${k}`); }
    await cam(pos[0], pos[1], pos[2], 'tq', 1.9, 1.3); await snap(`calin-${lab}-seq${n}`);
    if (n === 2) { if (a === -2) await p.evaluate(() => window.__game.render()); else await cam(pos[0], pos[1], pos[2], 'tq', 5, 1.6); await snap(`calin-${lab}-jeu`); }
  }
  await p.evaluate(([a, c]) => { window.__run(120); for (const k of [a, c]) if (k >= 0) window.__put(k, 60, 100 + k * 3, 0); }, [a, c]);
}

// Câlin image par image (revue T5) : entrée, sortie, et câlin rendu par le promeneur pendant le geste du joueur. Deux rendus par pas (120 Hz) ;
// coudes et poignets relevés par rapport au bassin (repère du corps) : aucun ne doit sauter de plus de 0,105 m d'une image à l'autre (base 5afa062 : ≤ 0,105).
if (VUES.includes('calin')) await p.evaluate(() => window.__game.setProfile(3));
if (VUES.includes('calin')) for (const [lab, a, c, start, back] of [['moi → promeneur', -2, 12, 'hug', -1], ['promeneur → promeneur', 13, 14, 'npc', -1], ['moi → promeneur, câlin rendu à 0,33 s', -2, 12, 'hug', 20]]) {
  const r = await p.evaluate(([a, c, start, back]) => { const g = window.__game; window.__reset(); window.__put(-2, ...window.__GARAGE, Math.PI / 2); window.__put(a, -40, -50, 0); window.__put(c, -38.9, -50, Math.PI); window.__run(30);
    if (start === 'hug') g.hug(); else g.npcAct(a, g.A_HUG, c);
    const rel = k => { const J = g.people.probe(window.__slot(k)); g.render(); const o = [8, 9, 12, 13].map(b => [J[b * 3] - J[0], J[b * 3 + 1] - J[1], J[b * 3 + 2] - J[2]]); g.people.probe(-1); return o; };
    const prev = {}, worst = {}; let on = 0;
    for (let f = 0; f < 200; f++) { window.__run(1); if (f === back) g.onHug(-1000 - c, g.net.id); if (g.posing.size) on++;
      for (const k of [a, c]) { const J = rel(k); if (prev[k]) { const m = Math.max(...J.map((v, j) => Math.hypot(v[0] - prev[k][j][0], v[1] - prev[k][j][1], v[2] - prev[k][j][2]))); if (!worst[k] || m > worst[k][0]) worst[k] = [+m.toFixed(3), f]; } prev[k] = J; } }
    return { worst, on }; }, [a, c, start, back]);
  const m = Math.max(...Object.values(r.worst).map(v => v[0]));
  check(`câlin ${lab}, image par image : plus grand saut d'un coude ou d'un poignet ${m} m (≤ 0,105 ; ${JSON.stringify(r.worst)} [m, image]), geste vu ${r.on} images`, r.on > 30 && m <= 0.105);
  await p.evaluate(([a, c]) => { window.__run(60); for (const k of [a, c]) if (k >= 0) window.__put(k, 60, 100 + k * 3, 0); }, [a, c]);
}

// Les scènes du câlin supposent un joueur que rien n'a renversé : sinon le corps dessiné n'est plus celui que la simulation dit debout
if (VUES.includes('calin')) { const n = await p.evaluate(() => window.__renverse); check(`câlin : le joueur n'a été renversé à aucun moment des scènes (${n} images à terre)`, n === 0); }

// --- Chutes : voiture (moi), troisième coup de poing (promeneur), coup de pied sur un promeneur qui titube ; au sol, relevé ---
// Relevé image par image jusqu'à debout : os le plus bas, plus grand saut d'un os par rapport au bassin (pose) et du bassin (corps), images à des instants fixes
const SHOTS = [[0, 6], [1, 15], [2, 27], [3, 48], [4, 100]];
if (VUES.includes('chute')) for (const [lab, k] of [['voiture', -2], ['poing', 12], ['pied', 13]]) {
  await p.evaluate(() => window.__reset());
  await p.evaluate(([k]) => { const g = window.__game; window.__put(-2, -40, -50, 0); if (k >= 0) window.__put(k, -39.2, -50, Math.PI); for (const o of [12, 13, 14]) if (o !== k) window.__put(o, 50, 90 + o * 3, 0); g.step(1); g.render(); g.step(1);
    if (k === -2) g.net.onHit(-5, 0); }, [k]);
  if (k >= 0) await p.evaluate(([k, lab]) => { const g = window.__game, q = g.peds[k];
    const seq = lab === 'poing' ? ['punch', 'punch', 'punch'] : ['punch', 'kick'];
    for (const s of seq) { window.__put(-2, q.st.x - 0.9, q.st.y, 0); if (s === 'kick') g.kick(); else g.punch(); if (lab === 'pied' && s === 'punch') { window.__run(27); continue; }
      for (let i = 0; i < 40 && q.tilt <= 0.05; i++) window.__run(1); if (q.tilt > 0.05) break; window.__run(30); } }, [k, lab]);
  const tr = await p.evaluate(([k]) => { const g = window.__game, out = []; let prev = null, landed = false, ji = [0, -1, -1], jp = [0, -1, -1], jb = [0, -1], low = 9, t0 = -1, tUp = -1; const body = () => k === -2 ? g.meBody : g.peds[k];
    for (let i = 0; i < 60 * 10; i++) { window.__run(1); const J = window.__bones(k); const lo = Math.min(...J.map(v => v[1])); low = Math.min(low, lo);
      if (prev) { const pv = [0, 1, 2].map(d => J[0][d] - prev[0][d]); const dp = Math.hypot(...pv); if (dp > jb[0]) jb = [dp, i];
        for (let bb = 1; bb < 22; bb++) { const d = Math.hypot(...[0, 1, 2].map(e => J[bb][e] - prev[bb][e] - pv[e])); if (landed && d > jp[0]) jp = [d, i, bb]; if (!landed && d > ji[0]) ji = [d, i, bb]; } }
      if (J[0][1] < 0.3) landed = true;
      prev = J; const b = body(); if (t0 < 0 && b.tilt > 0.05) t0 = i; if (t0 >= 0 && tUp < 0 && b.tilt <= 0 && b.down <= 0) tUp = i;
      out.push([i, +b.tilt.toFixed(2), +J[5][1].toFixed(2), +lo.toFixed(3), +J[0][1].toFixed(2), ...(window.__TR ? [16, 17, 20].map(bb => [0, 1, 2].map(d => +(J[bb][d] - J[0][d]).toFixed(2)).join('/')) : [])]); if (tUp > 0 && i > tUp + 30) break; }
    return { out, ji: ji.map(v => +v.toFixed(3)), jp: jp.map(v => +v.toFixed(3)), jb: jb.map(v => +v.toFixed(3)), low: +low.toFixed(3), t0, tUp }; }, [k]);
  console.log(`chute ${lab} : début ${tr.t0}, debout ${tr.tUp}, os le plus bas ${tr.low} m, plus grand saut de pose en tombant ${JSON.stringify(tr.ji)}, au sol et en se relevant ${JSON.stringify(tr.jp)} (m, image, os), du bassin ${JSON.stringify(tr.jb)}`);
  if (process.env.TR) console.log('  ' + tr.out.filter((r, i) => i % 6 === 0 || Math.abs(i - tr.jp[1]) < 3).map(r => r.join(':')).join(' '));
  check(`chute ${lab} : a eu lieu et se relève (${tr.t0} → ${tr.tUp})`, tr.t0 >= 0 && tr.tUp > tr.t0);
  check(`chute ${lab} : aucun os sous le sol (${tr.low} ≥ −0,03)`, tr.low >= -0.03);
  check(`chute ${lab} : au sol et en se relevant, pas de saut de pose d'une image à l'autre (${tr.jp[0]} ≤ 0,18 m ; deux rendus par pas, comme un écran à 120 Hz ; le relevé lui-même, calé sur la simulation, déplace une main de 0,13 à 0,16 m par image selon le profil)`, tr.jp[0] <= 0.18);
  check(`chute ${lab} : en tombant, pas de saut de pose au-delà de 0,25 m par image (${tr.ji[0]})`, tr.ji[0] <= 0.25);
}
// Planches : on rejoue chaque chute, caméra de côté qui suit le bassin, images à 0,1 / 0,25 / 0,45 / 0,8 / 1,7 s après le choc, puis à mi-relevé
if (VUES.includes('chute')) for (const [lab, k] of [['voiture', -2], ['poing', 12]]) {
  await p.evaluate(() => window.__reset());
  await p.evaluate(([k]) => { const g = window.__game; window.__put(-2, -40, -50, 0); if (k >= 0) window.__put(k, -39.2, -50, Math.PI); g.step(1); g.render(); g.step(1); if (k === -2) g.net.onHit(-5, 0); }, [k]);
  if (k >= 0) await p.evaluate(() => { const g = window.__game, q = g.peds[12]; for (let s = 0; s < 3 && q.tilt <= 0.05; s++) { window.__put(-2, q.st.x - 0.9, q.st.y, 0); g.punch(); for (let i = 0; i < 40 && q.tilt <= 0.05; i++) window.__run(1); if (q.tilt <= 0.05) window.__run(30); } });
  let last = 0;
  const frame = async name => { const pl = await p.evaluate(k => window.__bones(k)[0], k); await p.evaluate(pl => window.__game.shot(pl[0] - 0.6, 0.9, pl[2] - 2.9, pl[0], 0.45, pl[2], 40), pl); await snap(name); return pl; };
  for (const [n, f] of SHOTS) { await p.evaluate(m => window.__run(m), f - last); last = f; const pl = await frame(`chute-${lab}-${n}`);
    if (n === 4) { if (k === -2) await p.evaluate(() => window.__game.render()); else await p.evaluate(pl => window.__game.shot(pl[0] - 4.5, 2.1, pl[2] + 1.5, pl[0], 0.6, pl[2], 50), pl); await snap(`chute-${lab}-jeu`);
      await p.evaluate(pl => window.__game.shot(pl[0] + 1.6, 1.3, pl[2] + 1.6, pl[0], 0.3, pl[2], 40), pl); await snap(`chute-${lab}-sol-tq`); } }
  await p.evaluate(k => { const g = window.__game, b = k === -2 ? g.meBody : g.peds[k]; for (let i = 0; i < 600 && !(b.tilt > 0 && b.tilt < 0.9); i++) window.__run(1); }, k); await frame(`chute-${lab}-5`);
  await p.evaluate(() => window.__run(20)); await frame(`chute-${lab}-6`);
}

// --- Prise au sol à deux (T28) : moi sur un promeneur ---
if (VUES.includes('prise')) {
  await p.evaluate(() => window.__reset());
  await p.evaluate(() => { const g = window.__game; window.__put(-2, -40, -50, 0); window.__put(12, -39.0, -50, Math.PI); g.step(1); g.render(); g.step(1); g.takedown(); });
  let last = 0;
  for (const [n, f] of [[0, 12], [1, 30], [2, 60], [3, 120], [4, 200]]) {
    await p.evaluate(m => window.__run(m), f - last); last = f;
    const J = await p.evaluate(() => [window.__bones(-2), window.__bones(12)]); const lo = Math.min(...J.flat().map(v => v[1]));
    console.log(`prise t=${(f / 60).toFixed(2)} s : os le plus bas ${lo.toFixed(3)} m`);
    const pos = await p.evaluate(() => { const a = window.__game.walker, c = window.__game.peds[12].st; return [(a.x + c.x) / 2, (a.y + c.y) / 2]; });
    await cam(pos[0], pos[1], -Math.PI / 2 - 0.6, 'profil', 2.8, 0.6); await snap(`prise-${n}`);
    if (n === 2) { await p.evaluate(() => window.__game.render()); await snap('prise-jeu'); }
  }
  await p.evaluate(() => window.__run(400));
}
check('aucune erreur de page', errs.length === 0, errs.join('|'));
console.log(shots.length + ' images dans qa/t5/');
await b.close(); process.exit(fail ? 1 : 0);
