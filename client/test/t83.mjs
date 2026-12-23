// T83 : près de la caméra de jeu, personne ne porte un corps de foule (marcheurs et gens arrêtés de la foule d'ambiance, bord du
// concert) : avec le paquet des personnes proches, ils prennent une place de détail (concert.ts). Sert la page en http.
//   node test/t83.mjs [--vues] [--court] [dossier d'une autre page, servie à la place de dist/]      (T83_PORT, défaut 2683)
// --court : sans la marche de 70 s (mise au point des autres contrôles ; l'étape de `check` la fait toujours)
// Un build d'avant T83 (b0e4df7) échoue : marcheurs en corps de foule devant la caméra pendant la marche, pas de crochet `pas`.
import { lancer } from './navigateur.mjs';
import { portLibre } from './port.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), VUES = args.includes('--vues'), COURT = args.includes('--court'), autre = args.find(a => !a.startsWith('--'));
const PORT = +(process.env.T83_PORT || 2683), ROOT = `http://127.0.0.1:${PORT}`, DIST = path.resolve(autre ?? 'dist'), QA = path.resolve('../qa/t83');
// distance de la preuve (m, à la caméra) : sous elle, dans le champ, aucun corps de foule ; la règle du jeu prend à 10,5 m
const D = 10, DC = 5.5;
// concert : la règle du jeu prend à 6 m ; entre DC et D m les spectateurs gardent leur corps de foule (compté, dit dans comportements.md)
await portLibre(PORT);
const srv = http.createServer((q, r) => { const u = new URL(q.url, ROOT).pathname, f = path.join(DIST, u === '/' ? 'index.html' : path.normalize(u));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end('absent'); return; }
  r.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8', 'Content-Length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(PORT, '127.0.0.1', ok));
const b = await lancer({ logiciel: true });
let ko = 0; const errs = [];
const check = (nom, cond, detail = '') => { if (!cond) ko++; console.log((cond ? 'ok   ' : 'ÉCHEC ') + nom + (detail !== '' ? ' — ' + detail : '')); };
// écran du propriétaire : 667 × 297 ; rapport 1 pour les comptes (même champ), 2 pour les captures
async function ouvrir(dsf = 1) {
  const p = await (await b.newContext({ viewport: { width: 667, height: 297 }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`${ROOT}/?hd=1#test`); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
  await p.waitForFunction(() => { const e = window.__game.proches.etat(); return e.etat === 'ignore' || e.raison !== '' || e.modeles.length === 5; }, null, { timeout: 180000 });
  const e = await p.evaluate(() => window.__game.proches.etat()); if (e.modeles.length !== 5) { console.log(`ÉCHEC paquet des personnes absent (${e.etat} ${e.raison})`); process.exit(1); }
  // outils communs dans la page : horloge, vue par la caméra du moment, gens des foules en corps de foule sous d m dans le champ
  await p.evaluate(() => { const g = window.__game, c = g.concertCrowd, cam = g.camera; let t = 2e6; g.clock(t);
    const T = window.T = { c, n0: g.AMB0,
      pas(n = 1, rendu = true) { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); } if (rendu) g.render(); },
      demi() { g.clock(t + 1000 / 120); g.render(); g.clock(t); },
      x: i => c.hx[i] + c.ox[i], y: i => c.hy[i] + c.oy[i],
      dc: i => Math.hypot(T.x(i) - cam.position.x, T.y(i) + cam.position.z),
      // le buste (0,9 m) est dans l'image
      vu(i) { cam.updateMatrixWorld(); const mv = cam.matrixWorldInverse.elements, pr = cam.projectionMatrix.elements, X = T.x(i), Y = 0.9, Z = -T.y(i);
        const ex = mv[0] * X + mv[4] * Y + mv[8] * Z + mv[12], ey = mv[1] * X + mv[5] * Y + mv[9] * Z + mv[13], ez = mv[2] * X + mv[6] * Y + mv[10] * Z + mv[14];
        return ez < -0.3 && Math.abs(pr[0] * ex + pr[8] * ez) < -ez && Math.abs(pr[5] * ey + pr[9] * ez) < -ez; },
      place: i => g.foule.pres().indexOf(i),
      marche: i => i >= T.n0 && c.amb.kind[i] === 1 && c.loop[i] === 5,
      // marcheur en marche, loin des bouts de son segment, sans voisin ni promeneur à moins de r m
      marcheurSeul(r = 7) { for (let i = T.n0; i < c.n; i++) { const a = c.amb; if (!T.marche(i) || a.len[i] < 22) continue; const s = a.dir[i] > 0 ? a.len[i] - a.s[i] : a.s[i]; if (s < 14) continue;
        let seul = true; for (let j = 0; j < c.n; j++) if (j !== i && Math.hypot(T.x(j) - T.x(i), T.y(j) - T.y(i)) < r) seul = false; for (const q of g.peds) if (Math.hypot(q.st.x - T.x(i), q.st.y - T.y(i)) < r) seul = false; if (seul) return i; } return -1; } }; });
  return p;
}
const p = await ouvrir();
const cap = async (page, nom) => { fs.mkdirSync(QA, { recursive: true }); await page.screenshot({ path: path.join(QA, nom + '.jpg'), type: 'jpeg', quality: 88 }); };

