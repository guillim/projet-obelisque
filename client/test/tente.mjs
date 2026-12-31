import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// La grande tente du bain de gong (nuit du festival), hors ligne : vue de dehors ; devant l'entrée, MONTER devient ENTRER ; la séquence
// (entrer, noir, image fixe dans son cadre, coup de gong, travelling, matelas) ; le bain ; SORTIR ; tout est rendu comme avant (objets
// visibles, exposition, programmes). Images : qa/tente/planche.jpg, ignorée par git.
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/tente', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const etat = () => p.evaluate(() => { const g = window.__game, b = document.getElementById('enter'), r = g.renderer;
  return { ...g.tente(), bouton: getComputedStyle(b).display !== 'none' ? b.textContent : '', sortir: getComputedStyle(document.getElementById('sortTente')).display,
    expo: +r.toneMappingExposure.toFixed(4), programmes: r.info.programs.length, visibles: g.scene.children.filter(o => o.visible).length }; });
const shots = []; const snap = async label => { const f = `../qa/tente/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 82, timeout: 180000 }); shots.push([f, label]); };

await p.evaluate(() => { window.__game.changerMonde('nuit'); }); await tick(30);
// les constructions différées du décor (scene.ts, `differe`) finissent en temps réel : on les attend avant de prendre l'état « avant »
await p.waitForFunction(() => window.__game.scene.getObjectByName('t46-jardins'), null, { timeout: 120000, polling: 200 }); await tick(30);
// vue de dehors, depuis la pieuvre
const E = await p.evaluate(() => { const h = 0.9, r = 10.7; return { x: 12 + Math.cos(h) * r, y: -93 + Math.sin(h) * r, h }; });
await p.evaluate(E => { const g = window.__game; g.setWalker({ x: E.x + 16 * Math.cos(E.h), y: E.y + 16 * Math.sin(E.h), vx: 0, vy: 0, h: E.h + Math.PI }, E.h + Math.PI); }, E); await tick(120);
await snap('dehors : la toile luit, l’entrée relevée');
// devant l'entrée
await p.evaluate(E => { const g = window.__game; g.setWalker({ x: E.x + 0.5 * Math.cos(E.h), y: E.y + 0.5 * Math.sin(E.h), vx: 0, vy: 0, h: E.h + Math.PI }, E.h + Math.PI); }, E); await tick(10);
await tick(110); const avant = await etat();
let s = avant; check('devant l’entrée, de nuit : ENTRER', s.pret && /ENTRER/.test(s.bouton), JSON.stringify(s));
await p.evaluate(() => window.__game.enter()); await tick(60);
s = await etat(); check('la séquence part', s.e === 'approche' || s.e === 'ouvre', JSON.stringify(s));
await tick(Math.round(60 * (0.6 + 0.9 + 1.1 + 0.8 + 0.5))); s = await etat();
check('image fixe : dedans, quatre corps prêtés, le reste caché', s.e === 'photo' && s.dedans && s.corps === 4 && s.cache > 20, JSON.stringify(s));
await tick(60); await snap('l’image fixe, dans son cadre');
await tick(Math.round(60 * 1.1)); s = await etat(); check('éveil : le cadre s’ouvre', s.e === 'eveil', JSON.stringify(s)); await snap('éveil : premier coup de gong');
await tick(60 * 3); await snap('frappe : la caméra avance vers le gong');
await tick(60 * 4); await snap('glisse : derrière le gong, les dormeurs');
await tick(60 * 7.5); s = await etat(); check('le bain, SORTIR affiché', s.e === 'bain' && s.sortir !== 'none', JSON.stringify(s)); await snap('le bain, couché sur le matelas');
check('la techno est étouffée', s.etouffe === 1, JSON.stringify(s));
await p.evaluate(() => document.getElementById('sortTente').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await tick(60);
s = await etat(); check('SORTIR : dehors, devant l’entrée', s.e === null && !s.dedans && s.cache === 0, JSON.stringify(s));
await tick(60); await snap('dehors, dos à la tente');
// même place, même cap qu'avant d'entrer : on compare ce qui est rendu
await p.evaluate(E => { const g = window.__game; g.setWalker({ x: E.x + 0.5 * Math.cos(E.h), y: E.y + 0.5 * Math.sin(E.h), vx: 0, vy: 0, h: E.h + Math.PI }, E.h + Math.PI); }, E); await tick(120);
const apres = await etat();
check('rendu comme avant : objets visibles, exposition, programmes', apres.visibles === avant.visibles && apres.expo === avant.expo && apres.programmes === avant.programmes, JSON.stringify([avant, apres]));
// dix entrées et sorties rapides : rien ne s'accumule
for (let i = 0; i < 10; i++) {
  await p.evaluate(E => { const g = window.__game; g.setWalker({ x: E.x + 0.5 * Math.cos(E.h), y: E.y + 0.5 * Math.sin(E.h), vx: 0, vy: 0, h: E.h + Math.PI }, E.h + Math.PI); }, E); await tick(5);
  await p.evaluate(() => window.__game.enter()); await tick(60 * 4); await p.evaluate(() => window.__game.sauterTente()); await tick(60);
  await p.evaluate(() => window.__game.demanderSortie()); await tick(60);
}
await p.evaluate(E => { const g = window.__game; g.setWalker({ x: E.x + 0.5 * Math.cos(E.h), y: E.y + 0.5 * Math.sin(E.h), vx: 0, vy: 0, h: E.h + Math.PI }, E.h + Math.PI); }, E); await tick(120);
s = await etat(); check('dix allers-retours : rien ne reste', s.e === null && s.visibles === avant.visibles && s.expo === avant.expo && s.programmes === avant.programmes, JSON.stringify(s));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));

const imgs = await Promise.all(shots.map(async ([f, l]) => [fs.readFileSync(f).toString('base64'), l]));
const q = await (await b.newContext({ viewport: { width: 1700, height: 400 * Math.ceil(imgs.length / 2) } })).newPage();
await q.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px;font:14px sans-serif;color:#eee">${imgs.map(([d, l]) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${d}"><figcaption>${l}</figcaption></figure>`).join('')}</body>`);
await q.screenshot({ path: '../qa/tente/planche.jpg', type: 'jpeg', quality: 80, fullPage: true });
for (const [f] of shots) fs.unlinkSync(f);
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
