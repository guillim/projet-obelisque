// T781 : `ab.mjs` pour les lieux au-delà de la place (règle 3b). `ab.mjs` ouvre un fichier par `file://`, où aucun paquet de zone ne
// se charge ; ici les deux `dist/` sont servis en HTTP avec leurs `zones/`, on marche de porte en porte jusqu'au lieu (la boucle du jeu
// tourne, finesse tenue à 1 comme dans `ab.mjs`), puis la boucle est arrêtée et la même vue est rendue sur A puis B coup sur coup (ordre alterné), 6 images par mesure.
// Usage : node test/ab-zones.mjs <dist A> <dist B> <lieu | place> [paires = 16] [--vues nom,nom] [--images <dossier>]
//   [--liste] (maillages à l'écran de B, triangles et appels) [--masque <regex>] (A devient B : ces maillages masqués contre B entier)
// Rendu logiciel : seul le rapport B/A compte, pas la cadence d'un téléphone. Lancer sous `flock /tmp/obelisque-mesure.lock`.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { lancer } from './navigateur.mjs';

// [x, y, cap en degrés (0 = est)] : caméra du jeu derrière le joueur posé là
const VUES = {
  place: { 'oeil-ile': [-6, -34, 69], depart: [24.5, -45, 132] },
  etoile: { 'anneau-2036': [-2036, 33, 350], 'anneau-2100': [-2100, 88, 75], 'anneau-2193': [-2193, -62, 224], 'anneau-2240': [-2240, -3.5, 180] },
  rondpoint: { 'vers-est': [-700, -3, 0], 'vers-ouest': [-800, -3, 180], 'palais-face': [-678, -80, 307], 'palais-biais': [-690, -90, 340] },
  fayette: { 'rue-436': [436, 1152, 47], 'rue-470': [470, 1190, 227] },
  // T930 : la foire des Tuileries, boucle arrêtée et horloge fixée (`jouer`). `manege` : 0 la roue après `pas` pas, 1 les autos (la mienne
  // posée en `auto` = [x, y, cap en rad]), 2 le grand huit à `s` m de voie. Sans `manege` : à pied dans l'allée.
  tuileries: {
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
const seules = opt('--vues'), images = opt('--images'), masque = opt('--masque');
const [da, db, lieu, paires = '16'] = args;
const vues = Object.entries(VUES[lieu]).filter(([n]) => !seules || seules.split(',').includes(n));
// la porte et le parent de chaque lieu de la chaîne, lus au catalogue
const fiche = n => { const t = fs.readFileSync(new URL(`../../shared/lieux/${n}.ts`, import.meta.url), 'utf8');
  const v = k => +new RegExp(`^  ${k}: (-?[\\d.]+),`, 'm').exec(t)[1]; return { nom: n, x: v('x'), y: v('y'), nx: v('nx'), ny: v('ny'), parent: /^  parent: "(\w+)"/m.exec(t)?.[1] }; };
const chaine = [];
for (let n = lieu === 'place' ? null : lieu; n;) { const z = fiche(n); chaine.unshift(z); n = z.parent; }

const serveurs = [], servir = async dist => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(dist, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(dist, u) : null;
    if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); serveurs.push(srv); return `http://127.0.0.1:${srv.address().port}/`;
};
const b = await lancer({ logiciel: true }), delai = 180000, erreurs = [];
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
    r.render = (s, c) => { if (s.isScene && s.children.length > 20) window.__scene = s; vrai(s, c); }; });
  await geler(p);
  return { p, paquets };
};
const marcher = async ({ p }) => {
  await degeler(p);
  for (const z of chaine) {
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
  g.render(); const s = window.__scene;
  if (re) { s.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && re.test(o.name)) o.layers.set(31); }); g.render(); }
  const i = g.renderer.info.render, c = g.renderer.domElement;
  return { appels: i.calls, triangles: i.triangles, taille: `${c.width}x${c.height}`, etat: g.zones().zones.filter(z => z.etat !== 'repos').map(z => `${z.nom} ${z.etat}`).join(', ') };
}, [masquer]);
// triangles et appels de chaque maillage réellement dessiné dans la vue
const detail = p => p.evaluate(() => { const g = window.__game, s = window.__scene, r = new Map(), mis = [];
  s.traverse(o => { if (!o.isMesh) return; const avant = o.onAfterRender; mis.push([o, avant]);
    o.onAfterRender = function (...a) { const geo = a[3], n = o.name || o.parent?.name || o.type, tous = geo.index ? geo.index.count : geo.attributes.position.count;
      const t = Math.round(Math.max(0, Math.min(geo.drawRange.count, tous - geo.drawRange.start)) / 3 * (o.isInstancedMesh ? o.count : geo.isInstancedBufferGeometry ? geo.instanceCount : 1));
      const e = r.get(n) ?? [0, 0]; e[0] += t; e[1]++; r.set(n, e); avant.apply(this, a); }; });
  g.render(); for (const [o, f] of mis) o.onAfterRender = f;
  return [...r].sort((a, b) => b[1][0] - a[1][0]).map(([n, [t, c]]) => `${n} ${t} (${c})`); });
