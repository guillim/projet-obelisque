// Banque de mouvements capturés (T1471, essai) : un départ, une marche, un virage à 90° sur place et un arrêt de Microsoft Rocketbox (licence
// MIT, notice dans tools/humans/proches/LICENCE-Rocketbox-MIT.md), portés sur nos 22 os avec la trace de la racine (place et cap).
// Écrit client/public/tex/m1-h1-mouvements.txt (paquet facultatif : seule la page ouverte avec « ?mouvements » le demande) : une ligne JSON
// (clips, segments), puis le bloc compact en base64.
// Usage, depuis client/ : node ../tools/anim/mouvements.mjs <dossier des .fbx>   (jamais dans le dépôt)
// Source : dépôt microsoft/Microsoft-Rocketbox, Assets/Animations/all_animations_max_motextr_xy/<nom>.max.fbx (virage : …_xyz/), enregistrés en <nom>.fbx.
import fs from 'node:fs';
import { ICI, O, OS, Qn, V, axe, bloc, ecrireRotations, fk, lireFbx, lisse, poserJambe, redresserMains, sensDe, squelette } from './rocketbox.mjs';

// de, a : images gardées (30 par seconde) ; le reste du départ, de l'arrêt et du virage est une pose debout immobile. Les captures s'enchaînent d'origine :
// la fin du départ et le début de l'arrêt sont l'image 0 de la marche, le départ et le virage commencent dans la pose où finit l'arrêt.
const CLIPS = { depart: { src: 'm_walk_start', de: 2, a: 29 }, marche: { src: 'm_walk_neutral', de: 0, a: 32, boucle: true }, virage: { src: 'm_turn_left_90', de: 9, a: 55, tourne: 90 }, arret: { src: 'm_walk_stop', de: 0, a: 46 } };
// images par seconde gardées ; bras : écartés du corps en plus (degrés, gauche puis droit)
const CADENCE = +(process.env.CADENCE ?? 15), BRAS = [1.5, 2.2], K = 73;
const dossier = process.argv[2], lus = Object.fromEntries(Object.entries(CLIPS).map(([n, c]) => [n, lireFbx(dossier, c.src).im]));
const sk = squelette('h1', sensDe(lus.marche)), S = ['l', 'r'], ref = lus.marche.map(i => ({ q: i.q.map(q => q.clone()) }));
for (const im of Object.values(lus)) redresserMains(im, ref, sk);

// Même personne, plus petite ou plus grande : tout est à l'échelle de sa jambe, donc un pied posé dans la capture reste posé chez nous
const jambe = P => P[O.thigh_l].distanceTo(P[O.calf_l]) + P[O.calf_l].distanceTo(P[O.foot_l]);
const debout = lus.depart[0], ECH = jambe(sk.R) / jambe(debout.p), HANCHE = (debout.p[O.thigh_l].y + debout.p[O.thigh_r].y) / 2, CHEV = (debout.p[O.foot_l].y + debout.p[O.foot_r].y) / 2;
const capDe = q => { const f = new V(1, 0, 0).applyQuaternion(q.clone().multiply(sk.N[0].clone().invert())); return Math.atan2(-f.z, f.x); };

