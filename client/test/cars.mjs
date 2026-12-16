// T8 — voitures vues de près, à hauteur de joueur : trois quarts avant et arrière, profil, roues braquées, habitacle à travers
// les vitres, caméra de poursuite en virage et au freinage, rue avec plusieurs voitures de la circulation.
// Usage : node test/cars.mjs [préfixe]   (préfixe par défaut « c- » → qa/c-*.jpg)
import { chromium } from 'playwright';
const pre = process.argv[2] ?? 'c-';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
// Mise en scène : les deux modèles côte à côte sur la demi-place piétonne (voitures 0 et 1), promeneurs écartés, circulation rangée
// en deux files sur la chaussée ouest. Le joueur est posé plus loin pour ne pas entrer dans le champ.
await p.evaluate(() => { const g = window.__game; const st = document.createElement('style'); st.textContent = 'body > :not(#gl) { display: none !important }'; document.head.appendChild(st);
  g.setWalker({ x: 70, y: -60, vx: 0, vy: 0 }); g.step(1);
  for (const q of g.peds) { q.st.x = 80 + Math.random() * 10; q.st.y = 120; q.tx = q.st.x; q.ty = q.st.y; q.wait = 99; }
  g.setCar(0, { x: 44, y: -14, h: 0.35, steer: 0.45, vx: 0, vy: 0, vf: 0 }); g.setCar(1, { x: 45, y: -21.5, h: 0.2, steer: -0.3, vx: 0, vy: 0, vf: 0 });
  g.ai.forEach((a, i) => { const col = i % 2, row = i >> 1; Object.assign(a.st, { x: -40 - col * 3.6, y: -22 + row * 7.5 + col * 3, h: col ? -Math.PI / 2 : Math.PI / 2, vx: 0, vy: 0, vf: 0 }); });
});
// [nom, caméra (x, hauteur, y de simulation), cible (x, hauteur, y), angle de champ]
const views = [
  ['a-avant', [49.6, 1.45, -16.2], [44, 0.75, -14], 38], ['a-arriere', [39.2, 1.5, -18.4], [44, 0.75, -14], 38], ['a-profil', [45.6, 1.2, -19.6], [44, 0.75, -14], 40],
  ['a-roue', [47.3, 0.75, -15.4], [45.2, 0.45, -13.9], 40], ['a-habitacle', [45.3, 1.45, -16.2], [44.2, 1.05, -14], 40],
  ['b-avant', [50.4, 1.45, -23.4], [45, 0.7, -21.5], 38], ['b-arriere', [40.4, 1.5, -25.2], [45, 0.7, -21.5], 38], ['b-profil', [45.9, 1.2, -26.9], [45, 0.7, -21.5], 40],
  ['b-habitacle', [46.1, 1.4, -23.5], [45.1, 1.0, -21.5], 40], ['duo', [52, 1.6, -11], [44.5, 0.7, -18], 45],
  ['rue', [-36.2, 1.6, -30], [-42, 0.8, -6], 50], ['rue-dos', [-45.5, 1.6, 30], [-41.5, 0.7, 4], 50], ['rue-loin', [-30, 1.7, -70], [-42, 0.8, -6], 30],
  // Les deux niveaux de détail au même cadrage (trois quarts avant, roue du côté opposé visible sous le bouclier) : à 33 m (proche)
  // puis à 45 m (lointain). La bascule a une marge (35 / 41 m) : l'ordre des vues compte.
  ['lod-pres', [75.2, 1.6, -29.9], [44.5, 0.7, -17.7], 11], ['lod-loin', [86.4, 1.6, -34.4], [44.5, 0.7, -17.7], 8.1],
];
for (const [name, c, t, fov] of views) {
  const info = await p.evaluate(([c, t, fov]) => { const g = window.__game; g.render(); const r = g.shot(c[0], c[1], -c[2], t[0], t[1], -t[2], fov); return { calls: r.calls, tris: r.triangles }; }, [c, t, fov]);
  await p.screenshot({ path: `../qa/${pre}${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(pre + name, JSON.stringify(info));
}
// Ordre de dessin : des cœurs (objets transparents) entre la caméra et les vitres d'une voiture doivent rester visibles.
{ const info = await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 46.7, y: -15.05, vx: 0, vy: 0 }); g.step(1); g.hugged.set(g.net.id, 106000);
    for (let k = 0; k <= 10; k++) { g.clock(100000 + k * 240); g.render(); }
    const r = g.shot(49.6, 3.6, 16.2, 44, 0.9, 14, 30); g.hugged.delete(g.net.id); g.clock(null); return { calls: r.calls, tris: r.triangles }; });
  await p.screenshot({ path: `../qa/${pre}coeurs.jpg`, type: 'jpeg', quality: 86 }); console.log(pre + 'coeurs', JSON.stringify(info)); }
// Caméra du jeu : au volant, en virage à gauche, puis en freinage (feux stop, touche de frein tenue). Les deux modèles tour à tour.
for (const [name, car, brake] of [['poursuite-a', 0, 0], ['frein-a', 0, 1], ['poursuite-b', 1, 0], ['frein-b', 1, 1]]) {
  const info = await p.evaluate(async ([car, brake]) => { const g = window.__game;
    if (g.mode() === 'car' && g.driving() !== car) { const d = g.driving(); g.setCar(d, { x: 60 + d * 6, y: -80, vx: 0, vy: 0, vf: 0 }); g.step(2); g.exit(); await new Promise(r => setTimeout(r, 900)); }
    if (g.mode() !== 'car') { g.setCar(car, { x: -44, y: -60, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: -46.2, y: -60, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 900)); }
    g.setCar(car, { x: -44, y: -60, h: Math.PI / 2, vx: 0, vy: brake ? 20 : 11, vf: brake ? 20 : 11 });
    if (brake) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', key: 'ArrowDown' }));
    for (let i = 0; i < (brake ? 14 : 40); i++) { if (!brake) g.setCar(car, { vf: 11, steer: 0.4 }); g.step(1); g.render(); }
    const r = g.render(); if (brake) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowDown', key: 'ArrowDown' }));
    return { calls: r.calls, tris: r.triangles, mode: g.mode(), driving: g.driving(), v: +g.cars[car].vf.toFixed(1) }; }, [car, brake]);
  await p.screenshot({ path: `../qa/${pre}${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(pre + name, JSON.stringify(info));
}
// Feux stop de la citadine (au volant de la voiture 1) : à l'arrêt, frein tenu → allumés ; puis en marche arrière, frein toujours tenu → éteints.
for (const [name, steps] of [['arret-b', 1], ['recul-b', 70]]) {
  const info = await p.evaluate(([steps]) => { const g = window.__game;
    if (steps === 1) { g.setCar(1, { x: -44, y: -60, h: Math.PI / 2, vx: 0, vy: 0, vf: 0, steer: 0 }); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', key: 'ArrowDown' })); }
    for (let i = 0; i < steps; i++) { g.step(1); g.render(); }
    const r = g.render(); if (steps > 1) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowDown', key: 'ArrowDown' }));
    return { calls: r.calls, tris: r.triangles, v: +g.cars[1].vf.toFixed(2) }; }, [steps]);
  await p.screenshot({ path: `../qa/${pre}${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(pre + name, JSON.stringify(info));
}
console.log('console', JSON.stringify(errs)); await b.close();
