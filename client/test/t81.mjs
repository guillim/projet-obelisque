// T81 : le sol de la place. Vues de jeu au format du téléphone du propriétaire (667 × 297, dpr 2), même joueur des deux côtés :
// départ, rue avec passage piéton, dallage près d'une fontaine, bordure à 3 m, en roulant, depuis un ballon, nuit.
// Contrôles (chacun échoue sur la page d'avant T81, à vérifier avec --page=<ancienne page>) :
//  - bord de l'ombre d'un candélabre : le contour à mi-hauteur, relevé colonne par colonne vu de dessus, ne fait pas de marches ;
//  - une seule couleur d'ombre : l'ombre dynamique du joueur, l'ombre cuite de l'obélisque et la tache d'ombre d'un potelet gardent
//    la même part de la lumière du sol, canal par canal ; gris froid, ni bleu ni noir ;
//  - une ombre dans une autre n'assombrit pas deux fois (ombre du joueur dans celle de l'obélisque, puis sa tache d'ombre
//    allongée quand l'ombre dynamique est coupée) ;
//  - bordures : nombre de triangles, granit pâle au soleil ;
//  - scintillement en roulant, sur la bande lointaine du sol, contre la page de référence (--base).
// Usage : node test/t81.mjs [--base=<index.html de référence>] [--page=<index.html à contrôler, dist/ par défaut>] [--sans-vues] [--lampe=x,y]
// Captures dans qa/t81/ ; avec --base : planche avant/après qa/t81/planche.jpg. Contrôles : 12 sans --base, 14 avec.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
import path from 'node:path';

const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const base = arg('base'), page = arg('page') ?? path.join(process.cwd(), 'dist', 'index.html');
// [x, y, cap] : caméra de jeu derrière le joueur ; 7 nombres : caméra fixe [x, y, hauteur, cible x, cible y, hauteur cible, champ]
const VUES = { start: [24.5, -45, 2.3], street: [-34, 30, 2.4], fountain: [5, 56.5, 2.2], kerb: [-18.4, 30.5, 1.5, -15, 28.6, 0, 50], drive: [-97, 20, 1.5708],
  balloon: [44, -62, 14, 2, 18, 0, 55], night: [24.5, -45, 2.3], 'night-garden': [-90, 62, 2.9] };
const TITRES = { start: 'Start', street: 'Street with crossing', fountain: 'Paving by the north fountain', kerb: 'Kerb at 3 m', drive: 'Driving at 54 km/h',
  balloon: 'From the balloon', night: 'Night festival, start', 'night-garden': 'Night, garden edge' };
// Soleil (soleil.ts) ; candélabre de 5 m au nord du terre-plein, ombre sur le revêtement lisse de la demi-place, au soleil, sans voiture garée ; ombre de l'obélisque à 22 m du pied, sur la
// chaussée ; potelet isolé au soleil
const SH = [0.92, 0.39], LAMPE = arg('lampe')?.split(',').map(Number) ?? [7.1, 76.1], OBEL = [20.2, 8.6], POTELET = [-24.2, 40.1];
const dir = path.join(process.cwd(), '..', 'qa', 't81'); fs.mkdirSync(dir, { recursive: true });
const b = await lancer(), erreurs = [];
let rate = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + m); if (!c) rate++; };

