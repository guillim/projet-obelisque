import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Nuit du festival (T64b), hors ligne, caméra du jeu. Rien n'est construit avant le premier passage ; au passage, aucun
// programme nouveau ; de nuit : voûte étoilée (sombre, des étoiles), lasers vifs qui bougent, flaques chaudes au pied des
// réverbères, halo du soleil caché ; budgets (appels de dessin, triangles) et temps d'image jour contre nuit sur les vues
// témoins ; retour de jour à l'identique (lumières, brume, exposition, image).
// Festival (T64c) : voitures d'art solides de nuit seulement, manège, bras et vélos lumineux en mouvement.
// Construction répartie sur les pas où l'écran s'éteint (aucun gel au premier passage).
// Images : qa/t64b/planche.jpg (jour et nuit côte à côte), qa/t64b/<vue>-jour.jpg, qa/t64b/<vue>-nuit.jpg.
// Deux navigateurs (T86) : tout ce qui se lit dans l'image ou l'état passe sur la puce graphique du Mac ; ce qui se chronomètre
// (gel au premier passage, temps d'image) reste en rendu logiciel. check.mjs tient le verrou de mesure pendant tout le script.
const errs = [];
const nouvellePage = async b => {
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
  // le mode test saute le préchauffage du jeu (T34) : on le fait ici, pour que les comptes de programmes et de textures soient ceux du jeu
  console.log('préchauffage :', JSON.stringify(await p.evaluate(() => { window.__game.render(); return window.__game.prechauffer(); })));
  await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
    window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); };
    // Rend une vue : [x, y, cap] caméra du jeu derrière le joueur, ou [x, y, cap, [caméra libre]] ; renvoie appels et triangles
    window.__vue = (v, pas = 3) => { const g = window.__game; g.setWalker({ x: v[0], y: v[1], h: v[2], vx: 0, vy: 0 }, v[2]); window.__tick(pas); if (v[3]) g.shot(...v[3]);
      const r = g.renderer.info.render; return { calls: r.calls, tri: r.triangles }; };
    // Moyenne d'un canal sur un rectangle du tampon (origine en bas à gauche), en pixels du tampon
    window.__lire = (x, y, w, h) => { const gl = document.querySelector('canvas').getContext('webgl2'), a = new Uint8Array(4 * w * h); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  });
  return p;
};
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/t64b', { recursive: true });
const b = await lancer(), p = await nouvellePage(b);
const tick = n => p.evaluate(k => window.__tick(k), n);
const vue = (v, pas) => p.evaluate(([v, pas]) => window.__vue(v, pas), [v, pas]);
const etat = () => p.evaluate(() => { const g = window.__game, s = g.scene, sun = s.children.find(o => o.isDirectionalLight), hemi = s.children.find(o => o.isHemisphereLight);
  return { ...g.nuit(), monde: g.passage().monde, e: g.passage().e, expoR: +g.renderer.toneMappingExposure.toFixed(3), brume: s.fog.color.getHexString(), pres: s.fog.near, loin: s.fog.far,
    soleil: +sun.intensity.toFixed(3), soleilC: sun.color.getHexString(), hemi: hemi.color.getHexString() + '/' + hemi.groundColor.getHexString() + '/' + hemi.intensity, env: s.environmentIntensity,
    programmes: g.renderer.info.programs.length, cles: g.renderer.info.programs.map(q => q.name + ':' + q.cacheKey.slice(0, 60)), textures: g.renderer.info.memory.textures, objetsNuit: s.children.filter(o => o.name.startsWith('nuit-') || o.name.startsWith('festival-')).map(o => o.name + (o.visible ? '+' : '-')).join(','),
    voute: s.getObjectByName('ciel').visible, halo: s.getObjectByName('halo-soleil').visible }; });
