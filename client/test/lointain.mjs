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

// 1. Maillages et budget : six maillages, au plus 26 000 triangles ; coût mesuré sur la vue oblique en les masquant
const m = await p.evaluate(v => { const g = window.__game, T = window.T, noms = {}; for (const o of T.loin()) noms[o.name] = o.geometry.index.count / 3;
  g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  g.shot(...v); const a = { ...g.renderer.info.render }; T.montre(false); g.shot(...v); const s = { ...g.renderer.info.render }; T.montre(true);
  return { noms, dCalls: a.calls - s.calls, dTris: a.triangles - s.triangles }; }, hautes.oblique);
const tot = Object.values(m.noms).reduce((a, x) => a + x, 0);
check('six maillages du lointain (nord, est, sud, ouest, toits de la rue Royale, panorama)', ['nord', 'est', 'sud', 'ouest', 'royale', 'panorama'].every(k => m.noms['lointain-' + k] > 100) && Object.keys(m.noms).length === 6, JSON.stringify(m.noms));
check('budget : au plus 26 000 triangles et 6 appels de dessin', tot > 5000 && tot <= 26000 && m.dCalls >= 1 && m.dCalls <= 6 && m.dTris <= 26000, `${tot} triangles construits ; vue oblique +${m.dCalls} appels, +${m.dTris} triangles`);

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

console.log(JSON.stringify(out), errs.length ? errs : 'sans erreur', bad ? `${bad} contrôle(s) en échec sur ${nb}` : `${nb} contrôles ok`);
await b.close();
if (errs.length || bad) process.exit(1);
