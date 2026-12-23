// Ressemblance avec les photos du propriétaire (T42) : vues des deux points de vue des photos (sud-est de la fontaine nord vers le
// nord-ouest ; chaussée devant l'Hôtel de la Marine), caméra du jeu puis gros plans → ../qa/t42/<vue>-<suffixe>.jpg, et trois mesures
// de couleur lues dans l'image : dallage et pavés au soleil d'un gris de granit (ni beige ni mauve), dessous de vasque en bronze vert.
// Usage : node test/ressemblance.mjs [chemin de index.html] [suffixe = apres]   (ONLY=j-marine,s-sol : seulement ces vues)
import { lancer } from './navigateur.mjs';
const file = process.argv[2] ?? process.cwd() + '/dist/index.html', suf = process.argv[3] ?? 'apres';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
await p.waitForTimeout(5000);
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig,#start,#accueil{display:none!important}' });
const only = process.env.ONLY?.split(',');
// jeu : [nom, x, y, yaw]  (caméra du jeu derrière le marcheur) ; shot : [nom, x, y, h, tx, ty, th, fov]
const jeu = [['j-fontaine', 9, 52, 2.3], ['j-fontaine2', 5, 56.5, 2.2], ['j-marine', 92, 148, 2.6], ['j-marine2', 62, 150, 1.75], ['j-ilots', -30, 30, 2.0]];
const shots = [['s-fontaine', 10, 52, 1.65, 0, 64, 2.6, 50], ['s-vasque', 4, 58.5, 1.7, 0, 64, 3.2, 45], ['s-bord', 6.5, 55, 1.6, 4, 58, 0.8, 55],
  ['s-marine', 75, 135, 1.65, 50, 176, 10, 55], ['s-sol', 3, 45, 1.65, 3, 52, 0, 60], ['s-chaussee', -60, 120, 1.65, -60, 128, 0, 60]];
for (const [n, x, y, yaw] of jeu) { if (only && !only.includes(n)) continue;
  await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); for (let i = 0; i < 40; i++) g.step(1); g.render(); }, [x, y, yaw]);
  await p.screenshot({ path: `../qa/t42/${n}-${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 }); }
for (const [n, ...v] of shots) { if (only && !only.includes(n)) continue;
  await p.evaluate(([x, y, h, tx, ty, th, fov]) => { const g = window.__game; g.setWalker({ x, y, vx: 0, vy: 0 }); g.step(1); g.shot(x, h, -y, tx, th, -ty, fov); }, v);
  await p.screenshot({ path: `../qa/t42/${n}-${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 }); }
// Mesures : vue fixe (joueur hors champ) puis moyenne RVB d'une zone (fractions de largeur et de hauteur, origine en haut à gauche),
// lue dans la même tâche que le rendu (le tampon est effacé ensuite)
const zone = (v, z) => p.evaluate(([[x, y, h, tx, ty, th, fov], [fx0, fx1, fy0, fy1]]) => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1);
  g.shot(x, h, -y, tx, th, -ty, fov); const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  const X = Math.round(fx0 * W), w = Math.round((fx1 - fx0) * W), Y = Math.round((1 - fy1) * H), hh = Math.round((fy1 - fy0) * H), px = new Uint8Array(w * hh * 4);
  gl.readPixels(X, Y, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, px); const m = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) m[k] += px[i + k];
  return m.map(c => Math.round(c / (w * hh))); }, [v, z]);
let fails = 0; const check = (n, ok, d) => { console.log(ok ? 'ok  ' : 'ÉCHEC', n, d); if (!ok) fails++; };
// granit gris : rouge − bleu ≤ GRANIT_MAX et vert au moins au niveau du bleu − 2 (pas de reflet mauve). La limite était 12, d'après les
// photos du propriétaire (T42) ; propriétaire, 23 déc. (T91) : 12 à 18 accepté, un sol un peu plus chaud que sur ses photos, qui doit
// encore se lire comme du granit gris, ni beige ni rose.
const GRANIT_MAX = 18;
const gris = (n, c) => check(n, c[0] + c[1] + c[2] > 240 && c[0] - c[2] <= GRANIT_MAX && c[1] >= c[2] - 2 && c[1] <= c[0] + 2, JSON.stringify(c));
gris('dallage au soleil gris de granit', await zone([3, 45, 1.65, 3, 52, 0, 60], [0.18, 0.77, 0.64, 0.9]));
gris('pavés de la chaussée au soleil gris de granit', await zone([75, 141, 1.65, 70, 150, 0, 60], [0.2, 0.8, 0.55, 0.95]));
// dessous de la vasque basse vu d'en bas : bronze vert sombre à godrons dorés (avant T42 : or terne qui lisait kaki clair)
const v = await zone([4, 58.5, 1.7, 0, 64, 3.2, 45], [0.45, 0.75, 0.05, 0.25]);
check('dessous de vasque en bronze vert sombre', v[0] + v[1] + v[2] > 60 && v[1] >= v[0] - 6 && v[0] + v[1] + v[2] < 330, JSON.stringify(v));
console.log('erreurs', errs); await b.close(); process.exit(fails || errs.length ? 1 : 0);