const court = o => { const { cles, ...r } = o; return r; };   // sans la liste des programmes, pour les messages
// Passe la porte ; renvoie le plus long pas de simulation (ms, sans le rendu) et si la nuit était prête avant le changement de monde
const passer = async (p) => {
  await p.evaluate(() => { const g = window.__game, c = g.cabines[g.secrete], q = g.devantPorte(c, 0.66); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); window.__tick(4); g.enter(); window.__pasMax = 0; window.__pretAvant = null; window.__constr = []; });
  for (let i = 0; i < 400; i++) { const e = await p.evaluate(() => { const g = window.__game;
    for (let k = 0; k < 6; k++) { const avant = g.passage().monde, batie = g.nuit().construite; window.__t += 1000 / 60; g.clock(window.__t); const t0 = performance.now(); g.step(1); const d = performance.now() - t0; window.__pasMax = Math.max(window.__pasMax, d);
      // pas qui construisent la nuit : écran noir ou titre, jusqu'à celui qui la finit
      if (!batie && (['noir', 'titre'].includes(g.passage().e) || g.nuit().construite)) window.__constr.push(+d.toFixed(1));
      if (avant === 'jour' && g.passage().monde === 'nuit') window.__pretAvant = g.nuit().construite; }
    g.render(); return g.passage().e; }); if (!e) break; }
  return p.evaluate(() => ({ pasMax: +window.__pasMax.toFixed(1), pretAvant: window.__pretAvant,
    part: +(Math.max(...window.__constr) / window.__constr.reduce((a, b) => a + b, 0)).toFixed(2), constr: window.__constr }));
};
// Vues : les trois vues témoins du temps d'image (CLAUDE.md, règle 3b : à hauteur d'œil, oblique, île) et la vue des cabines
const VUES = { pieuvre: [26, -73, -0.6], manege: [-22, -16, 0.62], depart: [24.5, -45, 2.3], 'oeil-ile': [-6, -34, 1.2], oblique: [24.5, -45, 2.3, [-40, 24, 75, 5, 0, 0, 50]], cabines: 'cabines', nord: [5, 86, 1.5],
  ciel: [0, 0, 0, [0, 1.7, 0, -300, 260, 120, 70]] };
const cabinesV = await p.evaluate(() => { const g = window.__game, c = g.cabines[g.secrete], q = g.devantPorte(c, 7); return [q.x, q.y, c.h + Math.PI]; });
VUES.cabines = cabinesV;
const TEMPS = ['depart', 'oeil-ile', 'oblique', 'cabines', 'pieuvre'];
// Temps d'image : médiane de 11 rendus de la même vue (lecture d'un pixel pour attendre la fin du rendu)
const temps = (p, v) => p.evaluate(v => { const g = window.__game; window.__vue(v, 1); const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
  const draw = v[3] ? () => g.shot(...v[3]) : () => g.render(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const ms = []; for (let i = 0; i < 11; i++) { const t0 = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t0); }
  ms.sort((a, b) => a - b); return ms[5]; }, v);
// Vue fixe pour comparer le jour avant et après la nuit : façades nord et ciel, moitié haute de l'image (pas de passants)
const FIXE = [0, 12, -20, 0, 16, -170, 45];
const fixe = () => p.evaluate(F => { const g = window.__game; g.shot(...F); const c = document.querySelector('canvas'); return Array.from(window.__lire(0, Math.floor(c.height * 0.55), c.width, Math.floor(c.height * 0.45))); }, FIXE);

// --- Avant le passage : rien de la nuit n'existe ---
let s = await etat();
check('avant le passage : rien de construit', !s.construite && s.objetsNuit === '' && s.monde === 'jour', JSON.stringify(court(s)));
const jour0 = s, fixeAvant = await fixe();
for (const [n, v] of Object.entries(VUES)) { await vue(v); await p.screenshot({ path: `../qa/t64b/${n}-jour.jpg`, type: 'jpeg', quality: 80, timeout: 180000 }); }

