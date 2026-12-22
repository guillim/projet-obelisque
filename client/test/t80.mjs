// T80 (preuve) : arbres feuillus et ciel. Trois vues de jeu au format du téléphone du propriétaire (667 × 297, dpr 2) : départ,
// bord des jardins, rue avec la ligne d'arbres au loin. Budgets des arbres (triangles, draw calls) contre une page de référence,
// couches de feuilles par pixel (le remplissage que SwiftShader ne chronomètre pas comme un iPhone), marge du changement de niveau.
// Usage : node test/t80.mjs [--base=<index.html absolu de référence>]      (captures et planche avant/après dans qa/t80/)
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
import path from 'node:path';

const base = process.argv.find(a => a.startsWith('--base='))?.slice(7);
const VUES = { start: [24.5, -45, 2.3], garden: [-90, 62, 2.9], street: [-34, 30, 2.4] };
const TITRES = { start: 'Start', garden: 'Garden edge', street: 'Street, tree line far away' };
const dir = path.join(process.cwd(), '..', 'qa', 't80'); fs.mkdirSync(dir, { recursive: true });
const b = await lancer(), erreurs = [];
let rate = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + m); if (!c) rate++; };

async function ouvrir(f) {
  const p = await (await b.newContext({ viewport: { width: 667, height: 297 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => erreurs.push(String(e)));
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(4000);
  await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
  await p.evaluate(() => { window.__t = 1e6;
    window.__vue = ([x, y, h]) => { const g = window.__game; g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); let r;
      for (let i = 0; i < 40; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); r = g.render();
      let arbres = 0; g.scene.traverse(o => { if (/^t(36|80)-/.test(o.name) && o.isInstancedMesh) arbres += o.count * (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      return { appels: r.calls, triangles: r.triangles, arbres }; }; });
  return p;
}
async function vues(p, nom) {
  const r = {};
  for (const [n, v] of Object.entries(VUES)) { r[n] = await p.evaluate(v => window.__vue(v), v); await p.screenshot({ path: path.join(dir, `${nom}-${n}.jpg`), type: 'jpeg', quality: 90 });
    console.log(`  ${nom} ${n} : ${r[n].appels} draw calls, ${r[n].triangles} triangles, dont arbres ${r[n].arbres}`); }
  return r;
}

const P = await ouvrir(path.join(process.cwd(), 'dist', 'index.html')), apres = await vues(P, 'apres');

// Couches de feuilles par pixel, vue du bord des jardins. Tout le reste de la scène n'écrit que la profondeur ; les halos sont
// additionnés (16/255 par couche : couleur saturée à 1, multipliée par la constante du mélange) sans écrire la profondeur. « tramées » : tous les fragments de halo qui passent le test de
// profondeur contre l'opaque (ce qu'une puce à rendu différé par tuiles doit exécuter, alpha rejeté ou non) ; « feuilles » : ceux
// que l'alpha garde.
const couches = await P.evaluate(v => {
  const g = window.__game, sc = g.scene, hal = sc.getObjectByName('t80-halos').material, mats = new Set();
  window.__vue(v);
  sc.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m !== hal) mats.add(m); });
  const avant = [...mats].map(m => m.colorWrite); for (const m of mats) m.colorWrite = false;
  const garde = { map: hal.map, alphaTest: hal.alphaTest };
  // CustomBlending (5) : source × couleur constante (211) + destination × 1 (201)
  Object.assign(hal, { blending: 5, blendSrc: 211, blendDst: 201, depthWrite: false, toneMapped: false, fog: false, alphaToCoverage: false });
  hal.color.setRGB(1e6, 1e6, 1e6); hal.blendColor.setRGB(16 / 255, 16 / 255, 16 / 255);
  const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), out = {};
  for (const [nom, map, alphaTest] of [['tramees', null, 0], ['feuilles', garde.map, 0.5]]) {
    hal.map = map; hal.alphaTest = alphaTest; hal.needsUpdate = true; g.render(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let s = 0, n = 0, max = 0; for (let i = 0; i < px.length; i += 4) { const c = px[i] / 16; s += c; if (c > 0.5) n++; if (c > max) max = c; }
    out[nom] = { ecran: s / (W * H), touches: n / (W * H), surTouches: s / Math.max(1, n), max };
  }
  Object.assign(hal, { blending: 1, depthWrite: true, toneMapped: true, fog: true, alphaToCoverage: true, map: garde.map, alphaTest: garde.alphaTest });
  hal.color.setRGB(1, 1, 1); hal.needsUpdate = true; [...mats].forEach((m, i) => { m.colorWrite = avant[i]; }); g.render();
  return out;
}, VUES.garden);
const pc = v => (v * 100).toFixed(0) + ' %', c2 = v => v.toFixed(2);
for (const [n, c] of Object.entries(couches)) console.log(`  couches ${n} (jardin) : ${c2(c.ecran)} par pixel d'écran ; ${pc(c.touches)} de l'écran touché, ${c2(c.surTouches)} en moyenne là, ${c.max.toFixed(1)} au plus`);
ok(couches.tramees.ecran > 0.05 && couches.feuilles.ecran > 0.02 && couches.feuilles.ecran < couches.tramees.ecran, 'la mesure des couches voit des halos, et moins de feuilles que de fragments tramés');

// Marge du changement de niveau : dix allers-retours de 0,2 m autour du seuil d'un arbre ne changent pas le nombre d'arbres détaillés.
const marge = await P.evaluate(() => { const g = window.__game, n = () => g.scene.getObjectByName('t80-halos').count, pose = x => { g.setWalker({ x, y: 62, h: 3, vx: 0, vy: 0 }, 3); g.step(1); g.render(); return n(); };
  const loin = pose(-40), pres = pose(-90); let seuil = null, prec = loin;
  for (let x = -40; x >= -90 && seuil === null; x -= 4.2) { const c = pose(x); if (c !== prec) seuil = x; prec = c; }
  const vus = new Set(); for (let i = 0; i < 10; i++) { vus.add(pose(seuil - 0.2)); vus.add(pose(seuil + 0.2)); }
  return { loin, pres, seuil, vus: [...vus] }; });
ok(marge.pres > marge.loin && marge.seuil !== null, `des arbres passent au niveau détaillé en approchant des jardins (${marge.loin} → ${marge.pres}, premier changement vers x = ${marge.seuil})`);
ok(marge.vus.length === 1, `± 0,2 m autour de ce point : le nombre d'arbres détaillés ne bouge pas (${marge.vus.join(', ')})`);

if (base) {
  const Q = await ouvrir(base), avant = await vues(Q, 'avant');
  // Seuils tirés de la page de référence, vue par vue
  for (const n of Object.keys(VUES)) {
    ok(apres[n].arbres <= avant[n].arbres, `${n} : triangles des arbres ${apres[n].arbres} ≤ ${avant[n].arbres} (référence)`);
    ok(apres[n].appels <= avant[n].appels + 4, `${n} : draw calls ${apres[n].appels} ≤ ${avant[n].appels} + 4`);
  }
  // Planche avant / après, étiquettes lisibles sur un téléphone
  const img = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
  const S = await (await b.newContext({ viewport: { width: 1640, height: 800 }, deviceScaleFactor: 1 })).newPage();
  await S.setContent(`<body style="margin:0;background:#111418;font:bold 34px Arial;color:#fff"><div style="padding:18px 20px;color:#ffd35c;font-size:40px">T80 proof: trees and sky, game camera, phone size (667 x 297 @2x)</div>`
    + Object.keys(VUES).map(n => `<div style="display:flex;gap:16px;padding:0 20px 8px">` + [['avant', 'BEFORE'], ['apres', 'AFTER']].map(([k, t]) =>
      `<div><img src="${img(`${k}-${n}.jpg`)}" style="width:792px;display:block"><div style="padding:8px 0 18px">${t} · ${TITRES[n]}</div></div>`).join('') + `</div>`).join('') + `</body>`);
  await S.waitForTimeout(500); await S.screenshot({ path: path.join(dir, 'planche.jpg'), type: 'jpeg', quality: 86, fullPage: true });
  console.log('planche : ' + path.join(dir, 'planche.jpg'));
}
ok(erreurs.length === 0, `aucune erreur de page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`);
await b.close();
console.log(rate ? `T80 : ${rate} ÉCHEC(S)` : 'T80 : tout passe');
process.exit(rate ? 1 : 0);