// ---- A. Une vraie marche de 70 s sur la place (3 m/s) : dos du concert, groupes, lignes de marcheurs. Image par image, les gens des
// foules dans le champ à moins de D m de la caméra qui portent un corps de foule.
if (!COURT) {
const ROUTE = [[30, -44], [56, -50], [70, -58], [62, -62], [50, -40], [45, -8], [42, 20], [22, 32], [0, 33], [-2, 50]];
await p.evaluate(([R, D, DC]) => { const g = window.__game, T = window.T, c = T.c; let k = 1, yaw = Math.atan2(R[1][1] - R[0][1], R[1][0] - R[0][0]);
  g.foot.speed = 3; g.setWalker({ x: R[0][0], y: R[0][1], h: yaw, vx: 0, vy: 0 }, yaw); T.pas(600);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
  const S = window.__A = { images: 0, amb: 0, ambMax: 0, ambHors: 0, ambMin: 99, amb6: 0, conc10i: 0, conc10max: 0, marcheurs: 0, conc: 0, concMax: 0, horsRegle: 0, places: 0, placesMax: 0, doubles: 0, dist: 0, x0: g.walker.x, y0: g.walker.y };
  // rang du jeu (concert.ts) : la distance à la caméra, un marcheur comptant 3 m plus près au-delà de 6 m (jamais plus près que 6 m)
  const rg = j => { const d = T.dc(j); return d - (T.marche(j) ? Math.min(3, Math.max(0, d - 6)) : 0); };
  window.__marche = n => { for (let s = 0; s < n; s++) {
    const w = g.walker, [tx, ty] = R[k]; if (Math.hypot(tx - w.x, ty - w.y) < 2 && k < R.length - 1) k++;
    let e = Math.atan2(R[k][1] - w.y, R[k][0] - w.x) - yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); yaw += Math.max(-0.04, Math.min(0.04, e));
    const ax = w.x, ay = w.y; g.setWalker({}, yaw); T.pas(1); S.dist += Math.hypot(w.x - ax, w.y - ay);
    const pres = g.foule.pres(), occ = pres.filter(i => i >= 0), pire = Math.max(-9, ...occ.map(rg)), loinTous = Math.max(0, ...occ.map(T.dc)); S.images++; S.places += occ.length; S.placesMax = Math.max(S.placesMax, occ.length);
    if (new Set(occ).size !== occ.length || occ.some(i => c.out[i])) S.doubles++;
    let a = 0, q = 0, regle = true, horsA = false, n10 = 0;
    for (let i = 0; i < c.n; i++) { if (c.out[i] || occ.includes(i)) continue; const d = T.dc(i); if (d >= D || !T.vu(i)) continue;
      if (i < T.n0) { n10++; if (d >= DC) continue; }
      const hors = pres.includes(-1) || pire > rg(i) + 1.5 + 1e-3 || (d < 5.8 && loinTous > d + 1.5 + 1e-3);
      if (i >= T.n0) { a++; if (c.amb.kind[i]) S.marcheurs++; S.ambMin = Math.min(S.ambMin, d); if (d < 6) S.amb6++; if (hors) horsA = true; } else { q++; if (hors) regle = false; } }
    if (n10) S.conc10i++; S.conc10max = Math.max(S.conc10max, n10); if (horsA) S.ambHors++; S.amb += a ? 1 : 0; S.ambMax = Math.max(S.ambMax, a); S.conc += q ? 1 : 0; S.concMax = Math.max(S.concMax, q); if (!regle) S.horsRegle++;
  } return S; }; }, [ROUTE, D, DC]);