// --- Le passage : construit derrière l'écran noir, aucun programme nouveau ---
const avant = await etat(), prog0 = avant.programmes;
const premier = await passer(p);
check('nuit construite pendant que l\'écran s\'éteint, prête avant le changement de monde', premier.pretAvant === true, JSON.stringify(premier));
s = await etat();
check('arrivée de nuit', s.monde === 'nuit' && s.nuit && s.construite, JSON.stringify(court(s)));
check('aucun programme nouveau au passage (mêmes réglages que des matières préchauffées)', s.programmes === prog0, `${prog0} → ${s.programmes} ${JSON.stringify(s.cles.filter(k => !avant.cles.includes(k)))}`);
check('nouvelles textures : le ciel de nuit et son reflet dans la Seine, rien d\'autre', s.textures - avant.textures <= 2, `${avant.textures} → ${s.textures}`);
check('ciel, lasers, flaques et lanternes allumés ; ciel du jour et halo du soleil cachés', ['nuit-ciel+', 'festival-feux+', 'nuit-flaques+', 'nuit-lanternes+'].every(n => s.objetsNuit.includes(n)) && !s.voute && !s.halo, s.objetsNuit);
check('festival (T64c) : voitures d\'art, lumières, bras, feu et vélos, manège', ['festival-corps+', 'festival-lumieres+', 'festival-tentacules+', 'festival-feux+', 'festival-manege+'].every(n => s.objetsNuit.includes(n)), s.objetsNuit);
check('festival : pièces solides de nuit', s.solides === 29, String(s.solides));
// Solide : posé dans la pieuvre, le joueur en est repoussé ; le manège ne tourne pas tout seul et les tentacules ondulent
const solide = await p.evaluate(() => { const g = window.__game, x = 36, y = -80.5; g.setWalker({ x, y, vx: 0, vy: 0, h: 0 }, 0); g.step(3);
  const d = Math.hypot(g.walker.x - 36, g.walker.y + 80);
  const ride = g.scene.getObjectByName('festival-manege'), r0 = ride.rotation.y, tp = g.scene.getObjectByName('festival-tentacules').geometry.attributes.position.array, p0 = tp[300];
  const fp = g.scene.getObjectByName('festival-feux').geometry.attributes.position.array, v0 = [...fp.slice(fp.length - 30, fp.length - 27)];   // un sommet du dernier cycliste
  window.__tick(60); return { d: +d.toFixed(2), tour: +(ride.rotation.y - r0).toFixed(3), tent: +Math.abs(tp[300] - p0).toFixed(3), velo: +Math.hypot(fp[fp.length - 30] - v0[0], fp[fp.length - 29] - v0[1], fp[fp.length - 28] - v0[2]).toFixed(2) }; });
check('festival : le joueur ne peut pas entrer dans la pieuvre', solide.d > 3.3, JSON.stringify(solide));
// le manège de l'obélisque ne tourne jamais tout seul : personne ne pédale ici (shared/festival-manege.ts ; qu'il tourne quand on pédale : manege.mjs)
check('festival : le manège reste immobile sans cycliste, les bras ondulent, les vélos roulent (plus de 2 m en 1 s)', solide.tour === 0 && solide.tent > 0.01 && solide.velo > 2, JSON.stringify(solide));
// Dragon de drones (shared/drones.ts) : on avance l'horloge jusqu'au milieu d'un spectacle, puis jusqu'entre deux
const dragon = await p.evaluate(() => { const g = window.__game, aller = q => { const h = g.nuit().horloge, d = (((q - (h - 30)) % 90) + 90) % 90;
    for (let i = Math.round(d * 60); i > 0; i--) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); };
  const lus = () => { const a = g.scene.getObjectByName('nuit-lanternes').geometry.attributes, n = a.position.count, k = n - 2400; let vifs = 0, bas = 1e9;
    for (let i = k; i < n; i++) { if (a.color.array[i * 3] + a.color.array[i * 3 + 1] + a.color.array[i * 3 + 2] > 0.05) vifs++; bas = Math.min(bas, a.position.array[i * 3 + 1]); } return { vifs, bas: +bas.toFixed(1), actif: g.nuit().dragon }; };
  aller(18); const vol = lus(); aller(60); const repos = lus(); return { vol, repos }; });
