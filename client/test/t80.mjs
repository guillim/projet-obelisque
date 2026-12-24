// T80 : arbres feuillus et ciel. Cinq vues de jeu au format du téléphone du propriétaire (667 × 297, dpr 2) : départ, bord des
// jardins, rue avec la ligne d'arbres au loin, contre-jour vers l'ouest, vers la Seine. Même joueur des deux côtés (profil 0, même couleur).
// Budgets des arbres (triangles, draw calls) contre une page de référence ; couches de feuilles à alpha testé par pixel (le
// remplissage que SwiftShader ne chronomètre pas comme un iPhone) : aucune sur les arbres lointains ; changement de niveau
// image par image, à l'aller et au retour ; côtés à l'ombre pas plus bleus que la référence.
// Scintillement au vent (caméra fixe) : ce qui change d'une image à la suivante, rapporté à ce qui change en une seconde.
// Ciel photo (fichier du paquet, posé par le crochet du jeu) : envoi par bandes sans toucher l'image, fondu sans saut, même
// lumière sur le sol et le joueur, même nombre de draw calls à la fin.
// Usage : node test/t80.mjs [--base=<index.html absolu de référence>]   (captures dans qa/t80/ ; avec --base : planche avant/après)
// T88 : franges de feuilles du plan moyen (remplissage, liste sans battement), cimes et bois de nuit.
// Contrôles : 25 sans --base, 45 avec (44 quand la référence a déjà la toile opaque).
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
import path from 'node:path';

const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const base = arg('base');
const VUES = { start: [24.5, -45, 2.3], garden: [-90, 62, 2.9], street: [-34, 30, 2.4], west: [-66, -4, 3.08], south: [2, -120, -1.5708] };
const TITRES = { start: 'Start', garden: 'Garden edge', street: 'Street, tree line far away', west: 'Looking west, into the sun', south: 'Towards the river' };
const GRILLE = [-103, 70, 3.0];
// T88 : en marchant vers les jardins (la ligne d'arbres entre 40 et 110 m, là où sont les franges de feuilles) ; caméra d'un
// ballon à 10 m de haut dans les couronnes de l'allée sud (position, cible, champ : arguments de `shot`)
const MOYEN = [-52, 44, 2.9], CANOPEE = [-70, 10, 175.5, -40, 9, 178, 55];
const dir = path.join(process.cwd(), '..', 'qa', 't80'); fs.mkdirSync(dir, { recursive: true });
const b = await lancer(), erreurs = [];
let rate = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + m); if (!c) rate++; };