let A; for (let s = 0; s < 7; s++) A = await p.evaluate(() => window.__marche(600));
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })));
console.log(`marche : ${A.images} images, ${A.dist.toFixed(0)} m ; places de détail prises ${(A.places / A.images).toFixed(2)} en moyenne, ${A.placesMax} au plus ; concert en corps de foule sous ${D} m : ${A.conc10i} images, ${A.conc10max} au plus ; sous ${DC} m : ${A.conc} images, ${A.concMax} au plus`);
check(`A1 marche de ${(A.images / 60).toFixed(0)} s : dans le champ à moins de ${D} m de la caméra, quelqu'un de la foule d'ambiance ne garde un corps de foule que si toutes les places sont tenues par des gens de meilleur rang (distance, un marcheur comptant 3 m plus près au-delà de 6 m ; à 1,5 m près), et sous 5,8 m par des gens réellement plus proches`, A.images >= 3600 && A.dist > 150 && A.ambHors === 0, `${A.ambHors} image(s) hors règle ; places toutes prises : ${A.amb} image(s) sur ${A.images} avec un corps de foule d'ambiance, ${A.ambMax} au plus à la fois, le plus proche à ${A.ambMin.toFixed(1)} m, ${A.amb6} fois sous 6 m, marcheurs ${A.marcheurs} (cumul)`);
check(`A2 concert : à moins de ${DC} m de la caméra, un spectateur ne garde son corps de foule que si toutes les places sont tenues par des gens plus proches que lui (à 1,5 m près)`, A.horsRegle === 0 && A.placesMax >= 4, `${A.horsRegle} image(s) hors règle ; ${A.conc} image(s) avec des corps de foule du concert sous ${DC} m, ${A.concMax} au plus ; sous ${D} m : ${A.conc10i} image(s), ${A.conc10max} au plus`);
check('A3 personne deux fois : places toutes différentes, aucune tenue par quelqu\'un sorti de la foule', A.doubles === 0, `${A.doubles} image(s)`); }

// ---- B. Même personne avant et après : modèle, tenue (teintes, hâle, taille, carrure), pour des gens arrêtés et des marcheurs
{ const r = await p.evaluate(() => { const g = window.__game, T = window.T, c = T.c, K = 13, vus = [];
    const memes = i => { const k = T.place(i); if (k < 0) return null; const v = g.proches.vus(g.SLOT_SPEC + k), att = [g.foule.modeles[c.pf[i]].rang, ...g.foule.tenues.t.subarray(i * K, i * K + 12)];
      return !!v.foule && v.foule.length === 13 && v.foule.every((x, q) => Math.abs(x - att[q]) < 1e-6); };
    let nm = 0, na = 0;
    for (let i = T.n0; i < c.n && (nm < 3 || na < 3); i++) { const m = T.marche(i); if (m ? nm >= 3 : na >= 3 || c.amb.kind[i]) continue;
      const h = c.h[i]; g.setWalker({ x: T.x(i) + 2.5 * Math.cos(h), y: T.y(i) + 2.5 * Math.sin(h), h: h + Math.PI, vx: 0, vy: 0 }, h + Math.PI); T.pas(2);
      vus.push({ i, m, ok: memes(i), d: +T.dc(i).toFixed(1) }); if (m) nm++; else na++; }
    return vus; });
  check('B même personne : chacun, marcheur ou arrêté, prend un corps du paquet au rang du modèle de son corps de foule, avec ses douze nombres de tenue', r.length === 6 && r.every(v => v.ok === true), JSON.stringify(r)); }