check('dragon de drones : en plein spectacle, ~2 400 drones allumés, tous au-dessus des toits', dragon.vol.actif && dragon.vol.vifs > 2300 && dragon.vol.bas > 55, JSON.stringify(dragon));
check('dragon de drones : éteint entre deux spectacles', !dragon.repos.actif && dragon.repos.vifs === 0, JSON.stringify(dragon));
check('lumières de nuit : la lune plus faible que le soleil, brume violette, exposition basse', s.soleil < jour0.soleil && s.brume !== jour0.brume && s.expoR < 0.5, JSON.stringify(court(s)));

// --- De nuit : budgets et images ---
// Images de nuit ; budgets : la même image (même instant, mêmes passants) rendue de jour puis de nuit
for (const [n, v] of Object.entries(VUES)) {
  await vue(v); await p.screenshot({ path: `../qa/t64b/${n}-nuit.jpg`, type: 'jpeg', quality: 80, timeout: 180000 });
  const [j, nu] = await p.evaluate(v => { const g = window.__game, r = g.renderer.info.render, draw = v[3] ? () => g.shot(...v[3]) : () => g.render(true);
    g.basculerNuit(false); draw(); const j = { calls: r.calls, tri: r.triangles }; g.basculerNuit(true); draw(); return [j, { calls: r.calls, tri: r.triangles }]; }, v);
  check(`vue ${n} : appels de dessin et triangles de nuit dans le budget (≤ +9, ≤ +67 000, ≤ 150 appels, ≤ 350 000 triangles ; T64b +3 / +15 000, T64c +6 / +40 000, éléphants et feu d'artifice +0 / +12 000)`, nu.calls - j.calls <= 9 && nu.tri - j.tri <= 67000 && nu.calls <= 150 && nu.tri <= 350000, `même image : jour ${j.calls} / ${j.tri}, nuit ${nu.calls} / ${nu.tri}`);
}
// Lisibilité (T64b, 22 déc.) : à la caméra du jeu, sur la même image de jour puis de nuit. Ces contrôles remplacent le plafond
// « lune < 1 » du premier test, qui interdisait d'éclairer les gens : ce qu'il protégeait (la nuit reste une nuit) est mesuré ici.
//  - le bas de l'image (sol et joueur, 45 % de la hauteur) : au moins 1,7 × ce que donnent les premiers réglages de la lune, de
//    la lumière du ciel et des matières sans éclairage (remis le temps d'une mesure ; les flaques, cuites à la construction,
//    restent celles d'aujourd'hui), et au plus 0,42 × le jour : toujours la nuit ;
//  - le joueur (rectangle au centre, des pieds à la tête) : au moins 0,27 × sa luminance de jour (sa tenue est tirée au sort à
//    chaque chargement : 0,30 à 0,45 sur quatre chargements, 0,17 à 0,25 avec les réglages d'avant).
// Mesuré sur ces quatre vues : 1,89 à 2,22 × les premiers, 0,32 à 0,37 × le jour ; les réglages d'avant (lune 0,95, ciel × 2,4) donnent 1,19 à 1,25 × les
// premiers, un bas d'image à 18–22 % du jour : les deux contrôles échouent.
const PREMIERS = { lune: { c: 0x9fb6ff, i: 0.7 }, hemi: { ciel: 0x1e2a50, sol: 0x5a2c4e, i: 1.1 }, plat: 0.2 };
for (const n of Object.keys(VUES).filter(n => !VUES[n][3])) {
  const l = await p.evaluate(([v, P]) => { const g = window.__game, R = g.reglagesNuit, c = document.querySelector('canvas');
    const moy = (x0, y0, x1, y1) => { const x = Math.floor(c.width * x0), y = Math.floor(c.height * y0), a = window.__lire(x, y, Math.floor(c.width * x1) - x, Math.floor(c.height * y1) - y);
      let s = 0; for (let i = 0; i < a.length; i += 4) s += 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]; return s / (a.length / 4); };
    const lum = () => { g.render(true); return { bas: moy(0, 0, 1, 0.45), joueur: moy(0.46, 0.25, 0.54, 0.5) }; };
    window.__vue(v); g.basculerNuit(false); const jour = lum(); g.basculerNuit(true); const nuit = lum();
    const garde = { lune: { ...R.lune }, hemi: { ...R.hemi }, plat: R.plat };
    Object.assign(R.lune, P.lune); Object.assign(R.hemi, P.hemi); R.plat = P.plat; g.basculerNuit(true); const premiers = lum();
    Object.assign(R.lune, garde.lune); Object.assign(R.hemi, garde.hemi); R.plat = garde.plat; g.basculerNuit(true);
    const r = (a, b) => +(a / b).toFixed(3);
    return { jour: +jour.bas.toFixed(1), nuit: +nuit.bas.toFixed(1), premiers: +premiers.bas.toFixed(1), surPremiers: r(nuit.bas, premiers.bas), surJour: r(nuit.bas, jour.bas), joueur: r(nuit.joueur, jour.joueur) }; }, [VUES[n], PREMIERS]);
  check(`vue ${n} : sol et joueur lisibles de nuit (≥ 1,7 × les premiers réglages) et toujours la nuit (≤ 0,42 × le jour)`, l.surPremiers >= 1.7 && l.surJour <= 0.42, JSON.stringify(l));
  check(`vue ${n} : le joueur se lit (≥ 0,27 × sa luminance de jour)`, l.joueur >= 0.27, JSON.stringify(l));
}
// Ciel : sombre, constellé (vue vers le haut, loin de la lune)
const ciel = await p.evaluate(() => { const g = window.__game; g.shot(0, 1.7, 0, 200, 400, 300, 60); const c = document.querySelector('canvas'), a = window.__lire(0, Math.floor(c.height * 0.3), c.width, Math.floor(c.height * 0.7));
  let lum = 0, vives = 0; const n = a.length / 4; for (let i = 0; i < a.length; i += 4) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3; lum += l; if (l > 140) vives++; } return { lum: +(lum / n).toFixed(1), vives: +(vives / n * 100).toFixed(2) }; });