async function ouvrir(f) {
  const p = await (await b.newContext({ viewport: { width: 667, height: 297 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => erreurs.push(String(e)));
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(4000);
  await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
  await p.evaluate(() => { window.__t = 1e6; const g = window.__game; g.setProfile(0); g.setColor(0x4477aa);
    window.__pose = ([x, y, h], pas = 40) => { g.setWalker({ x, y, h, vx: 0, vy: 0 }, h);
      for (let i = 0; i < pas; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); return g.render(); };
    window.__fixe = ([x, y, h, tx, ty, th, fov]) => { window.__pose([200, 0, 0], 4); g.shot(x, h, -y, tx, th, -ty, fov); g.shot(x, h, -y, tx, th, -ty, fov); const i = g.renderer.info.render; return { calls: i.calls, triangles: i.triangles }; };
    window.__vue = v => v.length === 7 ? window.__fixe(v) : window.__pose(v);
    const gl = document.querySelector('canvas').getContext('webgl2');
    window.__lire = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return { W, H, px }; };
    // De dessus (nord en haut, est à droite), caméra à `haut` m au-dessus de (cx, cy) ; rend des sondes : moyenne (r, v, b) d'un
    // disque de `r` m autour de chaque point [x, y] du sol.
    window.__dessus = (cx, cy, haut, pts, r = 0.18, joueur = [200, 0, 0]) => { const fov = 40; window.__pose(joueur, 40); g.shot(cx, haut, -cy + 0.02, cx, 0, -cy, fov); g.shot(cx, haut, -cy + 0.02, cx, 0, -cy, fov);
      const { W, H, px } = window.__lire(), k = H / (2 * haut * Math.tan(fov * Math.PI / 360));
      return pts.map(([x, y]) => { const u = W / 2 + (x - cx) * k, v = H / 2 + (y - cy) * k, s = [0, 0, 0]; let n = 0;
        for (let j = Math.round(v - r * k); j <= v + r * k; j++) for (let i = Math.round(u - r * k); i <= u + r * k; i++) { if ((i - u) ** 2 + (j - v) ** 2 > (r * k) ** 2) continue; const o = (j * W + i) * 4; s[0] += px[o]; s[1] += px[o + 1]; s[2] += px[o + 2]; n++; }
        return s.map(c => c / n); }); }; });
  return p;
}
const kerb = p => p.evaluate(() => { let m = null; window.__game.scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position) return; o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox;
  if (Math.abs(bb.min.y) < 1e-3 && Math.abs(bb.max.y - 0.12) < 1e-3 && bb.max.x - bb.min.x > 150) m = o; });
  return m ? (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 : -1; });
