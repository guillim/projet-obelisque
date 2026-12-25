// T84 : des façades qui ont de la profondeur. Page ouverte en fichier (#test, sans paquet), 667 × 297 à dpr 2.
// Contrôles (chacun échoue sur la page d'avant T84 : --page=<ancienne page>) :
//  1. palais nord vu de face à hauteur de loggia : le haut des fûts est à l'ombre de l'entablement (il garde la part de lumière de
//     l'ombre d'un mur, relevée par la place au soleil, T322) ; le mur du fond est à l'ombre, calcaire chaud (T322) ; ses vitres ne
//     sont pas un aplat bleu ciel mais restent plus bleues que leur mur ;
//  2. galerie derrière les arcades : une porte sombre au fond, au niveau lointain (peinte) comme au niveau proche (en relief) ;
//  3. bascule du relief à 45 m, pas de 20 cm, aller et retour : une bascule à l'aller (sous 45 m), une au retour (au-delà de
//     47,5 m), aucune dans les allers-retours autour de chaque seuil, et le saut d'image des deux bascules reste dans celui des
//     autres pas de la même marche ;
//  4. palais de la rive gauche à la caméra du jeu : ses douze colonnes se détachent du fond sombre ;
//  5. avec --base : draw calls et triangles contre la page de référence, vue par vue.
// Usage : node test/t84.mjs [--base=<index.html de référence>] [--page=<index.html à contrôler, dist/ par défaut>] [--vues]
// --vues : captures dans qa/t84/. Contrôles : 9 sans --base, 10 avec.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
import path from 'node:path';

const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const base = arg('base'), page = arg('page') ?? path.join(process.cwd(), 'dist', 'index.html'), avecVues = process.argv.includes('--vues');
// plan de façade et axe du palais est (shared/map-data.ts : OSM_REF.north), rive gauche (OSM_REF.south.farBankY)
const FY = 174.84, PAL = (11.61 + 105.76) / 2, RIVE = -337.94 - 14;
// [x, y, cap] : caméra de jeu derrière le joueur ; 7 nombres : caméra fixe [x, y, hauteur, cible x, cible y, hauteur cible, champ]
const VUES = { start: [24.5, -45, 2.3], palais10: [52, 164.8, 1.25], palais30: [46, 144.8, 1.15], fleuve: [8, -150, -1.5708], ballon: [10, 70, 15, 58, 176, 9, 50] };
const dir = path.join(process.cwd(), '..', 'qa', 't84'); fs.mkdirSync(dir, { recursive: true });
const b = await lancer(), erreurs = [];
let rate = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + m); if (!c) rate++; };

async function ouvrir(f) {
  const p = await (await b.newContext({ viewport: { width: 667, height: 297 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => erreurs.push(String(e)));
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(4000);
  await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
  await p.evaluate(() => { window.__t = 1e6; const g = window.__game; g.setProfile(0); g.setColor(0x4477aa);
    const gl = g.renderer.getContext(), info = () => { const i = g.renderer.info.render; return { calls: i.calls, triangles: i.triangles }; };
    window.__pose = ([x, y, h], pas = 40) => { g.setWalker({ x, y, h, vx: 0, vy: 0 }, h);
      for (let i = 0; i < pas; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); const r = info(); g.render(); return r; };
    // caméra fixe ; le joueur est posé en `j` (c'est lui qui décide du niveau de détail des façades)
    window.__fixe = ([x, y, h, tx, ty, th, fov], j = [x, y - 6, 0]) => { window.__pose(j, 4); g.shot(x, h, -y, tx, th, -ty, fov); g.shot(x, h, -y, tx, th, -ty, fov); return info(); };
    window.__vue = v => v.length === 7 ? window.__fixe(v) : window.__pose(v);
    const lire = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return { W, H, px }; };
    // point du monde (x, y de la simulation, hauteur) → pixel du tampon (origine en bas à gauche, comme readPixels)
    const pixel = ([x, y, h], W, H) => { const v = new g.camera.position.constructor(x, h, -y).project(g.camera); return [(v.x + 1) / 2 * W, (v.y + 1) / 2 * H]; };
    // moyenne (r, v, b en linéaire) d'un disque de `r` pixels autour de chaque point du monde, sur l'image qui vient d'être rendue
    window.__sondes = (pts, r = 3) => { const { W, H, px } = lire(), lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return pts.map(q => { const [u, v] = pixel(q, W, H), s = [0, 0, 0]; let n = 0;
        for (let j = Math.round(v - r); j <= v + r; j++) for (let i = Math.round(u - r); i <= u + r; i++) { if (i < 0 || j < 0 || i >= W || j >= H || (i - u) ** 2 + (j - v) ** 2 > r * r) continue; const o = (j * W + i) * 4; s[0] += lin(px[o]); s[1] += lin(px[o + 1]); s[2] += lin(px[o + 2]); n++; }
        return n ? s.map(c => c / n) : null; }); };
    // marche vers la façade : à chaque pas, le relief proche est-il dessiné, et l'écart moyen avec l'image du pas d'avant dans le
    // rectangle d'écran des arcades du palais est (coins du monde `boite`)
    let avant = null, cadre = null;
    window.__pasRaz = () => { avant = cadre = null; };
    window.__pas = ([x, y, h], boite) => { g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); g.step(1); g.render(); g.render();
      const { W, H, px } = lire(), c = boite.map(q => pixel(q, W, H));
      // rectangle d'écran fixé au premier pas : d'un pas à l'autre on compare les mêmes pixels
      cadre ??= [Math.max(0, Math.floor(Math.min(...c.map(q => q[0])))), Math.min(W, Math.ceil(Math.max(...c.map(q => q[0])))), Math.max(0, Math.floor(Math.min(...c.map(q => q[1])))), Math.min(H, Math.ceil(Math.max(...c.map(q => q[1]))))];
      const [u0, u1, v0, v1] = cadre;
      const z = new Uint8Array((u1 - u0) * (v1 - v0) * 3); let k = 0, e = 0;
      for (let j = v0; j < v1; j++) for (let i = u0; i < u1; i++) { const o = (j * W + i) * 4; z[k++] = px[o]; z[k++] = px[o + 1]; z[k++] = px[o + 2]; }
      if (avant && avant.length === z.length) { for (let i = 0; i < z.length; i++) e += Math.abs(z[i] - avant[i]); e /= z.length; } else e = -1;
      avant = z; const m = g.scene.getObjectByName('t48-relief');
      return { relief: !!m && m.visible, plage: m ? m.geometry.drawRange.count : 0, ecart: e, pixels: z.length / 3 }; }; });
  return p;
}
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], f = (x, n = 3) => +x.toFixed(n);
const P = await ouvrir(page);
// budgets d'abord, sur une page qui n'a encore rien joué, comme la référence
const compter = async p => { const r = {}; for (const [n, v] of Object.entries(VUES)) { r[n] = await p.evaluate(v => window.__vue(v), v); if (avecVues && p === P) await p.screenshot({ path: path.join(dir, n + '.png') }); } return r; };
const A = await compter(P);

