import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Tenue playa (playa-velo.ts), hors ligne : la nuit du festival, je prends un vélo d'un râtelier de la place : nu (corps lisse, baskets),
// casquette argentée irisée, lunettes dorées, cordon jaune ; aucun programme de plus ; je descends : la tenue d'avant, rien qui reste.
// À lancer avec le paquet : `node --import ./test/avec-paquet.mjs test/velo-playa.mjs [profil]`. Corps de joueur `PROFIL` (argument : 0 homme par défaut ; 2 pour le corps de femme, f1, au chignon). Images : qa/velo/planche-<profil>.jpg, ignorée par git.
const PROFIL = +(process.argv[2] ?? 0);
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + `/dist/index.html#test`, { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/velo', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const etat = () => p.evaluate(() => { const g = window.__game, r = g.renderer, t = g.trott(), acc = n => g.scene.getObjectByName(`accessoires-${n}`)?.count ?? -1;
  return { e: t.e, genre: t.genre, programmes: r.info.programs.length, textures: r.info.memory.textures, casquette: acc('chapeau'), lunettes: acc('lunettes'), cordon: acc('cordon') }; });
const shots = []; const snap = async label => { const f = `../qa/velo/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 85, timeout: 180000 }); shots.push([f, label]); };

await p.evaluate(pf => window.__game.setProfile(pf), PROFIL); await tick(10);
await p.evaluate(() => window.__game.changerMonde('nuit')); await tick(30);
await p.waitForFunction(() => window.__game.scene.getObjectByName('t46-jardins'), null, { timeout: 120000, polling: 200 }); await tick(30);
// le vélo d'un râtelier le plus proche de l'arrivée
const V = await p.evaluate(() => { const g = window.__game, w = g.walker ?? { x: 60, y: -80 }; let best = null, bd = 1e9;
  for (const t of g.trott().trotts) if (t.genre === 1 && !t.absente) { const d = Math.hypot(t.x - w.x, t.y - w.y); if (d < bd) { bd = d; best = t; } } return best; });
check('un vélo de râtelier, la nuit', !!V, JSON.stringify(V));
await p.evaluate(V => window.__game.setWalker({ x: V.x + 0.3, y: V.y, vx: 0, vy: 0, h: V.h }, V.h), V); await tick(20);
const avant = await etat();
await p.evaluate(() => window.__game.trottinette()); await tick(90);
let s = await etat();
check('à vélo la nuit : casquette, lunettes, cordon', s.e !== 0 && s.genre === 1 && s.casquette >= 1 && s.lunettes >= 1 && s.cordon >= 1, JSON.stringify(s));
check('aucun programme ni texture de plus', s.programmes === avant.programmes && s.textures === avant.textures, JSON.stringify([avant, s]));
await snap('de dos, caméra du jeu');
const vues = [['de trois quarts avant', 0.6, 1.5, 1.45, 1.35], ['la tête, de trois quarts avant', 0.4, 0.35, 1.85, 1.72], ['de profil', 1.5, 0.05, 1.3, 1.35], ['de trois quarts arrière', -0.8, 1.6, 1.5, 1.35]];
for (const [label, av, cote, haut, vise] of vues) {
  await p.evaluate(([av, cote, haut, vise]) => { const g = window.__game, w = g.walker, c = Math.cos(w.h), s = Math.sin(w.h), x = w.x + c * av * 2 - s * cote, y = w.y + s * av * 2 + c * cote;
    g.shot(x, haut, -y, w.x, vise, -w.y, vise > 1.5 ? 30 : 40); }, [av, cote, haut, vise]);
  await snap(label); if (label.startsWith('la tête')) fs.copyFileSync(shots[shots.length - 1][0], `../qa/velo/tete-${PROFIL}.jpg`); await tick(1);
}
await p.evaluate(() => window.__game.trottinette()); await tick(90);
s = await etat();
check('descendu : plus rien', s.e === 0 && s.casquette === 0 && s.lunettes === 0 && s.cordon === 0, JSON.stringify(s));
await snap('descendu, la tenue d’avant');
await p.evaluate(() => window.__game.changerMonde('jour')); await tick(60);
await p.evaluate(V => window.__game.setWalker({ x: V.x + 0.3, y: V.y, vx: 0, vy: 0, h: V.h }, V.h), V); await tick(10);
await p.evaluate(() => window.__game.trottinette()); await tick(90);
s = await etat(); check('à vélo le jour : rien', s.cordon === 0 && s.casquette === 0, JSON.stringify(s));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));

const imgs = shots.map(([f, l]) => [fs.readFileSync(f).toString('base64'), l]);
const q = await (await b.newContext({ viewport: { width: 1700, height: 400 * Math.ceil(imgs.length / 2) } })).newPage();
await q.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px;font:14px sans-serif;color:#eee">${imgs.map(([d, l]) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${d}"><figcaption>${l}</figcaption></figure>`).join('')}</body>`);
await q.screenshot({ path: `../qa/velo/planche-${PROFIL}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
for (const [f] of shots) fs.unlinkSync(f);
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
