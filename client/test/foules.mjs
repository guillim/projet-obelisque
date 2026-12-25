// T78 — corps des foules (ambiance et concert) : node test/foules.mjs [page.html]
// Budgets des douze maillages (aucune texture), tenues sans jumeaux voisins (mesuré contre la règle d'avant rejouée sur la même
// scène), hauts vifs rares, maintiens variés à l'arrêt, tenue gardée par une personne tirée de la foule, seuils de niveau à
// hystérésis (pas de 0,2 m, aller et retour). Une page d'avant T78 échoue (pas de crochet `foule`).
import { lancer } from './navigateur.mjs';
const html = process.argv[2] ?? process.cwd() + '/dist/index.html';
const b = await lancer();
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + html + '#test');
await p.waitForFunction(() => window.__game);
let bad = 0, n = 0; const check = (name, ok, info = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${name} ${info}`); };
if (!await p.evaluate(() => !!window.__game.foule)) { console.log('ÉCHEC page sans les corps de foule de T78 (crochet foule absent)'); await b.close(); process.exit(1); }
await p.evaluate(() => { const g = window.__game; window.__t = performance.now(); window.__tick = (n) => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); }; });

// 1. Maillages : 7 modèles × 3 niveaux (4 avant T303), plus le niveau fin de T371 (rangé en dernier, jamais dessiné sans le paquet), budgets de triangles, aucune texture sans le paquet (T96 : avec lui, l'atlas de leur modèle)
await p.evaluate(() => { window.__game.setWalker({ x: 71, y: -55, h: -1.5708, vx: 0, vy: 0 }, -1.5708); window.__tick(30); });
const e = await p.evaluate(() => window.__game.foule.etat());
// T303 : sept modèles (g.foule.modeles), rangés niveau par niveau
const NM = await p.evaluate(() => window.__game.foule.modeles.length);
const BUDGET = [770, 300, 110], parNiveau = [0, 1, 2].map(t => e.tris.slice(t * NM, t * NM + NM));
check('trois maillages de foule par modèle (sept modèles) et un niveau fin vide, sans texture quand le paquet des personnes proches manque', NM === 7 && e.tris.length === 4 * NM && e.n.slice(3 * NM).every(k => k === 0) && e.texture === false, JSON.stringify(e.tris));
check('triangles par niveau : au plus 770 / 300 / 110, au moins 90 % du budget', parNiveau.every((l, t) => l.every(x => x <= BUDGET[t] && x >= 0.9 * BUDGET[t])), JSON.stringify(parNiveau));

// 2. Tenues : jumeaux voisins (même modèle à moins de 3 m, même haut ; marcheurs à part, leur place change), contre la règle d'avant (crowd.shirt) rejouée sur la même scène
const T = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, f = g.foule.tenues, N = 13; let neuf = 0, vieux = 0, paires = 0, rang = 0, memeTout = 0;
  for (let i = 0; i < c.n; i++) for (let j = 0; j < i; j++) { if (c.pf[i] !== c.pf[j] || (i >= g.AMB0 && c.amb.kind[i]) || (j >= g.AMB0 && c.amb.kind[j])) continue; const d = Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]); if (d >= 3) continue; paires++;
    const haut = f.haut[i] === f.haut[j], chev = [6, 7, 8, 9].every(k => f.t[i * N + k] === f.t[j * N + k]);
    if (haut) neuf++; if (c.shirt[i] === c.shirt[j]) vieux++; if (haut && chev) memeTout++; if (haut && d < 1.5 && i < g.AMB0) rang++; }
  const vifs = [0xd6483e, 0xe0ae3c, 0x38b4ac], nv = Array.from(f.haut).filter(h => vifs.includes(h)).length;
  const arr = [], maint = {}; let parle = 0, marcheursSimples = true;
  for (let i = g.AMB0; i < c.n; i++) { const m = f.t[i * N + 12]; if (c.amb.kind[i]) { if (m !== 3) marcheursSimples = false; continue; } if (c.loop[i] === 4) { parle++; continue; } arr.push(i); maint[m] = (maint[m] ?? 0) + 1; }
  let vois = 0, memes = 0; for (const i of arr) for (const j of arr) if (j < i && Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) < 4) { vois++; if (f.t[i * N + 12] === f.t[j * N + 12]) memes++; }
  const tailles = Array.from({ length: c.n }, (_, i) => f.t[i * N + 10]);
  return { n: c.n, paires, neuf, vieux, memeTout, rang, nv, maint, parle, marcheursSimples, vois, memes, tMin: Math.min(...tailles), tMax: Math.max(...tailles) }; });
// un tiers (un sixième avant que les cheveux passent devant le haut, relecture du 22 déc. : 11 contre 40)
check('jumeaux voisins : au plus un tiers de ceux de la règle d\'avant', T.neuf * 3 <= T.vieux, `${T.neuf} paires au même haut sur ${T.paires} (règle d'avant : ${T.vieux}), ${T.memeTout} au même haut et aux mêmes cheveux`);
check('concert : aucun voisin à moins de 1,5 m du même modèle et au même haut', T.rang === 0, `${T.rang}`);
check('hauts vifs : quelques-uns, au plus 5 % de la foule', T.nv >= 3 && T.nv <= 0.05 * T.n, `${T.nv} sur ${T.n}`);
const nbM = Object.keys(T.maint).length, plusGros = Math.max(...Object.values(T.maint)) / Object.values(T.maint).reduce((a, x) => a + x, 0);
check('foule d\'ambiance à l\'arrêt : au moins 6 maintiens, aucun pour plus de 35 % des gens, des gens qui parlent, marcheurs en attente simple', nbM >= 6 && plusGros <= 0.35 && T.parle > 0 && T.marcheursSimples, JSON.stringify(T.maint) + ` parlent ${T.parle}`);
check('voisins à moins de 4 m dans le même maintien : moins de 35 %', T.memes < 0.35 * T.vois, `${T.memes} sur ${T.vois}`);
check('tailles : de 0,97 à 1,03', T.tMin >= 0.97 && T.tMax <= 1.03 && T.tMax - T.tMin > 0.05, `${T.tMin.toFixed(3)} à ${T.tMax.toFixed(3)}`);

// sosies : même modèle, mêmes cheveux (marcheurs à part), à moins de 3 m ; avec en plus un haut que l'œil confond (écart CIELAB < 25)
const J = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, f = g.foule, t = f.tenues.t, h = f.tenues.haut, N = 13;
  const lab = x => { const [r, v, b] = [x >> 16, x >> 8 & 255, x & 255].map(y => { const u = y / 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }); const q = u => u > 0.008856 ? Math.cbrt(u) : 7.787 * u + 16 / 116, Y = q(0.2126 * r + 0.7152 * v + 0.0722 * b); return [116 * Y - 16, 500 * (q((0.4124 * r + 0.3576 * v + 0.1805 * b) / 0.9505) - Y), 200 * (Y - q((0.0193 * r + 0.1192 * v + 0.9505 * b) / 1.089))]; };
  const chev = i => t[i * N + 6] < 0 ? 'o' : [6, 7, 8].map(k => t[i * N + k].toFixed(3)).join(), proche = (i, j) => Math.hypot(...lab(h[i]).map((x, k) => x - lab(h[j])[k])) < 25;
  const joueurs = f.modeles.map(m => m.nom === 'h1' || m.nom === 'f1');
  let paires = 0, memeChev = 0, sosies = 0, commeJoueur = 0; const d_ = { p1: 0, c1: 0, p2: 0, c2: 0, loin: 0, cLoin: 0 };
  for (let i = 0; i < c.n; i++) { if (i >= g.AMB0 && c.amb.kind[i]) continue; if (joueurs[c.pf[i]] && t[i * N + 6] < 0) commeJoueur++;
    for (let j = 0; j < i; j++) { if (j >= g.AMB0 && c.amb.kind[j]) continue; const d = Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]), m = c.pf[i] === c.pf[j] && chev(i) === chev(j);
      if (d < 1.2) { d_.p1++; if (m) d_.c1++; } if (d < 2) { d_.p2++; if (m) d_.c2++; } if (d > 6) { d_.loin++; if (m) d_.cLoin++; } if (d >= 3) continue; paires++;
      if (c.pf[i] === c.pf[j] && chev(i) === chev(j)) { memeChev++; if (proche(i, j)) sosies++; } } }
  return { ...d_, paires, memeChev, sosies, commeJoueur, modeles: [0, 1, 2, 3].map(s => Array.from(c.pf).filter(x => x === s).length) }; });
