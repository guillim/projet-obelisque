// Reflets du ciel (T38) : peinture vernie et vitres des voitures, fenêtres des palais, métal et dorures, Seine visible.
// Vues à la caméra du jeu puis de près ; contrôles en bas de fichier (chacun échoue sur le build d'avant T38).
// Usage : node test/reflets.mjs [suffixe] [chemin de index.html]  → ../qa/t38/<vue><suffixe>.jpg ; sort en erreur sur échec ou erreur de page.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
fs.mkdirSync('../qa/t38', { recursive: true });
const b = await lancer();
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
p.setDefaultTimeout(240000);
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.clock(4000); });
const snap = n => p.screenshot({ path: `../qa/t38/${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
// Deux voitures garées (SUV et citadine) ; cap donné, joueur posé à côté
const garer = ([x0, y0, h0, x1, y1, h1]) => p.evaluate(([x0, y0, h0, x1, y1, h1]) => { const g = window.__game;
  g.setCar(0, { x: x0, y: y0, h: h0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setCar(1, { x: x1, y: y1, h: h1, vx: 0, vy: 0, vf: 0, steer: 0 }); g.step(1); g.render(); g.render(); }, [x0, y0, h0, x1, y1, h1]);   // render : la flotte recopie les positions
// Caméra du jeu : joueur posé en (x, y), regard `yaw`
const jeu = async (n, x, y, yaw) => { const r = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); g.render(); const r = g.render(); return [r.calls, r.triangles]; }, [x, y, yaw]); await snap(n); return r; };
// Caméra libre [x, y, hauteur, cible x, cible y, cible hauteur, fov] en coordonnées de simulation
const libre = async (n, v) => { await p.evaluate(([x, y, h, tx, ty, th, fov]) => { const g = window.__game; g.shot(x, h, -y, tx, th, -ty, fov); g.shot(x, h, -y, tx, th, -ty, fov); }, v); await snap(n); };

const budget = {};
await garer([34, -30, Math.PI / 2 + 0.5, 28, -33, Math.PI / 2 - 0.3]);
budget['jeu-voitures'] = await jeu('jeu-voitures', 31, -41, Math.PI / 2);
await libre('voiture-pres', [38.6, -33.4, 1.35, 34, -30, 0.75, 34]);          // SUV, côté à l'ombre, ciel dans la lunette
await libre('voiture-soleil', [29.2, -27.4, 1.5, 34, -30, 0.75, 38]);         // SUV, côté au soleil, palais derrière
await libre('citadine-pres', [32.2, -35.6, 1.2, 28, -33, 0.7, 34]);           // citadine à contre-jour : éclat du soleil sur le vernis
await libre('palais-fenetres', [58, 150, 1.65, 58, 176, 13, 55]);
budget['jeu-palais'] = await jeu('jeu-palais', 40, 132, Math.PI / 2);
budget['jeu-seine'] = await jeu('jeu-seine', 60, -166, -Math.PI / 2);
await libre('seine-quai', [60, -171, 1.65, 20, -260, -3, 60]);
await libre('seine-pont', [15, -200, 1.9, 120, -250, -3, 60]);
await libre('dorures-fontaine', [15, -66, 2.2, 0.7, -53, 3.6, 42]);
await libre('dorures-obelisque', [14, -16, 1.65, 0, 0, 21.5, 26]);
// Niveaux de détail des voitures, voitures seules dans le cadre (garées sur le terre-plein est, comme cars.mjs) : même cadrage
// serré à 31 m (niveau proche) puis à 38 m (niveau intermédiaire, au-delà de 32 m + 5 m d'hystérésis), pour chaque modèle
const lodVue = (y, d) => [70 - Math.cos(0.5) * d, y - Math.sin(0.5) * d, 1.6, 70, y, 0.7, 2 * Math.atan(3.2 / d) * 180 / Math.PI];
await p.evaluate(() => window.__game.setWalker({ x: -70, y: 50, vx: 0, vy: 0 }));
await garer([70, -48, 0, 70, -57, 0]);
// (T39 : la foule d'ambiance est cachée pour ces vues serrées ; deux personnes en discussion se tenaient entre la caméra et la citadine)
const foule = on => p.evaluate(on => { const g = window.__game; g.ambShown(on ? g.AMB_N : 0); }, on);
await foule(false);
for (const [k, y] of [['suv', -48], ['citadine', -57]]) for (const d of [31, 38]) await libre(`lod-${k}-${d}m`, lodVue(y, d));
await foule(true);
console.log('budget', JSON.stringify(budget));

// --- Contrôles (chacun échoue sur le build d'avant T38 ; seuils posés entre les valeurs mesurées avant et après) ---
let bad = 0; const check = (nom, ok, detail = '') => { console.log(`${ok ? 'ok ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); if (!ok) bad++; };
// Rend la vue puis lit un rectangle de l'image (fractions de l'écran, origine en haut à gauche) : moyenne RGB, part de pixels
// « bleu ciel » (bleu fort et nettement au-dessus du rouge) et somme de contrôle pour détecter un mouvement.
const lire = (v, rect, ms = 4000) => p.evaluate(([[x, y, h, tx, ty, th, fov], [x0, y0, x1, y1], ms]) => { const g = window.__game; g.clock(ms); g.render(); g.shot(x, h, -y, tx, th, -ty, fov);
  const gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, w = Math.round((x1 - x0) * W), hh = Math.round((y1 - y0) * H), px = new Uint8Array(w * hh * 4);
  gl.readPixels(Math.round(x0 * W), Math.round((1 - y1) * H), w, hh, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let r = 0, gg = 0, b = 0, bleu = 0, sum = 0; for (let i = 0; i < px.length; i += 4) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; if (px[i + 2] > 150 && px[i + 2] - px[i] > 50) bleu++; sum = (sum * 31 + px[i] + px[i + 1] * 3 + px[i + 2] * 7) % 1000003; }
  const n = px.length / 4; return { rgb: [Math.round(r / n), Math.round(gg / n), Math.round(b / n)], bleu: +(bleu / n).toFixed(3), sum }; }, [v, rect, ms]);
const mat = nom => p.evaluate(nom => { let m = null; window.__game.scene.traverse(o => { const k = o.material; if (k && k.name === nom) m = k; });
  return m && { type: m.type, cle: String(m.customProgramCacheKey()).split('|').slice(0, 2).join('|'), metal: m.metalness ?? -1, env: !!m.envMap, eau: !!m.uniforms?.tDome }; }, nom);

// 1. Seine : vue plongeante au milieu du fleuve (avant T38, le sol lointain gris la couvrait), turquoise-bleu, et elle bouge
const vSeine = [60, -246, 12, 60, -262, -2.6, 40], rEau = [0.4, 0.4, 0.6, 0.6];
const e0 = await lire(vSeine, rEau, 4000), e1 = await lire(vSeine, rEau, 6000), e2 = await lire(vSeine, rEau, 4000), mSeine = await mat('t38-seine');
check('la Seine est rendue par son matériau d\'eau (reflet du ciel en dôme)', !!mSeine && mSeine.eau, JSON.stringify(mSeine));
check('eau turquoise-bleu au milieu du fleuve (bleu et vert nettement au-dessus du rouge)', e0.rgb[2] - e0.rgb[0] > 40 && e0.rgb[1] - e0.rgb[0] > 25, `moyenne ${e0.rgb}`);
check('vaguelettes animées : l\'image de l\'eau change en 2 s et revient à l\'identique à la même horloge', e0.sum !== e1.sum && e0.sum === e2.sum, `${e0.sum} / ${e1.sum} / ${e2.sum}`);
// 2. Seine visible à la caméra du jeu depuis la promenade sud (bande d'eau entre le parapet et la rive opposée) ; pixels turquoise :
// vert et bleu proches l'un de l'autre et nettement au-dessus du rouge (ni le bleu du ciel, ni le vert des arbres), comptés sous l'horizon
const jeuEau = await p.evaluate(() => { const g = window.__game; g.clock(4000); g.setWalker({ x: 60, y: -166, h: -Math.PI / 2, vx: 0, vy: 0 }, -Math.PI / 2); g.step(1); g.render(); g.render();
  const gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, h0 = Math.round(0.56 * H), hh = Math.round(0.08 * H), px = new Uint8Array(W * hh * 4); gl.readPixels(0, h0, W, hh, gl.RGBA, gl.UNSIGNED_BYTE, px);   // bande de 36 à 44 % sous le haut de l'image : sous l'horizon, pas de ciel
  let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 1] - px[i] > 40 && px[i + 2] - px[i] > 45 && px[i + 1] > 120 && Math.abs(px[i + 2] - px[i + 1]) < 60) n++; return +(n / (W * hh) * 100).toFixed(2); });
check('caméra du jeu, promenade sud : la bande d\'eau turquoise couvre au moins 8 % de la bande située sous l\'horizon', jeuEau >= 8, `${jeuEau} %`);
// 3. Fenêtres des palais : elles renvoient le bleu du ciel
// T84 : mesuré sur un pavillon d'about, dont les vitres sont au soleil. Celles de la loggia, à l'ombre sous son plafond, ne sont
// plus un aplat bleu ciel (teinte sombre et chaude dans leur texture) : ce critère (bleu > 150, bleu − rouge > 50) ne compte que le
// bleu franc et tombait à 0,6 % devant la loggia ; `t84.mjs` y contrôle qu'elles restent plus bleues que leur mur.
const fen = await lire([99.7, 150, 1.65, 99.7, 176, 13, 55], [0.05, 0.42, 0.95, 0.8]);
check('fenêtres du palais (pavillon d\'about, au soleil) : au moins 4 % de la façade en bleu ciel (aucun pixel avant T38)', fen.bleu >= 0.04, `part bleu ciel ${fen.bleu}`);
// 4. Voitures : vernis et vitres-miroirs, carte d'environnement en propre ; lunette du SUV vue de l'arrière : ciel réfléchi
const mp = await mat('t38-peinture'), mv = await mat('t38-vitres-voiture');
check('peinture : matériau standard (base d\'avant T38) avec le vernis ajouté par-dessus (puis la tôle froissée)', !!mp && mp.type === 'MeshStandardMaterial' && mp.cle === 'cabosse-tole|vernis' && mp.metal === 0.4, JSON.stringify(mp));
check('vitres des voitures : miroir teinté avec la carte d\'environnement en propre', !!mv && mv.metal === 1 && mv.env, JSON.stringify(mv));
await garer([34, -30, Math.PI / 2, 28, -33, Math.PI / 2 - 0.3]);
const lun = await lire([34, -36.2, 2.1, 34, -31.6, 1.25, 12], [0.4, 0.4, 0.6, 0.6]);
check('lunette arrière du SUV : reflet du ciel lisible (bleu au-dessus du rouge, plus clair qu\'un noir teinté)', lun.rgb[2] - lun.rgb[0] > 25 && lun.rgb[2] > 70, `moyenne ${lun.rgb}`);
// 4b. Pas de saut de teinte à la bascule de niveau de détail : même flanc de voiture à 31 m (proche) puis 38 m (intermédiaire)
await p.evaluate(() => window.__game.setWalker({ x: -70, y: 50, vx: 0, vy: 0 }));
await garer([70, -48, 0, 70, -57, 0]);
const tris = () => p.evaluate(() => window.__game.renderer.info.render.triangles);
await foule(false);   // la zone lue doit être le flanc de la voiture, pas une personne d'ambiance devant elle
for (const [k, y] of [['SUV', -48], ['citadine', -57]]) {
  const a = await lire(lodVue(y, 31), [0.44, 0.47, 0.56, 0.56]), ta = await tris(), b = await lire(lodVue(y, 38), [0.44, 0.47, 0.56, 0.56]), tb = await tris();
  const ecart = Math.max(...a.rgb.map((v, i) => Math.abs(v - b.rgb[i])));
  check(`${k} : teinte du flanc égale à 12 près entre 31 m (proche) et 38 m (intermédiaire), et le niveau a bien changé`, ecart <= 12 && ta - tb > 1000, `31 m ${a.rgb}, 38 m ${b.rgb}, triangles ${ta} → ${tb}`);
}
await foule(true);
// 4c. Nappes des fontaines : elles tombent toujours (leur texture défile avec l'horloge)
const nappe = ms => p.evaluate(ms => { const g = window.__game; g.clock(ms); g.render(); g.shot(0, 30, 0, 0, 0, -50, 50); let o = null; g.scene.traverse(m => { if (m.material?.map?.name === 'nappe-fontaine') o = m.material.map.offset.y; }); return o; }, ms);
const n0 = await nappe(4000), n1 = await nappe(4300);
check('nappes des fontaines animées (décalage de la texture 0,6 à 4 s puis 0,87 à 4,3 s)', n0 !== null && Math.abs(n0 - 0.6) < 0.01 && Math.abs(n1 - 0.87) < 0.01, `${n0} → ${n1}`);
// 5. Dorures : la face du pyramidion tournée vers le soleil (ouest-sud-ouest) est claire et chaude
const pyr = await lire([-60, -8, 1.65, -0.4, 0, 28.6, 1.2], [0.47, 0.47, 0.53, 0.53]);
check('pyramidion doré au soleil : clair et chaud (rouge > 150, rouge − bleu > 80)', pyr.rgb[0] > 150 && pyr.rgb[0] - pyr.rgb[2] > 80, `moyenne ${pyr.rgb}`);
// 6. Budget des vues de jeu
for (const [n, [c, t]] of Object.entries(budget)) check(`budget ${n} : ≤ 140 appels de dessin, ≤ 350 000 triangles`, c <= 140 && t <= 350000, `${c} appels, ${t} triangles`);
if (errs.length) console.log('ERREURS', errs.slice(0, 5));
console.log(bad || errs.length ? `ÉCHEC : ${bad} contrôle(s), ${errs.length} erreur(s) de page` : 'reflets : tous les contrôles passent');
await b.close();
process.exit(bad || errs.length ? 1 : 0);