// --- 1. Loggia et colonnes du palais est, de face, à hauteur de loggia (55 m : niveau lointain) ---
{ const [mi, haut, mur, vitre] = await P.evaluate(([cam, pts]) => { window.__fixe(cam); return window.__sondes(pts); },
    [[PAL, 120, 13, PAL, FY + 6, 13, 30], [[PAL + 2.75, FY + 0.31, 12], [PAL + 2.75, FY + 0.33, 18.5], [PAL + 1.6, FY + 6, 11], [PAL, FY + 6, 11]]]);
  const br = c => c[2] / c[0], kH = lum(haut) / lum(mi), kM = lum(mur) / lum(mi), s8 = c => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  // T322 : bornes calculées depuis `RELEVE.jour` (facades.ts), pas encore relues dans un navigateur
  ok(kH > 0.4 && kH < 0.72, `haut des fûts à l'ombre de l'entablement : il garde 40 à 72 % de la lumière du fût au soleil — ${f(kH)}`);
  ok(br(haut) / br(mi) < 0.95, `cette ombre est plus chaude que le fût au soleil (bleu / rouge au plus 0,95 fois le sien) — ${f(br(haut) / br(mi))}`);
  ok(kM > 0.5 && kM < 0.85 && br(mur) / br(mi) < 0.95, `mur de la loggia à l'ombre : 50 à 85 % de la lumière du fût au soleil, calcaire chaud (bleu / rouge au plus 0,95 fois celui du fût) — ${f(kM)}, ${f(br(mur) / br(mi))}`);
  const v8 = vitre.map(s8), cielPur = v8[2] > 150 && v8[2] - v8[0] > 50;
  ok(!cielPur && br(vitre) > br(mur), `vitres de la loggia : pas un aplat bleu ciel (critère de reflets.mjs), mais plus bleues que leur mur — ${v8}, bleu / rouge ${f(br(vitre))} contre ${f(br(mur))}`);
  if (avecVues) await P.screenshot({ path: path.join(dir, 'loggia-face.png') }); }

// --- 2. Galerie : porte sombre au fond de l'arcade, niveau lointain (60 m, peinte sur le plan de façade) et proche (20 m, 1,6 m derrière) ---
{ const r = [];
  for (const [d, prof] of [[60, 0], [20, 1.56]]) for (const baie of [8, 5]) { const xc = PAL - 48 + (baie + 0.5) * 96 / 17;
    r.push(await P.evaluate(([cam, j, pts]) => { window.__fixe(cam, j); const m = window.__game.scene.getObjectByName('t48-relief'), s = window.__sondes(pts, 2); return { relief: !!m && m.visible, s }; },
      [[xc, FY - d, 1.7, xc, FY, 2.2, 40], [xc, FY - d, Math.PI / 2], [[xc + 0.42, FY + prof, 1.8], [xc + 1.27, FY + prof, 1.8]]]));
    if (avecVues && baie === 8) await P.screenshot({ path: path.join(dir, `galerie-${d}.png`) }); }
  const k = r.map(q => lum(q.s[0]) / lum(q.s[1]));
  ok(!r[0].relief && !r[1].relief && Math.max(k[0], k[1]) < 0.6, `galerie au niveau lointain (60 m) : le vantail de la porte garde moins de 60 % de la lumière du fond à côté de lui (deux arcades) — ${k.slice(0, 2).map(q => f(q, 2))}`);
  ok(r[2].relief && r[3].relief && Math.max(k[2], k[3]) < 0.6, `galerie au niveau proche (20 m, relief) : de même — ${k.slice(2).map(q => f(q, 2))}`); }

