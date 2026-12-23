// rendu logiciel par défaut : ce script chronomètre (T79)
import { lancer } from './navigateur.mjs';
// Contrôle de l'animation en temps réel : fait tourner le jeu ~3 s image par image, cadre le promeneur le plus rapide (qa/p-direct-promeneur.jpg) et mesure le coût de 50 poses.
const b = await lancer({ logiciel: true });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 1 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + (process.argv[2] ?? process.cwd() + '/dist/index.html') + '#test'); await p.waitForFunction(() => window.__game);   // page à mesurer en argument (avant/après)
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const r = await p.evaluate(async () => { const g = window.__game, P = g.people;
  for (let k = 0; k < 150; k++) { g.step(1); g.render(); await new Promise(r => setTimeout(r, 14)); }
  let best = 0; for (let i = 0; i < 36; i++) if (g.peds[i].amp > g.peds[best].amp) best = i;
  for (let k = 0; k < 40; k++) { g.step(1); g.render(); await new Promise(r => setTimeout(r, 14)); }
  const pd = g.peds[best], s = pd.st, nx = -Math.sin(s.h), ny = Math.cos(s.h);
  g.shot(s.x + nx * 4.2, 1.2, -(s.y + ny * 4.2), s.x, 0.95, -s.y, 30);
  // Coût : 50 poses
  const t0 = performance.now(); for (let k = 0; k < 200; k++) for (let i = 0; i < 50; i++) P.pose(i, { x: i, y: 0, h: 0, phase: 0, speed: (i % 3) * 3, tilt: 0 }, 100 + k / 60); const ms = (performance.now() - t0) / 200;
  return { best, amp: pd.amp, msPer50: +ms.toFixed(3) }; });
