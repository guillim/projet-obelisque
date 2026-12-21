// T63 : banc chaud de la passe rapide. Un seul navigateur, deux chargements de page en tout, remise à zéro entre les scènes par le
// crochet window.__game.remise() (client/src/jeu/remise.ts), rendu à basse résolution, images seulement aux instants vérifiés.
//  Page A (« #boucle » : vraie boucle, vrai départ, compteurs du GPU de test/gl-compte.mjs) : accueil 1–2 (JOUER), puis le
//    préchauffage de demarrage.mjs : après le départ, rien de neuf au GPU (programme, texture, tampon, état de rendu) en marchant, aux
//    gestes et lieux de phasesJeu, ombre coupée par le garde-fou puis remise. Les mesures de temps d'image de demarrage.mjs (premières
//    5 s, à-coups), le toucher avant la fin du préchauffage et le calibrage à horloge simulée restent dans la passe profonde.
//  Page B (« #test ») : accueil 3–10 (pseudo, refus, clavier, serveur absent ou muet, solo, tailles d'écran), puis hud.mjs, puis les
//    budgets de vues à la caméra du jeu (vues de densite.mjs et de t48.mjs : ≤ 140 appels, ≤ 350 000 triangles).
// Usage : node test/chaud.mjs [--vues] (captures dans qa/chaud/ et celles d'accueil et hud ; sans --vues, aucune capture)
//         [--scenes=a,b] (sous-ensemble : accueil, demarrage, hud, budgets ; accueil est toujours chargé, il ouvre les deux pages)
import { chromium } from 'playwright';
import fs from 'node:fs';
import { accueil } from './accueil.mjs';
import { hud } from './hud.mjs';
import { compteurGPU, hook, images, marche, phasesJeu } from './gl-compte.mjs';

const VUES = process.argv.includes('--vues'), SC = process.argv.find(a => a.startsWith('--scenes='))?.slice(9).split(',');
const veut = n => !SC || SC.includes(n);
const OUT = process.cwd() + '/../qa/chaud'; if (VUES) fs.mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
let scene = '', n = 0, bad = 0;
const check = (label, ok, info) => { n++; if (!ok) bad++; console.log(`${ok ? 'OK ' : 'ÉCHEC'} [${scene}] ${label}${info ? ' — ' + String(info).slice(0, 400) : ''}`); };
const temps = {}, chrono = nom => { const t = Date.now(); scene = nom; return () => { temps[nom] = (temps[nom] ?? 0) + Date.now() - t; }; };

// --- page A : JOUER sur la vraie boucle, puis le préchauffage vérifié geste par geste ---
const demarrage = async P => {
  if (!veut('demarrage')) return;
  const fin = chrono('demarrage'), errs = []; P.on('pageerror', e => errs.push(String(e)));
  const g = f => P.evaluate(f), wait = ms => P.waitForTimeout(ms);
  await P.waitForFunction(() => window.__game.started(), null, { timeout: 120000 });
  const etat = await g(() => ({ pret: window.__game.pret(), chauffe: window.__game.chauffe?.() ?? null }));
  check('JOUER : partie partie après le préchauffage', etat.pret === true, JSON.stringify(etat));
  // garde-fou coupé (réglages constants) et basse résolution : les signatures d'état de rendu ne dépendent pas de la taille du canevas
  await g(() => { window.__game.garde(false); window.__game.renderer.setPixelRatio(0.4); });
  await images(P, 2);
  check('ombre dynamique en place avant les gestes', await g(() => window.__game.perfEtat().shadowsOn));
  const { phase } = compteurGPU(P, check);
  await phase('marche et regard, 10 s (deux tours de regard)', () => marche(P, 10000));
  await phasesJeu({ p: P, g, wait, phase });
  // garde-fou laissé agir : il coupe l'ombre dynamique (la cible n'est jamais tenue en émulation) sans rien lier ; puis ombre remise
  await g(() => window.__game.setWalker({ x: 0, y: -30, vx: 0, vy: 0, h: 1.57 }, 1.57)); await wait(600); await images(P, 3);
  const avec = await g(() => window.__game.renderer.info.render.calls); let sans = null;
  await phase('ombre coupée par le garde-fou', async () => { await g(() => window.__game.garde(true));
    // le garde-fou descend d'abord la finesse cran par cran : jusqu'à 60 s sous charge
    try { await P.waitForFunction(() => !window.__game.perfEtat().shadowsOn, null, { timeout: 60000 }); } catch { console.log('  ombre jamais coupée en 60 s :', JSON.stringify(await g(() => window.__game.perfEtat()))); return false; }
    await g(() => window.__game.garde(false)); await images(P, 3); sans = await g(() => window.__game.renderer.info.render.calls); return sans < avec; });
  console.log(`  ombre : ${avec} appels avec, ${sans} sans`);
  await phase('ombre remise', async () => { await g(() => window.__game.world.setShadows(true)); await images(P, 3); return sans !== null && await g(() => window.__game.renderer.info.render.calls) > sans; });
  if (VUES) await P.screenshot({ path: `${OUT}/demarrage-fin.jpg`, type: 'jpeg', quality: 80 });
  check('aucune erreur de page (vraie boucle)', errs.length === 0, errs.slice(0, 3).join(' | '));
  fin();
};
let fin = chrono('accueil');
// crochet du GPU, et garde-fou coupé dès le départ (comme demarrage.mjs) : sinon, sur machine chargée, il coupe l'ombre pendant que
// l'accueil finit ses contrôles, et les gestes se joueraient sans l'ombre dynamique
const init = { f: `(${hook})({}); const iv = setInterval(() => { const g = window.__game; if (g?.started?.()) { g.garde(false); clearInterval(iv); } }, 20);` };
const Q = await accueil({ ctx, check, vues: VUES, init, suite: async P => { fin(); await demarrage(P); fin = chrono('accueil'); }, garder: true });
fin();

