// Gros plans des personnages (T1) : portraits des dix profils (face / trois quarts / dos), ourlets des manches, du haut et des jambes.
// Sortie : qa/p-portraits-*.jpg, qa/p-nuques-*.jpg, qa/p-ourlets-*.jpg. Lancer après `vite build`.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const W = 1500, H = 440;
const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
// o : { pfs, gap, turn (rad, ajouté au cap vers la caméra, alterné si alt), dist, camY, lookY, fov, speed, cyc, pose (champs de pose en plus), settle (poses répétées) }
// Le maillage détaillé ne sert qu'aux 3 personnes les plus proches de la caméra : dans une rangée de 5, les deux du bord sont au niveau lointain.
const stage = o => { const g = window.__game, P = g.people, n = o.pfs.length, gap = o.gap ?? 0.5, d = o.dist ?? 3, cz = 45 + d;
  const shirts = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0x2f7f86, 0x54406a];
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  for (let i = 0; i < n; i++) { const x = 70 + (i - (n - 1) / 2) * gap, toCam = Math.atan2(-d, 70 - x), pf = o.pfs[i];
    P.look(i, pf, shirts[pf]); P.debug(i, o.cyc ?? 0.1 * i); P.expr(i, o.faces ? o.faces[i] : undefined);
    const po = { x, y: -45, h: toCam + (o.turn ?? 0) * (o.alt && i % 2 ? -1 : 1), phase: 0, speed: o.speed ?? 0, ...(o.pose ?? {}) };
    for (let k = 0; k < (o.settle ?? 1); k++) P.pose(i, po, 3 + k * 0.1); }
  for (let i = n; i < 5; i++) P.hide(i);
  P.commit(70, cz); g.shot(70, o.camY, cz, 70, o.lookY ?? o.camY, 45, o.fov ?? 14); return g.renderer ? g.renderer.info.render : null; };
