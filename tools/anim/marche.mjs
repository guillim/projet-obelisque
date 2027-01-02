// Marche du joueur et des promeneurs (T1121) : de vraies marches capturées (Microsoft Rocketbox, licence MIT, notice dans
// tools/humans/proches/LICENCE-Rocketbox-MIT.md) portées sur nos 22 os. Écrit client/src/personnages/marche-data.ts, une boucle de plusieurs
// foulées différentes par sexe, au format de anim-data.ts (22 rotations, bassin, garde au sol).
// Usage, depuis client/ : node ../tools/anim/marche.mjs <dossier des .fbx>   (jamais dans le dépôt)
// Source : dépôt microsoft/Microsoft-Rocketbox, Assets/Animations/all_animations_max_motextr_xy/<nom>.max.fbx, enregistrés en <nom>.fbx.
import fs from 'node:fs';
import { ICI, O, OS, Qn, RAD, V, axe, bloc, ecrireRotations, fk, lireFbx, lisse, poserJambe, redresserMains, sensDe, squelette, sst } from './rocketbox.mjs';

// Recette. Une ligne par foulée : la part de chaque capture (mêmes instants du pas superposés). ecart : demi-écart des chevilles posées
// (m) ; pas : longueur du pas (la même par hauteur de hanche pour les deux sexes) ; bras : bras écartés du corps en plus (degrés, gauche puis droit) ; penche : buste vers l'avant (degrés) ;
// roulis, balance : ce qu'on multiplie dans le roulis des épaules et le balancement du buste ; n : images par foulée.
const RECETTE = {
  h: { corps: 'h1', n: 26, pas: 0.98, ecart: 0.09, bras: [1.5, 2.2], penche: 3, roulis: 1.3, balance: 1.05, tete: 0.35, foulees: [
    { m_walk_cool_02: 0.6, m_walk_neutral: 0.4 }, { m_walk_cool_02: 0.35, m_walk_neutral: 0.45, m_walk_cool_01: 0.2 }, { m_walk_cool_02: 0.75, m_walk_neutral_02: 0.25 }] },
  f: { corps: 'f1', n: 26, pas: 1.024, ecart: 0.068, bras: [5, 4], penche: 5, roulis: 1.5, balance: 1.3, tete: 0.35, foulees: [
    { f_walk_neutral_01: 0.6, f_walk_neutral: 0.4 }, { f_walk_neutral_01: 0.7, f_walk_stroll_01: 0.3 }, { f_walk_neutral_01: 0.4, f_walk_neutral_02: 0.4, f_walk_neutral_03: 0.2 }] },
};
const DECALE = 0.02;   // phase où le pied avant se pose (celle de l'ancienne marche : les seuils des pas sonores et des arrêts en dépendent)
const FONDU = 0.22;   // part de foulée où une recette passe à la suivante, de part et d'autre du raccord

/** Une capture : par image, rotations de nos os (corrigées de leur pose neutre), bassin (écart au mouvement régulier, m) ; phase 0 : pied gauche le plus en avant. */
function capture(dossier, nom, corps) {
  const { T, n, im } = lireFbx(dossier, nom), sk = squelette(corps, sensDe(im));
  const av = im[n].p[0].x - im[0].p[0].x, vit = av / T, h0 = im.slice(0, n).reduce((a, i) => a + i.p[0].y, 0) / n;
  const pas = im.slice(0, n).map((i, k) => i.p[O.foot_l].x - i.p[O.foot_r].x);
  // quatre repères du pas : pied gauche devant (0), pieds côte à côte (0,25), pied droit devant (0,5), côte à côte (0,75) ; les captures se superposent ainsi sans décalage
  const pic = sg => { let k = 0; pas.forEach((d, j) => { if (d * sg > pas[k] * sg) k = j; }); const a = pas[(k + n - 1) % n], b = pas[k], c = pas[(k + 1) % n]; return k + 0.5 * (a - c) / (a - 2 * b + c); };
  const k0 = pic(1), croise = de => { for (let j = Math.floor(de); ; j++) { const a = pas[(j + n) % n], b = pas[(j + 1) % n]; if (j > de && a * b <= 0) return j + a / (a - b); } };
  const k2 = pic(-1) < k0 ? pic(-1) + n : pic(-1), REP = [k0, croise(k0), k2, croise(k2), k0 + n];
  console.log(nom, 'repères', REP.map(x => ((x - k0) / n).toFixed(3)).join(' '), 'vitesse', vit.toFixed(2), 'm/s, cycle', T.toFixed(2), 's');
  const lire = ph => { const c = ((ph - DECALE) % 1 + 1) % 1 * 4, j = Math.floor(c), x = (REP[j] + (REP[j + 1] - REP[j]) * (c - j)) % n, i = Math.floor(x), u = x - i, A = im[i], B = im[i + 1];
    const q = A.q.map((a, b) => a.clone().slerp(B.q[b], u).multiply(sk.N[b].clone().invert()));
    for (const s of ['l', 'r']) for (const o of ['foot_', 'ball_']) q[O[o + s]].multiply(sk.C[O[o + s]].clone().invert());
    const p = A.p[0].clone().lerp(B.p[0], u); return { q, bas: new V(p.x - vit * x / 30 - im[0].p[0].x, p.y - h0, 0) }; };
  redresserMains(im, im.slice(0, n), sk);
  return { nom, T, vit, lire };
}