async function ouvrir(f) {
  const p = await (await b.newContext({ viewport: { width: 667, height: 297 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => erreurs.push(String(e)));
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(4000);
  await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
  await p.evaluate(() => { window.__t = 1e6; window.__game.setProfile(0); window.__game.setColor(0x4477aa);
    window.__pose = ([x, y, h], pas = 40) => { const g = window.__game; g.setWalker({ x, y, h, vx: 0, vy: 0 }, h);
      for (let i = 0; i < pas; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); return g.render(); };
    window.__vue = v => { const g = window.__game, r = window.__pose(v);
      let arbres = 0; g.scene.traverse(o => { if (/^t(36|80|88)-/.test(o.name) && o.isInstancedMesh) arbres += o.count * (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      return { appels: r.calls, triangles: r.triangles, arbres, franges: g.scene.getObjectByName('t88-franges')?.count ?? 0 }; };
    // moyenne (r, v, b) d'un rectangle de l'image, en fractions de l'écran
    window.__zone = (x0, y0, x1, y1) => { const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const x = Math.round(x0 * W), y = Math.round((1 - y1) * H), w = Math.round((x1 - x0) * W), h = Math.round((y1 - y0) * H), px = new Uint8Array(w * h * 4);
      window.__game.render(); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const s = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) { s[0] += px[i]; s[1] += px[i + 1]; s[2] += px[i + 2]; } return s.map(v => v / (w * h)); }; });
  return p;
}
// Côtés à l'ombre, à contre-jour (vue « west ») : le dos du joueur et la face est du socle de la statue de gauche
const OMBRES = { joueur: ['west', [0.485, 0.54, 0.515, 0.62]], socle: ['west', [0.37, 0.30, 0.40, 0.37]] };
async function vues(p, nom) {
  const r = { ombre: {} };
  for (const [n, v] of Object.entries(VUES)) { r[n] = await p.evaluate(v => window.__vue(v), v); await p.screenshot({ path: path.join(dir, `${nom}-${n}.jpg`), type: 'jpeg', quality: 90 });
    for (const [o, [vue, z]] of Object.entries(OMBRES)) if (vue === n) r.ombre[o] = await p.evaluate(z => window.__zone(...z), z);
    console.log(`  ${nom} ${n} : ${r[n].appels} draw calls, ${r[n].triangles} triangles, dont arbres ${r[n].arbres}`); }
  return r;
}

function scintiller(p, v) { return p.evaluate(v => { const g = window.__game; window.__pose(v); const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, h = Math.round(H / 2);
  const t0 = window.__t, img = k => { g.clock(t0 + k * 1000 / 60); g.render(); const px = new Uint8Array(W * h * 4); gl.readPixels(0, H - h, W, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  const diff = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3; s += d; if (d > 24) n++; } return [s / (a.length / 4), n / (a.length / 4) * 100]; };
  let d1 = 0, sauts = 0, d60 = 0; const N = 12;
  for (let k = 0; k < N; k++) { const a = img(k * 37), [x, y] = diff(a, img(k * 37 + 1)); d1 += x / N; sauts += y / N; d60 += diff(a, img(k * 37 + 60))[0] / N; }
  const m = img(5); return { d1, sauts, d60, bruit: diff(m, img(5))[0] }; }, v); }
const P = await ouvrir(path.join(process.cwd(), 'dist', 'index.html')), apres = await vues(P, 'apres');
// Plan moyen, pour la comparaison à la référence : mesuré ici, juste après les vues, comme sur la page de référence. Les arbres y
// sont petits et les passants et voitures de l'image pèsent autant qu'eux : mesurées à des moments différents de leur histoire,
// les deux pages donnaient 0,022 puis 0,025 contre 0,018 pour un même feuillage (0,0152 contre 0,0156 au même moment).
const SC_MOYEN = await scintiller(P, MOYEN);

// Couches de feuilles par pixel. Tout le reste de la scène n'écrit que la profondeur ; les cartes de feuilles sont additionnées
// (16/255 par couche : couleur saturée à 1, multipliée par la constante du mélange) sans écrire la profondeur. « tramées » : tous
// les fragments de carte qui passent le test de profondeur contre l'opaque (ce qu'une puce à rendu différé par tuiles doit
// exécuter, alpha rejeté ou non) ; « feuilles » : ceux que l'alpha garde.
const couches = v => P.evaluate(v => {
  const g = window.__game, sc = g.scene, hal = sc.getObjectByName('t80-cartes').material, mats = new Set();
  const rendre = v.length === 7 ? () => g.shot(...v) : () => g.render();
  if (v.length === 7) { g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.shot(...v); } else window.__vue(v);
  sc.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m !== hal) mats.add(m); });
  const avant = [...mats].map(m => m.colorWrite); for (const m of mats) m.colorWrite = false;
  const garde = { map: hal.map, alphaTest: hal.alphaTest };
  // CustomBlending (5) : source × couleur constante (211) + destination × 1 (201)
  Object.assign(hal, { blending: 5, blendSrc: 211, blendDst: 201, depthWrite: false, toneMapped: false, fog: false, alphaToCoverage: false });
  hal.color.setRGB(1e6, 1e6, 1e6); hal.blendColor.setRGB(16 / 255, 16 / 255, 16 / 255);
  const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), out = {};
  for (const [nom, map, alphaTest] of [['tramees', null, 0], ['feuilles', garde.map, 0.5]]) {
    hal.map = map; hal.alphaTest = alphaTest; hal.needsUpdate = true; rendre(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let s = 0, n = 0, max = 0; for (let i = 0; i < px.length; i += 4) { const c = px[i] / 16; s += c; if (c > 0.5) n++; if (c > max) max = c; }
    out[nom] = { ecran: s / (W * H), touches: n / (W * H), surTouches: s / Math.max(1, n), max };
  }
  Object.assign(hal, { blending: 1, depthWrite: true, toneMapped: true, fog: true, alphaToCoverage: true, map: garde.map, alphaTest: garde.alphaTest });
  hal.color.setRGB(1, 1, 1); hal.needsUpdate = true; [...mats].forEach((m, i) => { m.colorWrite = avant[i]; }); g.render();
  return out;
}, v);
const pc = v => (v * 100).toFixed(0) + ' %', c2 = v => v.toFixed(2), C = {};
for (const [lieu, v] of [['départ', VUES.start], ['jardin', VUES.garden], ['grille', GRILLE], ['plan moyen', MOYEN], ['canopée', CANOPEE]]) { C[lieu] = await couches(v);
  for (const [n, c] of Object.entries(C[lieu])) console.log(`  couches ${n} (${lieu}) : ${c2(c.ecran)} par pixel d'écran ; ${pc(c.touches)} de l'écran touché, ${c2(c.surTouches)} en moyenne là, ${c.max.toFixed(1)} au plus`); }
ok(C.jardin.tramees.ecran > 0.05 && C.jardin.feuilles.ecran > 0.02 && C.jardin.feuilles.ecran < C.jardin.tramees.ecran, 'la mesure des couches voit des cartes de feuilles au bord des jardins, et moins de feuilles que de fragments tramés');
// T88 : les franges du plan moyen sont à alpha testé. Au départ (arbres à plus de 80 m) elles ne doivent presque rien coûter au
// remplissage : moins du quart de ce que coûte le bord des jardins (mesuré : voir PROGRESS T88 ; avant T88 : 0, aucun alpha loin).
ok(C['départ'].tramees.ecran <= 0.25 * C.jardin.tramees.ecran, `au départ, où tous les arbres sont à plus de 80 m, les franges coûtent moins du quart du bord des jardins (${C['départ'].tramees.ecran.toFixed(3)} couche par pixel contre ${c2(C.jardin.tramees.ecran)})`);
ok(C['plan moyen'].feuilles.ecran > 0.002 && C['plan moyen'].tramees.ecran <= C.jardin.tramees.ecran, `en marchant vers les jardins, les franges de feuilles sont dessinées (${C['plan moyen'].feuilles.ecran.toFixed(3)} couche gardée par pixel) sans coûter plus que le bord des jardins (${c2(C['plan moyen'].tramees.ecran)} ≤ ${c2(C.jardin.tramees.ecran)})`);

// Changement de niveau, à l'aller vers les jardins puis au retour. Les arbres sont réaffectés quand le joueur s'est déplacé de
// 4 m : la même image (même place, même horloge du vent) est rendue juste avant et juste après une réaffectation. Ce que le changement de niveau
// modifie à l'écran (vert, 42 % hauts de l'image : les arbres) est comparé à ce qui bouge de toute façon entre deux rendus de
// la même pose pris au même intervalle (vent, passants) : seuil tiré de la scène, pas d'un nombre posé.
// Seuil : 2 fois le bruit. Mesuré : 1,8 à l’étape 2, 1,2 à l’étape 3 (0,52 pour 0,44) ; 4,6 sur la version d'avant T80 et 6,4 fondu désactivé.
// La mesure est répétable (horloge du vent figée, rendu logiciel) : le seuil est au-dessus de la plus haute des deux mesures.
const SEUIL = 2;
async function marche(p, nom) {
  await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 667; c.height = 297; const k = c.getContext('2d', { willReadFrequently: true });
    window.__img = x => { const g = window.__game; window.__pose([x, 62, 3.1], 30); g.clock(2e6); g.render(); g.render(); k.drawImage(document.querySelector('canvas'), 0, 0, 667, 297);
      return { d: k.getImageData(0, 0, 667, 125).data, n: g.scene.getObjectByName('t36-couronnes').count, nf: g.scene.getObjectByName('t88-franges')?.count ?? 0 }; };
    window.__ecart = (a, b) => { let s = 0; for (let i = 1; i < a.length; i += 4) s += Math.abs(a[i] - b[i]); return s / (a.length / 4); };
    // `sens` −1 : vers les jardins. Réaffectation en x ; image A à 3,5 m (encore l'ancien niveau) ; réaffectation à 4,6 m ;
    // retour à 3,5 m sans réaffectation : image B, même place que A, nouveau niveau ; puis T (autre pose) et B2 (la même que B).
    window.__bascule = (x, sens) => { window.__img(x); const A = window.__img(x + 3.5 * sens); window.__img(x + 4.6 * sens); const B = window.__img(x + 3.5 * sens); window.__img(x + 4.6 * sens); const B2 = window.__img(x + 3.5 * sens);
      return { change: B.n - A.n, frange: B.nf - A.nf, niveau: window.__ecart(A.d, B.d), bruit: window.__ecart(B.d, B2.d) }; }; });
  const R = []; let garde = false;
  for (const sens of [-1, 1]) for (let k = 0; k < 14; k++) { const x = (sens < 0 ? -32 : -95) + sens * 4.5 * k + (k % 2 ? sens * 9 : 0), r = await p.evaluate(([x, s]) => window.__bascule(x, s), [x, sens]); R.push(r);
    // garde la paire d'images d'un changement de niveau fourni, pour la regarder
    if (!garde && r.change >= 5) { garde = true; await p.evaluate(([x, s]) => { window.__img(x - 9 * s); window.__img(x); window.__img(x + 3.5 * s); }, [x, sens]); await p.screenshot({ path: path.join(dir, `${nom}-bascule-a.jpg`), type: 'jpeg', quality: 90 });
      await p.evaluate(([x, s]) => { window.__img(x + 4.6 * s); window.__img(x + 3.5 * s); }, [x, sens]); await p.screenshot({ path: path.join(dir, `${nom}-bascule-b.jpg`), type: 'jpeg', quality: 90 }); } }
  const B = R.filter(r => r.change !== 0 || r.frange !== 0), bruit = Math.max(...R.map(r => r.bruit));
  return { franges: R.filter(r => r.frange !== 0).length, aller: B.filter(r => r.change > 0).length, retour: B.filter(r => r.change < 0).length, pire: Math.max(0, ...B.map(r => r.niveau)), bruit, calme: Math.max(...R.filter(r => r.change === 0 && r.frange === 0).map(r => r.niveau)), suite: R.map(r => r.change).join(' ') };
}
const M = await marche(P, 'apres');
console.log(`  marche vers les jardins et retour : arbres gagnés ou perdus à chaque réaffectation mesurée : ${M.suite} ; écart d'image dû à un changement de niveau ${c2(M.pire)} au plus ; même pose sans changement de niveau : ${c2(M.calme)} au plus avant/après réaffectation, ${c2(M.bruit)} au plus entre deux rendus`);
ok(M.franges >= 2, `des arbres entrent dans la liste des franges ou en sortent pendant la marche (${M.franges} réaffectations mesurées)`);
ok(M.aller >= 2 && M.retour >= 2, `des arbres changent de niveau à l'aller et au retour (${M.aller} et ${M.retour} réaffectations mesurées)`);
ok(M.pire <= SEUIL * M.bruit, `un changement de niveau ne modifie pas l'image plus que ${SEUIL} fois ce qui bouge de toute façon dans la même pose (${c2(M.pire)} ≤ ${SEUIL} × ${c2(M.bruit)})`);

