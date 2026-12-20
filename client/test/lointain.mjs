// Le lointain (T40) : la ville au-delà de la place. Vues de jeu des cinq ouvertures, vues hautes, et contrôles :
// maillages et budget, ce que chaque ouverture donne à voir, perspective atmosphérique mesurée sur trois plans de toits,
// lumière cuite du bon côté du soleil de la scène, arc et tour visibles depuis la place.
// Usage : node test/lointain.mjs [suffixe] [chemin de index.html]  → ../qa/loin-*.jpg ; sort en erreur sur échec ou erreur de page.
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
p.setDefaultTimeout(240000);
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
await p.waitForTimeout(3000);
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden';
  const g = window.__game, V = g.camera.position.constructor, gl = g.renderer.getContext(); g.clock(4000);
  window.T = {
    loin: () => { const a = []; g.scene.traverse(o => { if (o.name && o.name.startsWith('lointain-')) a.push(o); }); return a; },
    montre: (v, nom) => { for (const o of window.T.loin()) if (!nom || o.name === nom) o.visible = v; },
    // point du monde (repère de simulation) → pixel du tampon de rendu
    ecran: (x, y, h) => { const q = new V(x, h, -y).project(g.camera); return [(q.x * 0.5 + 0.5) * gl.drawingBufferWidth, (q.y * 0.5 + 0.5) * gl.drawingBufferHeight]; },
    // moyenne sRGB d'un carré de n pixels de côté (à lire dans la tâche du rendu)
    moy: ([x, y], n) => { const px = new Uint8Array(4 * n * n); gl.readPixels(Math.round(x - n / 2), Math.round(y - n / 2), n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); const s = [0, 0, 0]; for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) s[k] += px[4 * i + k]; return s.map(v => Math.round(v / (n * n) * 10) / 10); },
  }; });