// --- page B, gardée ouverte par accueil : interface tactile, puis budgets des vues ---
const errsB = []; Q.on('pageerror', e => errsB.push(String(e)));
await Q.setViewportSize({ width: 844, height: 390 });   // accueil finit à 568 × 320
await Q.evaluate(() => { window.__game.remise(); window.__game.renderer.setPixelRatio(0.5); });
if (veut('hud')) { fin = chrono('hud'); await hud({ p: Q, check, vues: VUES, tag: 'chaud' }); fin(); }
if (veut('budgets')) {
  fin = chrono('budgets');
  // remise : sortie de la voiture laissée par hud (fondu : on avance jusqu'au retour à pied), marcheur au départ
  const pied = await Q.evaluate(() => { const g = window.__game; g.remise(); for (let i = 0; i < 240 && g.mode() !== 'foot'; i++) { g.step(1); g.render(); } g.remise(); return g.mode() === 'foot'; });
  check('remise : de nouveau à pied, au départ, accueil caché', pied && await Q.evaluate(() => getComputedStyle(document.getElementById('start')).display === 'none'));
  await Q.setViewportSize({ width: 844, height: 390 });
  const VUES_JEU = { depart: [24.5, -45, 2.3], nord: [5, 86, 1.5], ouest: [-66, -4, 3.08], est: [62, -5, 0.06], fontaine: [17, 47, 2.25], sud: [6, -104, -1.52], trottoir: [70, 134, 0.3], ile: [3, 30, 1.2],
    'j-marine': [62, 150, 1.75], 'j-marine-biais': [92, 148, 2.6], 'j-crillon': [-40, 156, 1.45], 'j-about': [100, 160, 2.0], 'j-guerite': [58, 108, 1.0], 'j-loin': [30, 128, 1.6] };
  const stats = {};
  for (const [nom, v] of Object.entries(VUES_JEU)) {
    // 88 pas sans image (plancher de 30 appels : scène vraiment dessinée ; 45 à 116 mesurés le 21 déc.)
    // (foule, voitures, niveaux de détail qui suivent le joueur), puis 2 images : la seconde est mesurée
    stats[nom] = await Q.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(88); g.render(); g.step(1); const r = g.render(); return { calls: r.calls, tris: r.triangles }; }, v);
    if (VUES) await Q.screenshot({ path: `${OUT}/vue-${nom}.jpg`, type: 'jpeg', quality: 80 });
    check(`budget à la caméra du jeu, vue ${nom} : ≤ 140 appels, ≤ 350 000 triangles, scène dessinée`, stats[nom].calls <= 140 && stats[nom].tris <= 350000 && stats[nom].calls >= 30, JSON.stringify(stats[nom]));
  }
  console.log('vues ' + JSON.stringify(stats));
  fin();
}
check('aucune erreur de page (#test, après l\'accueil)', errsB.length === 0, errsB.slice(0, 3).join(' | '));
await b.close();
console.log(`temps par scène (s) : ${Object.entries(temps).map(([k, v]) => `${k} ${(v / 1e3).toFixed(0)}`).join(', ')} ; total ${((Date.now() - T0) / 1e3).toFixed(0)}`);
console.log(`${n - bad}/${n} contrôles`);
process.exit(bad ? 1 : 0);