// Scintillement au vent, caméra fixe, moitié haute de l'image (arbres et ciel), aux deux vues où les arbres remplissent l'écran.
// d1 : écart moyen entre deux images voisines (1/60 s) ; d60 : entre deux images à une seconde ; sauts : part des pixels qui
// changent de plus de 24 niveaux d'une image à la suivante. Un feuillage qui scintille change presque autant en une image
// qu'en une seconde ; un feuillage figé ne change pas en une seconde.
const SC = { jardin: await scintiller(P, VUES.garden), grille: await scintiller(P, GRILLE), 'plan moyen': await scintiller(P, MOYEN) };
for (const [n, r] of Object.entries(SC)) {
  // « plan moyen » (T88) : les arbres y sont petits à l'écran, ces deux seuils absolus ne valent que pour les vues qu'ils remplissent ;
  // la vue n'est jugée que contre la référence (plus bas)
  console.log(`  scintillement, ${n} : ${r.d1.toFixed(3)} niveau d'une image à la suivante, ${r.d60.toFixed(2)} en une seconde, ${r.sauts.toFixed(4)} % de pixels sautent de plus de 24 niveaux ; deux rendus du même instant : ${r.bruit.toFixed(4)}`);
  // 0,046 : entre l'étape 2, qui scintillait (0,054 aux deux vues), et les mesures de l’étape 3 (0,040 au bord des jardins, 0,031 face à la grille) ; avant T80 : 0,033 et 0,037
  if (n !== 'plan moyen') ok(r.d1 <= 0.046 * r.d60, `${n} : le feuillage ne scintille pas (une image : ${(r.d1 / r.d60 * 100).toFixed(1)} % de ce qui change en une seconde, au plus 4,6 %)`);
  if (n !== 'plan moyen') ok(r.d60 > 0.5 && r.d60 > 1000 * r.bruit, `${n} : les arbres bougent au vent (${r.d60.toFixed(2)} niveau en une seconde)`);
}