const mesurer = p => p.evaluate(() => { const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), image = () => { g.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  image(); const t0 = performance.now(); for (let i = 0; i < 6; i++) image(); return (performance.now() - t0) / 6; });

const med = x => { const s = [...x].sort((u, v) => u - v), n = s.length; return (s[(n - 1) >> 1] + s[n >> 1]) / 2; };
const q = (x, f) => [...x].sort((u, v) => u - v)[Math.round(f * (x.length - 1))];
const pc = r => `${r >= 1 ? '+' : ''}${((r - 1) * 100).toFixed(1)} %`;
try {
  const A = await ouvrir(masque ? db : da), B = await ouvrir(db);
  if (chaine.length) { await marcher(A); await marcher(B); }
  console.log(`${lieu} : paquets A ${A.paquets.join(' ')} | B ${B.paquets.join(' ')}`);
  for (const [nom, pose] of vues) {
    for (const x of [A, B]) {
      if (Array.isArray(pose)) { await degeler(x.p); await poser(x.p, ...pose, 30); await x.p.waitForTimeout(4000); await geler(x.p); }
      else await jouer(x.p, pose);
    }
    const ia = await voir(A.p, masque), ib = await voir(B.p, null);
    // le lieu doit être à l'écran : des maillages à son nom réellement dessinés, sur A comme sur B
    const da_ = await detail(A.p), db_ = await detail(B.p), marque = lieu === 'tuileries' ? 'foire' : lieu, aLui = l => lieu === 'place' || l.some(n => n.includes(marque));
    if (!aLui(da_) || !aLui(db_)) throw new Error(`${nom} : rien du lieu à l'écran (${ib.etat}) : ${db_.slice(0, 30).join(' ; ')}`);
    if (images) for (const [c, x] of [['A', A], ['B', B]]) { await x.p.evaluate(() => window.__game.render()); await x.p.screenshot({ path: path.join(images, `${lieu}-${nom}-${c}.jpg`), type: 'jpeg', quality: 80, timeout: delai }); }
    if (liste) console.log(`  ${nom} A : ${da_.slice(0, 30).join(' ; ')}\n  ${nom} B : ${db_.slice(0, 30).join(' ; ')}`);
    const r = [];
    for (let k = 0; k < +paires; k++) { let a, bb; if (k % 2) { bb = await mesurer(B.p); a = await mesurer(A.p); } else { a = await mesurer(A.p); bb = await mesurer(B.p); } r.push([a, bb]); }
    const rap = r.map(x => x[1] / x[0]);
    console.log(`${nom.padEnd(13)} A ${med(r.map(x => x[0])).toFixed(0)} ms B ${med(r.map(x => x[1])).toFixed(0)} ms B/A ${pc(med(rap))} [quartiles ${pc(q(rap, 0.25))} ; ${pc(q(rap, 0.75))}] appels ${ia.appels} > ${ib.appels} triangles ${ia.triangles} > ${ib.triangles} (${ib.taille}${ia.taille === ib.taille ? '' : ' ≠ A ' + ia.taille} ; ${ib.etat})`);
  }
  if (erreurs.length) console.log('erreurs de page :', erreurs.slice(0, 3).join(' | '));
} finally { await b.close(); for (const s of serveurs) s.close(); }