// ---- C. Le passage d'un marcheur, image par image à 120 Hz : le joueur avance vers lui (prise à 10,5 m), puis recule (rendu à 12,5 m)
const C = await p.evaluate(() => { const g = window.__game, T = window.T, c = T.c, cv = g.concertView; if (!cv.pas) return null;
  const i = T.marcheurSeul(); if (i < 0) return { i };
  // de côté par rapport à sa ligne, à 15 m devant lui : la caméra (6 m derrière le joueur) le regarde venir
  const a = c.amb, d = a.dir[i], ux = a.ux[i] * d, uy = a.uy[i] * d, x0 = T.x(i) + ux * 9 - uy * 2.5, y0 = T.y(i) + uy * 9 + ux * 2.5, yaw = Math.atan2(-uy, -ux);
  g.foot.speed = 1.6; g.setWalker({ x: x0, y: y0, h: yaw, vx: 0, vy: 0 }, yaw); T.pas(30);
  const L = [], lire = () => { const k = T.place(i); L.push({ k, d: T.dc(i), ph: cv.pas(i), m: T.marche(i) }); };
  const jouer = (touche, n) => { window.dispatchEvent(new KeyboardEvent('keydown', { code: touche })); for (let s = 0; s < n; s++) { T.pas(1); lire(); T.demi(); lire(); } window.dispatchEvent(new KeyboardEvent('keyup', { code: touche })); };
  for (let s = 0; s < 40; s++) { T.pas(1); lire(); T.demi(); lire(); }
  const d0 = T.dc(i); jouer('KeyW', 150); const dMin = T.dc(i); g.foot.speed = 4; jouer('KeyS', 150);
  // plus grand saut de l'endroit de la foulée entre deux poses de pas de simulation différents (une image sur deux), et vitesse du marcheur
  let saut = 0, normal = 0, entree = -1, sortie = -1;
  for (let n = 2; n < L.length; n += 2) { const u = L[n], v = L[n - 2]; if (!u.m || !v.m) continue; let e = u.ph - v.ph; e -= Math.round(e); e = Math.abs(e);
    if (u.k !== v.k) { saut = Math.max(saut, e); if (u.k >= 0) entree = u.d; else sortie = v.d; } else normal = Math.max(normal, e); }
  return { i, d0, dMin, dFin: T.dc(i), n: L.length, saut, normal, entree, sortie, changements: L.filter((u, n) => n && (u.k >= 0) !== (L[n - 1].k >= 0)).length }; });
if (!C) check('C crochet `concertView.pas` (endroit de la foulée montré) : absent, page d\'avant T83', false);
else { console.log('passage d\'un marcheur :', JSON.stringify(C));
  check('C1 le marcheur prend une place en approchant et la rend en s\'éloignant, une fois chacune, à 2 m d\'écart (10,5 et 12,5 m)', C.i >= 0 && C.changements === 2 && C.entree > 10.2 && C.entree < 10.55 && C.sortie > 12.4 && C.sortie < 12.75, `prise à ${C.entree.toFixed(2)} m, rendue à ${C.sortie.toFixed(2)} m (caméra de ${C.d0.toFixed(1)} à ${C.dMin.toFixed(1)} puis ${C.dFin.toFixed(1)} m)`);
  // seuil tiré de la scène : l'avance de la foulée d'une image ordinaire du même marcheur (la longueur de pas du modèle peut différer de celle du corps de foule)
  check('C2 même endroit de la foulée à la prise et au rendu : pas plus d\'avance qu\'en deux images ordinaires', C.saut <= 2 * C.normal && C.normal > 0.005 && C.normal < 0.03, `saut ${C.saut.toFixed(4)} de cycle, image ordinaire ${C.normal.toFixed(4)}`); }

// Deux images de la même personne à la même caméra (elle la vise : centre de l'image) et le fond sans elle : pixels du corps de chacune
// (écart au fond), pixels qui changent de l'une à l'autre, écart de la couleur moyenne ; fenêtre de ±L px, de −H0 à +H1 px du centre
const comparer = (F, C, Z, L, H0, H1) => p.evaluate(async ([f, c, z, L, H0, H1]) => { const lire = async u => { const im = new Image(); im.src = 'data:image/png;base64,' + u; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height); };
  const F = await lire(f), C = await lire(c), Z = await lire(z), n = F.width * F.height; let nF = 0, nC = 0, diff = 0, teinte = 0; const sF = [0, 0, 0], sC = [0, 0, 0];
  const corps = (I, q) => Math.abs(I.data[q] - Z.data[q]) + Math.abs(I.data[q + 1] - Z.data[q + 1]) + Math.abs(I.data[q + 2] - Z.data[q + 2]) > 36;
  const autre = q => Math.abs(F.data[q] - C.data[q]) + Math.abs(F.data[q + 1] - C.data[q + 1]) + Math.abs(F.data[q + 2] - C.data[q + 2]) > 36;
  for (let k = 0; k < n; k++) { const px = k % F.width - F.width / 2, py = Math.floor(k / F.width) - F.height / 2; if (Math.abs(px) > L || py < -H0 || py > H1) continue; const q = k * 4, a = corps(F, q), b = corps(C, q);
    if (a) { nF++; for (let j = 0; j < 3; j++) sF[j] += F.data[q + j]; } if (b) { nC++; for (let j = 0; j < 3; j++) sC[j] += C.data[q + j]; } if (a !== b) diff++; else if (a && autre(q)) teinte++; }
  return { nF, nC, diff, teinte, dc: Math.max(...sF.map((s, j) => Math.abs(s / Math.max(1, nF) - sC[j] / Math.max(1, nC)))) }; }, [F.toString('base64'), C.toString('base64'), Z.toString('base64'), L, H0, H1]);