console.log(`sosies par distance : <1,2 m ${J.c1}/${J.p1} ; <2 m ${J.c2}/${J.p2} ; <3 m ${J.memeChev}/${J.paires} (${J.sosies} au haut proche) ; au hasard (>6 m) ${(100 * J.cLoin / J.loin).toFixed(1)} %`);
check('sosies : aucun voisin à moins de 1,2 m du même modèle aux mêmes cheveux, et à moins de 2 m moins du tiers de ce que donne le hasard (quatre modèles, 17 voisins à moins de 3 m)', J.c1 === 0 && J.c2 / J.p2 < J.cLoin / J.loin / 3, `${J.c2} sur ${J.p2}, hasard ${(100 * J.cLoin / J.loin).toFixed(1)} % ; modèles ${J.modeles.join(' ')}`);
check('aucune personne de la foule avec les cheveux d\'origine d\'un modèle que porte le joueur', J.commeJoueur === 0, `${J.commeJoueur}`);

// 3. Une personne tirée de la foule (coup de poing) garde son modèle et sa tenue ; sans le paquet, le profil de repli et son haut
const cible = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd; let best = -1;
  for (let i = g.AMB0; i < c.n && best < 0; i++) { if (c.amb.kind[i] || c.hx[i] < 20) continue; let seul = true; for (let j = g.AMB0; j < c.n; j++) if (j !== i && Math.hypot(c.hx[j] - c.hx[i], c.hy[j] - c.hy[i]) < 3) seul = false;
    for (const q of g.peds) if (Math.hypot(q.st.x - c.hx[i], q.st.y - c.hy[i]) < 6) seul = false; if (seul) best = i; }
  g.setWalker({ x: c.hx[best] - 1.0, y: c.hy[best], h: 0, vx: 0, vy: 0 }, 0.6); window.__tick(20); g.punch(); window.__tick(30);
  let vu = null; for (let s = 0; s < 120 && !vu; s++) { let q = null; try { q = g.proches.vus(s); } catch { break; } if (q && q.foule && s > 2) { vu = { s, ...q }; } }
  const N = 13, f = g.foule, attendu = [f.modeles[c.pf[best]].rang, ...f.tenues.t.subarray(best * N, best * N + 12)];
  return { i: best, sorti: c.out[best], vu, attendu, repli: f.modeles[c.pf[best]].repli }; });