const c = ([x, y, h, tx, ty, th, fov]) => [x, h, -y, tx, th, -ty, fov];
// Vues de jeu des ouvertures : [x, y, cap]
const ouv = { ouest: [-78, -2, 3.1416], nord: [3, 128, 1.5708], sud: [2, -128, -1.5708], est: [78, 2, 0], rivoli: [60, 150, 0.25] };
const out = {};
for (const [n, v] of Object.entries(ouv)) {
  out[n] = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); return [r.calls, r.triangles]; }, v);
  await p.screenshot({ path: `../qa/loin-jeu-${n}${suf}.jpg`, type: 'jpeg', quality: 85 });
}
const hautes = { 'haut-sud': c([0, 100, 60, 0, -300, 0, 55]), 'haut-nord': c([0, -150, 60, 0, 300, 0, 55]), 'ballon-ouest': c([-40, 0, 11, -300, 0, 9, 60]), 'ballon-sud-ouest': c([0, 0, 11, -140, -155, 8, 60]), 'oblique': c([95, 150, 45, -20, 10, 0, 55]) };
for (const [n, v] of Object.entries(hautes)) {
  await p.evaluate(v => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.shot(...v); }, v);
  await p.screenshot({ path: `../qa/loin-${n}${suf}.jpg`, type: 'jpeg', quality: 85 });
}
let bad = 0, nb = 0; const check = (nom, ok, detail = '') => { nb++; console.log(`${ok ? 'ok ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); if (!ok) bad++; };

// 1. Maillages et budget : trois maillages (la ville, dont les indices sont écrits deux fois : voir lointain.ts ; les toits de la
// rue Royale ; le panorama), au plus 14 000 triangles construits ; coût mesuré sur la vue oblique en les masquant
const m = await p.evaluate(v => { const g = window.__game, T = window.T, noms = {}; for (const o of T.loin()) noms[o.name] = o.geometry.index.count / (o.name === 'lointain-ville' ? 6 : 3);
  g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  g.shot(...v); const a = { ...g.renderer.info.render }; T.montre(false); g.shot(...v); const s = { ...g.renderer.info.render }; T.montre(true);
  return { noms, dCalls: a.calls - s.calls, dTris: a.triangles - s.triangles }; }, hautes.oblique);
const tot = Object.values(m.noms).reduce((a, x) => a + x, 0);
check('trois maillages du lointain (ville, toits de la rue Royale, panorama)', ['ville', 'royale', 'panorama'].every(k => m.noms['lointain-' + k] > 100) && Object.keys(m.noms).length === 3, JSON.stringify(m.noms));
check('budget : au plus 14 000 triangles construits et 3 appels de dessin', tot > 5000 && tot <= 14000 && m.dCalls >= 1 && m.dCalls <= 3 && m.dTris <= tot, `${tot} triangles construits ; vue oblique +${m.dCalls} appels, +${m.dTris} triangles`);

// 1 bis. Tri par secteur : 192 vues de jeu (12 positions × 16 caps). Le lointain ne dessine que ce qui est devant la caméra
// (part mesurée en le masquant), et l'image est la même qu'avec la ville dessinée en entier (rien de visible n'est écarté).
const bal = await p.evaluate(() => { const g = window.__game, T = window.T, gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, sc = g.scene;
  const ville = T.loin().find(o => o.name === 'lointain-ville'), lit = () => { const px = new Uint8Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  const res = { n: 0, somme: 0, maxPart: 0, maxTotal: 0, base: 0, vue: '', maxCalls: 0, pixels: 0, vuePix: '', min: 1e9 };
  for (const x of [-90, -6, 78]) for (const y of [-150, -92, -34, 82]) for (let k = 0; k < 16; k++) { const h = k * Math.PI / 8;
    // (T39 : une image d'abord. Sans elle, l'image qui suit le saut du joueur n'est pas stable d'un rendu au suivant avec la foule
    //  d'ambiance et les voitures garées : 351 pixels d'écart mesurés, 0 avec ; l'élément exact n'a pas été isolé)
    g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); g.step(1); g.render(); const a = { ...g.render() }, pa = lit();
    const tri = sc.onBeforeRender; sc.onBeforeRender = () => {}; ville.geometry.setDrawRange(0, ville.geometry.index.count / 2);
    g.render(); const pb = lit(); sc.onBeforeRender = tri;
    let d = 0; for (let i = 0; i < pa.length; i += 4) if (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]) > 6) d++;
    T.montre(false); const s = { ...g.render() }; T.montre(true);
    const part = a.triangles - s.triangles; res.n++; res.somme += part; res.maxPart = Math.max(res.maxPart, part); res.min = Math.min(res.min, part); res.maxCalls = Math.max(res.maxCalls, a.calls - s.calls);
    if (a.triangles > res.maxTotal) { res.maxTotal = a.triangles; res.base = s.triangles; res.vue = `${x},${y},${k}`; }
    if (d > res.pixels) { res.pixels = d; res.vuePix = `${x},${y},${k}`; } }
  res.total = W * H; return res; });
check('tri par secteur : en moyenne au plus 7 500 triangles de lointain par vue de jeu, jamais plus de 12 200, 3 appels au plus',
  bal.somme / bal.n <= 7500 && bal.maxPart <= 12200 && bal.maxCalls <= 3 && bal.min >= 400,
  `${bal.n} vues ; moyenne ${Math.round(bal.somme / bal.n)}, de ${bal.min} à ${bal.maxPart} ; vue la plus lourde ${bal.vue} : ${bal.maxTotal} triangles dont ${bal.maxTotal - bal.base} de lointain`);
check('tri par secteur : même image que la ville dessinée en entier (au plus 0,02 % de pixels différents)', bal.pixels <= bal.total * 0.0002, `au pire ${bal.pixels} pixels sur ${bal.total} (vue ${bal.vuePix})`);

// 2. Chaque ouverture donne sur la ville : part des pixels de la bande d'horizon (40 % centraux en largeur, de 50 à 80 % de la
// hauteur) que le lointain dessine, mesurée en le masquant. Seuils : la moitié environ de la valeur mesurée le 19 déc.
const seuil = { ouest: 0.06, nord: 0.009, sud: 0.16, est: 0.12, rivoli: 0.06 };   // mesuré : 12,2 ; 1,9 ; 32,8 ; 23,6 ; 12,6 %
for (const [n, v] of Object.entries(ouv)) {
  const part = await p.evaluate(([x, y, yaw]) => { const g = window.__game, T = window.T, gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1);
    const x0 = Math.round(W * 0.3), ww = Math.round(W * 0.4), y0 = Math.round(H * 0.5), hh = Math.round(H * 0.3);
    const lit = () => { g.render(); const px = new Uint8Array(4 * ww * hh); gl.readPixels(x0, y0, ww, hh, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const a = lit(); T.montre(false); const s = lit(); T.montre(true);
    let k = 0; for (let i = 0; i < ww * hh; i++) if (Math.abs(a[4 * i] - s[4 * i]) + Math.abs(a[4 * i + 1] - s[4 * i + 1]) + Math.abs(a[4 * i + 2] - s[4 * i + 2]) > 30) k++;
    return k / (ww * hh); }, v);
  check(`ouverture ${n} : le lointain occupe au moins ${(seuil[n] * 100).toFixed(1)} % de la bande d'horizon`, part >= seuil[n], (part * 100).toFixed(2) + ' %');
}

// 3. Perspective atmosphérique : trois rangs de toits de zinc de la rive gauche (x = 150), vus de 300 m de haut, à 478, 554 et
// 634 m de la caméra ; même matériau, même orientation : de plus en plus proches de la couleur de la brume, plus clairs et plus bleus.
const HAZE = [178, 208, 240], far = 337.94 + 14;
const toits = await p.evaluate(([v, ys]) => { const g = window.__game, T = window.T; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  g.shot(...v); const a = ys.map(y => T.moy(T.ecran(150, y, 27), 13)); T.montre(false); g.shot(...v); const s = ys.map(y => T.moy(T.ecran(150, y, 27), 13)); T.montre(true); return { a, s }; },
  [c([150, -100, 300, 150, -600, 0, 50]), [-far - 127, -far - 216, -far - 306]]);
const ecart = c => Math.hypot(c[0] - HAZE[0], c[1] - HAZE[1], c[2] - HAZE[2]), lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], [t1, t2, t3] = toits.a;
check('les trois points mesurés sont bien des toits du lointain (ils changent quand on le masque)', toits.a.every((c, i) => Math.hypot(c[0] - toits.s[i][0], c[1] - toits.s[i][1], c[2] - toits.s[i][2]) > 12), JSON.stringify(toits));
check('perspective atmosphérique : chaque rang plus proche de la brume que le précédent (au moins 6 de moins), plus clair et plus bleu',
  ecart(t1) - ecart(t2) >= 6 && ecart(t2) - ecart(t3) >= 6 && lum(t3) > lum(t2) && lum(t2) > lum(t1) && t3[2] - t3[0] > t1[2] - t1[0], `écarts à la brume ${[t1, t2, t3].map(c => ecart(c).toFixed(1))} ; rgb ${JSON.stringify([t1, t2, t3])}`);