// ---- D. Les deux corps à la même caméra, dans la bande de marge (11,5 m) : silhouette et couleur, marcheur en pleine foulée et personne arrêtée
const paire = async (marcheur, nom) => {
  const v = await p.evaluate(m => { const g = window.__game, T = window.T, c = T.c; let i = -1;
    if (m) i = T.marcheurSeul(5); else for (let j = T.n0; j < c.n && i < 0; j++) { if (c.amb.kind[j]) continue; let seul = true; for (let q = 0; q < c.n; q++) if (q !== j && Math.hypot(T.x(q) - T.x(j), T.y(q) - T.y(j)) < 5) seul = false; for (const q of g.peds) if (Math.hypot(q.st.x - T.x(j), q.st.y - T.y(j)) < 6) seul = false; if (seul) i = j; }
    if (i < 0) return null; g.setWalker({ x: T.x(i) + 40, y: T.y(i) + 40, vx: 0, vy: 0 }); T.pas(1, false);
    return { i }; }, marcheur);
  if (!v) return null;
  const vue = (d) => p.evaluate(([i, d]) => { const g = window.__game, T = window.T, c = T.c, x = T.x(i), y = T.y(i), h = c.h[i] + 0.9; g.shot(x + d * Math.cos(h), 2.9, -(y + d * Math.sin(h)), x, 1.0, -y, 60); return T.place(i); }, [v.i, d]);
  const img = () => p.screenshot({ type: 'png' });
  // corps de foule : venu de loin ; personnage complet : venu de près
  await vue(14); const kF = await vue(11.5), F = await img(); await vue(9); const kC = await vue(11.5), Cc = await img();
  await p.evaluate(i => { window.T.c.out[i] = 1; }, v.i); await vue(11.5); const Z = await img(); await p.evaluate(i => { window.T.c.out[i] = 0; }, v.i);
  if (VUES) { fs.mkdirSync(QA, { recursive: true }); fs.writeFileSync(path.join(QA, `paire-${nom}-foule.png`), F); fs.writeFileSync(path.join(QA, `paire-${nom}-complet.png`), Cc); }
  const m = await comparer(F, Cc, Z, 34, 40, 34);
  return { ...m, kF, kC, i: v.i };
};
if (C) { const a = await paire(false, 'arret'), m = await paire(true, 'marche');
  console.log('paires à 11,5 m :', JSON.stringify({ arret: a, marche: m }));
  check('D1 les deux corps de la même personne à la même caméra (11,5 m) : un corps de foule puis un personnage complet', !!a && !!m && a.kF < 0 && a.kC >= 0 && m.kF < 0 && m.kC >= 0 && a.nF > 150 && m.nF > 150);
  if (a && m) {
    check('D2 même taille : le personnage complet couvre autant de pixels que le corps de foule, à 15 % près', Math.abs(a.nC / a.nF - 1) < 0.15 && Math.abs(m.nC / m.nF - 1) < 0.15, `arrêté ${a.nF} → ${a.nC} px, marcheur ${m.nF} → ${m.nC} px`);
    // seuil tiré de la scène : la personne arrêtée (même pose des deux côtés, l'échange accepté de T78) donne la part de pixels qui change sans écart de pose
    check('D3 marcheur en pleine foulée : pas plus de pixels changés que pour une personne arrêtée, à 12 points près (membres au même endroit)', m.diff / m.nF < a.diff / a.nF + 0.12, `arrêté ${(100 * a.diff / a.nF).toFixed(1)} %, marcheur ${(100 * m.diff / m.nF).toFixed(1)} % des pixels du corps`);
    check('D4 même couleur moyenne du corps, à 14 niveaux près (0 à 255)', a.dc < 14 && m.dc < 14, `arrêté ±${a.dc.toFixed(1)}, marcheur ±${m.dc.toFixed(1)}`); }
    // ---- D5. Le maintien d'une personne arrêtée est en place dès la prise : rien ne bouge de plus que la respiration dans les 2 s qui suivent
    const st = await p.evaluate(() => { const g = window.__game, T = window.T, c = T.c, res = [];
      for (let i = T.n0; i < c.n && res.length < 4; i++) { if (c.amb.kind[i] || c.loop[i] !== 3 || g.foule.tenues.t[i * 13 + 12] < 8) continue; let seul = true; for (const q of g.peds) if (Math.hypot(q.st.x - T.x(i), q.st.y - T.y(i)) < 8) seul = false; if (!seul) continue;
        const h = c.h[i]; g.setWalker({ x: T.x(i) + 30, y: T.y(i) + 30, vx: 0, vy: 0 }); T.pas(40); g.setWalker({ x: T.x(i) + 3 * Math.cos(h), y: T.y(i) + 3 * Math.sin(h), h: h + Math.PI, vx: 0, vy: 0 }, h + Math.PI);
        T.pas(1, false); let buf = g.people.probe(g.SLOT_SPEC); g.render(); const k = T.place(i); if (k < 0) { res.push({ i, k }); continue; }
        buf = g.people.probe(g.SLOT_SPEC + k); T.pas(1); const a = Array.from(buf); let dmax = 0;
        for (let n = 0; n < 12; n++) { T.pas(9, false); buf = g.people.probe(g.SLOT_SPEC + k); T.pas(1); for (let q = 0; q < a.length; q++) dmax = Math.max(dmax, Math.abs(buf[q] - a[q])); }
        res.push({ i, k, maintien: g.foule.tenues.t[i * 13 + 12], dmax: +dmax.toFixed(3) }); }
      return res; });
    check('D5 personne arrêtée : son maintien (main sur la hanche, à la poche, dans le dos…) est en place dès la prise, aucune articulation ne bouge de plus de 8 cm dans les 2 s qui suivent (respiration et appui : 3 à 4 cm mesurés ; une main qui irait à la hanche : plus de 20)', st.length >= 3 && st.every(v => v.k >= 0 && v.dmax < 0.08), JSON.stringify(st));

  // ---- F. Ces personnes sont toujours au troisième niveau du paquet (un seul maillage par modèle, aucune bascule de niveau près de la caméra)
  const F = await p.evaluate(() => { const g = window.__game, T = window.T, c = T.c; let i = -1;
    for (let j = T.n0; j < c.n && i < 0; j++) { if (c.amb.kind[j]) continue; let seul = true; for (let q = 0; q < c.n; q++) if (q !== j && Math.hypot(T.x(q) - T.x(j), T.y(q) - T.y(j)) < 23) seul = false; if (seul) i = j; }
    if (i < 0) return null; g.crowd(0); g.setWalker({ x: T.x(i) + 150, y: T.y(i), vx: 0, vy: 0 }); T.pas(2, false);
    const x = T.x(i), y = T.y(i), h = c.h[i] + 0.9, suite = [];
    for (const d of [10, 8, 6.5, 5, 3.5, 2, 3.5, 5, 6.5, 8, 10]) { g.shot(x + d * Math.cos(h), 2.9, -(y + d * Math.sin(h)), x, 1.0, -y, 60); const n = [0, 0, 0]; g.scene.traverse(o => { const m = /^proche-\d+-(\d)$/.exec(o.name); if (m && o.visible) n[+m[1]] += o.count; });
      suite.push(T.place(i) < 0 ? 9 : n[2] === 1 && n[1] + n[0] === 0 ? 2 : n[1] === 1 && n[2] + n[0] === 0 ? 1 : 8); }
    g.crowd(36); return { i, suite: suite.join('') }; });
  check('F de 10 m à 2 m de la caméra et retour, une personne des foules en personnage complet reste au troisième niveau du paquet : aucune bascule', !!F && F.suite === '22222222222', F ? `personne ${F.i} : ${F.suite}` : 'personne isolée introuvable');
  // ---- G. Bord du concert : caméra à 4 m du spectateur le plus à l'écart, tournée vers la foule (la marche ne passe pas si près)
  const G = await p.evaluate(DC => { const g = window.__game, T = window.T, c = T.c; let mx = 0, my = 0, e = 0, de = -1;
    for (let i = 0; i < T.n0; i++) { mx += T.x(i) / T.n0; my += T.y(i) / T.n0; }
    for (let i = 0; i < T.n0; i++) { const d = Math.hypot(T.x(i) - mx, T.y(i) - my); if (!c.out[i] && d > de) { de = d; e = i; } }
    g.setWalker({ x: mx + 150, y: my, vx: 0, vy: 0 }); T.pas(2, false);
    const ux = (T.x(e) - mx) / de, uy = (T.y(e) - my) / de; for (let k = 0; k < 3; k++) g.shot(T.x(e) + 4 * ux, 2.9, -(T.y(e) + 4 * uy), mx, 1.0, -my, 60);
    const occ = g.foule.pres().filter(i => i >= 0), tenus = occ.filter(i => i < T.n0); let reste = 0, regle = true, vus = 0;
    for (let i = 0; i < T.n0; i++) { if (c.out[i] || !T.vu(i) || T.dc(i) >= DC) continue; vus++; if (occ.includes(i)) continue; reste++; if (occ.length < g.foule.pres().length || Math.max(...tenus.map(T.dc)) > T.dc(i) + 1.5 + 1e-3) regle = false; }
    return { tenus: tenus.length, places: g.foule.pres().length, vus, reste, regle, d: tenus.map(i => +T.dc(i).toFixed(1)) }; }, DC);
  check(`G bord du concert, caméra à 4 m : les spectateurs dans le champ à moins de ${DC} m prennent des places (plus que les 2 d'avant T83), et il n'en reste en corps de foule que si toutes les places sont tenues par de plus proches`, G.tenus >= Math.min(3, G.vus) && G.vus >= 3 && G.regle, JSON.stringify(G)); }