// part de pixels vifs mesurée sur cette vue : 0,41 (logiciel) à 0,47 (puce) ; 0,25 si la voûte ne compense plus l'exposition
check('ciel de nuit sombre et étoilé', ciel.lum < 35 && ciel.vives > 0.34 && ciel.vives < 6, JSON.stringify(ciel));
// Lasers : vifs et colorés au-dessus de l'horizon, et ils bougent
const laser = await p.evaluate(() => { const g = window.__game, l = g.lasers[0], cam = [0, 2, 0];
  g.shot(...cam, l.x * 0.6, 220, -l.y * 0.6, 70); const c = document.querySelector('canvas'), a = window.__lire(0, 0, c.width, c.height);
  let vifs = 0; for (let i = 0; i < a.length; i += 4) { const mx = Math.max(a[i], a[i + 1], a[i + 2]), mn = Math.min(a[i], a[i + 1], a[i + 2]); if (mx > 170 && mx - mn > 90) vifs++; }
  // les lasers sont dans le maillage des feux (T390) : le premier ruban part du pied du premier laser
  const pos = () => { const a = g.scene.getObjectByName('festival-feux').geometry.attributes.position.array; let i = 0; while (i < a.length && !(Math.hypot(a[i] - l.x, a[i + 2] + l.y) < 2 && a[i + 7] > 100)) i += 3; return Array.from(a.slice(i + 6, i + 12)); };
  const p0 = pos(); window.__tick(120); g.shot(...cam, l.x * 0.6, 220, -l.y * 0.6, 70); const p1 = pos();
  return { vifs, bouge: +Math.hypot(...p0.map((v, i) => v - p1[i])).toFixed(1) }; });