let Q = null;
if (base) {
  Q = await ouvrir(base); const avant = await vues(Q, 'avant');
  // Scintillement contre la référence, mêmes vues : pas plus d'une image à l'autre (marge 25 %), et pas figé (au moins la moitié en une seconde)
  for (const [n, v] of [['plan moyen', MOYEN], ['jardin', VUES.garden], ['grille', GRILLE]]) { const r = await scintiller(Q, v), a = n === 'plan moyen' ? SC_MOYEN : SC[n];
    ok(a.d1 <= 1.25 * r.d1, `${n} : scintillement ${a.d1.toFixed(3)} ≤ 1,25 × ${r.d1.toFixed(3)} (référence) ; sauts ${a.sauts.toFixed(4)} % contre ${r.sauts.toFixed(4)} %`);
    ok(a.d60 >= 0.5 * r.d60, `${n} : mouvement en une seconde ${a.d60.toFixed(2)} ≥ la moitié de ${r.d60.toFixed(2)} (référence)`); }
  // Seuils tirés de la page de référence, vue par vue
  for (const n of Object.keys(VUES)) {
    // T88 : une frange compte 68 triangles par arbre des premier rang à moins de 96 m ; le reste ne grossit pas
    ok(apres[n].arbres - 68 * apres[n].franges <= avant[n].arbres - 68 * avant[n].franges, `${n} : triangles des arbres hors franges ${apres[n].arbres - 68 * apres[n].franges} ≤ ${avant[n].arbres - 68 * avant[n].franges} (référence) ; ${apres[n].franges} franges, ${apres[n].arbres} en tout`);
    // + 2 : les deux maillages que T80 ajoute aux arbres (cartes de feuilles proches, cœurs lointains), mesuré de 0 à 2 selon la vue
    ok(apres[n].appels <= avant[n].appels + 2, `${n} : draw calls ${apres[n].appels} ≤ ${avant[n].appels} + 2`);
  }
  for (const o of Object.keys(OMBRES)) { const a = avant.ombre[o], d = apres.ombre[o], f = c => c.map(v => v.toFixed(0)).join(', ');
    ok(d[2] - d[0] <= a[2] - a[0] + 3, `${o} à l'ombre : pas plus bleu que la référence (bleu − rouge ${(d[2] - d[0]).toFixed(1)} contre ${(a[2] - a[0]).toFixed(1)} ; couleur ${f(d)} contre ${f(a)})`); }
  const N = await marche(Q, 'avant');
  console.log(`  référence, même marche : écart dû à un changement de niveau ${c2(N.pire)} au plus, bruit ${c2(N.bruit)} : ${N.pire > SEUIL * N.bruit ? 'la référence échoue à ce contrôle' : 'la référence passe aussi'}`);
  // Planche avant / après, étiquettes lisibles sur un téléphone
  const img = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
  const S = await (await b.newContext({ viewport: { width: 1640, height: 800 }, deviceScaleFactor: 1 })).newPage();
  const rang = (cases) => `<div style="display:flex;gap:16px;padding:0 20px 8px">` + cases.map(([f, t]) => `<div><img src="${img(f)}" style="width:792px;display:block"><div style="padding:8px 0 18px">${t}</div></div>`).join('') + `</div>`;
  await S.setContent(`<body style="margin:0;background:#111418;font:bold 34px Arial;color:#fff"><div style="padding:18px 20px;color:#ffd35c;font-size:40px">T80: trees and sky, game camera, phone size (667 x 297 @2x)</div>`
    + Object.keys(VUES).map(n => rang([[`avant-${n}.jpg`, `BEFORE · ${TITRES[n]}`], [`apres-${n}.jpg`, `AFTER · ${TITRES[n]}`]])).join('')
    + `</body>`);
  await S.waitForTimeout(500); await S.screenshot({ path: path.join(dir, 'planche.jpg'), type: 'jpeg', quality: 86, fullPage: true });
  console.log('planche : ' + path.join(dir, 'planche.jpg'));
}
// Ciel photo : le fichier du paquet, posé comme en jeu (envoi par bandes puis fondu), au départ. Zones : ciel (haut de l'image),
// sol au soleil et dos du joueur (la lumière d'appoint ne doit pas bouger : seuls les deux niveaux nets de la carte d'environnement suivent la photo).
{ const fichier = path.join(process.cwd(), 'public', 'tex', 'v1-ciel.jpg.txt');
  const Z = { ciel: [0.05, 0.0, 0.5, 0.12], sol: [0.55, 0.7, 0.95, 0.95], joueur: [0.485, 0.56, 0.515, 0.66] };
  const lire = () => P.evaluate(Z => Object.fromEntries(Object.entries(Z).map(([n, z]) => [n, window.__zone(...z)])), Z);
  const ec = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const d0 = await P.evaluate(v => window.__vue(v), VUES.start), z0 = await lire();
  await P.evaluate(b => { window.__game.ciel.poser(b, false); }, fs.readFileSync(fichier, 'latin1'));
  await P.waitForFunction(() => window.__game.ciel.etat().etat === 'envoi', null, { timeout: 20000 });
  // envoi : une bande par image ; l'image ne change pas tant que le fondu n'a pas commencé. T244 : avant les 32 bandes de la voûte, les deux
  // ciels sont lus pour les reflets nets par morceaux de 2 000 directions (environ 1 ms chacun sur un Mac) : 377 images en tout, 43 avant.
  // C'est voulu : six secondes de plus à 60 images par seconde, avant un fondu de 24 s, plutôt que des images longues. Plancher : la lecture
  // d'un trait (43 images) échoue ; plafond : un peu au-dessus de la mesure.
  let bandes = 0, pireEnvoi = 0;
  while ((await P.evaluate(() => { const g = window.__game; g.ciel.tick(); return g.ciel.etat().etat; })) === 'envoi' && bandes < 600) { bandes++; if (bandes % 32 === 0) pireEnvoi = Math.max(pireEnvoi, ec((await lire()).ciel, z0.ciel)); }
  ok(bandes >= 200 && bandes <= 400, `ciel photo envoyé par morceaux (${bandes} images : 32 bandes de 16 lignes, la préparation et la lecture des reflets)`);
  ok(pireEnvoi === 0, `pendant l'envoi le ciel ne change pas (écart ${pireEnvoi.toFixed(2)})`);
  // fondu : 48 pas d'une demi-seconde ; le plus grand pas ne dépasse pas ce que la courbe du fondu permet (pente 1,5 / 24 s), marge 30 %
  let avant = z0, pire = 0; const suite = [];
  for (let i = 0; i < 52; i++) { await P.evaluate(() => window.__game.ciel.tick(0.5)); const z = await lire(); pire = Math.max(pire, ec(z.ciel, avant.ciel)); suite.push(ec(z.ciel, z0.ciel)); avant = z; }
  const total = ec(avant.ciel, z0.ciel), fin = await P.evaluate(() => { const g = window.__game, r = g.render(); return { etat: g.ciel.etat().etat, appels: r.calls, voile: g.scene.getObjectByName('ciel-photo').visible }; });
  ok(total > 3, `le ciel photo se voit au départ (écart de couleur du ciel ${total.toFixed(1)} niveaux)`);
  ok(pire <= total * 1.5 * 0.5 / 24 * 1.3 + 0.3, `fondu sans saut : au plus ${pire.toFixed(2)} niveau par demi-seconde pour ${total.toFixed(1)} en tout`);
  ok(fin.etat === 'photo' && !fin.voile && fin.appels === d0.appels, `fondu fini : voûte du fondu retirée, ${fin.appels} draw calls comme avant (${d0.appels})`);
  // bruit de la mesure : deux lectures de la même image
  const bruit = Math.max(ec((await lire()).sol, avant.sol), ec((await lire()).joueur, avant.joueur));
  ok(ec(avant.sol, z0.sol) <= bruit + 0.5 && ec(avant.joueur, z0.joueur) <= bruit + 0.5, `lumière inchangée sous le ciel photo : sol ${ec(avant.sol, z0.sol).toFixed(2)}, joueur ${ec(avant.joueur, z0.joueur).toFixed(2)} niveau d'écart (bruit ${bruit.toFixed(2)})`);
  await P.screenshot({ path: path.join(dir, 'photo-start.jpg'), type: 'jpeg', quality: 90 });
}
// T88 — nuit : au bord des jardins, les cimes (bande haute de l'image) sont sombres et froides, plus olive (rouge > vert avant T88 :
// 48,6 / 43,0 / 0,3 mesuré sur la page d'avant, pour 30,6 / 44,5 / 0,3 de jour) ; le bois n'est plus rougi par le festival.
const nuitArbres = p => p.evaluate(v => { const g = window.__game, z = () => window.__zone(0.05, 0.08, 0.6, 0.28), bois = () => { const c = g.scene.getObjectByName('t36-bois').material.color; return [c.r, c.g, c.b]; };
  window.__vue(v); const jour = z(), boisJ = bois(); g.basculerNuit(true); g.render(); const nuit = z(), boisN = bois(); g.basculerNuit(false); g.render(); return { jour, nuit, boisJ, boisN, retour: z() }; }, VUES.garden);
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], f1 = c => c.map(v => v.toFixed(1)).join(' / ');
const NA = await nuitArbres(P);
// B208 — toile opaque : aucun pixel du tampon à alpha < 1 au bord des jardins, de jour comme de nuit (les cartes de feuilles à
// alpha vers couverture y écrivaient un alpha partiel et le fond clair de la page transparaissait en liserés de points)
const trous = p => p.evaluate(v => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
  const part = () => { g.render(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 255) n++; return n / (W * H) * 100; };
  window.__vue(v); const jour = part(); g.basculerNuit(true); const nuit = part(); g.basculerNuit(false); g.render(); return { alpha: gl.getContextAttributes().alpha, jour, nuit, fond: getComputedStyle(gl.canvas).backgroundColor }; }, VUES.garden);