// Glissement des pieds (T50) : une personne suit une trajectoire image par image (1/60 s) : ligne droite, départ, arrêt, demi-tour et pivot
// sur place, virages. Tant qu'un pied porte (cheville ou avant du pied à moins de 1,2 cm de sa hauteur d'appui), l'un de ces points ne
// devrait pas bouger dans le monde : on mesure sa vitesse horizontale (m/s : moyenne, 95e centile, images au sol).
const slide = await p.evaluate(() => { const g = window.__game, P = g.people, J = P.probe(0), FB = [16, 17, 20, 21]; P.look(0, 0, 0xffffff);
  P.debug(0, 0); P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 400); const lo = FB.map(b => J[b * 3 + 1]);   // hauteurs de repos : debout, pieds à plat
  let T = 500;
  const run = (seq, skip) => { P.debug(0, 0); T += 20; const tr = [];
    seq.forEach((s, k) => { P.pose(0, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v }, T + k / 60); const c = Math.cos(J[66]), sn = Math.sin(J[66]);
      if (k >= skip) tr.push(FB.flatMap(b => [s.x + J[b * 3] * c + J[b * 3 + 2] * sn, -s.y - J[b * 3] * sn + J[b * 3 + 2] * c, J[b * 3 + 1]])); });
    const sp = [];
    // un pied qui pivote sur le talon ou sur l'avant ne glisse pas : on garde le point au sol (aux deux images) qui bouge le moins
    // hauteur d'appui de chaque point : la plus basse atteinte pendant la séquence, ou celle du repos si elle est plus basse. Sur les corps
    // du paquet l'avant du pied en appui est 1,2 à 1,5 cm sous sa hauteur de repos (0,4 cm sur ceux d'aujourd'hui) : mesurée depuis le
    // repos, la bande de 1,2 cm prenait l'image où l'avant du pied descend encore, et comptait sa course comme un glissement (T78)
    const bas = FB.map((_, q) => tr.reduce((m, r) => Math.min(m, r[q * 3 + 2]), lo[q]));
    for (const o of [0, 1]) for (let k = 1; k < tr.length; k++) { const a = tr[k - 1], b = tr[k], h0 = (r, i) => r[i + 2] - bas[i / 3]; let m = Infinity;
      for (const c of [o * 6, o * 6 + 3]) if (h0(a, c) < 0.012 && h0(b, c) < 0.012) m = Math.min(m, Math.hypot(b[c] - a[c], b[c + 1] - a[c + 1]) * 60);
      if (m < Infinity) sp.push(m); }
    sp.sort((a, b) => a - b); return sp.length ? [+(sp.reduce((a, b) => a + b, 0) / sp.length).toFixed(3), +sp[Math.floor(sp.length * 0.95)].toFixed(3), sp.length] : null; };
  // trajectoire : vitesse et cap pilotés comme shared/walker.ts (accélération bornée, cap qui rejoint la cible à 14/s)
  const sim = (nf, f) => { const s = { x: 0, y: 0, h: 0, v: 0 }, o = []; for (let k = 0; k < nf; k++) { f(s, k / 60); s.x += s.v * Math.cos(s.h) / 60; s.y += s.v * Math.sin(s.h) / 60; o.push({ ...s }); } return o; };
  const to = (s, tv, acc) => { s.v += Math.max(-acc / 60, Math.min(acc / 60, tv - s.v)); }, turn = (s, th) => { s.h += (th - s.h) * 14 / 60; };
  const out = {};
  for (const v of [1.4, 3, 4.5, 6.2]) out['droit ' + v] = run(sim(360, s => { s.v = v; }), 60);
  out['depart marche'] = run(sim(150, (s, t) => to(s, t > 1 ? 1.4 : 0, 4)), 30);
  out['arret marche'] = run(sim(210, (s, t) => to(s, t < 1.5 ? 1.4 : 0, 4)), 60);
  out['depart sprint'] = run(sim(150, (s, t) => to(s, t > 1 ? 6.2 : 0, 34)), 30);
  out['arret sprint'] = run(sim(210, (s, t) => to(s, t < 1.5 ? 6.2 : 0, 34)), 60);
  out['demi-tour sur place'] = run(sim(180, (s, t) => { if (t > 0.5) turn(s, Math.PI); }), 10);
  out['pivot lent'] = run(sim(240, (s, t) => { if (t > 0.5) s.h += 1.2 / 60; }), 10);
  out['virage marche'] = run(sim(300, s => { s.v = 1.4; s.h += 1.2 / 60; }), 60);
  out['virage sprint'] = run(sim(300, s => { s.v = 6.2; s.h += 1.5 / 60; }), 60);
  P.probe(-1); P.hide(0); return out; });
console.log('glissement (m/s) moyenne, 95e centile, images au sol :'); for (const [k, v] of Object.entries(slide)) console.log('  ' + k.padEnd(20), JSON.stringify(v));
// Plafonds (moyenne, 95e centile en m/s) : avant T50 toutes les moyennes étaient entre 0,16 et 0,45 m/s (PROGRESS.md, T50)
const MAX = { 'droit 1.4': [0.06, 0.2], 'droit 3': [0.07, 0.2], 'droit 4.5': [0.15], 'droit 6.2': [0.15], 'depart marche': [0.08, 0.2], 'arret marche': [0.16, 0.3],
  'depart sprint': [0.07, 0.2], 'arret sprint': [0.07, 0.2], 'demi-tour sur place': [0.02, 0.05], 'pivot lent': [0.02, 0.05], 'virage marche': [0.06, 0.3], 'virage sprint': [0.2] };
let fail = 0;
for (const [k, [m, q]] of Object.entries(MAX)) { const v = slide[k], ok = v && v[0] <= m && (q === undefined || v[1] <= q); if (!ok) { fail++; console.log('ÉCHEC glissement', k, JSON.stringify(v), '> plafond', m, q ?? ''); } }
console.log(fail ? fail + ' cas de glissement au-delà du plafond' : 'glissement des pieds : 12 cas sous leur plafond');
await p.screenshot({ path: '../qa/p-direct-promeneur.jpg', type: 'jpeg', quality: 85 }); console.log(JSON.stringify(r), errs); await b.close(); if (fail || errs.length) process.exit(1);