// ---- E. Frappé pendant qu'il tient une place : il sort de la foule comme aujourd'hui (promeneur), même corps, puis revient
if (C) { const r = await p.evaluate(() => { const g = window.__game, T = window.T, c = T.c, i = T.marcheurSeul(6); if (i < 0) return null;
    const h = c.h[i]; g.foot.speed = 6.2; g.setWalker({ x: T.x(i) + 1.0 * Math.cos(h), y: T.y(i) + 1.0 * Math.sin(h), h: h + Math.PI, vx: 0, vy: 0 }, h + Math.PI); T.pas(3);
    const avant = T.place(i), K = 13, att = [g.foule.modeles[c.pf[i]].rang, ...g.foule.tenues.t.subarray(i * K, i * K + 12)]; g.punch(); let k = -1, n = 0;
    for (; n < 60 && k < 0; n++) { T.pas(1); k = g.promo.indexOf(i); }
    if (k < 0) return { i, avant, k };
    const q = g.peds[g.PED_AMB + k], v = g.proches.vus(g.PED_AMB + k), dx = Math.hypot(q.st.x - T.x(i), q.st.y - T.y(i)); let touche = false; for (let s = 0; s < 45; s++) { T.pas(1); touche ||= q.stag > 0 || q.down > 0; }
    const r = { i, avant, k, n, place: T.place(i), out: c.out[i], meme: !!v.foule && v.foule.every((x, j) => Math.abs(x - att[j]) < 1e-6), dx, touche };
    g.setWalker({ x: T.x(i) + 30, y: T.y(i) + 30, vx: 0, vy: 0 }); let s = 0; for (; s < 60 && c.out[i]; s++) T.pas(60, false); T.pas(1); return { ...r, retour: s, rendu: c.out[i] === 0 }; });
  check('E un marcheur frappé pendant qu\'il tient une place : il sort de la foule sur place avec le même corps, titube, puis revient dans la foule', !!r && r.avant >= 0 && r.k >= 0 && r.place < 0 && r.out === 1 && r.meme && r.dx < 0.3 && r.touche && r.rendu, JSON.stringify(r)); }