const TR = await trous(P);
ok(TR.alpha === false && TR.jour === 0 && TR.nuit === 0, `toile opaque : aucun pixel à demi transparent au bord des jardins (contexte alpha ${TR.alpha}, ${TR.jour.toFixed(3)} % de jour, ${TR.nuit.toFixed(3)} % de nuit)`);
ok(TR.fond === 'rgb(0, 0, 0)', `toile sur fond noir, pour un navigateur qui ne suivrait pas l'attribut du contexte (${TR.fond})`);
ok(NA.nuit[0] <= NA.nuit[1] && NA.nuit[2] >= NA.nuit[0], `nuit : les cimes ne sont plus olive mais froides (${f1(NA.nuit)} : rouge ≤ vert, bleu ≥ rouge ; de jour ${f1(NA.jour)})`);
ok(lum(NA.nuit) <= 0.4 * lum(NA.jour) && lum(NA.nuit) >= 0.08 * lum(NA.jour), `nuit : les cimes sont sombres sans être noires (luminance ${lum(NA.nuit).toFixed(1)}, entre 8 et 40 % de celle du jour, ${lum(NA.jour).toFixed(1)})`);
ok(NA.boisN[2] > NA.boisN[0] && NA.boisN[0] < 0.5 && NA.boisJ.every(v => v === 1), `nuit : le bois des arbres est teinté sombre et froid (${NA.boisN.map(v => v.toFixed(2)).join(', ')}), sans teinte de jour (${NA.boisJ.join(', ')})`);
ok(Math.max(...NA.retour.map((v, i) => Math.abs(v - NA.jour[i]))) <= 1.5, `retour au jour : les cimes reprennent leur couleur (${f1(NA.retour)} contre ${f1(NA.jour)})`);
// T88 — seuils sans battement : le joueur est posé pour qu'un arbre soit exactement au seuil du niveau proche (40 m) puis de la
// liste des franges (96 m : `FRANGE` + 6), et fait vingt allers et retours de 20 cm : aucune des trois listes ne change de taille
const BAT = await P.evaluate(() => { const g = window.__game, sc = g.scene, n = () => ['t36-couronnes', 't36-couronnes-loin', 't88-franges'].map(k => sc.getObjectByName(k).count).join(' ');
  const o = sc.getObjectByName('t88-franges'), a = o.instanceMatrix.array, out = [];
  window.__pose([-52, 44, 2.9], 4); const ax = a[12], ay = -a[14], l = Math.hypot(ax, ay);
  for (const d of [40, 96]) { const px = ax - ax / l * d, py = ay - ay / l * d, vus = new Set();
    window.__pose([px - ax / l * 9, py - ay / l * 9, 0], 2); window.__pose([px - ax / l * 0.2, py - ay / l * 0.2, 0], 2);
    for (let k = 0; k < 20; k++) { window.__pose([px + (k % 2 ? -1 : 1) * ax / l * 0.2, py + (k % 2 ? -1 : 1) * ay / l * 0.2, 0], 2); vus.add(n()); }
    out.push([d, [...vus]]); }
  return out; });
