// Ouvertures fermées (T33a) : les quatre bouts de rue (rue Royale, pont, grille des Tuileries, avenue) à la caméra du jeu
// à pied puis au volant, et les essais de collision (marcheur et voiture à 16 m/s sur chaque obstacle, barrière levante
// de la rue Royale levée pour une voiture automatique seulement). Sort en erreur si un essai échoue.
// Usage : node test/ouvertures.mjs [suffixe]  → ../qa/ouv-*.jpg   (PAGE=<fichier.html> pour une autre page ; VUES=1 : vues seules)
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '', page = process.env.PAGE || process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + page + '#test');
await p.waitForFunction(() => window.__game);
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; });
const snap = async n => { await p.screenshot({ path: `../qa/ouv-${n}${suf}.jpg`, type: 'jpeg', quality: 85 }); };
// [nom, x, y, cap] : le marcheur (puis la voiture) regarde l'ouverture, à la distance où on la découvre en arrivant
const bouts = [['nord', 3, 152, Math.PI / 2], ['sud', 2, -150, -Math.PI / 2], ['est', 88, 2, 0], ['ouest', -89, -2, Math.PI]];
const cout = {};
for (const [n, x, y, h] of bouts) {
  cout[n] = await p.evaluate(([x, y, h]) => { const g = window.__game; g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); g.step(2); let r; for (let i = 0; i < 6; i++) r = g.render(); return [r.calls, r.triangles]; }, [x, y, h]);
  await snap(n + '-pied');
}
await p.evaluate(async () => { const g = window.__game; g.setCar(0, { x: 0, y: 140, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setWalker({ x: 2.2, y: 140, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 400)); });
for (const [n, x, y, h] of bouts) {
  const back = 9, r = await p.evaluate(([x, y, h, back]) => { const g = window.__game; g.setCar(0, { x: x - Math.cos(h) * back, y: y - Math.sin(h) * back, h, vx: 0, vy: 0, vf: 0 }); g.step(2); let r; for (let i = 0; i < 6; i++) r = g.render(); return [g.mode(), r.calls, r.triangles]; }, [x, y, h, back]);
  if (r[0] !== 'car') errs.push('vue au volant : mode ' + r[0]);
  cout[n + '-volant'] = r.slice(1);
  await snap(n + '-volant');
}
console.log('appels de dessin / triangles :', JSON.stringify(cout));
// ---------- Essais dans le jeu réel (boucle de simulation de main.ts) ----------
const res = await p.evaluate(async () => {
  const g = window.__game, out = {}, R = 0.42, GY = 170.3;
  const sc = g.world.scene, meshes = {}; sc.traverse(m => { if (m.name && (m.name.startsWith('d6') || m.name.startsWith('ouv'))) meshes[m.name] = (m.geometry.index.count / 3) * (m.count ?? 1); });
  out.meshes = meshes;
  const arms = sc.getObjectByName('ouv-lisses');
  // angle de levée lu dans la matrice d'instance affichée (0 = baissée ; 1,4 rad = levée)
  const angle = side => { g.render(); const e = arms.instanceMatrix.array; return Math.asin(Math.max(-1, Math.min(1, e[side * 16 + 1]))); };
  const aiNear = d => g.ai.some(c => c.gone === 0 && Math.abs(c.st.x) < 6.5 && Math.abs(c.st.y - GY) < d);
  // 1. Voiture à 16 m/s sur chaque obstacle (on est déjà au volant de la voiture 0) : nez arrêté sur la face, choc ressenti
  //    [nom, dx, dy, en travers, face la plus reculée]
  out.car = {};
  for (const [n, dx, dy, t, face] of [['nord-chantier', 0, 1, -9, 169.9], ['sud', 0, -1, 4, 168.6], ['est', 1, 0, -5, 106.11], ['ouest-autocar', -1, 0, -6, 103.8], ['ouest-camionnette', -1, 0, 8.4, 104.15]]) {
    g.setCar(0, { x: dx * (face - 14) - dy * t, y: dy * (face - 14) + dx * t, h: Math.atan2(dy, dx), vx: dx * 16, vy: dy * 16, vf: 16 });
    let hit = 0, max = -1e9; for (let i = 0; i < 150; i++) { g.step(1); const c = g.cars[0]; hit = Math.max(hit, c.hit); max = Math.max(max, c.x * dx + c.y * dy + 2.25); }
    const c = g.cars[0]; out.car[n] = { max: +max.toFixed(2), nose: +(c.x * dx + c.y * dy + 2.25).toFixed(2), face, hit: +hit.toFixed(2), v: +Math.hypot(c.vx, c.vy).toFixed(2) };
  }
  // 2. Barrière baissée (aucune voiture automatique à moins de 30 m) : la voiture du joueur s'y arrête
  for (let i = 0; i < 6000 && aiNear(32); i++) g.step(1);   // fenêtre sans voiture automatique : 40 pas à 12,65 m/s au plus = 8,5 m, la levée commence à 20 m
  out.armDown = +angle(1).toFixed(3);
  g.setCar(0, { x: 4.8, y: GY - 0.1 - 8, h: Math.PI / 2, vx: 0, vy: 16, vf: 16 });
  { let hit = 0, max = 0; for (let i = 0; i < 40; i++) { g.step(1); hit = Math.max(hit, g.cars[0].hit); max = Math.max(max, g.cars[0].y + 2.25); } out.car.lisse = { max: +max.toFixed(2), nose: +(g.cars[0].y + 2.25).toFixed(2), face: +(GY - 0.1).toFixed(2), hit: +hit.toFixed(2), v: 0, aiNear: aiNear(20.5) }; }
  g.setCar(0, { x: 40, y: 150, h: 0, vx: 0, vy: 0, vf: 0 }); g.step(2);
  // 3. Une voiture automatique sort (côté est) : la lisse est se lève pour elle, la lisse ouest ne bouge que pour ses propres files
  let k = 0; for (; k < 9000; k++) { g.step(1); if (g.ai.some(c => c.gone === 0 && c.st.x > 0 && c.st.x < 6.5 && c.st.y > GY - 6 && c.st.y < GY + 3)) break; }
  out.lift = { after: k, east: +angle(1).toFixed(3), westAiNear: g.ai.some(c => c.gone === 0 && c.st.x < 0 && c.st.x > -6.5 && c.st.y > GY - 14 && c.st.y < GY + 20), west: +angle(0).toFixed(3) };
  return out;
});
console.log(JSON.stringify(res));
const chk = []; const ok = (name, cond) => { chk.push(cond); console.log((cond ? 'OK   ' : 'ÉCHEC') + ' ' + name); };
ok('un seul maillage de plus (lisses), décor temporaire toujours en deux maillages', Object.keys(res.meshes).sort().join() === 'd6-nord,d6-sud,ouv-lisses');
for (const [n, r] of Object.entries(res.car)) ok(`voiture à 16 m/s arrêtée sur l'obstacle (${n}) : nez au plus loin ${r.max} pour une face à ${r.face}, puis recul à ${r.nose}, choc ${r.hit}, vitesse finale ${r.v}`, r.max < r.face + 0.05 && r.max > r.face - 0.3 && r.nose < r.max && r.hit > 5 && r.v < 3 && !r.aiNear);
ok('lisse baissée sans voiture automatique proche (angle ' + res.armDown + ' rad) et toujours aucune pendant le choc', Math.abs(res.armDown) < 0.01 && !res.car.lisse.aiNear);
ok(`lisse est levée pour une voiture automatique qui sort (${res.lift.east} rad)`, res.lift.after < 9000 && res.lift.east > 1.35);
ok(`lisse ouest : ${res.lift.west} rad, ${res.lift.westAiNear ? 'une voiture rentre' : 'baissée, aucune voiture de son côté'}`, res.lift.westAiNear || res.lift.west < 0.01);
// 4. À pied (on quitte la voiture) : arrêté par chaque obstacle ; sous la lisse levée on avance, puis elle redescend et repousse
const foot = await p.evaluate(async () => {
  const g = window.__game, out = { walk: {} }, R = 0.42, GY = 170.3;
  g.exit(); await new Promise(r => setTimeout(r, 400)); out.mode = g.mode();
  const push = (x, y, dx, dy, n) => { g.setWalker({ x, y, vx: dx * 6.2, vy: dy * 6.2 }); for (let i = 0; i < n; i++) g.step(1); return +(g.walker.x * dx + g.walker.y * dy).toFixed(2); };
  for (const [n, dx, dy, t, face] of [['nord-chantier', 0, 1, 9, 169.9], ['nord-ilot', 0, 1, 0, 169.75], ['sud', 0, -1, -3, 168.6], ['est', 1, 0, 3, 106.11], ['ouest-autocar', -1, 0, -6, 103.8], ['ouest-separateurs', -1, 0, 3, 104.0]])
    out.walk[n] = { far: push(dx * (face - R - 0.5) - dy * t, dy * (face - R - 0.5) + dx * t, dx, dy, 30), stop: +(face - R).toFixed(2) };
  const aiNear = d => g.ai.some(c => c.gone === 0 && Math.abs(c.st.x) < 6.5 && Math.abs(c.st.y - GY) < d);
  g.setWalker({ x: 9, y: 150, vx: 0, vy: 0 }); for (let i = 0; i < 6000 && aiNear(32); i++) g.step(1);
  out.walk.lisse = { far: push(3, GY - 0.1 - R - 0.5, 0, 1, 20), stop: +(GY - 0.1 - R).toFixed(2), aiNear: aiNear(20.5) };
  // sous la lisse levée : on attend une sortie côté est, on avance dessous, on y reste ; la voiture partie, la lisse redescend
  g.setWalker({ x: 3.2, y: GY - 1.2, vx: 0, vy: 0 });
  let k = 0; for (; k < 9000; k++) { g.step(1); if (g.ai.some(c => c.gone === 0 && c.st.x > 0 && c.st.x < 6.5 && c.st.y > GY - 7 && c.st.y < GY)) break; }
  const lane = g.ai.find(c => c.gone === 0 && c.st.x > 0 && c.st.x < 6.5 && c.st.y > GY - 7 && c.st.y < GY)?.st.x ?? 0;
  const wx = lane > 3.2 ? 1.6 : 4.8;   // sur l'autre file que la voiture qui passe
  out.under = push(wx, GY - 0.2, 0, 1, 12);
  // T39 : avec plus de voitures automatiques (16), il en arrive presque toujours une autre dans la file où se tient le marcheur : elle
  // s'arrête devant lui (une voiture n'écrase personne) et tient la lisse levée tant qu'il reste là. Le contrôle porte sur la lisse qui
  // redescend une fois la voiture partie : les voitures qui n'ont pas encore franchi la ligne sont donc retirées de la circulation
  // (comme une voiture prise par quelqu'un) le temps de la mesure.
  g.ai.forEach((c, i) => { if (c.gone === 0 && !(Math.abs(c.st.x) < 6.5 && c.st.y > GY)) { c.gone = 90; c.st.x = 0; c.st.y = -9000 - i * 20; c.st.vx = c.st.vy = c.st.vf = 0; } });
  let jump = 0, n = 0; for (; n < 1200 && (g.walker.y > GY - 0.1 - R + 0.02 || n < 30); n++) { const y0 = g.walker.y; g.step(1); jump = Math.max(jump, Math.abs(g.walker.y - y0)); }
  out.back = { steps: n, y: +g.walker.y.toFixed(3), x: +g.walker.x.toFixed(2), wx, jump: +jump.toFixed(3), stop: +(GY - 0.1 - R).toFixed(2) };
  return out;
});
console.log(JSON.stringify(foot));
ok('à pied après la voiture', foot.mode === 'foot');
for (const [n, r] of Object.entries(foot.walk)) ok(`marcheur arrêté sur l'obstacle (${n}) : ${r.far} ≤ ${r.stop}`, r.far < r.stop + 0.02 && r.far > r.stop - 0.25 && !r.aiNear);
ok(`sous la lisse levée le marcheur avance au-delà de la ligne (${foot.under} > 170.3)`, foot.under > 170.3);
ok(`la lisse redescend et le ramène devant elle en ${foot.back.steps} pas, sans saut (${foot.back.jump} m par pas au plus), y = ${foot.back.y}`, foot.back.steps < 1200 && foot.back.y < foot.back.stop + 0.03 && foot.back.y > foot.back.stop - 0.3 && foot.back.jump < 0.12 && Math.abs(foot.back.x - foot.back.wx) < 0.3);
console.log(`${chk.filter(Boolean).length}/${chk.length} vérifications`);
if (chk.some(c => !c)) errs.push('vérifications en échec');
if (errs.length) { console.log('ERREURS', errs.slice(0, 8)); await b.close(); process.exit(1); }
await b.close();