// ---- Captures (--vues) : vues de jeu à la taille de l'écran du propriétaire (667 × 297, rapport 2), jour et nuit, et le passage d'un marcheur
if (VUES) { const q = await ouvrir(2);
  await q.evaluate(() => { const g = window.__game, T = window.T; g.setWalker({ x: 0, y: 60, vx: 0, vy: 0, h: 0 }, 0); T.pas(3600, false); });
  for (const [nom, [x, y, h]] of Object.entries({ marcheurs: [24, -60, 3.927], groupe: [46, 26, 5.4978], concert: [71, -62.5, -1.5708] })) for (const nuit of [false, true]) {
    await q.evaluate(([x, y, h, n]) => { const g = window.__game; g.basculerNuit(n); g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); g.step(1); g.render(); g.render(); }, [x, y, h, nuit]); await cap(q, `${nom}-${nuit ? 'nuit' : 'jour'}`); }
  await q.evaluate(() => window.__game.basculerNuit(false));
  // le passage : un marcheur vient vers la caméra, une image tous les 0,2 s autour de la prise à 10,5 m, puis de près
  const i = await q.evaluate(() => { const g = window.__game, T = window.T, c = T.c, i = T.marcheurSeul(); const a = c.amb, d = a.dir[i], ux = a.ux[i] * d, uy = a.uy[i] * d, yaw = Math.atan2(-uy, -ux);
    g.setWalker({ x: T.x(i) + ux * 6.6 - uy * 1.2, y: T.y(i) + uy * 6.6 + ux * 1.2, h: yaw, vx: 0, vy: 0 }, yaw); T.pas(2); return i; });
  for (let n = 0; n < 12; n++) {
    const s = await q.evaluate(i => { const T = window.T; T.pas(12); return `${T.dc(i).toFixed(1)}m-${T.place(i) >= 0 ? 'complet' : 'foule'}`; }, i); await cap(q, `passage-${String(n).padStart(2, '0')}-${s}`); }
  await q.close(); }