for (const [d, vus] of BAT) ok(vus.length === 1, `seuil de ${d} m : vingt pas de 20 cm de part et d'autre ne changent aucune liste d'arbres (${vus.join(' | ')})`);
if (base) { const TB = await trous(Q);
  if (TB.alpha) ok(TB.jour > 0.1 && TB.nuit > 0.1, `référence à toile transparente : ${TB.jour.toFixed(3)} % de pixels à demi transparents de jour, ${TB.nuit.toFixed(3)} % de nuit : le contrôle de la toile échoue bien sur la page d'avant`);
  const NB = await nuitArbres(Q);
  await Q.evaluate(v => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.shot(...v); g.shot(...v); }, CANOPEE);
  await Q.screenshot({ path: path.join(dir, 'avant-canopee.jpg'), type: 'jpeg', quality: 90 });
  await P.evaluate(v => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.shot(...v); g.shot(...v); }, CANOPEE); await P.screenshot({ path: path.join(dir, 'apres-canopee.jpg'), type: 'jpeg', quality: 90 });
  ok(NB.nuit[0] > NB.nuit[1], `référence, nuit : les cimes étaient olive (${f1(NB.nuit)}, rouge > vert) : le contrôle des cimes échoue bien sur la page d'avant`);
}
console.log(`  caméra à 10 m dans les couronnes de l'allée sud : ${pc(C['canopée'].feuilles.touches)} de l'écran couvert de cartes de feuilles, ${c2(C['canopée'].tramees.ecran)} couche tramée par pixel`);
ok(erreurs.length === 0, `aucune erreur de page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`);
await b.close();
console.log(rate ? `T80 : ${rate} ÉCHEC(S)` : 'T80 : tout passe');
process.exit(rate ? 1 : 0);
