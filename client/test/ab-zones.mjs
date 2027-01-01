// T781 : `ab.mjs` pour les lieux au-delà de la place (règle 3b). `ab.mjs` ouvre un fichier par `file://`, où aucun paquet de zone ne
// se charge ; ici les deux `dist/` sont servis en HTTP avec leurs `zones/`, on marche de porte en porte jusqu'au lieu (la boucle du jeu
// tourne, finesse tenue à 1 comme dans `ab.mjs`), puis la boucle est arrêtée et la même vue est rendue sur A puis B coup sur coup (ordre alterné), 6 images par mesure.
// Usage : node test/ab-zones.mjs <dist A> <dist B> <lieu | place> [paires = 16] [--vues nom,nom] [--images <dossier>]
//   [--liste] (maillages à l'écran de B, triangles et appels) [--masque <regex>[;<regex>…]] (A devient B : ces maillages masqués contre
//     B entier ; plusieurs masques sont essayés l'un après l'autre sans recharger les lieux)
//   [--ref lieu:vue,…] (T1054, lieu sans état « avant » : <dist A> est ignoré, chaque vue du lieu est rendue sur <dist B> entre des vues
//     de référence d'autres lieux, chacune dans sa page ; le rapport est vue / référence)
// Rendu logiciel : seul le rapport B/A compte, pas la cadence d'un téléphone. Lancer sous `flock /tmp/obelisque-mesure.lock`.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { lancer } from './navigateur.mjs';

