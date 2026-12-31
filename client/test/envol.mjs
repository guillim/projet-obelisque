import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// L'Envol (shared/envol.ts, decor/envol.ts), hors ligne, la nuit du festival, à la caméra du jeu : depuis la sortie des cabines, à 12 m
// de trois quarts avant, depuis l'obélisque, au pied (reflet au sol), et la caméra derrière la traîne. Mesure aussi, depuis l'obélisque
// vers l'est, les appels de dessin, triangles, programmes et textures : `node test/envol.mjs [dossier construit]` (défaut : dist) pour
// comparer avec la page d'avant. Images : qa/envol/planche.jpg (ignorée par git) ; mesures : qa/envol/mesures-<dossier>.json.
const DOSSIER = process.argv[2] ?? 'dist', NOM = DOSSIER.replace(/\W+/g, '-');
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + fs.realpathSync(DOSSIER) + '/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/envol', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const mesure = () => p.evaluate(() => { const r = window.__game.renderer; return { appels: r.info.render.calls, triangles: r.info.render.triangles, programmes: r.info.programs.length, textures: r.info.memory.textures }; });
const shots = []; const snap = async label => { const f = `../qa/envol/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 85, timeout: 180000 }); shots.push([f, label]); };
const E = { x: 62, y: -2, h: -0.53 };
/** Le joueur en (x, y), tourné vers (vx, vy) ; la caméra du jeu le suit. */
const placer = async (x, y, vx = E.x, vy = E.y, n = 90) => { const h = Math.atan2(vy - y, vx - x); await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await tick(n); };

await p.evaluate(() => window.__game.changerMonde('nuit')); await tick(30);
await p.waitForFunction(() => window.__game.scene.getObjectByName('t46-jardins') && window.__game.scene.getObjectByName('festival-corps'), null, { timeout: 180000, polling: 200 }); await tick(60);
// depuis la sortie des cabines (arrivée de la nuit, au pied du pavillon de Lyon), tourné vers elle
const arrivee = await p.evaluate(() => { const w = window.__game.walker; return { x: w.x, y: w.y }; });
await placer(arrivee.x, arrivee.y); await snap(`depuis l'arrivée de la nuit (${Math.hypot(arrivee.x - E.x, arrivee.y - E.y).toFixed(0)} m)`);
// la cabine du passage (CABINES[SECRETE], shared/passage.ts), à 10 m d'elle du côté de la statue (plus près, la caméra est derrière la cabine)
const K = { x: 78.06, y: -95.68 }, dK = Math.hypot(E.x - K.x, E.y - K.y);
await placer(K.x + 10 * (E.x - K.x) / dK, K.y + 10 * (E.y - K.y) / dK); await snap(`depuis la cabine du passage (${dK.toFixed(0)} m)`);
// la statue seule, caméra libre à hauteur d'yeux : de trois quarts avant à 12 m, de face à 18 m, de dos à 14 m
for (const [label, da, d] of [['caméra libre, 12 m, trois quarts avant', 0.75, 12], ['caméra libre, 18 m, de face', 0, 18], ['caméra libre, 14 m, de dos (ailes en V, traîne)', Math.PI, 14]]) {
  await p.evaluate(([x, y]) => window.__game.shot(x, 1.7, -y, 62, 5, 2, 50), [E.x + d * Math.cos(E.h + da), E.y + d * Math.sin(E.h + da)]); await snap(label); await tick(1);
}
const a = E.h + 0.75; await placer(E.x + 12 * Math.cos(a), E.y + 12 * Math.sin(a)); await snap('à 12 m, de trois quarts avant');
await placer(11, -1.5, E.x, E.y, 120); const m = await mesure(); await snap('depuis l\'obélisque, vers l\'est'); fs.writeFileSync(`../qa/envol/mesures-${NOM}.json`, JSON.stringify(m));
console.log('depuis l\'obélisque vers l\'est', JSON.stringify(m));
await placer(E.x + 4.5 * Math.cos(E.h + 0.3), E.y + 4.5 * Math.sin(E.h + 0.3)); await snap('au pied : le reflet sur la pierre');
const t = E.h + Math.PI; await placer(E.x + 5.5 * Math.cos(t), E.y + 5.5 * Math.sin(t)); await snap('derrière la traîne, la caméra au plus près');
// la statue entre la caméra et le joueur : il est devant elle, tourné vers l'avant ; la caméra du jeu passe derrière la traîne
{ const ux = Math.cos(E.h), uy = Math.sin(E.h); await placer(E.x + 2.5 * ux, E.y + 2.5 * uy, E.x + 20 * ux, E.y + 20 * uy); await snap('la statue entre la caméra et le joueur (« rien ne cache le joueur »)'); }
const fin = await mesure();
check('aucun programme ni texture de plus pendant la visite', fin.programmes === m.programmes && fin.textures === m.textures, JSON.stringify([m, fin]));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));

const imgs = shots.map(([f, l]) => [fs.readFileSync(f).toString('base64'), l]);
const q = await (await b.newContext({ viewport: { width: 1700, height: 400 * Math.ceil(imgs.length / 2) } })).newPage();
await q.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px;font:14px sans-serif;color:#eee">${imgs.map(([d, l]) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${d}"><figcaption>${l}</figcaption></figure>`).join('')}</body>`);
await q.screenshot({ path: `../qa/envol/planche-${NOM}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
for (const [f] of shots) fs.unlinkSync(f);
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