const memeTenue = !!cible.vu && cible.vu.foule.length === 13 && cible.vu.foule.every((x, k) => Math.abs(x - cible.attendu[k]) < 1e-6);
check('personne d\'ambiance frappée : sortie de la foule avec son modèle, son haut, son bas, ses cheveux, son hâle, sa taille et sa carrure', cible.sorti === 1 && memeTenue, JSON.stringify({ sorti: cible.sorti, place: cible.vu?.s, tenue: cible.vu?.foule?.map(x => +x.toFixed(3)) }));
check('sans le paquet : profil de repli du modèle', !!cible.vu && cible.vu.profil === cible.repli, `${cible.vu?.profil} attendu ${cible.repli}`);

// 4. Seuils de niveau (ambiance : 9 et 16 m, hystérésis de 0,5 m de part et d'autre) : une seule personne montrée, caméra par pas de 0,2 m
const S = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, i = g.AMB0, ns = g.specShown(), na = g.ambShown(); g.specShown(0); g.ambShown(1);
  const x = c.hx[i], y = c.hy[i], niv = d => { g.shot(x - d, 1.6, -y, x, 1, -y, 55); const n = g.foule.etat().n; let t = -1, tot = 0; n.forEach((k, q) => { tot += k; if (k) t = Math.floor(q / g.foule.modeles.length); }); return tot === 1 ? t : -9; };
  const aller = [], retour = []; for (let d = 7.6; d < 17.61; d += 0.2) aller.push([+d.toFixed(1), niv(d)]); for (let d = 17.6; d > 7.59; d -= 0.2) retour.push([+d.toFixed(1), niv(d)]);
  g.specShown(ns); g.ambShown(na); return { aller, retour }; });
const sauts = l => l.flatMap(([d, t], k) => k && t !== l[k - 1][1] ? [[d, l[k - 1][1], t]] : []);
// même haut chez deux voisins, quel que soit leur modèle : part des paires à moins de 2 m, contre celle des paires éloignées (le hasard,
// mesuré sur la même scène) ; la règle évite le même haut chez les voisins d'un autre modèle à moins de 1,8 m
const H = await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, h = g.foule.tenues.haut; let pres = 0, presM = 0, loin = 0, loinM = 0;
  for (let i = 0; i < c.n; i++) { if (i >= g.AMB0 && c.amb.kind[i]) continue; for (let j = 0; j < i; j++) { if (j >= g.AMB0 && c.amb.kind[j]) continue; const d = Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]);
    if (d < 1.2) { pres++; if (h[i] === h[j]) presM++; } else if (d > 6) { loin++; if (h[i] === h[j]) loinM++; } } }
  return { pres, presM, loin, loinM }; });
check('même haut chez deux voisins à moins de 1,2 m, tous modèles : moins du tiers de ce que donne le hasard (paires à plus de 6 m)', H.pres > 100 && H.presM / H.pres < (H.loinM / H.loin) / 3, `${H.presM} paires sur ${H.pres} (${(100 * H.presM / H.pres).toFixed(1)} %), hasard ${(100 * H.loinM / H.loin).toFixed(1)} %`);
const sa = sauts(S.aller), sr = sauts(S.retour);
check('niveaux : un seul changement par seuil à l\'aller (0→1, 1→2) et au retour (2→1, 1→0), jamais de personne en double ou absente', sa.length === 2 && sr.length === 2 && sa[0][2] === 1 && sa[1][2] === 2 && sr[0][2] === 1 && sr[1][2] === 0 && [...S.aller, ...S.retour].every(([, t]) => t >= 0), JSON.stringify({ aller: sa, retour: sr }));
check('hystérésis : le retour change 0,8 à 1,2 m plus près que l\'aller, aux deux seuils', sa.length === 2 && sr.length === 2 && [sa[0][0] - sr[1][0], sa[1][0] - sr[0][0]].every(m => m > 0.79 && m < 1.21), sa.length === 2 && sr.length === 2 ? `${(sa[0][0] - sr[1][0]).toFixed(1)} m et ${(sa[1][0] - sr[0][0]).toFixed(1)} m` : '');

check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`${n - bad}/${n} contrôles`);
await b.close(); process.exit(bad ? 1 : 0);
