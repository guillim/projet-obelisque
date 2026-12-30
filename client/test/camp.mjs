import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Le campement de la Playa et sa tempête (shared/tempete.ts, decor/camp.ts, decor/poussiere.ts, jeu/tempete.ts), hors ligne, la nuit du
// festival : la caméra de contrôle de la spec (à l'entrée O, 1,60 m, horizontale, champ horizontal 65°), de trois quarts, depuis la
// cabine ; puis la tempête : à l'entrée à 0, 3, 6 et 10 s, au milieu du camp en plein régime, à 28 m ; mesures avant, pendant, après.
// `node --import ./test/avec-paquet.mjs test/camp.mjs [dossier construit]` ; images : qa/camp/planche-<dossier>.jpg (ignorée par git).
const DOSSIER = process.argv[2] ?? 'dist', NOM = DOSSIER.replace(/\W+/g, '-');
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + fs.realpathSync(DOSSIER) + '/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/camp', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); g.tempete(1 / 60); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const mesure = () => p.evaluate(() => { const r = window.__game.renderer; return { appels: r.info.render.calls, triangles: r.info.render.triangles, programmes: r.info.programs.length, textures: r.info.memory.textures }; });
const shots = []; const snap = async label => { const f = `../qa/camp/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 85, timeout: 180000 }); shots.push([f, label]); };
const O = { x: 84.95, y: -120.4 }, C = { x: 88.15, y: -130.41 }, H = -1.29;
const placer = async (x, y, vx = C.x, vy = C.y, n = 90) => { const h = Math.atan2(vy - y, vx - x); await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await tick(n); };

await p.evaluate(() => window.__game.changerMonde('nuit')); await tick(30);
await p.waitForFunction(() => window.__game.scene.getObjectByName('festival-corps') && window.__game.scene.getObjectByName('camp-toiles'), null, { timeout: 180000, polling: 200 }); await tick(60);
// caméra de contrôle : en O, 1,60 m, horizontale, 65° de champ horizontal (vertical pour 844 × 390 : 32,8°)
const vfov = 2 * Math.atan(Math.tan(32.5 * Math.PI / 180) * 390 / 844) * 180 / Math.PI;
await placer(O.x - 30, O.y, O.x, O.y, 30);
await p.evaluate(([x, y, tx, ty, f]) => window.__game.shot(x, 1.6, -y, tx, 1.6, -ty, f), [O.x, O.y, O.x + 30 * Math.cos(H), O.y + 30 * Math.sin(H), vfov]); await snap('caméra de contrôle de la spec (O, 1,60 m, 65°)');
await tick(1);
for (const [label, da, d, z] of [['de trois quarts, depuis la gauche', 2.2, 14, 3], ['de trois quarts, depuis la droite', -0.6, 13, 3], ['de haut', 1.0, 9, 9]]) {
  await p.evaluate(([x, y, z, tx, ty]) => window.__game.shot(x, z, -y, tx, 0.8, -ty, 50), [C.x + d * Math.cos(H + Math.PI + da), C.y + d * Math.sin(H + Math.PI + da), z, C.x, C.y]); await snap(label); await tick(1);
}
await placer(O.x, O.y, O.x + Math.cos(H), O.y + Math.sin(H)); await snap('le joueur à l\'entrée, caméra du jeu');
const K = { x: 78.06, y: -95.68 }; await placer(K.x + 3, K.y - 4); const m = await mesure(); await snap('depuis la cabine du passage'); console.log('cabine', JSON.stringify(m));
const etat = () => p.evaluate(() => { const g = window.__game, f = g.scene.fog, c = g.scene.getObjectByName('festival-lumieres'); return { ...g.etatTempete(), pres: f.near, loin: f.far, lum: c.material.opacity, poussiere: g.scene.getObjectByName('playa-poussiere').visible }; });
const e0 = await etat(); check('pas de tempête depuis la cabine', e0.k === 0 && e0.t < 0, JSON.stringify(e0));
await placer(11, -1.5, C.x, C.y, 120); const mo = await mesure(); console.log('obélisque vers le camp', JSON.stringify(mo));
// on entre : à 1 m dans l'entrée, tourné vers le centre ; 0, 3, 6, 10 s
const ux = (C.x - O.x) / Math.hypot(C.x - O.x, C.y - O.y), uy = (C.y - O.y) / Math.hypot(C.x - O.x, C.y - O.y);
await placer(O.x - 1.5 * ux, O.y - 1.5 * uy, C.x, C.y, 60); await placer(O.x + 0.3 * ux, O.y + 0.3 * uy, C.x, C.y, 1);
const suite = []; let cri = false;
for (const [s, n] of [[0, 1], [3, 179], [6, 180], [10, 240]]) {
  if (s === 3) { for (let i = 0; i < 40; i++) { await tick(1); if ((await etat()).sousTitre) cri = true; } await tick(n - 40); } else await tick(n);
  const e = await etat(); suite.push(e); await snap(`à l'entrée, ${s} s : vent ${e.w.toFixed(2)}, poussière ${e.k.toFixed(2)}`);
}
console.log('entrée', JSON.stringify(suite.map(e => [e.t.toFixed(1), e.w.toFixed(2), e.k.toFixed(2), e.pres.toFixed(1), e.loin.toFixed(1)])));
check('la voix a crié (sous-titre montré)', cri);
check('le vent précède la poussière', suite[1].w > 0.8 && suite[1].k < 0.3, JSON.stringify(suite[1]));
check('brouillard : début toujours positif', suite.every(e => e.pres > 0));
// au milieu du camp, en plein régime
const Mx = 84.95 + 0.277 * 9.5 - 0.961 * 0.3, My = -120.4 - 0.961 * 9.5 - 0.277 * 0.3;
await placer(Mx, My, Mx + Math.cos(H), My + Math.sin(H), 600); const ep = await etat(); const mp = await mesure(); await snap(`au milieu du camp, plein régime (k ${ep.k.toFixed(2)})`);
console.log('plein régime', JSON.stringify(mp), JSON.stringify(ep));
check('plein régime : aucune lumière du festival ne perce', ep.lum === 0, ep.lum);
check('plein régime : la tempête coûte moins qu\'une vue de nuit ordinaire (cabine)', mp.triangles < m.triangles && mp.appels <= m.appels, JSON.stringify([m, mp]));
await placer(Mx + Math.cos(H + 0.5) * 2, My + Math.sin(H + 0.5) * 2, Mx - 30 * Math.cos(H), My - 30 * Math.sin(H), 30); await snap('plein régime, caméra derrière le joueur vers l\'obélisque');
// on sort : à 28 m, puis 5 s
await placer(C.x - 28 * ux, C.y - 28 * uy, C.x, C.y, 300); const ef = await etat(); await snap(`à 28 m du camp, 5 s après (k ${ef.k.toFixed(2)})`);
check('à 28 m : nuit claire, brume de la nuit à l\'identique', ef.k === 0 && ef.pres === 40 && ef.loin === 620 && !ef.poussiere, JSON.stringify(ef));
check('à 28 m : vue de la caméra rendue', ef.far === null || ef.far > 100, ef.far);
// (la première vue de l'obélisque en ajoute un, tempête ou non, comme sur main : on compare à la vue d'avant la tempête)
const fin = await mesure(); check('aucun programme ni texture de plus que juste avant la tempête', fin.programmes === mo.programmes && fin.textures === mo.textures, JSON.stringify([mo, fin]));
// changer de monde en pleine tempête, puis revenir
await placer(Mx, My, Mx + Math.cos(H), My + Math.sin(H), 400);
await p.evaluate(() => window.__game.changerMonde('jour')); await tick(60);
const ej = await p.evaluate(() => { const f = window.__game.scene.fog; return { pres: f.near, loin: f.far, far: window.__game.etatTempete().far }; });
check('de jour après une tempête : pas de poussière', ej.far === null || ej.far > 100, JSON.stringify(ej));
await p.evaluate(() => window.__game.changerMonde('nuit')); await tick(60); await placer(K.x + 3, K.y - 4);
const ec = await etat(), mf = await mesure(); check('retour de nuit : brume de la nuit, lumières', ec.pres === 40 && ec.loin === 620 && ec.lum > 0, JSON.stringify(ec));
check('retour de nuit : mêmes programmes', mf.programmes === mo.programmes, JSON.stringify([mo, mf]));
check('retour de nuit : la voix ne crie pas une seconde fois', !ec.sousTitre, JSON.stringify(ec));
fs.writeFileSync(`../qa/camp/mesures-${NOM}.json`, JSON.stringify({ cabine: m, obelisque: mo, plein: mp }));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
const imgs = shots.map(([f, l]) => [fs.readFileSync(f).toString('base64'), l]);
const q = await (await b.newContext({ viewport: { width: 1700, height: 400 * Math.ceil(imgs.length / 2) } })).newPage();
await q.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px;font:14px sans-serif;color:#eee">${imgs.map(([d, l]) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${d}"><figcaption>${l}</figcaption></figure>`).join('')}</body>`);
await q.screenshot({ path: `../qa/camp/planche-${NOM}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
for (const [f] of shots) fs.unlinkSync(f);
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
