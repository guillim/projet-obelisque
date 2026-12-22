import { chromium } from 'playwright';
import fs from 'node:fs';
// Marche et course (T77) : ce qui fait une démarche humaine, mesuré sur les os (hanches, épaules, bras, tête, différences par personne),
// pieds tenus, et passages image par image (départs, arrêts, demi-tour, tout geste coupé en plein élan).
//   node test/marche.mjs [page]                  mesure une page (dist/index.html par défaut ; la page d'avant T77 doit échouer)
//   node test/marche.mjs --vues=<avant.html>     en plus : bandes avant / après sur une foulée, caméra de jeu de dos et de côté à 3 m (qa/marche/)
//       --jeu : seulement les moments de jeu réel (graine fixe) ; --film : en plus, images d'un film avant | après (qa/marche/film/)
const args = process.argv.slice(2), page = args.find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html', avant = args.find(a => a.startsWith('--vues='))?.slice(7);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
const ouvre = async f => { const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game); await p.addStyleTag({ content: '#hud,#gear,#joyhint,#joyzone,.pedal,#vig,#accueil{display:none!important}' });
  await p.evaluate(() => { const g = window.__game; g.clock(300000); g.step(2); g.render(); }); return p; };
const p = await ouvre(page);

const r = await p.evaluate(() => {
  const g = window.__game, P = g.people, J = P.probe(0), D = 180 / Math.PI, out = {};
  const PEL = 0, HEAD = 5, SH = [7, 11], EL = [8, 12], HAND = [9, 13], HIP = [14, 18], KNEE = [15, 19], FOOT = [16, 20], BALL = [17, 21];
  for (let i = 0; i < 60; i++) P.hide(i);
  const v3 = (S, b) => [S[b * 3], S[b * 3 + 1], S[b * 3 + 2]], ang = (a, c) => Math.acos(Math.max(-1, Math.min(1, (a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / Math.hypot(...a) / Math.hypot(...c))));
  const sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  // Une personne marche tout droit à la vitesse v pendant `sec` s, posée à 120 Hz ; on garde une foulée entière (entre deux passages du pied gauche devant le bassin)
  const foulee = (i, pf, v, sec, T0) => { P.hide(i); P.look(i, pf, 0x808080); P.probe(i); const S = [];
    for (let k = 0; k < sec * 120; k++) { P.pose(i, { x: i * 3 + v * k / 120, y: 0, h: 0, phase: 0, speed: v }, T0 + k / 120); S.push(Array.from(J)); }
    const d = S.map(s => s[FOOT[0] * 3] - s[FOOT[1] * 3]), up = []; for (let k = S.length - 1; k > 0 && up.length < 2; k--) if (d[k - 1] < 0 && d[k] >= 0) up.push(k);
    return { S: S.slice(up[1], up[0]), fin: (S.length - up[0]) / (up[0] - up[1]), hip: S[0][HIP[0] * 3 + 1] }; };
  const amp = a => (Math.max(...a) - Math.min(...a)) / 2, moy = a => a.reduce((x, y) => x + y, 0) / a.length;
  // phase (fraction de foulée) du premier harmonique d'une série prise sur une foulée
  const phase = a => { let c = 0, s = 0; a.forEach((x, k) => { c += x * Math.cos(2 * Math.PI * k / a.length); s += x * Math.sin(2 * Math.PI * k / a.length); }); return Math.atan2(s, c) / (2 * Math.PI); };
  const corr = (a, c) => { const ma = moy(a), mc = moy(c); let n = 0, da = 0, dc = 0; a.forEach((x, k) => { n += (x - ma) * (c[k] - mc); da += (x - ma) ** 2; dc += (c[k] - mc) ** 2; }); return n / Math.sqrt(da * dc + 1e-12); };
  const lit = S => { const yaw = (a, c) => S.map(s => Math.atan2(s[c * 3] - s[a * 3], s[c * 3 + 2] - s[a * 3 + 2]) * D);
    const bassin = yaw(HIP[0], HIP[1]), epaules = yaw(SH[0], SH[1]);
    const bras = k => S.map(s => { const u = sub(v3(s, EL[k]), v3(s, SH[k])); return Math.atan2(u[0], -u[1]) * D; }), coude = k => S.map(s => ang(sub(v3(s, EL[k]), v3(s, SH[k])), sub(v3(s, HAND[k]), v3(s, EL[k]))) * D);
    let retard = phase(coude(0)) - phase(bras(0)); retard -= Math.round(retard);
    const pied = S.map(s => s[FOOT[0] * 3] - s[FOOT[1] * 3]);
    return { pasBassin: corr(bassin, pied), pasEpaules: corr(epaules, pied), lacetBassin: amp(bassin), lacetEpaules: amp(epaules), opposition: corr(bassin, epaules), torsion: amp(bassin.map((x, k) => epaules[k] - x)),
      bascule: amp(S.map(s => Math.atan2(s[HIP[1] * 3 + 1] - s[HIP[0] * 3 + 1], s[HIP[1] * 3 + 2] - s[HIP[0] * 3 + 2]) * D)), deport: amp(S.map(s => s[PEL * 3 + 2])),
      bras: amp(bras(0)), coudeMin: Math.min(...coude(0)), coudeMax: Math.max(...coude(0)), coudeMoy: moy(coude(0)), retardCoude: retard,
      teteLaterale: amp(S.map(s => s[HEAD * 3 + 2])), teteAvant: amp(S.map(s => s[HEAD * 3] - s[PEL * 3])),
      penche: moy(S.map(s => Math.atan2(s[HEAD * 3] - s[PEL * 3], s[HEAD * 3 + 1] - s[PEL * 3 + 1]) * D)),
      mainEcart: moy(S.map(s => Math.abs(s[HAND[1] * 3 + 2]) - Math.abs(s[HIP[1] * 3 + 2]))) }; };
  const rond = o => { for (const k in o) o[k] = +o[k].toFixed(3); return o; };
  // 1. La démarche : marche (1,4 m/s), petite foulée (3,5) et sprint (6,2), profil 3
  const M = foulee(0, 3, 1.4, 8, 1000);
  out.marche = rond(lit(M.S));
  const C = foulee(0, 3, 6.2, 6, 1100), T = foulee(0, 3, 3.5, 6, 1200);
  out.sprint = rond({ ...lit(C.S), genou: Math.max(...C.S.map(s => Math.max(s[KNEE[0] * 3 + 1], s[KNEE[1] * 3 + 1]))) / C.hip });
  out.trot = rond({ ...lit(T.S), genou: Math.max(...T.S.map(s => Math.max(s[KNEE[0] * 3 + 1], s[KNEE[1] * 3 + 1]))) / T.hip });
  // 2. Différences par personne : 10 personnes du même profil parties au même instant, à la même vitesse. Où en est chacune dans sa foulée
  // au bout de 8 s (paires de voisins au même pas : à moins de 0,06 foulée ou en opposition exacte), et l'écart des balanciers de bras et des cadences.
  const G = []; for (let i = 0; i < 10; i++) { const f = foulee(i, 3, 1.4, 8, 1300); G.push({ fin: f.fin % 1, bras: lit(f.S).bras, n: f.S.length }); }
  let pareils = 0; for (let i = 0; i + 1 < G.length; i++) { let d = Math.abs(G[i].fin - G[i + 1].fin) % 0.5; d = Math.min(d, 0.5 - d); if (d < 0.06) pareils++; }
  out.groupe = { auMemePas: +(pareils / (G.length - 1)).toFixed(3), brasMin: +Math.min(...G.map(x => x.bras)).toFixed(2), brasMax: +Math.max(...G.map(x => x.bras)).toFixed(2),
    cadenceMin: Math.min(...G.map(x => x.n)), cadenceMax: Math.max(...G.map(x => x.n)) };
  out.groupe.brasEcart = +(out.groupe.brasMax - out.groupe.brasMin).toFixed(2); out.groupe.cadenceEcart = out.groupe.cadenceMax - out.groupe.cadenceMin;
  // 3. Pieds tenus : vitesse horizontale du point d'appui (cheville ou avant du pied à moins de 1,2 cm de sa hauteur de repos), 10 personnes, marche puis sprint (m/s, moyenne)
  const glisse = v => { let sum = 0, nb = 0;
    for (let i = 0; i < 10; i++) { P.hide(i); P.look(i, (i * 3) % 10, 0x808080); P.probe(i); P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 1400); const FB = [FOOT[0], BALL[0], FOOT[1], BALL[1]], lo = FB.map(q => J[q * 3 + 1]); let prev = null; P.hide(i);
      for (let k = 0; k < 480; k++) { const x = v * k / 60; P.pose(i, { x, y: 0, h: 0, phase: 0, speed: v }, 1500 + k / 60); const cur = FB.map((q, m) => [x + J[q * 3], J[q * 3 + 2], J[q * 3 + 1] - lo[m]]);
        if (prev && k > 120) for (const o of [0, 2]) { let m = Infinity; for (const c of [o, o + 1]) if (cur[c][2] < 0.012 && prev[c][2] < 0.012) m = Math.min(m, Math.hypot(cur[c][0] - prev[c][0], cur[c][1] - prev[c][1]) * 60); if (m < Infinity) { sum += m; nb++; } }
        prev = cur; } }
    return +(sum / nb).toFixed(4); };
  out.glisse = { marche: glisse(1.4), sprint: glisse(6.2) };
  // 4. Passages image par image, deux poses par pas de simulation, horloge décalée de ±2 ms : plus grand saut par image des mains et des pieds
  // par rapport au bassin (m). Départs, arrêts, demi-tour en marchant ; puis chaque geste coupé à 40 % de sa durée, à l'arrêt et en repartant.
  const sauts = {}, ou = {}, note = (nom, v, i, k) => { if (v > (sauts[nom] ?? 0)) { sauts[nom] = v; ou[nom] = i + '@' + k; } };
  const GESTES = [0, 1, 2, 3, 7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  for (let i = 0; i < 6; i++) {
    P.hide(i); P.look(i, (i * 3 + 1) % 10, 0x808080); const s = { x: i * 3, y: 0, h: 0, v: 0, th: 0 }; let t = 5000 + i * 7.3, prev = null, f = 0;
    const pas = (nom, n, o, cible = 0, acc = 4) => { for (let k = 0; k < n; k++, f++) {
      if (f % 2 === 0) { s.v += Math.max(-acc / 60, Math.min(acc / 60, cible - s.v)); s.h += (s.th - s.h) * 14 / 60; }
      s.x += s.v * Math.cos(s.h) / 120; s.y += s.v * Math.sin(s.h) / 120;
      t += 1 / 120 + (f % 3 - 1) * 0.002; const oo = typeof o === 'function' ? o(k / 120) : o;
      P.probe(i); P.pose(i, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v, ...oo }, t);
      // par rapport au bassin, dans le repère du monde (cap rendu) : un pied tenu au sol pendant que le corps tourne ne compte pas comme un saut
      const ch = Math.cos(J[66]), sh = Math.sin(J[66]), cur = [...HAND, ...FOOT].map(q => { const x = J[q * 3] - J[0], z = J[q * 3 + 2] - J[2]; return [x * ch + z * sh, J[q * 3 + 1] - J[1], z * ch - x * sh]; });
      if (prev && nom) cur.forEach((c, q) => note(nom + (q < 2 ? ' mains' : ' pieds'), Math.hypot(c[0] - prev[q][0], c[1] - prev[q][1], c[2] - prev[q][2]), i, k));
      prev = cur; } };
    pas('', 240, {});
    // durées décalées par personne : l'arrêt et le demi-tour tombent à des instants différents de la foulée
    pas('depart marche', 240, {}, 1.4); pas('marche', 240 + i * 23, {}, 1.4); pas('arret marche', 360, {}, 0);
    pas('depart sprint', 240, {}, 6.2, 34); pas('sprint', 240 + i * 11, {}, 6.2, 34); pas('arret sprint', 360, {}, 0, 34);
    pas('depart marche', 240 + i * 23, {}, 1.4); s.th = Math.PI; pas('demi-tour', 360, {}, 1.4); pas('arret marche', 360, {}, 0); s.th = s.h = 0; prev = null; P.hide(i);
    for (const a of GESTES) { const n = 29;
      pas('', n, u => ({ act: a, actT: u })); pas('geste remplace', 60, u => ({ act: 2, actT: u })); pas('', 240, {});
      pas('', n, u => ({ act: a, actT: u })); pas('geste coupe', 120, {}); pas('', 120, {});
      pas('', n, u => ({ act: a, actT: u })); pas('geste coupe en repartant', 120, {}, 1.4); pas('', 240, {}, 0); }
    pas('', 60, { hug: true }); pas('calin coupe', 120, {}); pas('', 120, {});
    pas('', 60, { selfie: 2 }); pas('selfie coupe', 120, {}); pas('', 120, {});
    pas('', 120, { loop: 2, loopT: 0.3 }); pas('boucle coupee', 120, {}); pas('', 120, {});
  }
  for (const k in sauts) sauts[k] = +sauts[k].toFixed(4);
  out.sauts = sauts; out.ou = ou;
  for (let i = 0; i < 12; i++) P.hide(i); P.probe(-1);
  return out;
});
console.log(JSON.stringify({ ...r, ou: undefined }, null, 1).replace(/\n\s+(?=[^"{}])/g, ' ').replace(/\n\s{2,}/g, '\n  '));

// 5. Les mains ne traversent ni les hanches ni les vêtements pendant le balancier, sur les 10 profils (du plus large au plus mince) et 8 personnes
// (chacune a son écart de bras). Demi-largeur du corps à chaque hauteur : silhouette vue de dos au téléobjectif, bras levés (boucle du concert),
// par différence entre l'image avec et sans la personne. Puis, en marche, quand le poignet ou le milieu de la main passe à hauteur du bassin
// son écart latéral au bassin moins la demi-largeur du corps à cette hauteur et à cette profondeur (ellipse), moins 1,5 cm de main : jamais négatif.
const MPP = 2 * 8 * Math.tan(6 * Math.PI / 180) / 780, mains = {};
for (let pf = 0; pf < 10; pf++) {
  const img = async on => { await p.evaluate(([pf, on]) => { const g = window.__game, P = g.people; for (let i = 0; i < 60; i++) P.hide(i);
    if (on) { P.look(0, pf, 0x808080); for (let k = 0; k <= 30; k++) P.pose(0, { x: -68.9, y: 40, h: 0, phase: 0, speed: 0, near: true, loop: 2, loopT: 0.3 }, 700 + k / 30); }
    g.shot(-68.9 - 8, 0.9, -40, -68.9, 0.9, -40, 12); }, [pf, on]); return (await p.screenshot({ type: 'png', clip: { x: 322, y: 0, width: 200, height: 390 } })).toString('base64'); };
  const A = await img(true), Bv = await img(false);
  mains[pf] = await p.evaluate(async ([A, Bv, MPP, pf]) => {
    const load = s => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/png;base64,' + s; });
    const px = async s => { const im = await load(s), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height); };
    const a = await px(A), c = await px(Bv), W = a.width, H = a.height, larg = new Float32Array(H);
    for (let y = 0; y < H; y++) { const dif = x => { const o = (y * W + x) * 4; return Math.abs(a.data[o] - c.data[o]) + Math.abs(a.data[o + 1] - c.data[o + 1]) + Math.abs(a.data[o + 2] - c.data[o + 2]) > 14; };
      // bords : premier et dernier points de la rangée où trois pixels de suite diffèrent (un pantalon de la couleur du sol troue la silhouette)
      let l = 2; while (l < W - 2 && !(dif(l) && dif(l - 1) && dif(l - 2))) l++; let r = W - 3; while (r > 2 && !(dif(r) && dif(r + 1) && dif(r + 2))) r--; larg[y] = r > l ? (r - l + 3) / 2 * MPP : 0; }
    const demi = h => larg[Math.max(0, Math.min(H - 1, Math.round(H / 2 - (h - 0.9) / MPP)))];
    const g = window.__game, P = g.people, J = P.probe(0), marge = { marche: Infinity, course: Infinity }; let hanche = 0;
    // le corps à cette hauteur : une ellipse, demi-largeur de la silhouette, 13 cm de demi-profondeur autour des hanches
    for (const [nom, v] of [['marche', 1.4], ['course', 3.5], ['course', 6.2]]) for (let i = 0; i < 8; i++) { P.hide(i); P.look(i, pf, 0x808080); P.probe(i);
      for (let k = 0; k < 300; k++) { P.pose(i, { x: i * 3 + v * k / 60, y: 0, h: 0, phase: 0, speed: v }, 800 + k / 60); if (k < 180) continue;
        hanche = Math.max(hanche, demi(J[14 * 3 + 1])); const cx = (J[14 * 3] + J[18 * 3]) / 2;
        for (const [e, w] of [[8, 9], [12, 13]]) { const d = [0, 1, 2].map(q => J[w * 3 + q] - J[e * 3 + q]), n = Math.hypot(...d);
          for (const u of [0, 0.08]) { const pt = [0, 1, 2].map(q => J[w * 3 + q] + d[q] / n * u), dx = (pt[0] - cx) / 0.13; if (Math.abs(dx) < 1) marge[nom] = Math.min(marge[nom], Math.abs(pt[2] - J[2]) - demi(pt[1]) * Math.sqrt(1 - dx * dx) - 0.015); } } }
      P.hide(i); }
    P.probe(-1); return { hanche: +hanche.toFixed(3), marche: +marge.marche.toFixed(3), course: +marge.course.toFixed(3) }; }, [A, Bv, MPP, pf]);
}
r.mains = { marche: Math.min(...Object.values(mains).map(m => m.marche)), course: Math.min(...Object.values(mains).map(m => m.course)), hancheMin: Math.min(...Object.values(mains).map(m => m.hanche)), hancheMax: Math.max(...Object.values(mains).map(m => m.hanche)) };
console.log('mains et hanches par profil (demi-largeur à la hanche, marge la plus faible, m) :', JSON.stringify(mains));

// Planchers et plafonds : placés entre la mesure de la page d'avant T77 (e722919) et celle-ci, même scénario (tableau dans PROGRESS.md, T77).
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('ÉCHEC', m); } };
const SEUILS = JSON.parse(fs.readFileSync(new URL('./marche-seuils.json', import.meta.url), 'utf8'));
const lire = ch => ch.split('.').reduce((o, k) => o?.[k], r);
for (const [ch, [min, max]] of Object.entries(SEUILS)) { const v = lire(ch); ok(v !== undefined && (min === null || v >= min) && (max === null || v <= max), `${ch} = ${v}, attendu ${min ?? '−∞'} … ${max ?? '+∞'}`); }
ok(!errs.length, 'erreurs de page : ' + errs.join(' | '));

if (avant) {
  // Bandes : la même personne, même trajectoire, même instant du cycle, sur la page d'avant et sur celle-ci ; 8 images sur une foulée.
  const pages = [await ouvre(avant), p], HX = -68.9, HY = 40, CW = 170, CH = 260, N = 8;
  const CAS = { walk: { v: 1.4, acc: 4, pas: 0.135, pf: [3, 6] }, jog: { v: 3.5, acc: 12, pas: 0.085, pf: [3] }, sprint: { v: 6.2, acc: 34, pas: 0.058, pf: [3, 6] },
    'start-stop-walk': { v: 1.4, acc: 4, at: [2.0, 2.12, 2.24, 2.36, 4.0, 4.15, 4.3, 4.5], stop: 4, pf: [3] }, 'start-stop-sprint': { v: 6.2, acc: 34, at: [2.0, 2.08, 2.16, 2.26, 4.0, 4.08, 4.18, 4.4], stop: 4, pf: [3] } };
  const CAMS = { 'game camera, from behind': { clip: { x: 382, y: 172, width: 85, height: 130 } }, 'side, 3 m': { clip: { x: 295, y: 0, width: 255, height: 390 } } };
  fs.mkdirSync('../qa/marche', { recursive: true });
  for (const [nom, c] of Object.entries(args.includes('--jeu') ? {} : CAS)) for (const pf of c.pf) {
    const rows = [], at = c.at ?? Array.from({ length: N }, (_, k) => 5 + k * c.pas);
    for (const cam of Object.keys(CAMS)) for (const pg of pages) {
      const imgs = [];
      await pg.evaluate(([pf, HX, HY, c]) => { const P = window.__game.people; for (let i = 0; i < 60; i++) P.hide(i); P.look(0, pf, 0x4060a0);
        const s = { x: HX, y: HY, h: 0, v: 0 }; window.__traj = [];
        for (let k = 0; k < 420; k++) { const cible = k / 60 > 2 && !(c.stop && k / 60 > c.stop) ? c.v : 0; s.v += Math.max(-c.acc / 60, Math.min(c.acc / 60, cible - s.v)); s.x += s.v / 60; window.__traj.push({ ...s }); }
        window.__k = 0; P.debug(0, 0.25); }, [pf, HX, HY, c]);
      for (const t of at) {
        await pg.evaluate(([t, side]) => { const g = window.__game, P = g.people, tr = window.__traj, k1 = Math.round(t * 60);
          for (; window.__k <= k1; window.__k++) { const s = tr[window.__k]; P.pose(0, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v, near: true }, 900 + window.__k / 60); }
          const s = tr[k1];
          if (side) g.shot(s.x, 1.3, -s.y + 3, s.x, 0.95, -s.y, 34); else g.shot(s.x - 6, 2.9, -s.y, s.x + 2, 1.5, -s.y, 60); }, [t, cam.startsWith('side')]);
        imgs.push((await pg.screenshot({ type: 'jpeg', quality: 90, clip: CAMS[cam].clip })).toString('base64'));
      }
      rows.push({ label: `${pg === pages[0] ? 'TODAY' : 'NEW'} · ${cam}`, imgs });
    }
    const url = await p.evaluate(async ([rows, CW, CH, titre]) => {
      const load = s => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + s; });
      const n = rows[0].imgs.length, cv = document.createElement('canvas'); cv.width = CW * n; cv.height = (CH + 26) * rows.length + 34; const x = cv.getContext('2d');
      x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText(titre, 8, 25);
      for (let r = 0; r < rows.length; r++) { const y = 34 + r * (CH + 26); x.font = 'bold 19px sans-serif'; x.fillStyle = rows[r].label.startsWith('NEW') ? '#8f8' : '#fc8'; x.fillText(rows[r].label, 8, y + 20);
        for (let i = 0; i < n; i++) { const im = await load(rows[r].imgs[i]), k = Math.min(CW / im.width, CH / im.height); x.drawImage(im, i * CW + (CW - im.width * k) / 2, y + 26, im.width * k, im.height * k); } }
      return cv.toDataURL('image/jpeg', 0.86); }, [rows, CW, CH, `${nom}, profile ${pf}: one stride, left to right`]);
    fs.writeFileSync(`../qa/marche/${nom}-p${pf}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log('planche', `qa/marche/${nom}-p${pf}.jpg`);
  }
}
if (avant) {
  // Moments de jeu réel, même graine sur les deux pages : le joueur marche (manette à un quart) puis court (à fond), vu par la caméra du jeu ;
  // puis il s'arrête au bord du chemin d'un piéton qui traverse la vue. Planches qa/marche/play-*.jpg.
  const ouvreJeu = async f => { const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(() => { let a = 20261222; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e))); await pg.goto('file://' + f + '#test'); await pg.waitForFunction(() => window.__game);
    await pg.addStyleTag({ content: '#hud,#gear,#joyhint,#joy,.pedal,#vig,#accueil{display:none!important}' }); return pg; };
  const JOUEUR = { x: 337, y: 150, width: 170, height: 200 }, BANDE = { x: 222, y: 90, width: 400, height: 230 }, vues = [], place = {};
  for (const f of [avant, page]) { const pg = await ouvreJeu(f), o = { walk: [], run: [], peds: [] }; vues.push(o);
    const pas = n => pg.evaluate(n => { const g = window.__game; for (let k = 0; k < n; k++) { window.__ms = (window.__ms ?? 300000) + 1000 / 60; g.clock(window.__ms); g.step(1); g.render(); } }, n);
    const vue = async clip => (await pg.screenshot({ type: 'jpeg', quality: 90, clip, timeout: 120000 })).toString('base64');
    // manette à un quart de sa course : événements de pointeur fabriqués (la capture du pointeur, sans objet ici, est neutralisée)
    const manette = dy => pg.evaluate(dy => { const z = document.getElementById('joyzone'), ev = (t, y) => z.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: 150, clientY: y, bubbles: true })); z.setPointerCapture = () => {};
      if (dy) { ev('pointerdown', 250); ev('pointermove', 250 - dy); } else ev('pointerup', 250); }, dy);
    const place0 = () => pg.evaluate(() => window.__game.setWalker({ x: -68.9, y: 40, vx: 0, vy: 0, h: 0 }, 0));
    await pas(5); await place0(); await pas(25); await manette(13);
    await pas(170); for (let k = 0; k < 4; k++) { o.walk.push(await vue(JOUEUR)); await pas(9); }
    await manette(0); await pas(40); await place0(); await pas(20); await pg.keyboard.down('ArrowUp'); await pas(70); for (let k = 0; k < 4; k++) { o.run.push(await vue(JOUEUR)); await pas(5); }
    await pg.keyboard.up('ArrowUp'); await pas(60);
    if (!place.h) Object.assign(place, await pg.evaluate(() => { const g = window.__game; let best = 0, bv = 0;
      for (let i = 0; i < 36; i++) { const s = g.peds[i].st, v = Math.hypot(s.vx, s.vy); if (v > bv && v < 2) { bv = v; best = i; } }
      const s = g.peds[best].st, h = Math.atan2(s.vy, s.vx), c = Math.cos(h), n = Math.sin(h); return { x: s.x + c * 2 + n * 4, y: s.y + n * 2 - c * 4, h: h + Math.PI / 2, v: bv }; }));
    await pg.evaluate(o => window.__game.setWalker({ x: o.x, y: o.y, vx: 0, vy: 0, h: o.h }, o.h), place);
    await pas(20); for (let k = 0; k < 4; k++) { o.peds.push(await vue(BANDE)); await pas(14); }
    await pg.context().close(); }
  const planche = (nom, rows, CW, CH, titre) => p.evaluate(async ([rows, CW, CH, titre]) => {
    const load = s => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + s; });
    const n = rows[0].imgs.length, cv = document.createElement('canvas'); cv.width = CW * n; cv.height = (CH + 30) * rows.length + 38; const x = cv.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.font = 'bold 24px sans-serif'; x.fillText(titre, 8, 28);
    for (let r = 0; r < rows.length; r++) { const y = 38 + r * (CH + 30); x.font = 'bold 22px sans-serif'; x.fillStyle = rows[r].label.startsWith('NEW') ? '#8f8' : '#fc8'; x.fillText(rows[r].label, 8, y + 23);
      for (let i = 0; i < n; i++) x.drawImage(await load(rows[r].imgs[i]), i * CW, y + 30, CW, CH); }
    return cv.toDataURL('image/jpeg', 0.88); }, [rows, CW, CH, titre]).then(url => { fs.writeFileSync(`../qa/marche/${nom}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log('planche', `qa/marche/${nom}.jpg`); });
  await planche('play-player', [{ label: 'TODAY · player walking', imgs: vues[0].walk }, { label: 'NEW · player walking', imgs: vues[1].walk }, { label: 'TODAY · player running', imgs: vues[0].run }, { label: 'NEW · player running', imgs: vues[1].run }], 340, 400, 'Real play, game camera, same seed: the player from behind (phone pixels)');
  await planche('play-pedestrians', [0, 2].flatMap(k => [{ label: 'TODAY · pedestrian crossing the view', imgs: vues[0].peds.slice(k, k + 2) }, { label: 'NEW · pedestrian crossing the view', imgs: vues[1].peds.slice(k, k + 2) }]), 680, 391, 'Real play, game camera, same seed: the player stands, pedestrians pass');
}
if (avant && args.includes('--film')) {
  // Film : avant | après, de dos à la caméra de jeu et de côté à 3 m, 30 images par seconde. Images dans qa/marche/film/ ; montage par ffmpeg (commande affichée).
  const pages = [await ouvre(avant), p], HX = -68.9, HY = 40; fs.mkdirSync('../qa/marche/film', { recursive: true });
  for (const [nom, v, acc] of [['walk', 1.4, 4], ['sprint', 6.2, 34]]) {
    for (const pg of pages) await pg.evaluate(([HX, HY]) => { const P = window.__game.people; for (let i = 0; i < 60; i++) P.hide(i); P.look(0, 3, 0x4060a0); window.__s = { x: HX, y: HY, h: 0, v: 0 }; window.__k = 0; P.debug(0, 0.25); }, [HX, HY]);
    for (let fr = 0; fr < 105; fr++) { const tuiles = [];
      for (const side of [false, true]) for (const pg of pages) {
        await pg.evaluate(([side, v, acc, fr]) => { const g = window.__game, P = g.people, s = window.__s;
          if (!side) for (let k = 0; k < 2; k++, window.__k++) { const t = window.__k / 60, cible = t > 0.5 && t < 2.6 ? v : 0; s.v += Math.max(-acc / 60, Math.min(acc / 60, cible - s.v)); s.x += s.v / 60; P.pose(0, { x: s.x, y: s.y, h: 0, phase: 0, speed: s.v, near: true }, 900 + window.__k / 60); }
          if (side) g.shot(s.x, 1.3, -s.y + 3, s.x, 0.95, -s.y, 34); else g.shot(s.x - 6, 2.9, -s.y, s.x + 2, 1.5, -s.y, 60); }, [side, v, acc, fr]);
        tuiles.push((await pg.screenshot({ type: 'jpeg', quality: 90, clip: side ? { x: 295, y: 0, width: 255, height: 390 } : { x: 337, y: 107, width: 170, height: 260 } })).toString('base64')); }
      const url = await p.evaluate(async tuiles => { const load = s => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + s; });
        const cv = document.createElement('canvas'); cv.width = 1360; cv.height = 560; const x = cv.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, 1360, 560); x.font = 'bold 26px sans-serif';
        for (let k = 0; k < 4; k++) { x.drawImage(await load(tuiles[k]), k * 340, 40, 340, 520); x.fillStyle = k % 2 ? '#8f8' : '#fc8'; x.fillText((k % 2 ? 'NEW' : 'TODAY') + (k < 2 ? ' · game camera' : ' · side, 3 m'), k * 340 + 8, 30); }
        return cv.toDataURL('image/jpeg', 0.9); }, tuiles);
      fs.writeFileSync(`../qa/marche/film/${nom}-${String(fr).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')); }
    console.log(`ffmpeg -y -framerate 30 -i qa/marche/film/${nom}-%03d.jpg -pix_fmt yuv420p qa/marche/${nom}.mp4`);
  }
}
console.log(fail ? fail + ' contrôle(s) en échec' : 'marche : tous les contrôles passent');
await b.close(); if (fail) process.exit(1);