function clip(nom, { de, a, boucle, tourne }) {
  const im = lus[nom].slice(de, a + 1), n = im.length, base = capDe(lus[nom][0].q[0]), y = im.map(i => capDe(i.q[0]) - base);
  // racine : sous le bassin ; son cap est droit, sauf au virage où il suit le bassin et finit à l'angle exact (les captures se suivent ainsi bout à bout)
  const caps = y.map(v => tourne ? (v - y[0]) / (y[n - 1] - y[0]) * tourne * Math.PI / 180 : 0), x0 = im[0].p[0];
  const sortie = im.map((i, k) => {
    const r = axe(0, 1, 0, -caps[k] * 180 / Math.PI), q = i.q.map((g, b) => r.clone().multiply(g).multiply(sk.N[b].clone().invert()));
    for (const s of S) for (const o of ['foot_', 'ball_']) q[O[o + s]].multiply(sk.C[O[o + s]].clone().invert());
    S.forEach((s, c) => { const e = axe(1, 0, 0, c ? -BRAS[c] : BRAS[c]); for (const o of ['upperarm_', 'lowerarm_', 'hand_']) q[O[o + s]].premultiply(e); });
    const bas = new V(0, ECH * ((i.p[O.thigh_l].y + i.p[O.thigh_r].y) / 2 - HANCHE), 0);
    let { P } = fk(q, bas, sk);
    for (const s of S) {
      const f = i.p[O['foot_' + s]], but = new V(f.x - i.p[0].x, 0, f.z - i.p[0].z).multiplyScalar(ECH).applyQuaternion(r);
      poserJambe(q, P, sk, s, but.setY(sk.R[O['foot_' + s]].y + ECH * (f.y - CHEV)));
    }
    P = fk(q, bas, sk).P;
    const garde = Math.min(...S.flatMap(s => ['foot_', 'ball_'].map(o => P[O[o + s]].y - sk.R[O[o + s]].y)));
    return { q, bas, P, garde, x: (i.p[0].x - x0.x) * ECH, z: (i.p[0].z - x0.z) * ECH, cap: caps[k] };
  });
  const sol = Math.min(...sortie.map(i => i.garde)), dur = (a - de) / 30, N = Math.round(dur * CADENCE);
  // la boucle se referme : sa dernière image est la première
  if (boucle) { sortie[n - 1].q = sortie[0].q; sortie[n - 1].bas = sortie[0].bas; sortie[n - 1].garde = sortie[0].garde; }
  const lire = (l, t) => { const f = t * (l.length - 1), j = Math.min(l.length - 2, Math.floor(f)), u = f - j, A = l[j], B = l[j + 1], m = c => A[c] + (B[c] - A[c]) * u;
    return { q: A.q.map((q, b) => q.clone().slerp(B.q[b], u)), bas: A.bas.clone().lerp(B.bas, u), garde: m('garde'), x: m('x'), z: m('z'), cap: m('cap') }; };
  const im2 = Array.from({ length: N + 1 }, (_, k) => lire(sortie, k / N)), data = new Int16Array((N + 1) * K);
  im2.forEach((i, k) => { ecrireRotations(data, k * K, i.q);
    [i.bas.x, i.bas.y, i.bas.z, Math.max(0, i.garde - sol), i.x, i.z].forEach((v, j) => { data[k * K + 66 + j] = Math.round(v / sk.hip * (j < 4 ? 20000 : 10000)); }); data[k * K + 72] = Math.round(i.cap * 10000); });
  // relu comme le jeu le relit (personnages/mouvements.ts, lireMouvement) : une courbe par image, pas une droite
  const courbe = (l, t) => { const f = t * (l.length - 1), N = l.length - 1, j = Math.min(N - 1, Math.floor(f)), u = f - j, im = k => (k < 0 ? boucle ? l[k + N] : null : k > N ? boucle ? l[k - N] : null : l[k]), A = l[j], B = l[j + 1], Z = im(j - 1), C = im(j + 2);
    const h = (g, b, c, d) => { const y = g(b), z = g(c), p = d[0] ? g(d[0]) : 2 * y - z, n = d[1] ? g(d[1]) : 2 * z - y; return y + (z - y) * (3 * u * u - 2 * u ** 3) + 0.5 * ((z - p) * (u ** 3 - 2 * u * u + u) + (n - y) * (u ** 3 - u * u)); };
    return { q: A.q.map((q, b) => { const s = i => (i.q[b].dot(q) < 0 ? -1 : 1), c = x => h(i => i.q[b][x] * s(i), A, B, [Z, C]); return new Qn(c('x'), c('y'), c('z'), c('w')).normalize(); }), bas: new V(0, h(i => i.bas.y, A, B, [Z, C]), 0) }; };
  // ce que la cadence perd : plus grand écart d'un os, aux images de la capture, avec le clip gardé (m)
  const perte = Math.max(...sortie.map((i, k) => { const j = courbe(im2, k / (n - 1)), P = fk(j.q, j.bas, sk).P; return Math.max(...P.map((p, b) => p.distanceTo(i.P[b]))); }));
  const d = sortie[n - 1];
  console.log(nom.padEnd(7), `${N + 1} images, ${dur.toFixed(3)} s ; avance ${d.x.toFixed(3)} m, de côté ${d.z.toFixed(3)} m, cap ${(d.cap * 180 / Math.PI).toFixed(1)}° (capture ${((y[n - 1]) * 180 / Math.PI).toFixed(1)}°) ; garde max ${((Math.max(...sortie.map(i => i.garde)) - sol) * 100).toFixed(1)} cm ; écart dû à la cadence ${(perte * 100).toFixed(2)} cm`);
  return { nom, n: N + 1, dur: +dur.toFixed(4), boucle: !!boucle, data };
}

const clips = Object.entries(CLIPS).map(([n, c]) => clip(n, c)), { segs, taille, b64 } = bloc(clips.map(c => c.data), K);
const but = new URL('../../client/public/tex/m1-h1-mouvements.txt', ICI);
fs.writeFileSync(but, JSON.stringify({ licence: 'Microsoft Rocketbox, MIT (LICENCE-Rocketbox-MIT.txt)', clips: clips.map(({ data, ...c }) => c), segs, taille }) + '\n' + b64);
console.log(`échelle ${ECH.toFixed(4)}, ${CADENCE} images/s, ${taille} octets bruts, fichier ${fs.statSync(but).size} octets`);