// 4. Lumière cuite cohérente avec le soleil de la scène : sur l'îlot x 545–760, y 176–254 vu du dessus, le versant de mansarde
// tourné vers le soleil est nettement plus clair et plus chaud que le versant opposé.
const sol = await p.evaluate(() => { const g = window.__game, T = window.T; let s = null; g.scene.traverse(o => { if (o.isDirectionalLight) s = o; });
  const d = s.position.clone().sub(s.target.position).normalize(); g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  const versant = x => { g.shot(x, 150, -214, x, 0, -215, 15); return T.moy(T.ecran(x, 215, 24), 15); };   // d'aplomb, 20 pixels par mètre
  return { versSoleilX: d.x, ouest: versant(546.1), est: versant(758.9) }; });
const [cote, ombre] = sol.versSoleilX < 0 ? [sol.ouest, sol.est] : [sol.est, sol.ouest];
check('versant au soleil au moins 1,5 fois plus clair que le versant à l\'ombre, et plus chaud', lum(cote) > 1.5 * lum(ombre) && cote[0] - cote[2] > ombre[0] - ombre[2] + 10, JSON.stringify(sol));

// 5. Monuments lointains à leur place : l'arc dans l'axe de l'avenue vu de la place (caméra de jeu), le sommet de la tour au
// sud-ouest vu de l'île ; chacun disparaît quand on masque le panorama (rien d'opaque ne le cache).
const mon = await p.evaluate(v => { const g = window.__game, T = window.T, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  g.setWalker({ x: -78, y: -2, h: Math.PI, vx: 0, vy: 0 }, Math.PI); g.step(1);
  g.render(); const a1 = T.moy(T.ecran(-906, -6.5, 20), 3); T.montre(false, 'lointain-panorama'); g.render(); const a0 = T.moy(T.ecran(-906, -6.5, 20), 3); T.montre(true);
  g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  g.shot(...v); const t1 = T.moy(T.ecran(-605, -667, 104), 3); T.montre(false, 'lointain-panorama'); g.shot(...v); const t0 = T.moy(T.ecran(-605, -667, 104), 3); T.montre(true);
  return { arc: d(a1, a0), tour: d(t1, t0), a1, t1 }; }, c([0, -20, 1.7, -605, -667, 60, 50]));
check('arc au bout de l\'avenue (vue de jeu) et tour au sud-ouest (vue de l\'île) visibles', mon.arc > 20 && mon.tour > 20, JSON.stringify(mon));

// 6. Palais de la rive gauche détaché : sa façade regarde le nord (à l'ombre) et reçoit une lumière d'appoint. Mur nord de son
// aile (x = 46) contre le mur nord, de même pierre et sans appoint, d'un pylône du pont voisin (x = −398), vus du même point
// au-dessus du fleuve, à 274 et 262 m.
const pal = await p.evaluate(() => { const g = window.__game, T = window.T; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  const mur = (x, y, h) => { g.shot(-176, 40, 200, x, h, -y, 6); const a = T.moy(T.ecran(x, y, h), 9); T.montre(false, 'lointain-ville'); g.shot(-176, 40, 200, x, h, -y, 6); const s = T.moy(T.ecran(x, y, h), 9); T.montre(true); return [a, s]; };
  return { aile: mur(46, -359.94, 8), pylone: mur(-398, -338.74, 9) }; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
check('palais de la rive gauche : mur nord au moins 1,25 fois plus clair que celui d\'un pylône de même pierre, sans l\'éclairer plus qu\'une face au soleil',
  dist(...pal.aile) > 12 && dist(...pal.pylone) > 12 && lum(pal.aile[0]) >= 1.25 * lum(pal.pylone[0]) && lum(pal.aile[0]) < 235, JSON.stringify([pal.aile[0], pal.pylone[0]]));

console.log(JSON.stringify(out), errs.length ? errs : 'sans erreur', bad ? `${bad} contrôle(s) en échec sur ${nb}` : `${nb} contrôles ok`);
await b.close();
if (errs.length || bad) process.exit(1);