const shot = async (name, o) => { await p.evaluate(src => { window.__stage2 = window.__stage2 || eval('(' + src + ')'); }, stage.toString()); await p.evaluate(o => { window.__stage2(o); }, o); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 88 }); console.log(name); };
const A = [0, 1, 2, 3, 4], B = [5, 6, 7, 8, 9];
// visages (T4) : le même profil trois fois (neutre, à mi-course, complet) pour le clignement, le sourire et la surprise ; puis regard de côté,
// et les mêmes expressions à la distance de la caméra du jeu. Ne lancer que cette partie : `node test/looks.mjs visages`.
const only = process.argv[2];
const FACES = { clin: [[0, 0, 0], [0.5, 0, 0], [1, 0, 0]], sourire: [[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], surprise: [[0, 0, 0], [0, 0, 0.5], [0, 0, 1]], regard: [[0, 0, 0, 0.45, 0], [0, 0, 0, -0.45, 0], [0.9, 0.8, 0, 0, -0.12]] };
for (const pf of [0, 1, 3, 4, 6, 8]) for (const [nm, faces] of Object.entries(FACES)) {
  if (nm === 'regard' && pf !== 0 && pf !== 6) continue;
  const cy = pf === 3 || pf === 6 ? 1.5 : 1.62; await shot(`p-visage-${nm}-${pf}`, { pfs: [pf, pf, pf], gap: 0.36, camY: cy, lookY: cy - 0.02, fov: 6.2, turn: 0.12, faces });
}
await shot('p-visage-profil', { pfs: [0, 6, 4], gap: 0.4, camY: 1.62, lookY: 1.6, fov: 7, turn: 1.25, faces: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
await shot('p-visage-jeu-neutre', { pfs: [0, 6, 4], gap: 0.8, camY: 2.9, lookY: 1.2, fov: 60, dist: 6, turn: 0.2 });
await shot('p-visage-jeu-sourire', { pfs: [0, 6, 4], gap: 0.8, camY: 2.9, lookY: 1.2, fov: 60, dist: 6, turn: 0.2, faces: [[0, 1, 0], [0, 1, 0], [0, 1, 0]] });
await shot('p-visage-jeu-surprise', { pfs: [0, 6, 4], gap: 0.8, camY: 2.9, lookY: 1.2, fov: 60, dist: 6, turn: 0.2, faces: [[0, 0, 1], [0, 0, 1], [0, 0, 1]] });
if (only === 'visages') { console.log('errs', JSON.stringify(errs).slice(0, 600)); await b.close(); process.exit(0); }
await shot('p-portraits-1', { pfs: A, camY: 1.62, fov: 13 });
await shot('p-portraits-2', { pfs: B, camY: 1.62, fov: 13 });
await shot('p-profils-1', { pfs: A, camY: 1.62, fov: 13, turn: 1.15, alt: true });
await shot('p-profils-2', { pfs: B, camY: 1.62, fov: 13, turn: 1.15, alt: true });
await shot('p-nuques-1', { pfs: A, camY: 1.62, fov: 13, turn: Math.PI - 0.5, alt: true });
await shot('p-nuques-2', { pfs: B, camY: 1.62, fov: 13, turn: Math.PI - 0.5, alt: true });
await shot('p-ourlets-haut', { pfs: [1, 2, 4, 7, 9], gap: 0.75, camY: 1.15, fov: 19, dist: 3.2, turn: 0.5, alt: true });
await shot('p-ourlets-bas', { pfs: [1, 2, 4, 3, 6], gap: 0.75, camY: 0.42, fov: 16, dist: 3.2, turn: 0.6, alt: true });
await shot('p-ourlets-marche', { pfs: [0, 3, 5, 8, 9], gap: 0.8, camY: 0.75, fov: 26, dist: 3.4, turn: 1.57, speed: 1.4, cyc: 0.3 });
await shot('p-corps-1', { pfs: A, gap: 0.85, camY: 0.95, fov: 34, dist: 3.4, turn: 0.45, alt: true });
await shot('p-corps-2', { pfs: B, gap: 0.85, camY: 0.95, fov: 34, dist: 3.4, turn: 0.45, alt: true });
await shot('p-dos-1', { pfs: A, gap: 0.85, camY: 0.95, fov: 34, dist: 3.4, turn: Math.PI - 0.35, alt: true });
await shot('p-dos-2', { pfs: B, gap: 0.85, camY: 0.95, fov: 34, dist: 3.4, turn: Math.PI - 0.35, alt: true });
// à la distance de la caméra du jeu (à pied : 6 m derrière, 2,9 m de haut, champ 60°), de dos, en marche
await shot('p-jeu-1', { pfs: A, gap: 0.9, camY: 2.9, lookY: 1.2, fov: 60, dist: 6, turn: Math.PI, speed: 1.4 });
await shot('p-jeu-2', { pfs: B, gap: 0.9, camY: 2.9, lookY: 1.2, fov: 60, dist: 6, turn: Math.PI, speed: 1.4 });
// bascule de niveau de détail à 13 m : la même rangée juste avant (maillage détaillé) et juste après (maillage lointain), de trois quarts dos
for (const [k, pfs] of [[1, [0, 4, 5]], [2, [2, 7, 9]], [3, [3, 6, 8]]]) for (const [nm, d] of [['pres', 12.6], ['loin', 13.4]])
  await shot(`p-lod-${k}-${nm}`, { pfs, gap: 0.5, camY: 1.62, fov: 30 / d, dist: d, turn: Math.PI - 0.7 });
// cheveux longs (profils 2, 7, 9) en mouvement : course de profil et de dos, câlin, allongée
await shot('p-longs-course', { pfs: [2, 7, 9], gap: 1.0, camY: 1.45, fov: 20, dist: 3.2, turn: 1.57, speed: 5.5, cyc: 0.3 });
await shot('p-longs-course-dos', { pfs: [2, 7, 9], gap: 1.0, camY: 1.45, fov: 20, dist: 3.2, turn: Math.PI - 0.5, speed: 5.5, cyc: 0.55 });
await shot('p-longs-calin', { pfs: [2, 7, 9], gap: 1.0, camY: 1.45, fov: 20, dist: 3.2, turn: 1.2, pose: { hug: true }, settle: 40 });
await shot('p-longs-sol', { pfs: [2, 7, 9], gap: 2.0, camY: 1.0, lookY: 0.15, fov: 34, dist: 3.2, turn: 1.57, pose: { tilt: 1.57 }, settle: 30 });
// de près, trois par trois (tous au maillage détaillé) : face, profil, dos
for (const [k, pfs] of [[1, [0, 1, 4]], [2, [5, 8, 3]], [3, [6, 2, 7]], [4, [9, 7, 2]]]) {
  await shot(`p-tetes-${k}-face`, { pfs, gap: 0.55, camY: 1.62, fov: 11, turn: 0.25 });
  await shot(`p-tetes-${k}-profil`, { pfs, gap: 0.55, camY: 1.62, fov: 11, turn: 1.4 });
  await shot(`p-tetes-${k}-dos`, { pfs, gap: 0.55, camY: 1.62, fov: 11, turn: Math.PI - 0.4 });
}
console.log('errs', JSON.stringify(errs).slice(0, 600)); await b.close();