// --- 3. Bascule à 45 m (hystérésis 2,5 m), pas de 20 cm, caméra du jeu, face au palais est ---
{ const ds = [], pas = (a, z) => { for (let d = a; a > z ? d > z - 1e-6 : d < z + 1e-6; d += a > z ? -0.2 : 0.2) ds.push(+d.toFixed(2)); };
  pas(46.05, 44.85); ds.push(45.05, 44.85, 45.05, 44.85); pas(45.05, 47.65); ds.push(47.45, 47.65, 47.45, 47.65);
  const boite = [[PAL - 48, FY, 0], [PAL + 48, FY, 0], [PAL - 48, FY, 7], [PAL + 48, FY, 7]];
  const s = await P.evaluate(([ds, x, fy, boite]) => { window.__pose([x, fy - 70, Math.PI / 2], 4); window.__pose([x, fy - ds[0], Math.PI / 2], 20); window.__pasRaz(); return ds.map(d => window.__pas([x, fy - d, Math.PI / 2], boite)); }, [ds, PAL, FY, boite]);
  const bascules = [], autres = [];
  for (let i = 1; i < s.length; i++) { if (s[i].relief !== s[i - 1].relief || s[i].plage !== s[i - 1].plage) bascules.push({ i, de: ds[i - 1], a: ds[i], ecart: s[i].ecart }); else autres.push(s[i].ecart); }
  autres.sort((a, c) => a - c); const med = autres[autres.length >> 1], pire = Math.max(...bascules.map(q => q.ecart), 0);
  ok(bascules.length === 2 && bascules[0].de === 45.05 && bascules[0].a === 44.85 && bascules[1].de === 47.45 && bascules[1].a === 47.65 && bascules[0].i < 8,
    `une bascule à l'aller (45,05 → 44,85 m) et une au retour (47,45 → 47,65 m), aucune dans les allers-retours de 20 cm autour des deux seuils — ${JSON.stringify(bascules.map(q => [q.de, q.a]))}`);
  // seuil tiré de la marche elle-même : un pas de 20 cm sans bascule change l'image de `med` niveaux en moyenne dans le rectangle des arcades
  ok(bascules.length === 2 && pire <= 2 * med, `le saut d'image aux deux bascules reste sous 2 fois celui d'un pas ordinaire de la même marche — ${f(pire)} contre ${f(med)} (médiane de ${autres.length} pas, ${s[1].pixels} pixels)`); }

// --- 4. Palais de la rive gauche à la caméra du jeu (200 m) : colonnes claires sur fond sombre ---
{ const cols = Array.from({ length: 12 }, (_, k) => [-28.8 + k * 57.6 / 11, RIVE - 8 + 6.3 + 1, 14]), vides = Array.from({ length: 11 }, (_, k) => [-28.8 + (k + 0.5) * 57.6 / 11, RIVE - 8 + 3, 14]);
  const s = await P.evaluate(([v, pts]) => { window.__vue(v); return window.__sondes(pts, 1.5); }, [VUES.fleuve, [...cols, ...vides]]);
  const moy = a => a.reduce((t, c) => t + lum(c), 0) / a.length, k = moy(s.slice(0, 12)) / moy(s.slice(12));
  ok(k > 5, `rive gauche : les douze colonnes renvoient plus de 5 fois la lumière du fond entre elles — ${f(k, 2)}`); }

// --- 5. Budgets vue par vue, contre la référence ---
console.log('vues : ' + Object.entries(A).map(([n, r]) => `${n} ${r.calls} appels ${r.triangles} triangles`).join(' ; '));
if (base) { const Bp = await ouvrir(base), B = await compter(Bp), pb = Object.keys(VUES).filter(n => A[n].calls > B[n].calls || A[n].triangles > B[n].triangles + 3000);
  ok(!pb.length, `aucun draw call de plus et au plus 3 000 triangles de plus que la référence, vue par vue — ${Object.keys(VUES).map(n => `${n} ${A[n].calls - B[n].calls >= 0 ? '+' : ''}${A[n].calls - B[n].calls} / ${A[n].triangles - B[n].triangles >= 0 ? '+' : ''}${A[n].triangles - B[n].triangles}`).join(' ; ')}`); }
await b.close();
ok(!erreurs.length, `aucune erreur de page — ${erreurs.slice(0, 2)}`);
console.log(rate ? `ÉCHEC : ${rate} contrôle(s)` : 't84 : tous les contrôles passent');
process.exit(rate ? 1 : 0);
