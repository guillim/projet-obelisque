// Usure et saison (T16 D-5, été depuis T36) : guérites propres / noircies, balustrades (coulures, section manquante), arbres en
// feuilles, sol sec, herbes folles, ombres cuites, tags, drapeaux, grue, ciel bleu à cumulus ; vues larges ; budget par vue de jeu.
// Contrôles (T36–T37) : couronnes d'arbres et leur bascule de niveau à 36 m, plus de ramilles ni de feuilles mortes, ombre cuite
// de l'obélisque lisible, ciel bleu au-dessus des nuages, soleil à 30°, rendu des tons ; revue : taches d'ombre allongées des
// personnes et des voitures sans ombre dynamique (et quand le garde-fou la coupe), lampes éteintes en plein jour.
// Usage : node test/saison.mjs [suffixe] [chemin de index.html]  → ../qa/sai-*.jpg ; sort en erreur sur erreur de page.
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
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.clock(4000); });
// [nom, x, y, hauteur œil, cible x, cible y, cible hauteur, fov] en coordonnées de simulation
const vues = [
  ['guerite-lille', 50, 100, 1.65, 67.51, 120.8, 4.5, 55],        // restaurée
  ['guerite-rouen', -50, 100, 1.65, -67.12, 120.6, 4.5, 55],      // noircie
  ['guerites-sud', 0, -95, 1.65, 0, -125, 4, 100],                // Bordeaux et Marseille, toutes deux noircies, depuis la chaussée
  ['guerites-est', 60, 60, 1.65, 80, 110, 4, 75],                 // Strasbourg et Lille (propres)
  ['balustrade-trou', -76, -54, 1.65, -85, -64.2, 0.7, 55],
  ['balustrade-pres', -80.5, 40, 1.65, -84.9, 47, 0.8, 50],
  ['arbres-tuileries', 96, 24, 1.65, 130, 40, 7, 60],
  ['arbres-ouest', -96, -34, 1.65, -135, -50, 7, 60],
  ['sol-sec', 4, -31, 1.65, -6, -46, 0, 60],                      // là où décembre avait ses flaques
  ['ombres-arbres', -100, -40, 1.65, -98, -90, 0, 60],            // trottoir ouest : ombres cuites des couronnes, trouées de soleil
  ['herbes-dessus', -83, 35, 6, -84.9, 38, 0, 60],                // touffes d'herbe et poussière des deux côtés d'une balustrade
  ['herbes', -82, 25, 1.65, -84.5, 31, 0, 55],
  ['drapeaux', 30, 140, 1.65, 58, 186, 26, 45],
  ['horizon-est', 40, 40, 1.65, 250, 120, 30, 55],
  ['tag-tuileries', 95, -60, 1.65, 106.8, -70, 1.2, 50],
];
for (const [n, x, y, h, tx, ty, th, fov] of vues) {
  await p.evaluate(([x, y, h, tx, ty, th, fov]) => window.__game.shot(x, h, -y, tx, th, -ty, fov), [x, y, h, tx, ty, th, fov]);
  await p.screenshot({ path: `../qa/sai-${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
}
for (const [n, a] of [['large-nord', [0, 40, 30, 0, 6, -140, 60]], ['large-ile', [-60, 45, -110, 0, 0, -10, 50]], ['large-sud', [40, 14, 40, 0, 6, -40, 55]]]) {
  await p.evaluate(a => window.__game.shot(...a), a);
  await p.screenshot({ path: `../qa/sai-${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
}
// Budget : draw calls et triangles depuis les vues de jeu habituelles
const out = {};
const views = { 'oeil-ile': [-6, -34, 1.2], 'oeil-est': [62, -5, 0.06], 'oeil-ouest': [-66, -4, 3.08], 'depart': [24.5, -45, 2.3], 'nord': [5, 86, 1.5], 'fontaine': [8, -52, 2.2] };
for (const [n, [x, y, yaw]] of Object.entries(views)) out[n] = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); return [r.calls, r.triangles]; }, [x, y, yaw]);
// --- Contrôles de l'été (T36–T37) ---
let bad = 0; const check = (nom, ok, detail = '') => { console.log(`${ok ? 'ok ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); if (!ok) bad++; };
// pixel du centre de l'image qui vient d'être rendue (lu dans la même tâche que le rendu), en sRGB 0–255
const centre = () => { const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; };
const arbres = pos => p.evaluate(([x, y]) => { const g = window.__game; g.setWalker({ x, y, vx: 0, vy: 0 }); g.step(1); g.render();
  const n = k => g.scene.getObjectByName(k)?.count ?? -1; return { pres: n('t36-couronnes'), loin: n('t36-couronnes-loin'), bois: n('t36-bois'), vieux: ['d5-ramilles', 'd5-feuilles', 'd5-bois', 'd5-boisloin'].filter(k => g.scene.getObjectByName(k)) }; }, pos);
const aC = await arbres([0, 0]), aO = await arbres([-100, -40]);
check('380 arbres en feuilles, aucun reste de décembre', aC.pres + aC.loin === 380 && aC.bois === 380 && aC.vieux.length === 0, JSON.stringify(aC));
check('couronnes détaillées seulement à moins de 36 m : aucune depuis l\'obélisque, plusieurs depuis le trottoir ouest', aC.pres === 0 && aO.pres >= 5 && aO.pres + aO.loin === 380, `obélisque ${aC.pres}, ouest ${aO.pres}`);
// Ombre cuite de l'aiguille de l'obélisque : à 20 m de haut, l'ombre tombe à 20 × 1,7 m dans l'axe (0,92 ; 0,39) ; témoin à 5 m de côté
const sol = (x, y) => p.evaluate(([x, y, f]) => { window.__game.shot(x, 9, -y, x, 0, -y - 0.3, 30); return new Function('return (' + f + ')()')(); }, [x, y, centre.toString()]);
const L = 20 * 1.7, o = await sol(0.92 * L, 0.39 * L), t = await sol(0.92 * L - 0.39 * 5, 0.39 * L + 0.92 * 5), lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
check('ombre cuite de l\'obélisque nette sur le sol (au plus 70 % de la luminance du sol éclairé voisin, et moins chaude que lui)', lum(o) < 0.7 * lum(t) && o[2] - o[0] > t[2] - t[0], `ombre ${o} témoin ${t}`);
// Ciel : au nord, à 60° de hauteur (au-dessus des cumulus), bleu franc ; soleil à 30° ; rendu des tons neutre
const ciel = await p.evaluate(f => { window.__game.shot(40, 2, -40, 40, 2 + 100 * Math.tan(Math.PI / 3), -140, 20); return new Function('return (' + f + ')()')(); }, centre.toString());
check('ciel bleu saturé au-dessus des nuages', ciel[2] > ciel[0] + 70 && ciel[2] > 150, `rgb ${ciel}`);
const lum2 = await p.evaluate(() => { const g = window.__game; let s = null; g.scene.traverse(o => { if (o.isDirectionalLight) s = o; });
  const d = s.position.clone().sub(s.target.position).normalize(); return { elev: Math.asin(d.y) * 180 / Math.PI, tm: g.renderer.toneMapping, expo: g.renderer.toneMappingExposure }; });
check('soleil entre 28 et 33° au-dessus de l\'horizon', lum2.elev > 28 && lum2.elev < 33, lum2.elev.toFixed(1) + '°');
check('rendu des tons neutre (7), exposition entre 0,9 et 1,25', lum2.tm === 7 && lum2.expo >= 0.9 && lum2.expo <= 1.25, JSON.stringify(lum2));
// Taches d'ombre (revue de T36) : qui ne porte pas d'ombre dynamique allonge sa tache à l'opposé du soleil (0,92 ; 0,39).
// Colonne 0 de la matrice d'instance = grand axe de la tache (repère de rendu : x, y, -y de la simulation).
const taches = (nom, off) => p.evaluate(([nom, off]) => { const g = window.__game, c = g.cars[0]; g.world.setShadows(!off); g.setWalker({ x: c.x + 5, y: c.y - 4, h: 0, vx: 0, vy: 0 }, 0); g.step(1); g.render();
  const m = g.scene.getObjectByName(nom), a = m.instanceMatrix.array, out = [];
  for (let k = 0; k < m.count; k++) { const o = k * 16, lx = Math.hypot(a[o], a[o + 1], a[o + 2]), lz = Math.hypot(a[o + 8], a[o + 9], a[o + 10]); out.push([lx, lz, a[o] / lx, -a[o + 2] / lx]); }
  g.world.setShadows(true); return out; }, [nom, off]);
const pOn = await taches('ombres-personnes', false), pOff = await taches('ombres-personnes', true), longue = t => t[0] > 2.5, versOmbre = t => Math.abs(t[2] - 0.92) < 0.02 && Math.abs(t[3] - 0.39) < 0.02;
check('personnes : une seule tache de contact par personne à ombre dynamique, les autres allongées à l\'opposé du soleil', pOn.filter(t => !longue(t)).length >= 1 && pOn.filter(t => !longue(t)).length <= 6 && pOn.filter(longue).length >= 10 && pOn.filter(longue).every(versOmbre),
  `${pOn.length} taches, ${pOn.filter(longue).length} allongées`);
check('personnes : ombre dynamique coupée (garde-fou), toutes les taches debout sont allongées', pOff.length === pOn.length && pOff.filter(t => t[0] < 0.8).length === 0, `${pOff.filter(longue).length} allongées sur ${pOff.length}`);
const aire = l => l.reduce((s, t) => s + t[0] * t[1], 0), vOn = await taches('ombres-voitures', false), vOff = await taches('ombres-voitures', true);
check('voitures : la voiture proche allonge sa tache quand l\'ombre dynamique est coupée (au moins 2 m² de plus)', vOn.length >= 1 && vOff.length === vOn.length && aire(vOff) > aire(vOn) + 2, `aires ${aire(vOn).toFixed(1)} → ${aire(vOff).toFixed(1)} m², ${vOn.length} voitures`);
// Plein jour : plus de lueur de lampe (seuls les projecteurs de la scène du concert en gardent une)
const lueurs = await p.evaluate(() => { const g = window.__game; let n = 0, pts = 0; g.scene.traverse(o => { if (o.isPoints && o.material.size === 3) { n++; pts += o.geometry.attributes.position.count; } }); return [n, pts]; });
check('lueurs : un seul nuage de points, moins de 20 lueurs (projecteurs de la scène), aucune sur les candélabres', lueurs[0] === 1 && lueurs[1] > 0 && lueurs[1] < 20, `${lueurs[1]} lueurs`);
console.log(JSON.stringify(out), errs.length ? errs : 'sans erreur', bad ? `${bad} contrôle(s) en échec` : '10 contrôles ok');
await b.close();
if (errs.length || bad) process.exit(1);