check('lasers vifs et colorés dans le ciel', laser.vifs > 300, JSON.stringify(laser));
check('les lasers balaient le ciel (2 s plus tard, le haut du faisceau a bougé de plus de 20 m)', laser.bouge > 20, JSON.stringify(laser));
// Flaques : vu d'en haut, le sol au pied d'une lanterne est plus chaud qu'entre deux lanternes
const flaque = await p.evaluate(() => { const g = window.__game, f = g.scene.getObjectByName('nuit-flaques').geometry.attributes.position.array, x = f[0], y = f[1], z = f[2];
  g.shot(x + 0.01, y + 16, z, x, y, z, 60); const c = document.querySelector('canvas'), W = c.width, H = c.height;
  const chaud = (a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] - a[i + 2]; return s / (a.length / 4); };
  const centre = chaud(window.__lire(W / 2 - 20, H / 2 + 30, 40, 40)), bord = chaud(window.__lire(10, 10, 40, 40));
  const lv = g.scene.getObjectByName('nuit-flaques'); lv.visible = false; g.shot(x + 0.01, y + 16, z, x, y, z, 60); const sans = chaud(window.__lire(W / 2 - 20, H / 2 + 30, 40, 40)); lv.visible = true;
  return { centre: +centre.toFixed(1), bord: +bord.toFixed(1), sans: +sans.toFixed(1) }; });
check('flaque de lumière chaude au pied d\'un réverbère', flaque.centre > flaque.sans + 15 && flaque.centre > flaque.bord + 10, JSON.stringify(flaque));

// --- Rendu logiciel : gel au premier passage, puis temps d'image jour contre nuit, en alternance (trois tours) ---
const lb = await lancer({ logiciel: true }), L = await nouvellePage(lb);
// Gel au premier passage. Le plus long pas d'une seule mesure juge surtout le bruit de la machine (ramasse-miettes, voisins) :
// on prend la médiane sur trois pages neuves. Le découpage se juge sur la page même : la part du plus long pas de construction dans
// toute la construction, mesurée 0,3 en morceaux de 4 ms (4 pas) et 1,0 avec des morceaux de 45 ms (un seul pas de 15 ms, sous
// tout plafond fixe). Le plafond de 30 ms reste pour une machine lente, où 45 ms ne feraient plus qu'une petite part.
// Finesse basse le temps du passage (T86) : c'est le pas de simulation qui se chronomètre, pas l'image.
const geler = async q => {
  const finesse = await q.evaluate(() => { const r = window.__game.renderer, f = r.getPixelRatio(); r.setPixelRatio(0.4); return f; });
  const x = await passer(q);
  await q.evaluate(f => window.__game.renderer.setPixelRatio(f), finesse);
  return x;
};
const premiers = [await geler(L)];
for (let i = 0; i < 2; i++) { const q = await nouvellePage(lb); premiers.push(await geler(q)); await q.context().close(); }
const med = l => [...l].sort((a, b) => a - b)[1], pas = premiers.map(x => x.pasMax), mediane = med(pas), part = med(premiers.map(x => x.part));
check('nuit construite avant le changement de monde sur trois pages neuves', premiers.every(x => x.pretAvant === true), JSON.stringify(premiers));
check('pas de gel au premier passage : construction découpée (plus long pas ≤ 0,65 × le tout) et sous 30 ms (médianes de trois pages neuves)', part <= 0.65 && mediane < 30, `part ${part}, plus long pas ${mediane} ms (${pas.join(', ')})`);
// Chaque vue est mesurée de jour, de nuit, de jour, coup sur coup, sur trois tours ; on garde le meilleur temps de chaque. Le
// témoin jour après / jour avant dit ce que vaut la machine : hors de ± 1 %, la mesure ne juge rien, on recommence (quatre essais
// au plus), puis l'échec dit que la mesure n'est pas concluante. Sous charge, sans ce témoin, des rouges à 1,09 et 1,15 (T86).
const somme = t => TEMPS.reduce((a, n) => a + Math.min(...t[n]), 0);
let ms, rapport, temoin, essais = 0;
do {
  essais++; ms = [0, 1, 2].map(() => Object.fromEntries(TEMPS.map(n => [n, []])));
  for (let tour = 0; tour < 3; tour++) for (const n of TEMPS) for (const [k, nuit] of [false, true, false].entries()) {
    await L.evaluate(x => window.__game.basculerNuit(x), nuit);
    ms[k][n].push(+(await temps(L, VUES[n])).toFixed(1));
  }
  temoin = somme(ms[2]) / somme(ms[0]); rapport = 2 * somme(ms[1]) / (somme(ms[0]) + somme(ms[2]));
  console.log(`temps d'image, essai ${essais} (ms, meilleur de 3 médianes de 11 ; jour, nuit, jour) : témoin ${temoin.toFixed(3)}, nuit / jour ${rapport.toFixed(3)}`, JSON.stringify(ms));
} while (Math.abs(temoin - 1) > 0.01 && essais < 4);
await lb.close();
const concluant = Math.abs(temoin - 1) <= 0.01;
check(concluant ? 'temps d\'image de nuit dans le budget du jour (+5 % au plus sur les vues témoins)' : 'temps d\'image de nuit : MESURE NON CONCLUANTE, machine trop chargée (témoin jour / jour hors de ± 1 %), relancer au calme',
  concluant && rapport <= 1.05, `nuit / jour = ${rapport.toFixed(3)}, témoin ${temoin.toFixed(3)}, ${essais} essai(s)`);

