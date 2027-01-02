// Temps d'image A/B apparié (règle 3b) : deux builds ouverts côte à côte dans le même navigateur (SwiftShader), chaque vue mesurée
// sur A puis B coup sur coup (ordre alterné), 6 images par mesure, médiane des rapports B/A. Plus stable que deux passes de perf.mjs.
// Vues de jeu (joueur posé, caméra du jeu), gros plan du visage, caméras fixes (`f-…`, décor de T7).
// Vue `gp-grille` : à lancer seule, la page reste ensuite dans le Grand Prix.
// Usage : node test/ab.mjs <A index.html absolu> <B index.html absolu> [paires = 20] [vues séparées par des virgules]
// Bruit A/A sur une machine partagée : ±5 à 8 % à 8 paires, ±1 à 3 % à 16–24 paires.
// rendu logiciel par défaut : ce script chronomètre (T79)
import { lancer } from './navigateur.mjs';
const [fa, fb, nPairs = '20', onlyV] = process.argv.slice(2);
const b = await lancer({ logiciel: true });
// 60 s de simulation d'abord (file du camion à crêpes formée, comme en jeu), figures sculptées différées calculées
const open = async f => { const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  // T1161 : en rendu logiciel sur une machine chargée, le délai de 15 s des paquets coupait les personnes ; le chargement n'est pas chronométré
  await p.addInitScript(() => { const s = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => s(f, ms === 15000 ? 300000 : ms, ...a); });
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(5000);
  // T52 : si la page charge le paquet de textures photo (?hd=1), la mesure attend qu'il soit posé
  await p.waitForFunction(() => { const h = window.__game.hd, e = h && h.etat(); return !e || e.etat === 'repos' || e.etat === 'ignore' || e.poses.length === (h.n ?? 4); }, null, { timeout: 90000 }).catch(() => {});
  // T74 : de même pour le paquet des personnes proches (?hd=1&hdbase=… : ses huit modèles posés, ou ignoré)
  await p.waitForFunction(() => { const e = window.__game.proches?.etat(); return !e || e.etat === 'repos' || e.etat === 'ignore' || e.raison !== '' || e.modeles.length >= 8; }, null, { timeout: 90000 }).catch(() => {});
  console.log('  personnes proches :', await p.evaluate(() => { const e = window.__game.proches?.etat(); return e ? `${e.etat} ${e.modeles.length} modèle(s) ${e.raison}` : 'sans objet'; }));
  console.log('  textures photo :', await p.evaluate(() => { const h = window.__game.hd, e = h && h.etat(); return e ? `${e.etat} ${e.poses.length}/${h.n ?? 4} ${e.raison}` : 'sans objet'; }));
  await p.evaluate(() => { const g = window.__game; g.setProfile?.(0); let t = 1e6; g.setWalker({ x: 0, y: 60, vx: 0, vy: 0, h: 0 }, 0); for (let i = 0; i < 3600; i++) { t += 1000 / 60; g.clock(t); g.step(1); }
    g.setCar(0, { x: 70, y: -48, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(1); }); return p; };   // T38 : une voiture garée pour le gros plan `f-voiture`
const A = await open(fa), B = await open(fb);
const c = ([x, y, h, tx, ty, th, fov]) => [x, h, -y, tx, th, -ty, fov];
// [x, y, cap] : vue de jeu ; [x, y, cap, 'face'] : visage du joueur à 0,9 m ; tableau de 7 nombres : caméra fixe (rendu)
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5], 'marine': [62, 150, 1.75], 'marine-biais': [92, 148, 2.6], 'camion': [42, -33, -0.6],
  'visage': [24.5, -45, -1.2, 'face'], 'oblique': [-40, 24, 75, 5, 0, 0, 50],
  'ouv-nord': [3, 152, 1.5708], 'ouv-sud': [2, -150, -1.5708], 'ouv-est': [88, 2, 0], 'ouv-ouest': [-89, -2, 3.1416],   // les quatre ouvertures fermées (T33a)
  'f-ile': c([13, -50, 1.65, 0.4, -64.25, 3.0, 55]), 'f-palais': c([22, 140, 1.65, 62, 175, 11, 60]), 'f-guerite': c([56, 104, 1.65, 67.51, 120.8, 6.5, 40]), 'pres-facade': c([46, 150, 1.65, 54, 170, 5, 45]), 'colonnes': c([30, 160, 1.65, 40, 174.8, 8, 50]),
  'f-obelisque': c([22, 16, 1.65, 0, 0, 14, 45]), 'f-statue': c([62.5, 113.5, 3.2, 67.51, 120.8, 7.8, 42]), 'f-bassin': c([-10.5, -61.5, 1.4, -7.2, -64.5, 0.6, 55]), 'f-balustrade': c([-80.5, 52, 1.5, -85, 56, 0.7, 55]),
  'f-fontaine': c([-12.2, -50, 1.65, 0.4, -64.25, 3.0, 55]),
  // T42 : sous la vasque, nappes et godrons plein cadre ; fontaine nord depuis le sud-est (point de vue de la photo du propriétaire)
  'f-vasque': c([4, 58.5, 1.7, 0, 64, 3.2, 45]), 'j-fontaine-nord': [5, 56.5, 2.2],
  // T39 : les vues de jeu les plus peuplées de test/densite.mjs (îlot, fontaine nord, cœur de la foule d'ambiance)
  'd-ile': [3, 30, 1.2], 'd-fontaine': [17, 47, 2.25], 'd-dense': [-6, 36, 1.5708],
  // T78 : là où les foules remplissent le plus l'image (premier rang du concert de côté, concert de dos, amas de la foule d'ambiance à 5 m)
  'concert-rang': [61, -70.5, -0.25], 'concert-dos': [71, -55, -1.5708], 'amas': [40.4, 22.7, 0],
  // T38 : gros plan d'une carrosserie vernie (voiture 0 garée), la Seine depuis la promenade sud
  'f-voiture': c([74.6, -51.6, 1.35, 70.1, -48, 0.72, 34]), 'f-seine': c([60, -171, 1.65, 20, -260, -3, 60]),
  // capot plein cadre ; le fleuve sur un quart de l'image depuis la hauteur d'un ballon (10 m) au-dessus du parapet sud (aucun arbre devant)
  'f-capot': c([73.1, -48, 1.75, 71.4, -48, 0.95, 40]), 'f-seine-haut': c([40, -180, 10, 40, -250, -2.6, 60]),
  // T47 : caméra de conduite derrière la voiture 0 (pose par défaut de la caméra de poursuite), roue avant en gros plan
  'f-conduite': c([61.4, -48, 3.7, 75, -48, 1.1, 60]), 'f-roue': c([72.17, -50, 0.52, 71.42, -48.8, 0.36, 30]),

  // T45 : là où l'occlusion de contact remplit le plus l'écran : rangée de bornes et pied du palais (caméra de jeu), pied de bassin et de mur plein cadre
  // T46 : les jardins derrière la grille ouest plein cadre (caméra de jeu face à la grille), la demi-place est près du départ
  'g-jardin': [-103, 70, 3.0], 'g-place': [30, -60, 0.4],
  // T80 : le bord des jardins de la preuve (test/t80.mjs), 25 arbres détaillés dont les halos de feuilles couvrent le haut de l'image
  't80-jardin': [-90, 62, 2.9],
  // T80 étape 3 : la voûte des arbres de l'ouest vue du ballon (15 m), les couronnes sur les deux tiers de l'image
  'f-t80-ballon': c([-108, 10, 15, -72, 110, 5, 55]),
  // T1315 : vélos et trottinettes des arceaux du sud-est, de près (engins à monter, roues avant marquées dans le nuanceur)
  't1315-velos': [56, -132, 5.89],
  // T1322 : la grille du Grand Prix à la caméra de conduite, les huit monoplaces (mise en scène : `grille`, plus bas)
  'gp-grille': [0, 0, 0, 'gp'],
  // T1080 : l'endroit de la place d'où l'on voit le plus de voitures garées à moins de 32 m
  't1080-garees': [-94.7, -56.1, 0],
  // T1080 : la vue du nord-est de T432 (56, 168, vers le sud), de nuit : deux voitures garées à une dizaine de mètres
  'n-t1080-nord': [56, 168, -1.5708],
  // T84 : là où les façades remplissent l'image : palais nord à 10 m (galerie, relief proche), vers le fleuve (palais de la rive
  // gauche), palais nord depuis un ballon (15 m)
  't84-palais': [52, 164.8, 1.25], 't84-fleuve': [8, -150, -1.5708], 'f-t84-ballon': c([10, 70, 15, 58, 176, 9, 50]),
  // T111 : le dessus du quai plein cadre (appareil calculé à la place d'un aplat), le mur des Tuileries de près à la caméra du jeu
  'f-t111-quai': c([70, -165, 9, 20, -215, -2, 45]), 't111-mur': [100, 45, 0.6],
  // T163 : là où la peinture fondue et les débris du sol remplissent l'écran (passage piéton aux pieds, grandes dalles de près)
  't163-passage': [-97, -15, -1.571], 't163-dalles': [48, -58, -0.785],
  // T200 : les traces de pneus devant un passage (rubans de gomme du maillage de la peinture) et vers les loopings
  't200-traces': [-30.5, 8, 1.5708], 't200-loopings': [93.6, -119, 1.5708],
  // T251 : un réverbère entre la caméra et le joueur, effacé en trame (les vues x-epave et x-brasier portent la fumée)
  't251-fut': [-13.77, -36.61, 1.5708],
  // T88 : la ligne d'arbres du plan moyen plein cadre (images d'arbres à alpha testé dès 24 m depuis T212, les franges de T88 n'existent plus) : en marchant vers les
  // jardins, vers le quai, dans l'axe de l'avenue ; caméra à 10 m dans les couronnes de l'allée sud ; bord des jardins de nuit
  't88-vers-jardins': [-52, 44, 2.9], 't88-quai': [2, -120, -1.5708], 't88-avenue': [-70, -2, 3.1416], 'f-t88-sud': c([-70, -175.5, 10, -40, -178, 9, 55]), 'n-t80-jardin': [-90, 62, 2.9],
  // T64 : les cabines du passage secret et la mosaïque plein cadre (caméra du jeu, à 7 et 8 m) ; « n-… » : la même vue de nuit
  // sur le build qui sait passer de nuit (crochet basculerNuit), de jour sur l'autre : la nuit de B contre le jour de A
  't64-cabines': [75.43, -102.77, 1.216], 't64-mosaique': [64.25, -97.22, 1.086], 'n-t64-cabines': [75.43, -102.77, 1.216], 'n-t64-mosaique': [64.25, -97.22, 1.086],
  'n-depart': [24.5, -45, 2.3], 'n-oeil-ile': [-6, -34, 1.2], 'n-oblique': [-40, 24, 75, 5, 0, 0, 50],
  // T64d : le cube arc-en-ciel de la nuit, là où il remplit le plus l'écran : joueur à 15 m de l'escalier (caméra du jeu), puis trois
  // caméras fixes reprises de la caméra du jeu : à 2,5 m de la face nord (plein cadre), en montée sur la 2e marche, debout au sommet.
  // Sur un build sans le cube, la même vue de nuit sans lui. Témoins du bruit, cube hors champ : `n-oeil-ile` (nuit), `oeil-ile` (jour)
  'n-t64d-15m': [40.5, -65.5, 1.5708], 'n-t64d-plein': c([40.5, -40, 1.7, 40.5, -46.5, 3.6, 55]),
  'n-t64d-marches': c([40.5, -57.3, 6.26, 40.5, -47.7, 4.44, 55]), 'n-t64d-sommet': c([39.7, -55.75, 10.84, 39.7, -44.98, 8.86, 55]),
  // T67 : débris de trois épaves (448 éclats et 18 pièces) au repos à 7 m devant la caméra de jeu, particules éteintes ;
  // une seule épave 0,5 s après le choc, boule de feu comprise. Sur une page d'avant T67 (sans `chocFx`), la vue est nue.
  // Après la mesure l'horloge avance de 2 min : plus aucun débris en vie pour les vues suivantes.
  'x-debris': [-40, -62, 1.5708, 'debris', 8, 3], 'x-epave': [-40, -62, 1.5708, 'debris', 0.5, 1],
  // T69 : deux épaves qui brûlent depuis 6 s (foyers, braises, fumée) à 7 m devant la caméra de jeu, sans débris ; contre une vue nue
  // si la page n'a pas ce niveau de chocFx
  'x-brasier': [-40, -62, 1.5708, 'debris', 0, 2, 4],
  // T81 : le sol plein cadre (rue pavée avec passage piéton, grandes dalles de la demi-place est, la place depuis un ballon)
  't81-rue': [-34, 30, 2.4], 't81-dalles': [40, -20, 1.5708], 'f-t81-ballon': c([44, -62, 14, 2, 18, 0, 55]),
  // T74 : là où les personnes remplissent le plus l'écran : 6 puis 36 promeneurs tournés vers la caméra de jeu, de 3 à 11 m devant le
  // joueur au départ (6 au niveau proche, les autres au niveau lointain) ; une seule personne de près : `visage`
  'p-6': [24.5, -45, 2.3, 'gens', 6], 'p-36': [24.5, -45, 2.3, 'gens', 36],
  // T1470 : les passants du modèle h1 (six au plus) de face, à 1,4 m de la caméra : l'essai « ?corps=1 » remplit l'image
  't1470-h1': [40, -5, 0.06, 'gens', 6, 2.5, 'h1'],
  // T1161 : le héros de dos au cadrage serré, puis de près, puis six joueurs habillés devant la caméra du jeu
  't1161-dos': [40, -5, 0.06, 'dos', 2.85, 2.15], 't1161-pres': [40, -5, 0.06, 'dos', 1.25, 1.62], 't1161-six': [40, -5, 0.06, 'joueurs', 5], 't1231-six': [40, -5, 0.06, 'gens', 6],
  // T1233 : cinq joueuses de dos, serrées, à 1,6 m : les chevelures refaites (corps f1) remplissent l'image
  // T1232 : le public du concert à 16 m et plus (corps de foule et têtes lointaines) plein cadre, caméra fixe, et de dos la nuit
  'f-t1232-foule': c([71, -50, 2.2, 71, -70, 1.2, 25]), 'n-t1232-concert': [71, -55, -1.5708],
  't1233-coiffes': [40, -5, 0.06, 'joueuses', 5],
  // six passants de coiffures mêlées, de face, à 1,4 m de la caméra
  't1233-melees': [40, -5, 0.06, 'gens', 6, 2.5],
  // T76 : trois couples de promeneurs en pleine étreinte, de profil, à 3,5 m devant le joueur (caméra du jeu), 0,75 s après le début du geste
  'p-calin': [24.5, -45, 2.3, 'calin', 3],
  // T83 : là où la caméra de jeu voit le plus de gens des foules sous 10,5 m après la mise en place : 4 marcheurs et 4 personnes arrêtées,
  // un groupe de 9 personnes arrêtées (déplacé par T114, qui a redistribué la foule d'ambiance), puis le dos de la foule du concert à 9 m (une trentaine de spectateurs sous 10,5 m)
  't83-marcheurs': [24, -60, 3.927], 't83-groupe': [-10, 50, 5.4978], 't83-concert': [71, -62.5, -1.5708], 't89-public': [71, -67, -1.5708],
  // T155 : là où les silhouettes lointaines de la foule d'ambiance sont le plus nombreuses à la caméra de jeu : toute la place vue du
  // nord (191 silhouettes comptées), puis l'approche d'un groupe par le sud, caméra à 54 m (170 à 172 silhouettes comptées à 50 et 60 m, le relais corps-silhouette un peu plus loin à l'écran)
  't155-loin': [20, 150, -1.5708], 't155-relais': [-5.2, -120.5, 1.5708],
  'c-bornes': [88.5, -13.3, 0], 'c-palais': [40, 158, 1.5708], 'f-pied-bassin': c([-12, -58, 0.9, -7.5, -62.5, 0.3, 40]), 'f-pied-mur': c([100, -40, 1.2, 106.5, -44, 0.4, 45]) };