// [x, y, cap en degrés (0 = est)] : caméra du jeu derrière le joueur posé là
const VUES = {
  place: { 'oeil-ile': [-6, -34, 69], depart: [24.5, -45, 132] },
  // T1054 : références jugées fluides (rue Royale ; grand axe des Tuileries, loin de la foire) et lieux du Louvre à Notre-Dame
  // T1080 : `garees`, l'endroit d'où l'on voit le plus de voitures garées à moins de 32 m
  royale: { nord: [0, 200, 90], sud: [0, 330, 270], garees: [-10.8, 278.1, 0] },
  arts: { 'quai-est': [1200, -143, 6], 'quai-ouest': [1320, -120, 190], pont: [1427, -178, 97], institut: [1428, -190, 277] },
  colonnade: { facade: [1560, 57, 180], eglise: [1530, 55, 0], pire: [1573, 66.4, 150], 'place-nord': [1548, 135, 280] },
  pontneuf: { quai: [1560, -48, 10], pont: [1744, -45, 270], statue: [1740, -201, 180], dauphine: [1790, -212, 0],
    'porte-arts-aller': [1493, -65.5, 15], 'porte-arts-retour': [1508, -61.5, 195] },
  orfevres: { 'quai-ouest': [1880, -287, -27], quai: [2000, -336, -8], boulevard: [2124, -300, 90], 'pont-michel': [2116, -410, 101],
    'porte-pontneuf-aller': [1844, -268, -27], 'porte-pontneuf-retour': [1857, -275, 153] },
  notredame: { parvis: [2385, -330, 0], 'parvis-loin': [2320, -332, 3], 'parvis-ouest': [2420, -330, 180], 'flanc-sud': [2470, -382, 25], 'cite-nord': [2282, -236, 75],
    'porte-orfevres-aller': [2263, -360, -2], 'porte-orfevres-retour': [2277, -361, 178], potelets: [2595.3, -287.3, 330], kiosque: [2630, -295.5, 185] },
  // T1395 : la vie par fenêtre, rue à l'ombre et place au soleil
  clichy: { 'facades-ombre': [-375, 1779, 145], 'facades-soleil': [-458, 2007, 60] },
  // T1111 : là où le mobilier détaillé ajoute le plus de triangles
  // T1312 : là où la saleté emplit le plus l'écran
  augustin: { mobilier: [-454.8, 912.8, 0], 'facades-porte': [-50, 1008.7, 190], 'facades-soleil': [-300, 945, 40], 'facades-ombre': [-330.8, 937.6, 270] },
  havre: { 'facades-porte': [-22, 1046, 135], 'facades-soleil': [-90, 1131, 65], 'facades-ombre': [-77.1, 1112.3, 244] },
  maubeuge3: { mobilier: [1120.5, 2267.5, 300], // T1310, voir `maubeuge2`
    'facades-porte': [1085.5, 2208.1, 50.0], 'facades-soleil': [1153.8, 2295.7, 13.1], 'facades-ombre': [1156.7, 2286.8, 86.9] },
  // T1284 : au pied de l'Arc, là où ESCALADER paraît, et face à l'Arc depuis l'esplanade ; les Champs-Élysées vus de l'avenue George-V
  georgev: { avenue: [-1840, -3, 0] },
  // T1294 : `oeil` [est, nord, hauteur, cap, pente] depuis l'axe de l'Arc : caméra de la terrasse (4 m derrière le joueur) et de la chute
  etoile: { 'terrasse-O': { oeil: [-4, 0, 51.9, 180, -7] }, 'terrasse-E': { oeil: [4, 0, 51.9, 0, -7] }, 'terrasse-N': { oeil: [0, 15, 51.9, 90, -7] }, 'terrasse-S': { oeil: [0, -15, 51.9, 270, -7] },
    'chute-45-O': { oeil: [-20, 0, 45, 180, -20] }, 'chute-35-SO': { oeil: [-14.1, -21.9, 35, 225, -20] }, 'chute-25-E': { oeil: [20, 0, 25, 0, -20] }, 'chute-15-N': { oeil: [0, 31, 15, 90, -20] },
    'pied-arc': [-2104, -19, 180], 'face-arc': [-2070, -3.5, 180], 'anneau-2036': [-2036, 33, 350], 'anneau-2100': [-2100, 88, 75], 'anneau-2193': [-2193, -62, 224], 'anneau-2240': [-2240, -3.5, 180] },
  rondpoint: { 'vers-est': [-700, -3, 0], 'vers-ouest': [-800, -3, 180], 'palais-face': [-678, -80, 307], 'palais-biais': [-690, -90, 340] },
  // T1070 : mobilier commun : kiosque et platane, bouche de métro, rang de potelets et d'arbres
  haussmann: { kiosque: [-54.3, 998.6, 194], metro: [50.5, 1042.4, 194], potelets: [10, 1032.2, 14],
    // T1270 : les façades remplissent l'image (angle au soleil, front sud longé, grands magasins)
    'facades-coin': [72.9, 1046.0, -9.8], 'facades-trottoir': [132.9, 1045.2, 200.2], 'facades-magasins': [131.5, 1050.5, 42.2],
    // T1372b : le décor des vitres y change 15 % de l'image, le plus des vues essayées
    'vitres-angle': [95, 1050, -140] },
  // T1270 : l'immeuble de la porte vu du trottoir d'en face, l'angle au soleil, le trottoir nord longé
  opera: { 'facades-porte': [211.4, 1064.6, 104.2], 'facades-soleil': [430, 1090, 14], 'facades-trottoir': [186.2, 1078.8, 22.6], 'magasins-face': [372, 1125, 100], 'magasins-longs': [350, 1119, 40] },
  // T1170 : `bornes` et `lisse`, là où les bornes à lisse et les lanternes sur pied remplissent l'image
  garnier: { bornes: [428.9, 1065.8, -166], lisse: [466.5, 981.6, -76], candelabre: [434.3, 1080.6, 275], feu: [456, 939, 300], carrefour: [458, 942, 250],
    // T1291 : les façades salies : la porte d'`opera` dans les deux sens, l'est de la rue Halévy au soleil, l'ouest de la rue Scribe à l'ombre
    'facades-porte': [297.5, 1067, -75.8], 'facades-soleil': [458, 960, 80], 'facades-ombre': [318, 960, 130] },
  // T1291 : la porte d'`opera`, et le front sud au soleil longé de près
  fayette: { 'rue-436': [436, 1152, 47], 'rue-470': [470, 1190, 227], 'facades-porte': [410, 1128, 75], 'facades-soleil': [560, 1287, 20] },
  // T1320 : le cynodrome de la pelouse ouest : du guichet, du bout de la piste, de l'allée
  esplanade: { guichet: [-222.9, -868.8, 21], pelouse: [-215.9, -822, -69], allee: [-241.5, -821.3, -49] },
  // T1296 : les façades salies, au soleil et à l'ombre, et la porte du lieu d'avant
  capucines: { 'facades-porte': [494.8, 882.7, 40.2], 'facades-soleil': [659.4, 1016.4, 11.9], 'facades-ombre': [533.7, 923.4, 69.2] },
  montmartre: { 'facades-porte': [770.8, 1115.6, 40.5], 'facades-soleil': [804.1, 1141.4, 2.7], 'facades-ombre': [781.5, 1124.7, 80.9] },
  peletier: { 'facades-porte': [611.8, 1343.8, 47.4], 'facades-soleil': [619.5, 1361.2, 8.2], 'facades-ombre': [706.1, 1439.2, 83.5] },
  maubeuge1: { 'facades-porte': [733.7, 1584.4, 61.6], 'facades-soleil': [838.7, 1843.7, 35.0], 'facades-ombre': [862.8, 1869.3, 92.2] },
  // T1310 : la suite de la rue de Maubeuge, façades salies ; dans `maubeuge4` la pierre n'est que d'un côté, à l'ombre : deux vues de ce côté
  maubeuge2: { 'facades-porte': [876.7, 1905.5, 61.6], 'facades-soleil': [881.7, 1923.3, 24.7], 'facades-ombre': [944.9, 2023.3, 98.5] },
  maubeuge4: { 'facades-porte': [1349.6, 2543.7, 68.7], 'facades-ombre-porte': [1360.9, 2561.8, 105.6], 'facades-ombre': [1368.2, 2580.4, 105.6] },
  // T1311 : rues Tronchet, Vignon et des Mathurins, façades salies
  tronchet: { 'facades-porte': [0, 646, 90], 'facades-soleil': [-4, 747, 53.1], 'facades-ombre': [4, 832, 126.9] },
  vignon: { 'facades-porte': [5, 948, 19.7], 'facades-soleil': [62.6, 724.8, 79.6], 'facades-ombre': [49.7, 783.5, 132.8] },
  mathurins: { 'facades-porte': [2.6, 947.7, -160.2], 'facades-soleil': [-168.5, 868, -55.8], 'facades-ombre': [-60.7, 922.8, 167.1] },
  // T930 : la foire des Tuileries, boucle arrêtée et horloge fixée (`jouer`). `manege` : 0 la roue après `pas` pas, 1 les autos (la mienne
  // posée en `auto` = [x, y, cap en rad]), 2 le grand huit à `s` m de voie. Sans `manege` : à pied dans l'allée.
  // T1396 : la pente de Clichy, vue d'en bas, du milieu et d'en haut
  amsterdam: { bas: [-135, 1246, 114], milieu: [-212, 1416, -66] },
  clichy: { porte: [-298, 1607, 114], haut: [-425, 1888, -66] },
  wagram: { nord: [-2126, 420, 90], sud: [-2126, 300, -90] },
  tuileries: {
    axe: [160, 0, 0],
    'huit-rentree': { manege: 2, s: 479 }, 'huit-sommet-loin': { manege: 2, s: 309 },
    'roue-pleine': { manege: 0, pas: 1200 }, 'roue-descente': { manege: 0, pas: 2400 },
    'autos-nord': { manege: 1, auto: [367, 141, 1.57] }, 'autos-sud-ouest': { manege: 1, auto: [367, 141, 3.93] },
    'marche-est': { x: 400, y: 134, h: 0 }, 'marche-ouest': { x: 400, y: 134, h: 3.14 },
    // qui passe à 20 m de la foire (poteaux de l'allée à y 135) : la longer, la regarder, lui tourner le dos
    'passe-longe': { x: 367, y: 115, h: 0 }, 'passe-face': { x: 367, y: 115, h: 1.57 }, 'passe-dos': { x: 367, y: 115, h: 4.71 },
  },
};
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const liste = args.includes('--liste') && args.splice(args.indexOf('--liste'), 1);
const seules = opt('--vues'), images = opt('--images'), masque = opt('--masque'), ref = opt('--ref');
const refs = ref ? ref.split(',').map(r => { const [l, v] = r.split(':'); return { nom: r, lieu: l, pose: VUES[l][v] }; }) : [];
const [da, db, lieu, paires = '16'] = args;
const vues = Object.entries(VUES[lieu]).filter(([n]) => !seules || seules.split(',').includes(n));
// la porte et le parent de chaque lieu de la chaîne, lus au catalogue
const fiche = n => { const t = fs.readFileSync(new URL(`../../shared/lieux/${n}.ts`, import.meta.url), 'utf8');
  const v = k => +new RegExp(`^  ${k}: (-?[\\d.]+),`, 'm').exec(t)[1]; return { nom: n, x: v('x'), y: v('y'), nx: v('nx'), ny: v('ny'), parent: /^  parent: "(\w+)"/m.exec(t)?.[1] }; };
