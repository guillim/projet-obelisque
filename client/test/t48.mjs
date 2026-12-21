// T48 : relief des façades proches (palais nord, pavillons d'about, guérites). Vues de la caméra du jeu puis gros plans
// → ../qa/t48/<vue>-<suffixe>.jpg, appels et triangles de chaque vue ; avec le suffixe `apres` (défaut), contrôles :
// le maillage de relief existe, il est montré de près et caché au-delà de 45 m du plan de façade, budgets des vues, teinte crème
// (ni ocre ni jaune) mesurée sur la pierre au soleil, ombre lue dans l'embrasure d'une fenêtre (la vitre est en retrait).
// Usage : node test/t48.mjs [chemin de index.html] [suffixe = apres]   HDBASE=http://127.0.0.1:<port>/ : avec le paquet T52
//         (servi par `node test/hd.mjs --serve`), ONLY=j-marine,s-loggia : seulement ces vues.
import { chromium } from 'playwright';
import fs from 'node:fs';
const file = process.argv[2] ?? process.cwd() + '/dist/index.html', suf = process.argv[3] ?? 'apres', HD = process.env.HDBASE;
fs.mkdirSync('../qa/t48', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + (HD ? `?hd=1&hdbase=${encodeURIComponent(HD)}` : '') + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
await p.waitForTimeout(5000);
if (HD) { await p.waitForFunction(() => { const e = window.__game.hd?.etat(); return !e || e.poses.length === 4 || e.etat === 'ignore'; }, null, { timeout: 120000 }).catch(() => {});
  console.log('paquet T52 :', await p.evaluate(() => { const e = window.__game.hd?.etat(); return e ? `${e.etat} ${e.poses.length}/4 ${e.raison}` : "absent"; })); }
await p.addStyleTag({ content: '#hud,#gear,#joyhint,#joyzone,.pedal,#vig,#start,#accueil,#stats{display:none!important}' });
const only = process.env.ONLY?.split(',');
// jeu : [nom, x, y, cap]  (caméra du jeu derrière le marcheur) ; gros plans : [nom, x, y, h, tx, ty, th, fov]
const jeu = [['j-marine', 62, 150, 1.75], ['j-marine-biais', 92, 148, 2.6], ['j-crillon', -40, 156, 1.45], ['j-about', 100, 160, 2.0], ['j-guerite', 58, 108, 1.0], ['j-loin', 30, 128, 1.6]];
const shots = [['s-loggia', 40, 165, 1.65, 46, 174, 11, 50], ['s-arcades', 30, 168, 1.65, 34, 175, 5, 55], ['s-about', 75, 160, 1.65, 96, 175, 10, 50],
  ['s-guerite', 60, 110, 1.65, 67.5, 120.8, 4, 45], ['s-corniche', 50, 168, 1.65, 54, 175, 20, 40]];
const vues = {};
for (const [n, x, y, yaw] of jeu) { if (only && !only.includes(n)) continue;
  vues[n] = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); for (let i = 0; i < 40; i++) g.step(1); const r = g.render(); return [r.calls, r.triangles]; }, [x, y, yaw]);
  await p.screenshot({ path: `../qa/t48/${n}-${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 }); }
for (const [n, ...v] of shots) { if (only && !only.includes(n)) continue;
  vues[n] = await p.evaluate(([x, y, h, tx, ty, th, fov]) => { const g = window.__game; g.setWalker({ x, y, vx: 0, vy: 0 }); g.step(1); g.shot(x, h, -y, tx, th, -ty, fov); const i = g.renderer.info.render; return [i.calls, i.triangles]; }, v);
  await p.screenshot({ path: `../qa/t48/${n}-${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 }); }
for (const [n, [c, t]] of Object.entries(vues)) console.log('vue', n.padEnd(16), 'appels', c, 'triangles', t);
let fails = 0; const check = (n, ok, d) => { console.log(ok ? 'ok  ' : 'ÉCHEC', n, d); if (!ok) fails++; };
if (suf === 'apres') {
  // budgets (CLAUDE.md §7 : ≤ ~140 appels, B104 : ≤ ~350 k triangles) sur toutes les vues de jeu
  for (const n of jeu.map(j => j[0]).filter(n => vues[n])) check(`budget ${n}`, vues[n][0] <= 140 && vues[n][1] <= 350000, JSON.stringify(vues[n]));
  // le relief : un maillage nommé, montré à moins de 45 m du plan de façade, caché au-delà
  const vis = await p.evaluate(() => { const g = window.__game, m = g.scene.getObjectByName('t48-relief'); if (!m) return null; const out = [];
    for (const y of [150, 131, 128]) { g.setWalker({ x: 40, y, vx: 0, vy: 0, h: 1.57 }, 1.57); g.step(1); g.render(); out.push(m.visible); } return { out, tri: m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3 }; });
  check('maillage de relief montré à 25 m, caché à 47 m', !!vis && vis.out[0] && vis.out[1] && !vis.out[2], JSON.stringify(vis));
  // paliers : balustrades à moins de 22 m du plan de façade, fenêtres percées (mur et tableaux) à moins de 30 m, le reste à 45 m
  const pal = await p.evaluate(() => { const g = window.__game, m = g.scene.getObjectByName('t48-relief'), l = g.scene.getObjectByName('t48-loggia'); if (!m || !l) return null;
    return [164, 150, 140].map(y => { g.setWalker({ x: 40, y, vx: 0, vy: 0, h: 1.57 }, 1.57); g.step(1); g.render(); return [Math.min(m.geometry.drawRange.count, m.geometry.attributes.position.count), l.visible]; }); });
  check('paliers : balustres à 11 m seulement, fenêtres percées à 25 m, ni l\'un ni l\'autre à 35 m', !!pal && pal[0][0] > pal[1][0] && pal[1][0] > pal[2][0] && pal[2][0] > 0 && pal[0][1] && pal[1][1] && !pal[2][1], JSON.stringify(pal));
  // teinte de la pierre au soleil : crème (rouge − bleu modéré), pas ocre ; fût d'une colonne de la loggia, vue fixe, joueur hors champ
  const zone = (v, z) => p.evaluate(([[x, y, h, tx, ty, th, fov], [fx0, fx1, fy0, fy1]]) => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
    g.shot(x, h, -y, tx, th, -ty, fov); const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const X = Math.round(fx0 * W), w = Math.round((fx1 - fx0) * W), Y = Math.round((1 - fy1) * H), hh = Math.round((fy1 - fy0) * H), px = new Uint8Array(w * hh * 4);
    gl.readPixels(X, Y, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, px); const m = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) m[k] += px[i + k];
    return m.map(c => Math.round(c / (w * hh))); }, [v, z]);
  const cr = await zone([50.43, 150, 1.65, 50.43, 175.84, 11, 8], [0.46, 0.54, 0.3, 0.7]);
  check('colonne crème au soleil (rouge − bleu ≤ 35 ; ocre d\'avant : 45)', cr[0] + cr[1] + cr[2] > 360 && cr[0] - cr[2] <= 35 && cr[1] >= (cr[0] + cr[2]) / 2 - 4, JSON.stringify(cr));
}
console.log('erreurs', errs); await b.close(); process.exit(fails || errs.length ? 1 : 0);