const moyenne = l => { const r = new Qn(0, 0, 0, 0), a = l[0][0]; for (const [q, w] of l) { const s = a.dot(q) < 0 ? -w : w; r.set(r.x + q.x * s, r.y + q.y * s, r.z + q.z * s, r.w + q.w * s); } return r.normalize(); };

function boucle(dossier, r) {
  const sk = squelette(r.corps, () => new V(1, 0, 0)), caps = {}, F = r.foulees.length, N = r.n * F;
  for (const f of r.foulees) for (const k of Object.keys(f)) caps[k] ??= capture(dossier, k, r.corps);
  const melange = (f, ph) => Object.entries(f).map(([k, w]) => [caps[k].lire(ph), w]);
  let im = [], longueur = 0, duree = 0;
  for (const f of r.foulees) for (const [k, w] of Object.entries(f)) { longueur += caps[k].vit * caps[k].T * w; duree += caps[k].T * w; }
  longueur *= r.pas;
  for (let i = 0; i < N; i++) {
    const t = i / r.n, f = Math.floor(t), u = t - f, l = [];
    // au raccord, les deux recettes à parts égales
    const avant = 0.5 * (1 - sst(u / FONDU)), apres = 0.5 * sst((u - 1 + FONDU) / FONDU);
    for (const [g, w] of [[f, 1 - avant - apres], [(f + F - 1) % F, avant], [(f + 1) % F, apres]]) if (w > 0) for (const [p, w2] of melange(r.foulees[g], u)) l.push([p, w * w2]);
    im.push({ q: OS.map((_, b) => moyenne(l.map(([p, w]) => [p.q[b], w]))), bas: l.reduce((a, [p, w]) => a.addScaledVector(p.bas, w), new V()) });
  }
  // Buste : penché, roulis des épaules et balancement amplifiés (un tour de plus, le même pour toute la colonne au-dessus du bassin), tête presque droite
  const incl = im.map(i => { const h = new V(0, 1, 0).applyQuaternion(i.q[O.spine_03]), z = new V(0, 0, 1).applyQuaternion(i.q[O.spine_03]); return [Math.atan2(h.z, h.y), Math.atan2(z.y, Math.hypot(z.x, z.z))]; }), mz = incl.reduce((a, x) => a + x[0], 0) / N, mr = incl.reduce((a, x) => a + x[1], 0) / N;
  const HAUT = OS.map((o, b) => ({ o, b })).filter(({ o }) => /spine|neck|head|clav|arm|hand/.test(o));
  im.forEach((i, k) => {
    const roul = (r.balance - 1) * (incl[k][0] - mz) / RAD, haut = new Qn(), eps = axe(1, 0, 0, -(r.roulis - 1) * (incl[k][1] - mr) / RAD);
    for (const { o, b } of HAUT) { const p = o === 'spine_01' ? 0.4 : o === 'spine_02' ? 0.7 : 1; haut.copy(axe(0, 0, 1, -r.penche * p)).multiply(axe(1, 0, 0, roul * p)); if (!/arm|hand/.test(o)) haut.multiply(new Qn().slerp(eps, p)); if (/arm|hand/.test(o)) haut.copy(new Qn().slerp(haut, 0.35)); i.q[b].premultiply(haut); }
    // regard à l'horizontale : la tête ne garde que `tete` de ce qu'elle a de penché, tourné ou roulé ; le cou suit à moitié
    const t = i.q[O.head]; i.q[O.head] = new Qn().slerp(t, r.tete); i.q[O.neck_01].slerp(new Qn().slerp(i.q[O.spine_03], 0.5), 0.5);
    [['l', -1], ['r', 1]].forEach(([s, sg], c) => { const q = axe(1, 0, 0, -sg * r.bras[c]); for (const o of ['upperarm_', 'lowerarm_', 'hand_']) i.q[O[o + s]].premultiply(q); });
  });
  // Pieds, dans le repère de la route. Le bassin de la source ne bouge pas de côté (ce mouvement a été retiré à l'extraction) : on le retrouve par le pied d'appui, qui, lui, ne bouge pas.
  const poses = im.map(i => fk(i.q, i.bas, sk)), S = ['l', 'r'], sol = b => sk.R[b].y;
  const bas = S.map(s => poses.map(p => Math.min(p.P[O['foot_' + s]].y - sol(O['foot_' + s]), p.P[O['ball_' + s]].y - sol(O['ball_' + s]))));
  const min = Math.min(...bas.flat()), appui = bas.map((a, c) => a.map((h, k) => Math.exp(-(((h - Math.min(h, bas[1 - c][k])) / 0.012) ** 2)))), zb = poses.map((_, k) => { let d = 0, w = 0; for (const c of [0, 1]) { const b = O['foot_' + S[c]], z = poses[k].P[b].z, z2 = poses[(k + 1) % N].P[b].z, a = appui[c][k] * appui[c][(k + 1) % N]; d -= (z2 - z) * a; w += a; } return w > 0.05 ? d / w : 0; });
  const der = zb.reduce((a, b) => a + b, 0) / N; let z = 0, lat = zb.map(d => { const v = z; z += d - der; return v; }); lat = lisse(lat, 1.2); const ml = lat.reduce((a, b) => a + b, 0) / N;
  im.forEach((i, k) => { i.bas.z = lat[k] - ml; });
  const P2 = im.map(i => fk(i.q, i.bas, sk).P), moy = S.map((s, c) => { let d = 0, w = 0; P2.forEach((p, k) => { d += p[O['foot_' + s]].z * appui[c][k]; w += appui[c][k]; }); return d / w; }), centre = (moy[0] + moy[1]) / 2;
  im.forEach(i => { i.bas.z -= centre; const { P } = fk(i.q, i.bas, sk);
    S.forEach((s, c) => { const sg = c ? 1 : -1, but = P[O['foot_' + s]].clone(); but.z += sg * r.ecart - (moy[c] - centre); but.x = P[0].x + r.pas * (but.x - P[0].x);
      poserJambe(i.q, P, sk, s, but); }); });
  const fin = im.map(i => fk(i.q, i.bas, sk).P), hb = fin.map(p => Math.min(...S.flatMap(s => ['foot_', 'ball_'].map(o => p[O[o + s]].y - sol(O[o + s]))))), garde = lisse(hb.map(h => Math.max(0, h - Math.min(...hb))), 0.8);
  console.log(r.corps, 'foulée', (longueur / F).toFixed(3), 'm', (duree / F).toFixed(3), 's ; déport du bassin ±', ((Math.max(...lat) - Math.min(...lat)) * 50).toFixed(1), 'cm ; garde max', (Math.max(...garde) * 100).toFixed(1), 'cm ; écart d’origine', ((moy[1] - moy[0]) * 100).toFixed(1), 'cm ; sol', (min * 100).toFixed(1));
  const data = new Int16Array(N * 70), dur = duree / F;
  im.forEach((i, k) => { ecrireRotations(data, k * 70, i.q); [i.bas.x, i.bas.y, i.bas.z].forEach((x, j) => { data[k * 70 + 66 + j] = Math.round(x / sk.hip * 20000); }); data[k * 70 + 69] = Math.round(garde[k] / sk.hip * 20000); });
  return { data, n: N, foulees: F, dur: +dur.toFixed(4), speed: +(longueur / duree / sk.hip).toFixed(4) };
}

const dossier = process.argv[2], sorties = Object.entries(RECETTE).map(([nom, r]) => ({ nom, ...boucle(dossier, r) }));
const { segs, taille, b64 } = bloc(sorties.map(s => s.data), 70), but = new URL('../../client/src/personnages/marche-data.ts', ICI); let off = 0;
const clips = sorties.map(s => { const c = { name: s.nom, n: s.n, foulees: s.foulees, dur: s.dur, speed: s.speed, off }; off += s.data.length; return c; });
fs.writeFileSync(but, ['// Fichier généré par tools/anim/marche.mjs — ne pas modifier à la main.',
  '// Marches capturées de Microsoft Rocketbox (licence MIT, © Microsoft ; notice : tools/humans/proches/LICENCE-Rocketbox-MIT.md), portées sur nos 22 os.',
  `export const MARCHE = ${JSON.stringify({ clips, segs, taille })};`, `export const MARCHE_BIN = '${b64}';`, ''].join('\n'));
console.log('octets bruts', taille, 'fichier', fs.statSync(but).size);