const chaineDe = l => { const c = []; for (let n = l === 'place' ? null : l; n;) { const z = fiche(n); c.unshift(z); n = z.parent; } return c; };
const chaine = chaineDe(lieu);

const serveurs = [], servir = async dist => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(dist, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(dist, u) : null;
    if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); serveurs.push(srv); return `http://127.0.0.1:${srv.address().port}/`;
};
const b = await lancer({ logiciel: true }), delai = 180000, erreurs = [];
// vue d'un point du ciel (`oeil`) : le joueur attend au pied de l'Arc, `__image` rend cette caméra au lieu de celle du jeu
const viser = (p, v) => p.evaluate(v => { const g = window.__game; if (!v) { window.__vue = null; return; }
  const [e, n, z, cap, pente] = v, x = -2124.7 + e, y = -3.5 + n, a = cap * Math.PI / 180, i = pente * Math.PI / 180, c = Math.cos(i) * 50;
  window.__vue = [x, z, -y, x + Math.cos(a) * c, z + Math.sin(i) * 50, -(y + Math.sin(a) * c), 60]; for (let k = 0; k < 3; k++) g.shot(...window.__vue); }, v);
const geler = p => p.evaluate(() => new Promise(ok => { window.__raf ??= window.requestAnimationFrame.bind(window); window.__file = [];
  window.requestAnimationFrame = f => window.__file.push(f); setTimeout(ok, 1500); }));