async function vues(p, nom) {
  const r = {};
  for (const [n, v] of Object.entries(VUES)) {
    if (n.startsWith('night')) await p.evaluate(() => window.__game.basculerNuit(true));
    if (n === 'drive') await p.evaluate(v => { const g = window.__game; for (let k = 0; k < 60; k++) { g.setWalker({ x: v[0], y: v[1] - 15 + k * 0.25, h: v[2], vx: 0, vy: 15 }, v[2]); window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }, v);
    const i = n === 'drive' ? await p.evaluate(() => window.__game.render()) : await p.evaluate(v => window.__vue(v), v);
    r[n] = { appels: i.calls, triangles: i.triangles };
    await p.screenshot({ path: path.join(dir, `${nom}-${n}.jpg`), type: 'jpeg', quality: 90 });
    if (n.startsWith('night')) await p.evaluate(() => window.__game.basculerNuit(false));
    console.log(`  ${nom} ${n} : ${i.calls} draw calls, ${i.triangles} triangles`); }
  return r;
}
// L'uniforme partagé de l'ombre unique (T81) : mis à 1, le sol est rendu sans aucune ombre (cuite, dynamique, taches). Le rapport
// de deux rendus du même point, avec et sans, est la part de lumière gardée, sans rien devoir à la teinte du sol. Absent d'une
// page d'avant T81 : on y compare alors au sol au soleil voisin.
const LIN = `const lin = c => { const l = c.map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }), m = Math.min(...l), x = m < 0.04 ? Math.sqrt(m / 6.25) : m + 0.04; return l.map(v => v + x - m); };`;
const lin = new Function(LIN + ' return lin;')();
const PRE = LIN + `const g = window.__game; let U = null; g.scene.traverse(o => { if (o.material && o.material.userData && o.material.userData.ombre) U = o.material.userData.ombre; });
  const sans = f => { if (!U) return null; const jour = U.value; U.value = [1, 1, 1]; const r = f(); U.value = jour; return r; };`;
const ev = (p, corps, args) => p.evaluate(new Function('A', PRE + corps), args);
// Ombre du candélabre de 5 m vue de dessus, entre 2 et 6 m du pied. Par colonne de l'image (0,8 cm) : le creux (part de lumière
// retirée au plus sombre de la colonne) et la position du bord nord à mi-creux (interpolée).
//  - dents : écart du bord à la droite qui l'ajuste le mieux (moindres carrés, colonnes aberrantes écartées une fois), médiane et
//    9e décile en centimètres. Avant T81 l'ombre, peinte dans la luminance, était raidie par l'affûtage de la peinture des
//    chaussées et son bord suivait les texels en dents de scie ; un profil en cloche dont la largeur croît avec la distance a un
//    bord à mi-creux droit ;
//  - ondulation : médiane de |creux(i − 8) − 2 creux(i) + creux(i + 8)| / 2, rapportée au creux médian (perles le long de l'ombre).
// « brut » : sur l'image elle-même (comparable avec une page d'avant T81, mais le dessin du sol s'y ajoute) ; « net » : sur le
// rapport avec / sans ombre. Les deux en lumière linéaire (`lin`, plus bas) : le creux ne dépend plus de la teinte du sol.
const bord = p => ev(p, `const [L, SH] = A, haut = 6.5, cx = L[0] + SH[0] * 4, cy = L[1] + SH[1] * 4, fov = 40;
  const img = () => { window.__pose([200, 0, 0], 6); g.shot(cx, haut, -cy + 0.02, cx, 0, -cy, fov); g.shot(cx, haut, -cy + 0.02, cx, 0, -cy, fov); const { W, H, px } = window.__lire(), l = new Float32Array(W * H);
    for (let o = 0; o < W * H; o++) { const c = lin([px[o * 4], px[o * 4 + 1], px[o * 4 + 2]]); l[o] = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; } return { W, H, l }; };
  const a = img(), s = sans(img), { W, H } = a, k = H / (2 * haut * Math.tan(fov * Math.PI / 360));
  const mes = lum => { const ys = [], cr = [];
    for (let i = Math.round(W / 2 - 2.0 * k); i <= W / 2 + 2.0 * k; i++) { const x = cx + (i - W / 2) / k, yc = L[1] + (x - L[0]) * SH[1] / SH[0], jc = Math.round(H / 2 + (yc - cy) * k), d = Math.round(0.8 * k);
      const col = []; for (let j = jc + d; j >= jc - d; j--) col.push(lum(i, j));
      const tri = [...col].sort((u, v) => u - v), soleil = tri[Math.floor(tri.length * 0.85)], mini = tri[0], seuil = (soleil + mini) / 2;
      let y = NaN; for (let q = 1; q < col.length; q++) if (col[q - 1] >= seuil && col[q] < seuil) { y = q - 1 + (col[q - 1] - seuil) / (col[q - 1] - col[q]); break; }
      ys.push(y); cr.push(1 - mini / soleil); }
    const med = v => { const t = [...v].sort((u, w) => u - w); return t[t.length >> 1]; }, o2 = [];
    for (let i = 8; i < ys.length - 8; i++) { o2.push(Math.abs(cr[i - 8] - 2 * cr[i] + cr[i + 8]) / 2); }
    let pts = ys.map((y, i) => [i, y]).filter(q => Number.isFinite(q[1])), res = [];
    for (let tour = 0; tour < 2; tour++) { const n = pts.length, mx = pts.reduce((u, q) => u + q[0], 0) / n, my = pts.reduce((u, q) => u + q[1], 0) / n, pente = pts.reduce((u, q) => u + (q[0] - mx) * (q[1] - my), 0) / pts.reduce((u, q) => u + (q[0] - mx) ** 2, 0);
      res = pts.map(q => Math.abs(q[1] - my - pente * (q[0] - mx))); const lim = 4 * med(res) + 1; if (!tour) pts = pts.filter((q, i) => res[i] < lim); }
    res.sort((u, w) => u - w);
    return { dents: med(res) / k * 100, dents90: res[Math.floor(res.length * 0.9)] / k * 100, ondulation: med(o2) / med(cr), creux: med(cr), n: pts.length }; };
  return { brut: mes((i, j) => a.l[j * W + i]), net: s ? mes((i, j) => a.l[j * W + i] / Math.max(1e-4, s.l[j * W + i])) : null };`, [LAMPE, SH]);
// Largeur de l'ombre du candélabre à mi-creux (m) et son creux, à `t` m du pied, sur une coupe perpendiculaire (rapport avec / sans)
const largeur = (p, t) => ev(p, `const [L, SH, t] = A, cx = L[0] + SH[0] * t, cy = L[1] + SH[1] * t, N = 81, pts = [];
  for (let q = 0; q < N; q++) { const u = (q - (N - 1) / 2) * 0.02; pts.push([cx - SH[1] * u, cy + SH[0] * u]); }
  const lu = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], f = () => window.__dessus(cx, cy, 4, pts, 0.02).map(lu), a = f(), s = sans(f);
  if (!s) return null;
  const c = a.map((x, i) => 1 - x / s[i]), creux = Math.max(...c); return { largeur: c.filter(x => x > creux / 2).length * 0.02, creux };`, [LAMPE, SH, t]);
// Part de lumière gardée à l'ombre, canal par canal : [à l'ombre, sans ombre] en niveaux de l'écran.
// À l'écran, la part gardée dépend de la teinte du sol (le pied de la courbe de tons retire à chaque canal une part du plus
// faible : une dalle plus sombre a une ombre relativement plus sombre). `lin` défait la courbe (sRGB puis Neutral sous son seuil
// de compression) : en lumière linéaire, la part gardée ne dépend plus du sol et deux ombres se comparent à 3 % près.
const div = ([a, s]) => a.map((c, i) => c / s[i]), divLin = ([a, s]) => { const la = lin(a), ls = lin(s); return la.map((c, i) => c / ls[i]); };
const couleurs = p => ev(p, `const [O, SH, PO] = A, perp = [-SH[1], SH[0]], moy = (x, y) => x.map((c, i) => (c + y[i]) / 2);
  // ombre cuite de l'obélisque à 22 m du pied, joueur absent
  const fo = () => window.__dessus(O[0], O[1], 9, [O, [O[0] + perp[0] * 2.6, O[1] + perp[1] * 2.6], [O[0] - perp[0] * 2.6, O[1] - perp[1] * 2.6]]), co = fo(), cs = sans(fo);
  // joueur debout à 2 m en amont : l'ombre de son torse tombe au même point, dans l'ombre de l'obélisque
  const [dedans] = window.__dessus(O[0], O[1], 9, [O], 0.18, [O[0] - SH[0] * 2, O[1] - SH[1] * 2, 0]);
  // ombre dynamique seule, 4,5 m plus au sud au soleil : le même point avec le joueur en amont, avec puis sans l'uniforme d'ombre
  // (comme pour l'ombre cuite : les deux rendus ont perdu le reflet du soleil, seul le facteur d'ombre les sépare) ; sur une
  // page d'avant T81, contre le même point sans le joueur
  const J = [O[0] - perp[0] * 4.5, O[1] - perp[1] * 4.5], D = [J[0] + SH[0] * 2, J[1] + SH[1] * 2];
  const fd = () => window.__dessus(D[0], D[1], 6, [D], 0.08, [J[0], J[1], 0]), [dy] = fd(), ds = sans(fd), [d0] = ds ?? window.__dessus(D[0], D[1], 6, [D], 0.08);
  // tache d'ombre portée d'un potelet (centre de la tache)
  const T = [PO[0] + SH[0] * 0.75, PO[1] + SH[1] * 0.75], ft = () => window.__dessus(T[0], T[1], 2.5, [T, [T[0] + perp[0] * 0.6, T[1] + perp[1] * 0.6], [T[0] - perp[0] * 0.6, T[1] - perp[1] * 0.6]], 0.025), ta = ft(), ts = sans(ft);
  // l'ombre dynamique du joueur sur le même sol, 0,6 m à côté de la tache (à l'écran, la part gardée dépend de la teinte du sol)
  const V = [T[0] + perp[0] * 0.6, T[1] + perp[1] * 0.6], [va] = window.__dessus(V[0], V[1], 2.5, [V], 0.05, [V[0] - SH[0] * 2, V[1] - SH[1] * 2, 0]), [vs] = window.__dessus(V[0], V[1], 2.5, [V], 0.05);
  return { cuite: [co[0], cs ? cs[0] : moy(co[1], co[2])], fond: co[0], dedans, dyn: [dy, d0], tache: [ta[0], ts ? ts[0] : moy(ta[1], ta[2])], voisin: [va, vs], crochet: !!U };`, [OBEL, SH, POTELET]);
// Ombre dynamique coupée (garde-fou de fluidité) : le joueur porte une tache d'ombre allongée, centrée 1,3 m en aval. Dans l'ombre
// de l'obélisque elle ne doit rien assombrir ; au soleil (témoin, 4,5 m plus au sud) elle doit se voir.
const tacheCoupee = p => ev(p, `const [O, SH] = A, perp = [-SH[1], SH[0]], S = [O[0] - perp[0] * 4.5, O[1] - perp[1] * 4.5], am = q => [q[0] - SH[0] * 1.3, q[1] - SH[1] * 1.3, 0];
  g.world.setShadows(false);
  const [dans] = window.__dessus(O[0], O[1], 9, [O], 0.18, am(O)), [seul] = window.__dessus(O[0], O[1], 9, [O], 0.18);
  const [avec] = window.__dessus(S[0], S[1], 6, [S], 0.1, am(S)), [nu] = window.__dessus(S[0], S[1], 6, [S], 0.1);
  g.world.setShadows(true); return { dans, seul, avec, nu };`, [OBEL, SH]);
// Bordure : dessus au soleil d'une bordure du terre-plein, vue de dessus (bande de 22 cm le long du bord ouest de l'île)
const bordure = p => p.evaluate(() => window.__dessus(-14.5, 29, 3, [[-14.58, 29], [-14.58, 29.6], [-14.58, 28.4]], 0.05));
// Scintillement en roulant (15 m/s vers le nord sur la chaussée est, caméra de jeu) : sur la bande lointaine du sol (entre 42 et
// 58 % de la hauteur de l'image), moyenne de |a − 2b + c| / 2 entre trois images successives. Le sol proche défile de plusieurs
// pixels par image et n'y est pas compté ; au loin, ce qui reste est le fourmillement des joints et du grain.
const roule = (p, v) => p.evaluate(v => { const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, y0 = Math.round(H * 0.42), h = Math.round(H * 0.16);
  const img = k => { g.setWalker({ x: v[0], y: v[1] - 15 + k * 0.25, h: v[2], vx: 0, vy: 15 }, v[2]); window.__t += 1000 / 60; g.clock(window.__t); g.step(1); g.render(); const px = new Uint8Array(W * h * 4); gl.readPixels(0, y0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  for (let k = 0; k < 40; k++) img(k);
  let s = 0, n = 0, a = img(40), bb = img(41);
  for (let k = 42; k < 66; k++) { const c = img(k); for (let i = 0; i < c.length; i += 4) { s += Math.abs(a[i + 1] - 2 * bb[i + 1] + c[i + 1]) / 2; n++; } a = bb; bb = c; }
  return s / n; }, v);

const P = await ouvrir(page), apres = process.argv.includes('--sans-vues') ? null : await vues(P, 'apres');
const f = v => v.map(x => x.toFixed(3)).join(' / ');
const B = await bord(P), l2 = await largeur(P, 2), l7 = await largeur(P, 5.5), fb = m => m ? `dents ${m.dents.toFixed(2)} cm (9e décile ${m.dents90.toFixed(2)}, ${m.n} colonnes), ondulation ${(m.ondulation * 100).toFixed(1)} % du creux, creux ${m.creux.toFixed(2)}` : 'pas de crochet';
console.log(`  ombre du candélabre, brut : ${fb(B.brut)} ; net : ${fb(B.net)}`);
if (l2) console.log(`  largeur à mi-creux : ${l2.largeur.toFixed(2)} m à 2 m du pied (creux ${l2.creux.toFixed(2)}), ${l7.largeur.toFixed(2)} m à 5,5 m (creux ${l7.creux.toFixed(2)})`);
// Sur une page d'avant T81 (pas de crochet) l'ombre est profonde et la mesure brute tient : 1,31 cm et 2,75 cm au 9e décile.
const BM = B.net ?? B.brut;
ok(BM.n > 400 && BM.dents < 0.6 && BM.dents90 < 1.5 && BM.ondulation < 0.04, `ombre d'un candélabre sans dents ni perles (${B.net ? 'net' : 'brut'}) : écart du bord à la droite ${BM.dents.toFixed(2)} cm < 0,6, 9e décile ${BM.dents90.toFixed(2)} < 1,5, ondulation ${(BM.ondulation * 100).toFixed(1)} % < 4`);
ok(!!l2 && l2.largeur > 0.12 && l2.largeur < 0.36 && l7.largeur > l2.largeur + 0.04 && l7.creux < l2.creux - 0.03, `ombre fine au pied, plus large et plus claire loin du fût : ${l2 ? `${l2.largeur.toFixed(2)} m (< 0,36) puis ${l7.largeur.toFixed(2)} m, creux ${l2.creux.toFixed(2)} puis ${l7.creux.toFixed(2)}` : 'pas de crochet'}`);
const C = await couleurs(P), pc = div(C.cuite), pd = div(C.dyn), pt = div(C.tache), lc = divLin(C.cuite), ld = divLin(C.dyn), ecart = Math.max(...lc.map((c, i) => Math.abs(ld[i] / c - 1)));
console.log(`  part de lumière gardée à l'ombre (r / v / b), à l'écran : cuite ${f(pc)}, dynamique ${f(pd)}, tache de potelet ${f(pt)}${C.crochet ? '' : ' (sans crochet : contre le sol voisin)'} ; en linéaire : cuite ${f(lc)}, dynamique ${f(ld)}`);
// 3 % : mesuré 0,5 % ; sur la page d'avant T81, 0,202 contre 0,672 dans le bleu
ok(ecart < 0.03, `ombre dynamique et ombre cuite de la même couleur (lumière linéaire) : écart maximal par canal ${(ecart * 100).toFixed(1)} % < 3`);
ok(pc[2] / pc[0] > 1.02 && pc[2] / pc[0] < 1.4 && pd[2] / pd[0] > 1.02 && pd[2] / pd[0] < 1.4 && pc[1] > 0.34 && pc[1] < 0.58, `gris froid à l'écran, ni bleu ni noir : bleu / rouge ${(pc[2] / pc[0]).toFixed(2)} (cuite) et ${(pd[2] / pd[0]).toFixed(2)} (dynamique) entre 1,02 et 1,4 ; vert gardé ${pc[1].toFixed(2)} entre 0,34 et 0,58`);
const pv = div(C.voisin), et = Math.max(...pt.map((c, i) => Math.abs(c / pv[i] - 1)));
ok(et < 0.12, `tache d'ombre d'un potelet de la couleur de l'ombre du joueur posée à côté d'elle (à l'écran) : ${f(pt)} contre ${f(pv)}, écart maximal par canal ${(et * 100).toFixed(1)} % < 12`);
const dd = Math.max(...C.dedans.map((c, i) => Math.abs(c / C.fond[i] - 1)));
ok(dd < 0.03, `l'ombre du joueur dans celle de l'obélisque n'assombrit pas deux fois : ${f(C.dedans.map(c => c / 255))} contre ${f(C.fond.map(c => c / 255))}, écart ${(dd * 100).toFixed(1)} % < 3`);
const TC = await tacheCoupee(P), tcD = Math.max(...TC.dans.map((c, i) => Math.abs(c / TC.seul[i] - 1))), tcS = TC.avec[1] / TC.nu[1];
ok(tcD < 0.03 && tcS < 0.75, `ombre dynamique coupée : la tache d'ombre du joueur n'assombrit pas l'ombre de l'obélisque (écart ${(tcD * 100).toFixed(1)} % < 3) et se voit au soleil (vert gardé ${tcS.toFixed(2)} < 0,75)`);
const tri = await kerb(P), K = (await bordure(P)).reduce((s, c) => s.map((x, i) => x + c[i] / 3), [0, 0, 0]);
// 25 152 triangles avant T81 (audit du 22 déc., mesuré sur la page de référence avec --base) : au plus un dixième
ok(tri > 0 && tri <= 2515, `bordures : ${tri} triangles, au plus 2 515 (un dixième des 25 152 d'avant)`);
ok(K[1] > 135 && Math.abs(K[2] - K[0]) < 14, `dessus des bordures au soleil en granit gris pâle : ${K.map(x => x.toFixed(0)).join(' / ')} (vert > 135, |bleu − rouge| < 14)`);
// Étape 2. Plaques de fonte : des carrés du maillage des bordures (aK.y ≥ 10), dessinés par son matériau. Celle dont le sol autour
// est le plus clair (au soleil), vue de dessus à 3 m : disque gris moyen (jamais plus sombre que l'ombre du sol voisin, dont la part
// gardée vient d'être mesurée ; plus sombre que ce sol), cadre plus clair, joint sombre net entre cadre et collerette.
const plaques = p => p.evaluate(() => { const out = []; window.__game.scene.traverse(o => { const a = o.geometry?.attributes?.aK, q = o.geometry?.attributes?.position; if (!a) return;
  for (let i = 0; i < a.count; i += 6) if (a.getY(i) >= 9) out.push([(q.getX(i) + q.getX(i + 2)) / 2, -(q.getZ(i) + q.getZ(i + 2)) / 2, Math.abs(q.getX(i + 2) - q.getX(i)) / 2 / a.getX(i + 2)]); }); return out; });
const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], moy = l => l.reduce((s, c) => s + lum(c), 0) / l.length;
const croix = (x, y, d) => [[x + d, y], [x - d, y], [x, y + d], [x, y - d]];
const PL = await plaques(P); let fonte = null;
for (const [x, y, r] of PL.filter(q => Math.abs(q[0]) < 60 && Math.abs(q[1]) < 100).slice(0, 8)) {
  const sol = moy(await P.evaluate(([x, y, pts]) => window.__dessus(x, y, 3, pts, 0.08), [x, y, croix(x, y, r * 2.1)]));
  if (!fonte || sol > fonte.sol) fonte = { x, y, r, sol }; }
if (fonte) { const { x, y, r } = fonte;
  fonte.disque = moy(await P.evaluate(([x, y, pts]) => window.__dessus(x, y, 3, pts, 0.05), [x, y, croix(x, y, r * 0.5)]));
  fonte.cadre = moy(await P.evaluate(([x, y, pts]) => window.__dessus(x, y, 3, pts, 0.012), [x, y, croix(x, y, r * 0.93)]));
  fonte.joint = moy(await P.evaluate(([x, y, pts]) => window.__dessus(x, y, 3, pts, 0.008), [x, y, croix(x, y, r * 1.03)])); }
ok(!!fonte && fonte.disque >= fonte.sol * pc[1] && fonte.disque < fonte.sol * 0.9 && fonte.cadre > fonte.disque + 12 && fonte.joint < fonte.cadre * 0.75,
  fonte ? `plaque de fonte (${PL.length} plaques ; ${fonte.x.toFixed(1)}, ${fonte.y.toFixed(1)}) : disque ${fonte.disque.toFixed(0)} entre l'ombre du sol voisin (${(fonte.sol * pc[1]).toFixed(0)}) et 0,9 fois ce sol (${(fonte.sol * 0.9).toFixed(0)}), cadre ${fonte.cadre.toFixed(0)} > disque + 12, joint ${fonte.joint.toFixed(0)} < 0,75 × cadre` : 'plaque de fonte : aucune plaque dans le maillage des bordures');
// Étape 2. Les bordures reçoivent l'ombre dynamique, dans la teinte de l'ombre unique : dessus de la bordure du terre-plein, le
// joueur 2 m en amont puis absent ; part gardée en lumière linéaire contre l'uniforme (à 6 % près par canal ; 1 avant l'étape 2).
const KO = await P.evaluate(sh => { const K = [-14.58, 29], f = j => window.__dessus(K[0], K[1], 3, [K], 0.05, j)[0];
  return { avec: f([K[0] - sh[0] * 2, K[1] - sh[1] * 2, 0]), sans: f([200, 0, 0]), u: [...window.__game.scene.getObjectsByProperty('isMesh', true).find(o => o.material?.userData?.ombre).material.userData.ombre.value] }; }, SH);
const lk = divLin([KO.avec, KO.sans]), ek = Math.max(...lk.map((c, i) => Math.abs(c / KO.u[i] - 1)));
ok(ek < 0.06, `ombre du joueur sur une bordure de la teinte de l'ombre unique (lumière linéaire) : ${f(lk)} contre ${f(KO.u)}, écart maximal par canal ${(ek * 100).toFixed(1)} % < 6`);
const DALLES = [40, -20, 1.5708];   // en roulant vers le nord sur les grandes dalles de la demi-place est
const sc = await roule(P, VUES.drive), scD = await roule(P, DALLES);
console.log(`  scintillement en roulant, bande lointaine du sol : ${sc.toFixed(3)} niveau sur la chaussée ouest, ${scD.toFixed(3)} sur les grandes dalles`);

if (base && apres) {
  const Q = await ouvrir(base), avant = await vues(Q, 'avant'), triA = await kerb(Q), scA = await roule(Q, VUES.drive), scDA = await roule(Q, DALLES), BA = await bord(Q), CA = await couleurs(Q);
  const dA = Math.max(...CA.dedans.map((c, i) => Math.abs(c / CA.fond[i] - 1)));
  console.log(`  référence : bordures ${triA} triangles ; scintillement ${scA.toFixed(3)} (chaussée), ${scDA.toFixed(3)} (demi-place) ; ombre du candélabre, brut : ${fb(BA.brut)} ; parts gardées à l'écran : cuite ${f(div(CA.cuite))}, dynamique ${f(div(CA.dyn))}, tache ${f(div(CA.tache))} ; en linéaire : cuite ${f(divLin(CA.cuite))}, dynamique ${f(divLin(CA.dyn))} ; joueur dans l'ombre de l'obélisque : écart ${(dA * 100).toFixed(1)} %`);
  ok(sc <= scA * 1.15 && scD <= scDA * 1.15, `scintillement en roulant au plus 1,15 fois celui de la référence : chaussée ${sc.toFixed(3)} contre ${scA.toFixed(3)}, grandes dalles ${scD.toFixed(3)} contre ${scDA.toFixed(3)}`);
  const pire = Object.keys(VUES).map(n => [n, apres[n].appels - avant[n].appels, apres[n].triangles - avant[n].triangles]);
  // les plaques de fonte de l'étape 2 sont deux triangles chacune dans le maillage des bordures : rien d'autre ne s'ajoute
  const plus = 2 * (PL.length - (await plaques(Q)).length);
  ok(pire.every(x => x[1] <= 0 && x[2] <= plus), `ni draw call de plus, ni triangle de plus que les deux par plaque de fonte ajoutée (${plus}), vue par vue : ${pire.map(x => `${x[0]} ${x[1]} / ${x[2]}`).join(', ')}`);
  const S = await (await b.newContext({ viewport: { width: 2708, height: 800 } })).newPage(), uri = n => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, n)).toString('base64');
  await S.setContent(`<body style="margin:0;background:#111418;font:bold 34px Arial;color:#fff"><div style="padding:18px 20px;color:#ffd35c;font-size:40px">T81: the ground, game camera, phone size (667 x 297 @2x)</div>`
    + Object.keys(VUES).map(n => `<div style="display:flex">${['avant', 'apres'].map(k => `<div style="position:relative;width:1334px;margin:0 10px 20px"><img src="${uri(`${k}-${n}.jpg`)}" style="width:1334px;display:block"><div style="position:absolute;left:0;top:0;background:rgba(0,0,0,.72);padding:8px 16px">${k === 'avant' ? 'BEFORE' : 'AFTER'}: ${TITRES[n]}</div></div>`).join('')}</div>`).join('') + '</body>');
  await S.waitForTimeout(500); await S.screenshot({ path: path.join(dir, 'planche.jpg'), type: 'jpeg', quality: 86, fullPage: true });
  console.log('planche : ' + path.join(dir, 'planche.jpg'));
}
ok(erreurs.length === 0, `aucune erreur de page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`);
await b.close();
console.log(rate ? `${rate} ÉCHEC(S)` : 'T81 : tout est bon');
process.exit(rate ? 1 : 0);