// ---- H, I. Scène de la revue du 23 déc. (page neuve) : un groupe arrêté à moins de 5 m de la caméra pendant que des marcheurs passent à 7 – 12 m
{ const q = await ouvrir();
  const H = await q.evaluate(() => { const g = window.__game, T = window.T, c = T.c, D6 = 5.8, E = 1.5;
    g.setWalker({ x: 0, y: 60, vx: 0, vy: 0, h: 0 }, 0); T.pas(3600, false); g.setWalker({ x: 24, y: -60, h: 3.927, vx: 0, vy: 0 }, 3.927);
    let sans = 0, perdu = 0, n6 = 0, avant = new Set(); const ex = [];
    // ombres au sol : où commence la tache de chaque marcheur proche (personnage complet ou corps de foule), et sa tuile
    const ombres = [], lireOmbres = img => { const sh = g.scene.getObjectByName('ombres-personnes'), a = sh.instanceMatrix.array, tu = sh.geometry.getAttribute('aTuile').array;
      for (let i = T.n0; i < c.n; i++) { if (!T.marche(i) || T.dc(i) > 16 || !T.vu(i)) continue; let best = null;
        for (let k = 0; k < sh.count; k++) { const L = Math.hypot(a[k * 16], a[k * 16 + 2]), ux = a[k * 16] / L, uz = a[k * 16 + 2] / L, x0 = a[k * 16 + 12] - ux * L / 2, z0 = a[k * 16 + 14] - uz * L / 2, e = Math.hypot(x0 - T.x(i), z0 + T.y(i));
          if (!best || e < best.e) best = { img, i, complet: T.place(i) >= 0, e: +e.toFixed(2), tuile: tu[k], long: +L.toFixed(2) }; }
        if (best) ombres.push(best); } };
    for (let k = 0; k < 240; k++) { T.pas(1); const pr = g.foule.pres(), occ = pr.filter(i => i >= 0), pres = new Set(); let n = 0;
      for (let i = 0; i < c.n; i++) { if (c.out[i] || T.dc(i) >= D6 || !T.vu(i)) continue; n++; const d = T.dc(i);
        if (occ.includes(i)) { pres.add(i); continue; }
        if (avant.has(i)) { perdu++; if (ex.length < 3) ex.push(`image ${k} : ${i} à ${d.toFixed(1)} m perd sa place`); }
        const loin = occ.filter(j => T.dc(j) > d + E + 1e-3);
        if (pr.includes(-1) || loin.length) { sans++; if (ex.length < 3) ex.push(`image ${k} : ${i} à ${d.toFixed(1)} m en corps de foule, place tenue à ${loin.map(j => T.dc(j).toFixed(1)).join(', ')} m`); } }
      n6 = Math.max(n6, n); avant = pres; if (k === 60 || k === 239) lireOmbres(k); }
    return { sans, perdu, n6, ex, ombres }; });
  check('H scène de la revue (groupe arrêté à moins de 5 m, marcheurs à 7 – 12 m, 240 images) : personne dans le champ à moins de 5,8 m ne garde un corps de foule quand une place est libre ou tenue par quelqu\'un de plus loin de 1,5 m, et personne n\'y perd sa place', H.n6 >= 3 && H.sans === 0 && H.perdu === 0, `${H.n6} personne(s) sous 5,8 m au plus ; ${H.sans} image(s)·personne(s) sans place, ${H.perdu} place(s) perdue(s) ${H.ex.join(' ; ')}`);
  check('I ombre au sol des marcheurs proches, en personnage complet ou en corps de foule : la silhouette couchée (tuile 4), qui commence à moins de 15 cm des pieds', H.ombres.length >= 2 && H.ombres.some(o => o.complet) && H.ombres.every(o => o.tuile === 4 && o.e <= 0.15), JSON.stringify(H.ombres));
  await q.close(); }
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
console.log(ko ? `${ko} contrôle(s) en échec` : 'T83 : tout est bon');
await b.close(); srv.close(); process.exit(ko ? 1 : 0);