const degeler = p => p.evaluate(() => { window.requestAnimationFrame = window.__raf; for (const f of window.__file.splice(0)) window.__raf(f); });
const avancer = (p, nb) => p.evaluate(nb => new Promise(fin => { let i = 0; const tour = () => (++i < nb ? requestAnimationFrame(tour) : fin()); requestAnimationFrame(tour); }), nb);
const poser = async (p, x, y, deg, nb) => { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, h, vx: 0, vy: 0 }, h), [x, y, deg * Math.PI / 180]); await avancer(p, nb); };
const ouvrir = async dist => {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(), paquets = []; p.on('pageerror', e => erreurs.push(e.message));
  p.on('response', r => { if (r.url().includes('/zones/') && r.ok()) paquets.push(r.url().split('/').pop()); });
  await p.goto(`${await servir(dist)}?zones=1&proches=0&hd=0#boucle`, { waitUntil: 'commit', timeout: delai });
  await p.waitForFunction(() => window.__game, null, { timeout: delai, polling: 500 });
  await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); });
  await p.waitForFunction(() => window.__game.started(), null, { timeout: delai, polling: 200 });
  await p.evaluate(() => { const g = window.__game, r = g.renderer, vrai = r.render.bind(r); g.setProfile?.(0); g.npcCalm(true); g.finesse(1);
    r.render = (s, c) => { if (s.isScene && s.children.length > 20) window.__scene = s; vrai(s, c); };
    window.__image = () => { if (window.__vue) g.shot(...window.__vue); else g.render(); }; });
  await geler(p);
  return { p, paquets };
};
const marcher = async ({ p }, chemin) => {
  await degeler(p);
  for (const z of chemin) {
    await poser(p, z.x - z.nx * 20, z.y - z.ny * 20, Math.atan2(z.ny, z.nx) * 180 / Math.PI, 2);
    const prete = () => p.evaluate(n => window.__game.zones().zones.some(q => q.nom === n && ['ouverte', 'dedans'].includes(q.etat)), z.nom);
    for (const fin = Date.now() + 120_000; Date.now() < fin && !await prete();) await avancer(p, 4);
    if (!await prete()) throw new Error(`la zone ${z.nom} ne s'est pas ouverte`);
    if (z.parent) await avancer(p, 90);
  }
  await geler(p);
};
// vue de la foire : la même suite de pas depuis la même horloge sur A et sur B, donc le même train, la même nacelle
const jouer = (p, v) => p.evaluate(v => {
  const g = window.__game, f = g.foire(); f.quitter();
  let t = 5e6; const pas = (n, k) => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); if (i % k === 0) g.render(); } };
  g.clock(t);
  if (v.auto) Object.assign(f.autos.autos[0], { x: v.auto[0], y: v.auto[1], h: v.auto[2], vx: 0, vy: 0 });
  if (v.manege === undefined) { g.setWalker({ x: v.x, y: v.y, h: v.h, vx: 0, vy: 0 }, v.h); pas(40, 8); }
  else {
    g.setWalker({ x: [331, 367, 406][v.manege], y: [141.2, 135.6, 134.4][v.manege], h: 1.57, vx: 0, vy: 0 }, 1.57); pas(4, 1); f.monter(v.manege);
    if (v.s === undefined) pas(v.pas ?? 30, 10); else for (let i = 1; f.train.s < v.s && i < 6000; i++) { t += 1000 / 60; g.clock(t); g.step(1); if (i % 15 === 0) g.render(); }
  }
  // le temps que l'angle de la caméra se pose
  for (let i = 0; i < 40; i++) g.render();
}, v);
// appels, triangles et état des zones de la vue
const voir = (p, masquer) => p.evaluate(([masquer]) => { const g = window.__game, re = masquer && new RegExp(masquer);
  window.__image(); const s = window.__scene;
  // le masque précédent est d'abord rendu (T1054 : plusieurs masques sur la même page)
  s.traverse(o => { if (o.userData.avantMasque !== undefined) { o.layers.mask = o.userData.avantMasque; delete o.userData.avantMasque; } });
  if (re) { s.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && re.test(o.name)) { o.userData.avantMasque = o.layers.mask; o.layers.set(31); } }); window.__image(); }
  const i = g.renderer.info.render, c = g.renderer.domElement;
  return { appels: i.calls, triangles: i.triangles, taille: `${c.width}x${c.height}`, etat: g.zones().zones.filter(z => z.etat !== 'repos').map(z => `${z.nom} ${z.etat}`).join(', ') };
}, [masquer]);
// triangles et appels de chaque maillage réellement dessiné dans la vue
const detail = p => p.evaluate(() => { const g = window.__game, s = window.__scene, r = new Map(), mis = [];
  s.traverse(o => { if (!o.isMesh) return; const avant = o.onAfterRender; mis.push([o, avant]);
    o.onAfterRender = function (...a) { const geo = a[3], n = o.name || o.parent?.name || o.type, tous = geo.index ? geo.index.count : geo.attributes.position.count;
      const t = Math.round(Math.max(0, Math.min(geo.drawRange.count, tous - geo.drawRange.start)) / 3 * (o.isInstancedMesh ? o.count : geo.isInstancedBufferGeometry ? geo.instanceCount : 1));
      const e = r.get(n) ?? [0, 0]; e[0] += t; e[1]++; r.set(n, e); avant.apply(this, a); }; });
  window.__image(); for (const [o, f] of mis) o.onAfterRender = f;
  return [...r].sort((a, b) => b[1][0] - a[1][0]).map(([n, [t, c]]) => `${n} ${t} (${c})`); });
