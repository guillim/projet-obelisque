// T47 — voiture du joueur détaillée : planches avant/après et contrôles. Mêmes cadrages sur n'importe quel build, écran d'iPhone en paysage.
//   node test/t47.mjs [index.html absolu] [préfixe = apres]      → qa/t47/<préfixe>-<vue>.jpg
// Vues : caméra de conduite (celle du jeu, derrière la voiture du joueur), 3/4 avant, habitacle par la vitre latérale et par le
// pare-brise, roue en gros plan, 3/4 arrière, pour les deux modèles ; bascule proche → intermédiaire (30 et 40 m) ; bascule du
// modèle détaillé (13 et 22 m). Contrôles (sautés sur un build d'avant T47) : bascule et hystérésis, deux voitures détaillées au
// plus, la voiture conduite toujours détaillée même avec deux voitures plus près de la caméra, étrier de frein fixe et à l'arrière
// de l'axe des deux côtés pendant que la roue tourne, surcoût en triangles borné.
import { chromium } from 'playwright';
import fs from 'node:fs';
const [html = process.cwd() + '/dist/index.html', pre = 'apres'] = process.argv.slice(2);
fs.mkdirSync('../qa/t47', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 })).newPage();
p.setDefaultTimeout(300000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + html + '#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const shot = async (name, fn, arg) => { const r = await p.evaluate(fn, arg); await p.screenshot({ path: `../qa/t47/${pre}-${name}.jpg`, type: 'jpeg', quality: 88, timeout: 300000 }); console.log(name, JSON.stringify(r)); };
const X = 70, Y = -48;
const park = ([X, Y0, steer]) => { const g = window.__game; g.setWalker({ x: -70, y: 50, vx: 0, vy: 0 });
  g.setCar(0, { x: X, y: Y0, h: 0, vx: 0, vy: 0, vf: 0, steer }); g.setCar(1, { x: X, y: Y0 - 9, h: 0, vx: 0, vy: 0, vf: 0, steer }); g.step(1); g.setCar(0, { steer }); g.setCar(1, { steer }); g.render(); g.render(); return null; };
await p.evaluate(src => { window.__park = eval('(' + src + ')'); }, park.toString());
// caméra relative à la voiture : [x, y, dx, hauteur, dz, cible dx, cible hauteur, cible dz, champ, braquage]
const cam = ([X, Y, dx, dy, dz, tx, ty, tz, fov, steer, Y0]) => { window.__park([X, Y0, steer ?? 0]); const g = window.__game; g.render(); const r = g.shot(X + dx, dy, -Y + dz, X + tx, ty, -Y + tz, fov) ?? g.render(); return { calls: r?.calls, tris: r?.triangles }; };
for (const [k, y, ax] of [['suv', Y, 1.42], ['citadine', Y - 9, 1.21]]) {
  await shot(`${k}-avant`, cam, [X, y, 4.4, 1.2, 3.3, 0.3, 0.68, 0, 30, 0.25, Y]);
  await shot(`${k}-habitacle`, cam, [X, y, 0.25, 1.32, 2.5, -0.1, 0.95, 0, 34, 0, Y]);
  await shot(`${k}-roue`, cam, [X, y, ax + 0.75, 0.52, 2.0, ax, 0.36, 0.8, 30, 0.3, Y]);
  await shot(`${k}-dessus`, cam, [X, y, 2.9, 2.5, 1.3, 0.1, 0.85, 0, 38, 0, Y]);
  await shot(`${k}-arriere`, cam, [X, y, -4.5, 1.3, 3.1, -0.3, 0.72, 0, 30, 0, Y]);
}
// Bascule de niveau de détail : la même voiture à 30 m (proche) puis 40 m (intermédiaire), champ réduit avec la distance.
for (const d of [30, 40]) await shot(`lod-${d}`, ([X, Y, d]) => { window.__park([X, Y, 0]); const g = window.__game;
  const a = Math.PI - 0.5, ex = X + Math.cos(a) * d, ez = -Y + Math.sin(a) * d, fov = 2 * Math.atan(2.2 / d) * 180 / Math.PI; g.shot(ex, 1.6, ez, X, 0.7, -Y, fov); g.shot(ex, 1.6, ez, X, 0.7, -Y, fov); return { d }; }, [X, Y, d]);
// Bascule du modèle détaillé (T47, 16 m) : la même voiture à 13 m (détaillée) puis 22 m (proche ordinaire), même cadrage.
for (const d of [13, 22]) await shot(`bascule-${d}`, ([X, Y, d]) => { window.__park([X, Y, 0]); const g = window.__game;
  const a = 0.75, ex = X + Math.cos(a) * d, ez = -Y + Math.sin(a) * d, fov = 2 * Math.atan(2.0 / d) * 180 / Math.PI; g.shot(ex, 1.6, ez, X, 0.7, -Y, fov); g.shot(ex, 1.6, ez, X, 0.7, -Y, fov); return { d, lod: g.carLod?.(0) }; }, [X, Y, d]);
// Caméra de conduite du jeu, derrière la voiture du joueur : à l'arrêt après un freinage (feux stop), puis lancée, pour chaque modèle.
for (const [k, i] of [['suv', 0], ['citadine', 1]]) {
  await p.reload(); await p.waitForFunction(() => window.__game); await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
  await shot(`${k}-conduite`, async i => { const g = window.__game;
    g.setCar(1 - i, { x: 60, y: -80, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setCar(i, { x: 19.5, y: -40, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter();
    await new Promise(r => setTimeout(r, 50)); g.setCar(i, { x: 38, y: -30, h: Math.PI / 2, vy: 14 }); g.step(30); const r = g.render(); return { calls: r.calls, tris: r.triangles, mode: g.mode(), conduit: g.driving(), lod: g.carLod?.(i) }; }, i);
}
// ---------- Contrôles ----------
const res = []; const check = (name, ok, info) => { res.push(!!ok); console.log(ok ? 'OK   ' : 'ÉCHEC', name, info ?? ''); };
if (await p.evaluate(() => !!window.__game.carLod)) {
  await p.reload(); await p.waitForFunction(() => window.__game); await p.evaluate(src => { window.__park = eval('(' + src + ')'); }, park.toString());
  // 1. bascule et hystérésis : la caméra recule puis revient (16 m, ±4 m)
  const seq = await p.evaluate(([X, Y]) => { window.__park([X, Y, 0]); const g = window.__game, out = [];
    for (const d of [13, 18, 21, 18, 15]) { const a = 0.75, ex = X + Math.cos(a) * d, ez = -Y + Math.sin(a) * d; g.shot(ex, 1.6, ez, X, 0.7, -Y, 20); g.shot(ex, 1.6, ez, X, 0.7, -Y, 20); out.push(g.carLod(0)); } return out; }, [X, Y]);
  check('bascule du modèle détaillé avec hystérésis (13, 18, 21, 18, 15 m)', seq.join() === '3,3,2,2,3', seq.join());
  // 2. quatre voitures côte à côte devant la caméra : deux détaillées, les deux plus proches
  const cap = await p.evaluate(([X, Y]) => { const g = window.__game; g.setWalker({ x: -70, y: 50, vx: 0, vy: 0 });
    for (let i = 0; i < 4; i++) g.setCar(i, { x: X, y: Y - i * 3, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(1); g.render();
    g.shot(X + 2, 1.6, -Y - 7, X, 0.7, -Y + 4, 60); g.shot(X + 2, 1.6, -Y - 7, X, 0.7, -Y + 4, 60);
    let inst = 0; g.scene.traverse(o => { if (o.isInstancedMesh && o.material.name === 't47-garnitures') inst += o.count; });
    return { lods: [0, 1, 2, 3].map(i => g.carLod(i)), inst }; }, [X, Y]);
  check('deux voitures détaillées au plus, les plus proches de la caméra', cap.lods.join() === '3,3,2,2' && cap.inst === 2, JSON.stringify(cap));
  // 3. roue : l'étrier ne tourne pas, la roue si ; l'étrier est à l'arrière de l'axe des deux côtés de la voiture
  for (const cote of [1, -1]) {
    const r = await p.evaluate(([X, Y, cote]) => { window.__park([X, Y, 0]); const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), ax = 1.42, wr = 0.365, wz = 0.77;
      const lire = x => { g.shot(x + ax, wr, -Y + cote * (wz + 1.15), x + ax, wr, -Y, 40); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const hh = h / 2, R = 0.6 * hh, lum = []; let n = 0, sx = 0, sy = 0, tot = 0;
        for (let y = Math.ceil(hh - R); y < hh + R; y++) for (let x2 = Math.ceil(w / 2 - R); x2 < w / 2 + R; x2++) { const dx = x2 - w / 2, dy = y - hh; if (dx * dx + dy * dy > R * R) continue; const o = (y * w + x2) * 4, rr = px[o], gg = px[o + 1], bb = px[o + 2];
          tot++; lum.push((rr + gg + bb) / 3); if (rr > 60 && rr > 1.6 * gg && rr > 1.6 * bb) { n++; sx += dx / hh; sy += dy / hh; } }
        return { n: n / tot, cx: n ? sx / n : 0, cy: n ? sy / n : 0, lum }; };
      const a = lire(X); let x = X; for (let i = 0; i < 15; i++) { x += 0.25 / 15; g.setCar(0, { x, y: Y, h: 0 }); g.render(); }
      const b = lire(x); let diff = 0; for (let i = 0; i < a.lum.length; i++) if (Math.abs(a.lum[i] - b.lum[i]) > 40) diff++;
      return { lod: g.carLod(0), rouge: +a.n.toFixed(4), cx: +a.cx.toFixed(3), cy: +a.cy.toFixed(3), bouge: +Math.hypot(a.cx - b.cx, a.cy - b.cy).toFixed(4), rouge2: +b.n.toFixed(4), tourne: +(diff / a.lum.length).toFixed(3) }; }, [X, Y, cote]);
    check(`roue ${cote > 0 ? 'droite' : 'gauche'} : étrier fixe (déplacement < 0,02), un seul, à l'arrière de l'axe ; la roue tourne`, r.lod === 3 && r.rouge > 0.01 && r.rouge < 0.12 && r.bouge < 0.02 && Math.abs(r.rouge2 - r.rouge) < 0.25 * r.rouge && r.cx * cote < -0.3 && Math.hypot(r.cx, r.cy) < 0.6 && r.tourne > 0.04, JSON.stringify(r));
  }
  // 4. surcoût en triangles du modèle détaillé, par voiture (garnitures et quatre roues, par rapport au niveau proche ordinaire)
  const tri = await p.evaluate(() => { const g = window.__game, t = {}; g.scene.traverse(o => { if (o.isInstancedMesh && /^(t47-|voiture-)/.test(o.material.name)) (t[o.material.name] ??= []).push(o.geometry.attributes.position.count / 3); });
    return [0, 1].map(k => t['t47-garnitures'][k] - t['voiture-garnitures'][k] + 4 * (t['t47-roues'][k] - t['voiture-roues'][k])); });
  check('surcoût du modèle détaillé ≤ 4 500 triangles par voiture', tri.every(v => v > 1000 && v <= 4500), tri.join(' et '));
  // 8. revue du 20 déc. : une voiture sortie du champ perd sa place détaillée (pas de bonus d'hystérésis à son retour) : détaillée à
  // 13 m, caméra tournée à l'opposé, puis revenue sur elle à 18 m : niveau proche (sans la remise à zéro, elle restait détaillée)
  const hors = await p.evaluate(([X, Y]) => { window.__park([X, Y, 0]); const g = window.__game, a = 0.75, out = [];
    const at = (d, k) => { const ex = X + Math.cos(a) * d, ez = -Y + Math.sin(a) * d; g.shot(ex, 1.6, ez, ex + k * (X - ex), 0.7, ez + k * (-Y - ez), 20); g.shot(ex, 1.6, ez, ex + k * (X - ex), 0.7, ez + k * (-Y - ez), 20); return g.carLod(0); };
    out.push(at(13, 1)); at(13, -1); out.push(at(18, 1)); return out; }, [X, Y]);
  check('voiture sortie du champ puis revue à 18 m : niveau proche (13 m dans le champ, hors champ, 18 m)', hors.join() === '3,2', hors.join());
  // 7. revue du 20 déc. : à la bascule détaillé ↔ proche (16 m), la roue ne change ni de teinte ni d'éclat. Même pose, caméra à
  // 17,5 m (détaillée en arrivant de 14 m, proche en arrivant de 22 m), trois angles, deux modèles ; disques des quatre roues
  // projetés : luminance moyenne à 2/255 près, et moins de 18 % des pixels changés (roues proches d'avant : 3,6 à 3,8 et 20 à 27 %).
  const pop = await p.evaluate(([X, Y]) => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), out = [];
    const grab = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { w, h, px }; };
    const nz = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
    for (const ci of [0, 1]) {
      g.setWalker({ x: -70, y: 50, vx: 0, vy: 0 }); g.setCar(ci, { x: X, y: Y, h: 0, vx: 0, vy: 0, vf: 0, steer: 0.25 }); g.setCar(1 - ci, { x: X, y: Y - 40, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setCar(2, { x: X, y: Y - 60, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 });
      g.step(1); g.setCar(ci, { steer: 0.25 }); g.render(); g.render();
      const sp = ci === 0 ? { axF: 1.42, axR: -1.47, wr: 0.365, wz: 0.77 } : { axF: 1.21, axR: -1.37, wr: 0.3, wz: 0.7 };
      for (const [a, fov] of [[0.75, 60], [2.4, 60], [-0.9, 45]]) {
        const ex = X + Math.cos(a) * 17.5, ez = -Y + Math.sin(a) * 17.5;
        const at = d => { const x = X + Math.cos(a) * d, z = -Y + Math.sin(a) * d; g.shot(x, 1.6, z, X, 0.7, -Y, fov); g.shot(x, 1.6, z, X, 0.7, -Y, fov); return g.carLod(ci); };
        at(14); const l3 = at(17.5), A = grab(); at(22); const l2 = at(17.5), B = grab();
        const F = nz([X - ex, 0.7 - 1.6, -Y - ez]), R = nz([-F[2], 0, F[0]]), U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]], tf = Math.tan(fov * Math.PI / 360), asp = A.w / A.h, W = [];
        for (const ax of [sp.axF, sp.axR]) for (const sg of [1, -1]) { const P = [X + ax - ex, sp.wr - 1.6, -(Y + sg * sp.wz) - ez], zc = P[0] * F[0] + P[1] * F[1] + P[2] * F[2];
          W.push({ x: ((P[0] * R[0] + P[1] * R[1] + P[2] * R[2]) / (zc * tf * asp) + 1) / 2 * A.w, y: ((P[0] * U[0] + P[1] * U[1] + P[2] * U[2]) / (zc * tf) + 1) / 2 * A.h, r: 1.25 * sp.wr / (zc * tf) * A.h / 2 }); }
        let n = 0, ch = 0, la = 0, lb = 0;
        for (let o = 0; o < A.px.length; o += 4) { const x = (o / 4) % A.w, y = Math.floor(o / 4 / A.w); if (!W.some(q => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r)) continue;
          n++; la += A.px[o] + A.px[o + 1] + A.px[o + 2]; lb += B.px[o] + B.px[o + 1] + B.px[o + 2]; if (Math.abs(A.px[o] - B.px[o]) + Math.abs(A.px[o + 1] - B.px[o + 1]) + Math.abs(A.px[o + 2] - B.px[o + 2]) > 6) ch++; }
        out.push({ m: ci, a, l3, l2, dl: +((la - lb) / n / 3).toFixed(2), f: +(ch / n).toFixed(3) });
      }
    }
    return out; }, [X, Y]);
  check('bascule détaillé ↔ proche à 16 m : roues de même teinte et même éclat (SUV, citadine, trois angles)', pop.every(r => r.l3 === 3 && r.l2 === 2 && Math.abs(r.dl) <= 2 && r.f <= 0.18), JSON.stringify(pop));
  // 6. feux stop (dont le troisième feu et le bandeau) : éteints en roulant, allumés au freinage, sur la voiture détaillée
  const feux = [];
  for (const frein of [false, true]) feux.push(await p.evaluate(([X, Y, frein]) => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'); window.__park([X + 20, Y, 0]); let x = X - 14, v = 10;
    for (let i = 0; i < 50; i++) { if (frein && i > 40) v = Math.max(0, v - 0.2); x += v / 60; g.setCar(0, { x, y: Y, h: 0 }); g.render(); }
    g.shot(x - 5.5, 1.5, -Y + 2.2, x, 0.8, -Y, 34); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let n = 0; for (let o = 0; o < px.length; o += 4) if (px[o] > 200 && px[o + 1] < 110 && px[o + 2] < 110) n++; return { n, lod: g.carLod(0) }; }, [X, Y, frein]));
  check('feux stop de la voiture détaillée : éteints en roulant, allumés au freinage', feux[0].lod === 3 && feux[1].lod === 3 && feux[1].n - feux[0].n > 3000, JSON.stringify(feux));
  // 5. la voiture conduite reste détaillée avec deux autres voitures plus près de la caméra ; une seule de celles-ci l'est
  await p.reload(); await p.waitForFunction(() => window.__game);
  const dr = await p.evaluate(async () => { const g = window.__game; g.setCar(0, { x: 19.5, y: -40, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 21.9, y: -41, vx: 0, vy: 0 }); g.step(2); g.enter();
    await new Promise(r => setTimeout(r, 50)); g.setCar(0, { x: 38, y: -20, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setCar(1, { x: 38, y: -24.5, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setCar(2, { x: 38, y: -28, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 });
    for (let i = 0; i < 40; i++) { g.setCar(0, { x: 38, y: -20, vx: 0, vy: 0, vf: 0 }); g.step(1); g.render(); }
    return { mode: g.mode(), conduit: g.driving(), lods: [0, 1, 2].map(i => g.carLod(i)) }; });
  check('voiture conduite toujours détaillée (deux voitures plus près de la caméra)', dr.mode === 'car' && dr.conduit === 0 && dr.lods[0] === 3 && dr.lods.filter(l => l === 3).length === 2, JSON.stringify(dr));
} else console.log('build sans modèle détaillé : contrôles sautés');
check('aucune erreur de page', errs.length === 0, JSON.stringify(errs));
console.log(`t47 : ${res.filter(Boolean).length}/${res.length} contrôles`);
await b.close();
process.exit(res.every(Boolean) ? 0 : 1);