const names = Object.keys(views).filter(n => !onlyV || onlyV.split(',').includes(n));
const meas = (p, v, n) => p.evaluate(([v, n]) => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
  const nuit = n.startsWith('n-') && !!g.basculerNuit; if (nuit) g.basculerNuit(true);
  let draw, fin = 0;
  if (v[3] === 'gp') draw = () => g.render();
  else if (v.length === 7 && v[3] !== 'gens') { g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); draw = () => g.shot(...v); }
  else { const [x, y, yaw, cam, apres, nb, niv = 3] = v; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1);
    if (cam === 'debris') { let t = window.__abT = (window.__abT ?? 3e6) + 60000; g.clock(t); g.render(); if (g.chocFx) for (let k = 0; k < nb; k++) g.chocFx(x + Math.cos(yaw) * 7 - Math.sin(yaw) * (k - (nb - 1) / 2) * 2, y + Math.sin(yaw) * 7 + Math.cos(yaw) * (k - (nb - 1) / 2) * 2, 20, niv); g.clock(t + apres * 1000); fin = t + 120000; }
    if (cam === 'gens') { // `niv` : nom d'un modèle du paquet, dont on ne prend que les passants
      const rang = niv === 3 ? -1 : g.proches.etat().modeles.indexOf(niv), qui = g.peds.filter((_, k) => rang < 0 || g.people.proches(k).tenue.startsWith(rang + '/')).slice(0, apres);
      window.__abG = qui.map(q => [q.st.x, q.st.y, q.st.h]); window.__abQ = qui;
      // le joueur prend une des six places du niveau proche : vue d'un modèle, il s'en va, les six passants les ont toutes
      if (rang >= 0) { g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); }
      qui.forEach((q, k) => { const d = (nb ?? 3) + Math.floor(k / 6) * 1.6, l = (k % 6 - 2.5) * (nb ? 0.5 : 1.1); q.st.x = x + Math.cos(yaw) * d - Math.sin(yaw) * l; q.st.y = y + Math.sin(yaw) * d + Math.cos(yaw) * l; q.st.h = yaw + Math.PI; }); }
    if (cam === 'calin') { let t = window.__abT = (window.__abT ?? 3e6) + 60000; g.clock(t); g.hugged.clear(); g.posing.clear(); g.hugPair.clear();
      window.__abG = g.peds.slice(0, 2 * apres).map(q => [q.st.x, q.st.y, q.st.h]);
      for (let k = 0; k < apres; k++) { const l = (k - (apres - 1) / 2) * 1.4, px = x + Math.cos(yaw) * 3.5 - Math.sin(yaw) * l, py = y + Math.sin(yaw) * 3.5 + Math.cos(yaw) * l;
        [[2 * k, -0.5, 0], [2 * k + 1, 0.5, Math.PI]].forEach(([i, o, dh]) => { const q = g.peds[i]; Object.assign(q.st, { x: px - Math.sin(yaw) * o, y: py + Math.cos(yaw) * o, h: yaw + Math.PI / 2 + dh, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, lull: 0, stag: 0, down: 0 }); });
        g.npcAct(2 * k, g.A_HUG, 2 * k + 1); }
      const pas = () => { t += 1000 / 60; g.clock(t); g.sync(); g.step(1); g.render(); };
      for (let i = 0; i < 240 && g.posing.size < 2 * apres; i++) pas();
      for (let i = 0; i < 45; i++) pas();
      window.__abC = g.posing.size; fin = t + 30000; }
    g.render();
    if (cam === 'joueurs' || cam === 'joueuses') { for (let k = 0; k < apres; k++) { const l = (k - (apres - 1) / 2) * (cam === 'joueurs' ? 0.9 : 0.45); g.people.look(43 + k, k % 2 || cam === 'joueuses' ? 2 : 0, 0x2f7fd0, 1); for (let i = 0; i < 3; i++) g.people.pose(43 + k, { x: x + Math.cos(yaw) * 2.5 - Math.sin(yaw) * l, y: y + Math.sin(yaw) * 2.5 + Math.cos(yaw) * l, h: yaw, phase: 0, speed: 0 }, 1e3 + i / 60); } }
    const fc = cam === 'joueuses' ? [x + Math.cos(yaw) * 1.1, 1.8, -(y + Math.sin(yaw) * 1.1), x + Math.cos(yaw) * 2.5, 1.62, -(y + Math.sin(yaw) * 2.5), 60] : cam === 'dos' ? [x - Math.cos(yaw) * apres, nb, -(y - Math.sin(yaw) * apres), x + Math.cos(yaw) * 5, nb - (5 + apres) * 0.2, -(y + Math.sin(yaw) * 5), 60] : cam === 'face' ? [x + Math.cos(yaw) * 0.9, 1.62, -(y + Math.sin(yaw) * 0.9), x, 1.58, -y, 30] : cam === 'gens' && nb ? [x + Math.cos(yaw) * 1.1, 1.75, -(y + Math.sin(yaw) * 1.1), x + Math.cos(yaw) * nb, 1.6, -(y + Math.sin(yaw) * nb), 60] : null; if (cam === 'gens' && nb) g.render(); draw = fc || cam === 'joueurs' ? () => g.shot(...(fc ?? [x - Math.cos(yaw) * 2.85, 2.15, -(y - Math.sin(yaw) * 2.85), x + Math.cos(yaw) * 5, 0.6, -(y + Math.sin(yaw) * 5), 60])) : () => g.render(); }
  draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now(); for (let i = 0; i < 6; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const ms = (performance.now() - t0) / 6;
  if (fin) { window.__abT = fin; g.clock(fin); if (window.__abC) { g.step(1); window.__abC = 0; } g.render(); }
  if (v[3] === 'joueurs' || v[3] === 'joueuses') for (let k = 0; k < v[4]; k++) g.people.hide(43 + k);
  if (window.__abG) { window.__abG.forEach(([px, py, ph], k) => { const q = (window.__abQ ?? g.peds)[k].st; q.x = px; q.y = py; q.h = ph; }); window.__abG = window.__abQ = null; } if (nuit) g.basculerNuit(false); return ms; }, [v, n]);
// T1322 : entre dans le Grand Prix (une fois par page) ; en mode test les lieux du circuit ne sont pas chargés, les voitures restent sur la grille
const grille = p => p.evaluate(() => { const g = window.__game; if (window.__abGp) return; window.__abGp = true; let t = 5e6; g.changerMonde('gp');
  for (let i = 0; i < 100; i++) { t += 100; g.clock(t); g.step(6); } g.render(); g.render(); });
const r = {};
for (let k = 0; k < +nPairs; k++) for (const n of names) {
  if (views[n][3] === 'gp') { await grille(A); await grille(B); }
  let a, bb; if (k % 2) { bb = await meas(B, views[n], n); a = await meas(A, views[n], n); } else { a = await meas(A, views[n], n); bb = await meas(B, views[n], n); }
  (r[n] ??= []).push([a, bb]);
}
const med = x => { const s = [...x].sort((u, v) => u - v); return s[s.length >> 1]; };
for (const n of names) console.log(n.padEnd(13), 'A', med(r[n].map(x => x[0])).toFixed(1), 'B', med(r[n].map(x => x[1])).toFixed(1), 'B/A', ((med(r[n].map(x => x[1] / x[0])) - 1) * 100).toFixed(1) + ' %');
await b.close();