const mesurer = p => p.evaluate(() => { const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), image = () => { window.__image(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  image(); const t0 = performance.now(); for (let i = 0; i < 6; i++) image(); return (performance.now() - t0) / 6; });

const med = x => { const s = [...x].sort((u, v) => u - v), n = s.length; return (s[(n - 1) >> 1] + s[n >> 1]) / 2; };
const q = (x, f) => [...x].sort((u, v) => u - v)[Math.round(f * (x.length - 1))];
const pc = r => `${r >= 1 ? '+' : ''}${((r - 1) * 100).toFixed(1)} %`;
try {
  const B = await ouvrir(db), A = ref ? B : await ouvrir(masque ? db : da);
  if (chaine.length) { if (!ref) await marcher(A, chaine); await marcher(B, chaine); }
  for (const r of refs) {
    Object.assign(r, await ouvrir(db));
    if (chaineDe(r.lieu).length) await marcher(r, chaineDe(r.lieu));
    await degeler(r.p); await poser(r.p, ...r.pose, 30); await r.p.waitForTimeout(4000); await geler(r.p);
    const i = await voir(r.p, null);
    if (images) { await r.p.evaluate(() => window.__image()); await r.p.screenshot({ path: path.join(images, `ref-${r.lieu}-${r.nom.split(':')[1]}.jpg`), type: 'jpeg', quality: 80, timeout: delai }); }
    console.log(`référence ${r.nom} : appels ${i.appels} triangles ${i.triangles} (${i.taille} ; ${i.etat})`);
  }
  console.log(`${lieu} : paquets A ${A.paquets.join(' ')} | B ${B.paquets.join(' ')}`);
  for (const [nom, pose] of vues) {
    for (const x of new Set([A, B])) {
      await viser(x.p, pose.oeil);
      if (pose.oeil) { await degeler(x.p); await poser(x.p, -2098, -19, 180, 30); await x.p.waitForTimeout(4000); await geler(x.p); await viser(x.p, pose.oeil); }
      else if (Array.isArray(pose)) { await degeler(x.p); await poser(x.p, ...pose, 30); await x.p.waitForTimeout(4000); await geler(x.p); }
      else await jouer(x.p, pose);
    }
    for (const [rang, m] of (masque?.split(';') ?? [null]).entries()) {
    if (ref) {
      const ib = await voir(B.p, null), liste_ = await detail(B.p), r = refs.map(() => []), ms = [];
      if (!liste_.some(n => n.includes(lieu))) throw new Error(`${nom} : rien du lieu à l'écran (${ib.etat}) : ${liste_.slice(0, 30).join(' ; ')}`);
      if (images) { await B.p.evaluate(() => window.__image()); await B.p.screenshot({ path: path.join(images, `${lieu}-${nom}.jpg`), type: 'jpeg', quality: 80, timeout: delai }); }
      if (liste) console.log(`  ${nom} : ${liste_.slice(0, 30).join(' ; ')}`);
      for (let k = 0; k < +paires; k++) {
        const pages = [B, ...refs], t = [];
        for (let j = 0; j < pages.length; j++) { const i = k % 2 ? pages.length - 1 - j : j; t[i] = await mesurer(pages[i].p); }
        ms.push(t[0]); refs.forEach((_, i) => r[i].push(t[0] / t[i + 1]));
      }
      console.log(`${nom.padEnd(22)} ${med(ms).toFixed(0)} ms ${refs.map((x, i) => `/ ${x.nom} ${pc(med(r[i]))} [${pc(q(r[i], 0.25))} ; ${pc(q(r[i], 0.75))}]`).join(' ')} appels ${ib.appels} triangles ${ib.triangles} (${ib.taille} ; ${ib.etat})`);
      continue;
    }
    const ia = await voir(A.p, m), ib = await voir(B.p, null);
    // le lieu doit être à l'écran : des maillages à son nom réellement dessinés, sur A comme sur B
    const da_ = await detail(A.p), db_ = await detail(B.p), marque = lieu === 'tuileries' && !Array.isArray(pose) ? 'foire' : lieu, aLui = l => lieu === 'place' || l.some(n => n.includes(marque));
    if ((!m && !aLui(da_)) || !aLui(db_)) throw new Error(`${nom} : rien du lieu à l'écran (${ib.etat}) : ${db_.slice(0, 30).join(' ; ')}`);
    if (images) for (const [c, x] of [['A', A], ['B', B]]) { await x.p.evaluate(() => window.__image()); await x.p.screenshot({ path: path.join(images, `${lieu}-${nom}-${c}${m ? rang : ''}.jpg`), type: 'jpeg', quality: 80, timeout: delai }); }
    if (liste) console.log(`  ${nom} A : ${da_.slice(0, 90).join(' ; ')}\n  ${nom} B : ${db_.slice(0, 90).join(' ; ')}`);
    const r = [];
    for (let k = 0; k < +paires; k++) { let a, bb; if (k % 2) { bb = await mesurer(B.p); a = await mesurer(A.p); } else { a = await mesurer(A.p); bb = await mesurer(B.p); } r.push([a, bb]); }
    const rap = r.map(x => x[1] / x[0]);
    console.log(`${nom.padEnd(13)} A ${med(r.map(x => x[0])).toFixed(0)} ms B ${med(r.map(x => x[1])).toFixed(0)} ms B/A ${pc(med(rap))}${m ? ` masque « ${m} »` : ''} [quartiles ${pc(q(rap, 0.25))} ; ${pc(q(rap, 0.75))}] appels ${ia.appels} > ${ib.appels} triangles ${ia.triangles} > ${ib.triangles} (${ib.taille}${ia.taille === ib.taille ? '' : ' ≠ A ' + ia.taille} ; ${ib.etat})`);
    }
  }
  if (erreurs.length) console.log('erreurs de page :', erreurs.slice(0, 3).join(' | '));
} finally { await b.close(); for (const s of serveurs) s.close(); }