// --- Retour de jour, à l'identique ---
await passer(p);
s = await etat();
check('retour de jour', s.monde === 'jour' && !s.nuit, JSON.stringify(court(s)));
const pareil = ['expoR', 'brume', 'pres', 'loin', 'soleil', 'soleilC', 'hemi', 'env'].filter(k => s[k] !== jour0[k]);
check('lumières, brume et exposition du jour rendues', pareil.length === 0, pareil.map(k => `${k}: ${jour0[k]} → ${s[k]}`).join(' ; '));
check('ciel du jour et halo du soleil de retour, objets de nuit cachés', s.voute && s.halo && !s.objetsNuit.includes('+'), s.objetsNuit);
check('festival : plus aucun solide de jour', s.solides === 0, String(s.solides));
const jourSolide = await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 36, y: -80.5, vx: 0, vy: 0, h: 0 }, 0); g.step(3); return +Math.hypot(g.walker.x - 36, g.walker.y + 80).toFixed(2); });
check('festival : de jour, la place est libre là où était la pieuvre', jourSolide < 1, String(jourSolide));
const fixeApres = await fixe(); let ecart = 0; for (let i = 0; i < fixeAvant.length; i++) if (i % 4 !== 3) ecart += Math.abs(fixeAvant[i] - fixeApres[i]);
ecart /= fixeAvant.length * 0.75;
// mesuré 0,003 à 0,015 ; 0,074 si les matières sans éclairage restent à 90 %
check('même image du jour avant et après la nuit (façades et ciel)', ecart < 0.04, `écart moyen ${ecart.toFixed(3)} (0–255)`);
check('aucun programme nouveau au retour', s.programmes === prog0, `${prog0} → ${s.programmes}`);

// --- Planche : jour à gauche, nuit à droite ---
const noms = Object.keys(VUES), W = 560, H = 259;
const img = f => 'data:image/jpeg;base64,' + fs.readFileSync(`../qa/t64b/${f}.jpg`).toString('base64');
const q = await b.newPage({ viewport: { width: 2 * W, height: noms.length * H } });
await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${noms.flatMap(n => ['jour', 'nuit'].map(m => `<div style="width:${W}px;height:${H}px;position:relative"><img src="${img(`${n}-${m}`)}" style="width:${W}px;height:${H}px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:600 14px sans-serif;text-shadow:0 0 3px #000">${n} — ${m}</b></div>`)).join('')}</body>`);
await q.screenshot({ path: '../qa/t64b/planche.jpg', type: 'jpeg', quality: 82 }); await q.close();
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
