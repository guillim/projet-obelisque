// Banque de mouvements capturés (T1471, T1494) : départs, arrêts, marches, virages et attentes de Microsoft Rocketbox (licence MIT, notice dans
// tools/humans/proches/LICENCE-Rocketbox-MIT.md), homme et femme, portés sur nos 22 os avec la trace de la racine (place et cap).
// Écrit client/public/tex/m2-mouvements.txt (paquet facultatif) : une ligne JSON (l'index, champs décrits dans client/src/personnages/mouvements.ts,
// puis les segments), puis le bloc compact en base64.
// Usage, depuis client/ : node ../tools/anim/mouvements.mjs <dossier des .fbx> [fichier écrit]   (les .fbx jamais dans le dépôt)
// Source : dépôt microsoft/Microsoft-Rocketbox, Assets/Animations/all_animations_max_motextr_{xy,xyz,static}/<nom>.max.fbx, enregistrés en <nom>.fbx.
import fs from 'node:fs';
import { ICI, O, Qn, V, axe, bloc, ecrireRotations, fk, lireFbx, poserJambe, redresserMains, sensDe, squelette } from './rocketbox.mjs';

// Par clip : la capture, puis de, a : images gardées (30 par seconde ; sans elles, tout ce qui n'est pas debout immobile) ; tourne : cap gagné, degrés,
// à gauche positif ; vers : il finit en marchant. Les captures s'enchaînent d'origine : le départ finit et l'arrêt commence à l'image 0 de la marche
// neutre, départs, virages et attentes partent de la pose debout où finit l'arrêt. Aucune ne part, ni ne s'arrête, sur l'autre pied : le miroir le fait.
const TOURNE = s => Object.fromEntries([['g', 'left', 1], ['d', 'right', -1]].flatMap(([c, sens, sg]) => [
  ...[90, 180].map(a => [`virage${a}_${c}`, { src: `${s}_turn_${sens}_${a}`, famille: 'virage', tourne: sg * a }]),
  ...[60, 120, 180].map(a => [`depart${a}_${c}`, { src: `${s}_turn_${sens}_${a}_to_walk`, famille: 'depart', tourne: sg * a, vers: true }])]));
// bras : ouverture (degrés) des bras gauche et droit pour tout le sexe, et ce que `ouvre` y ajoute au clip où la main touche encore un des corps
// (mesuré par client/test/t1494-banque.test.ts) ; un troisième nombre : en plus à droite, au milieu du clip (main sur la hanche). main : paume
// tournée vers l'arrière (degrés), pour que celle de la femme pende comme celle de l'homme. leve : hauteur (m) rendue au pied lancé que la capture traîne au ras du sol.
const SEXES = {
  h: { corps: 'h1', bras: [1.5, 2.2],
    ouvre: { marche_tranquille: [2, 0], marche_flaneur: [1.2, 0], depart180_g: [4.4, 0], depart60_d: [1, 0], depart180_d: [6, 0], depart: [4, 0], attente_calme: [0.5, 0] }, clips: {
    depart: { src: 'm_walk_start', famille: 'depart', de: 2, a: 29, vers: true }, arret: { src: 'm_walk_stop', famille: 'arret', de: 0, a: 46 },
    marche: { src: 'm_walk_neutral', famille: 'marche' }, marche_souple: { src: 'm_walk_cool_02', famille: 'marche' }, marche_tranquille: { src: 'm_walk_slow_02', famille: 'marche' },
    marche_flaneur: { src: 'm_walk_stroll_01', famille: 'marche' }, marche_vive: { src: 'm_walk_fast_01', famille: 'marche' }, marche_pressee: { src: 'm_walk_fast_02', famille: 'marche' },
    ...TOURNE('m'), virage90_g: { src: 'm_turn_left_90', famille: 'virage', de: 9, a: 55, tourne: 90 },
    attente_calme: { src: 'm_idle_neutral_05', famille: 'attente', de: 144, a: 391 }, attente_appui: { src: 'm_idle_neutral_06', famille: 'attente', de: 378, a: 619 }, attente_pas: { src: 'm_idle_neutral_06', famille: 'attente', de: 621, a: 899 },
    attente_regard: { src: 'm_idle_look_around_03', famille: 'attente', de: 0, a: 194 }, attente_longue: { src: 'm_idle_waiting_02', famille: 'attente', de: 693, a: 966 } } },
  f: { corps: 'f1', bras: [5, 4], main: 28, leve: { depart60_g: 0.03, depart120_g: 0.06 },
    ouvre: { arret: [1.6, 1.6], virage90_g: [3, 0], virage90_d: [4.5, 0], attente_calme: [3, 0], attente_appui: [3.8, 0], attente_pas: [3.2, 0.4], attente_regard: [2.7, 2.7], attente_longue: [3.5, 1.5, 10.5], depart60_g: [2.5, 0], marche: [0, 1.5], marche_souple: [0, 4], virage180_g: [4, 5], depart120_g: [0.6, 0], marche_pressee: [2, 0], marche_flaneur: [0.5, 0.8] }, clips: {
    depart: { src: 'f_walk_start', famille: 'depart', vers: true }, arret: { src: 'f_walk_stop', famille: 'arret' },
    marche: { src: 'f_walk_neutral', famille: 'marche' }, marche_souple: { src: 'f_walk_self-assured', famille: 'marche' }, marche_tranquille: { src: 'f_walk_slow_02', famille: 'marche' },
    marche_flaneur: { src: 'f_walk_stroll_01', famille: 'marche' }, marche_vive: { src: 'f_walk_fast_01', famille: 'marche' }, marche_pressee: { src: 'f_walk_fast_02', famille: 'marche' },
    ...TOURNE('f'),
    attente_calme: { src: 'f_idle_neutral_03', famille: 'attente', de: 195, a: 451 }, attente_appui: { src: 'f_idle_move_01', famille: 'attente', de: 0, a: 200 }, attente_pas: { src: 'f_idle_move_leg_01', famille: 'attente', de: 15, a: 312 },
    attente_regard: { src: 'f_idle_waiting_01', famille: 'attente', de: 90, a: 245 }, attente_longue: { src: 'f_idle_neutral_09', famille: 'attente', de: 0, a: 239 } } },
};
// images par seconde gardées ; K : nombres par image
const CADENCE = +(process.env.CADENCE ?? 15), K = 73, S = ['l', 'r'], dossier = process.argv[2], PIEDS = S.map(s => [O['foot_' + s], O['ball_' + s]]);
const arrondi = (v, n = 3) => +v.toFixed(n);

function sexe(cle, { corps, bras, ouvre, main = 0, leve = {}, clips }) {
  const lus = Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, lireFbx(dossier, c.src).im]));
  const sk = squelette(corps, sensDe(lus.marche)), ref = lus.marche.map(i => ({ q: i.q.map(q => q.clone()) }));
  for (const im of Object.values(lus)) redresserMains(im, ref, sk);

  // Même personne, plus petite ou plus grande : tout est à l'échelle de sa jambe, donc un pied posé dans la capture reste posé chez nous
  const jambe = P => P[O.thigh_l].distanceTo(P[O.calf_l]) + P[O.calf_l].distanceTo(P[O.foot_l]);
  const debout = lus.depart[0], ECH = jambe(sk.R) / jambe(debout.p), HANCHE = (debout.p[O.thigh_l].y + debout.p[O.thigh_r].y) / 2, CHEV = (debout.p[O.foot_l].y + debout.p[O.foot_r].y) / 2;
  const capDe = q => { const f = new V(1, 0, 0).applyQuaternion(q.clone().multiply(sk.N[0].clone().invert())); return Math.atan2(-f.z, f.x); };

  // Phase du pas, commune à tous les clips : 0 à l'image 0 de la marche neutre (pied droit posé, pied gauche qui part), une foulée vaut 1. On la lit
  // dans l'écart avant-arrière des chevilles et sa vitesse, vus dans l'axe du bassin.
  const pasDe = i => { const c = capDe(i.q[0]), d = i.p[O.foot_l].clone().sub(i.p[O.foot_r]); return d.x * Math.cos(c) - d.z * Math.sin(c); };
  const neutre = lus.marche.map(pasDe), NN = neutre.length - 1, ampl = l => Math.max(...l.map(Math.abs));
  function phaseDe(l, k, a) {
    const de = Math.max(0, k - 1), fin = Math.min(l.length - 1, k + 1), x = pasDe(l[k]) / a, v = (pasDe(l[fin]) - pasDe(l[de])) / (fin - de) / a * NN / 2 / Math.PI, A = ampl(neutre);
    let mieux = 0, e = 9; for (let j = 0; j < NN; j++) { const d = Math.hypot(neutre[j] / A - x, (neutre[(j + 1) % NN] - neutre[(j + NN - 1) % NN]) / 2 / A * NN / 2 / Math.PI - v); if (d < e) { e = d; mieux = j; } }
    return { phase: mieux / NN, e };
  }
  /** Une marche commence à la phase 0 : elle se joue après n'importe quel départ et avant n'importe quel arrêt. */
  function caler(l) {
    const n = l.length - 1, a = ampl(l.map(pasDe)), tour = new V(l[n].p[0].x - l[0].p[0].x, 0, 0), suite = [...l.slice(0, n), ...l.slice(0, n).map(i => ({ q: i.q, p: i.p.map(p => p.clone().add(tour)) }))];
    let k0 = 0, e = 9; for (let k = 0; k < n; k++) { const f = phaseDe(suite, k || n, a), d = Math.min(f.phase, 1 - f.phase) * 4 + f.e; if (d < e) { e = d; k0 = k; } }
    return [...suite, { q: suite[0].q, p: suite[0].p.map(p => p.clone().addScaledVector(tour, 2)) }].slice(k0, k0 + n + 1);
  }
  /** Images utiles d'un clip qui part de la pose debout immobile ou qui y revient : une image de repos est gardée à ce bout. */
  function bouge(l, vers) {
    const v = l.map((i, k) => (k ? Math.max(...i.p.map((p, b) => p.distanceTo(l[k - 1].p[b]))) * 30 : 0)), SEUIL = 0.1;
    return [Math.max(0, v.findIndex(x => x > SEUIL) - 2), vers ? l.length - 1 : Math.min(l.length - 1, v.findLastIndex(x => x > SEUIL) + 1)];
  }

  function clip(nom, { famille, tourne = 0, vers, src, ...bornes }) {
    const boucle = famille === 'marche' || famille === 'attente', tout = famille === 'marche' && nom !== 'marche' ? caler(lus[nom]) : lus[nom];
    const [de, a] = bornes.a !== undefined ? [bornes.de, bornes.a] : boucle ? [0, tout.length - 1] : famille === 'arret' ? [0, bouge(tout)[1]] : bouge(tout, vers);
    const im = tout.slice(de, a + 1), n = im.length, BRAS = bras.map((v, c) => v + (ouvre[nom]?.[c] ?? 0)), base = capDe(tout[0].q[0]), y = []; let avant = 0;
    // cap du bassin, déroulé : un demi-tour passe par 180°
    for (const i of im) { const c = capDe(i.q[0]) - base; avant += Math.atan2(Math.sin(c - avant), Math.cos(c - avant)); y.push(avant); }
    // racine : sous le bassin ; son cap est droit, sauf au virage où il suit le bassin et finit à l'angle exact (les captures se suivent ainsi bout à bout).
    // Un virage qui finit en marchant rend au bassin l'angle qu'il a dans la marche à cette phase (9° chez la femme).
    const fin = vers ? phaseDe(im, n - 1, ampl(neutre)) : null;
    const biais = fin ? capDe(lus.marche[Math.round(fin.phase * NN)].q[0]) - base : 0, doux = u => u * u * (3 - 2 * u), x0 = im[0].p[0];
    const vu = y.map((v, k) => v - y[0] - biais * doux(k / (n - 1))), caps = vu.map(v => (tourne ? v / vu[n - 1] * tourne * Math.PI / 180 : 0));
    // pied lancé trop bas : relevé d'autant plus qu'il va vite et qu'il est bas ; un pied posé ne bouge pas
    const pente = u => { const c = Math.min(1, Math.max(0, u)); return c * c * (3 - 2 * c); };
    const haut = S.map(s => { const o = O['ball_' + s], brut = im.map((i, k) => { const p = im[Math.max(0, k - 1)].p[o], q = im[Math.min(n - 1, k + 1)].p[o], v = Math.hypot(q.x - p.x, q.z - p.z) * 15; return (leve[nom] ?? 0) * pente((v - 0.15) / 0.6) * pente((0.07 - i.p[o].y) / 0.05); });
      return brut.map((v, k) => (v * 2 + (brut[k - 1] ?? 0) + (brut[k + 1] ?? 0)) / 4); });
    const sortie = im.map((i, k) => {
      const r = axe(0, 1, 0, -caps[k] * 180 / Math.PI), q = i.q.map((g, b) => r.clone().multiply(g).multiply(sk.N[b].clone().invert()));
      for (const s of S) for (const o of ['foot_', 'ball_']) q[O[o + s]].multiply(sk.C[O[o + s]].clone().invert());
      S.forEach((s, c) => { const e = axe(1, 0, 0, c ? -BRAS[c] - (ouvre[nom]?.[2] ?? 0) * pente(5 * Math.min(k, n - 1 - k) / (n - 1)) : BRAS[c]); for (const o of ['upperarm_', 'lowerarm_', 'hand_']) q[O[o + s]].premultiply(e); });
      if (main) { const { P: p } = fk(q, new V(), sk); S.forEach((s, c) => { const d = p[O['hand_' + s]].clone().sub(p[O['lowerarm_' + s]]).normalize(), a = (c ? -1 : 1) * main; q[O['hand_' + s]].premultiply(axe(d.x, d.y, d.z, a)); q[O['lowerarm_' + s]].premultiply(axe(d.x, d.y, d.z, a / 2)); }); }
      const bas = new V(0, ECH * ((i.p[O.thigh_l].y + i.p[O.thigh_r].y) / 2 - HANCHE), 0), { P } = fk(q, bas, sk);
      for (const [c, s] of S.entries()) {
        const f = i.p[O['foot_' + s]], but = new V(f.x - i.p[0].x, 0, f.z - i.p[0].z).multiplyScalar(ECH).applyQuaternion(r);
        poserJambe(q, P, sk, s, but.setY(sk.R[O['foot_' + s]].y + ECH * (f.y - CHEV + haut[c][k])));
      }
      const pose = fk(q, bas, sk).P;
      return { q, bas, P: pose, garde: Math.min(...PIEDS.flat().map(o => pose[o].y - sk.R[o].y)), x: (i.p[0].x - x0.x) * ECH, z: (i.p[0].z - x0.z) * ECH, cap: caps[k] };
    });
    const sol = Math.min(...sortie.map(i => i.garde)), dur = (n - 1) / 30, N = Math.round(dur * CADENCE);
    // La boucle se referme : sa dernière image est la première. Une attente découpée dans une longue prise n'y revient qu'à 3 cm près : l'écart est réparti sur toute sa durée.
    if (famille === 'attente') { const o = sortie[0], f = sortie[n - 1], dq = o.q.map((q, b) => q.clone().multiply(f.q[b].clone().invert())), db = o.bas.clone().sub(f.bas), dx = f.x, dz = f.z;
      sortie.forEach((i, k) => { const u = k / (n - 1); i.q.forEach((q, b) => q.premultiply(new Qn().slerp(dq[b].w < 0 ? new Qn(-dq[b].x, -dq[b].y, -dq[b].z, -dq[b].w) : dq[b], u))); i.bas.addScaledVector(db, u); i.garde += (o.garde - f.garde) * u; i.x -= dx * u; i.z -= dz * u; i.P = fk(i.q, i.bas, sk).P; }); }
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

    // --- l'index, mesuré sur nos os, dans le repère du jeu (avant x, gauche y), longueurs en hauteurs de hanche
    const d = sortie[n - 1], h = sk.hip, v = (i, j) => Math.hypot(sortie[j].x - sortie[i].x, sortie[j].z - sortie[i].z) / (j - i) * 30 / h;
    const monde = sortie.map(i => PIEDS.map(os => os.map(o => i.P[o].clone().applyAxisAngle(new V(0, 1, 0), i.cap).add(new V(i.x, 0, i.z)))));
    // appui : la cheville ou l'avant du pied à moins de 0,3 m/s et de 3 cm de sa hauteur posée, 0,1 s au moins (un trou d'une image est bouché)
    const appuis = PIEDS.map((os, c) => {
      const bas = os.map((_, j) => Math.min(...monde.map(m => m[c][j].y))), t = monde.map((m, k) => { const p = Math.max(0, k - 1), q = Math.min(n - 1, k + 1); return os.some((_, j) => m[c][j].y < bas[j] + 0.03 && monde[q][c][j].distanceTo(monde[p][c][j]) * 30 / (q - p) < 0.3); });
      for (let k = 1; k < n - 1; k++) if (t[k - 1] && t[k + 1]) t[k] = true;
      const out = []; for (let k = 0; k < n; k++) { if (!t[k]) continue; let z = k; while (t[z + 1]) z++; if (z - k >= 3 || k === 0 || z === n - 1) out.push([arrondi(k / 30, 2), arrondi(z / 30, 2)]); k = z; }
      return out;
    });
    const bout = (k, enMarche) => { const i = sortie[k]; return { ...(enMarche ? { pose: 'marche', phase: arrondi(boucle || !k ? 0 : fin.phase) } : { pose: 'debout' }), pieds: PIEDS.map(([o]) => [arrondi(i.P[o].x / h), arrondi(-i.P[o].z / h)]) }; };
    const index = { nom: cle + '_' + nom, famille, sexe: cle, n: N + 1, dur: arrondi(dur, 4), boucle, avance: [arrondi(d.x / h), arrondi(-d.z / h)], tourne, vit: [boucle ? v(0, n - 1) : v(0, 3), v(0, n - 1), boucle ? v(0, n - 1) : v(n - 4, n - 1)].map(x => arrondi(x, 2)), appuis,
      debut: bout(0, famille === 'marche' || famille === 'arret'), fin: bout(n - 1, famille === 'marche' || vers) };
    console.log(index.nom.padEnd(20), src.padEnd(26), `${de}-${a}`.padEnd(8), `${N + 1} images ${dur.toFixed(2)} s ; avance ${d.x.toFixed(2)}, ${(-d.z).toFixed(2)} m ; cap ${tourne}° (capture ${(vu[n - 1] * 180 / Math.PI).toFixed(1)}) ; v ${index.vit.map(x => (x * h).toFixed(2)).join(' ')} ; cadence ${(perte * 100).toFixed(1)} cm ; phase ${index.debut.phase ?? '-'} > ${index.fin.phase ?? '-'}${fin ? ` (e ${fin.e.toFixed(2)})` : ''} ; g ${JSON.stringify(appuis[0])} d ${JSON.stringify(appuis[1])}`);
    return { index, data };
  }
  return Object.entries(clips).map(([n, c]) => clip(n, c));
}

const MIROIRS = [['h_depart_m', 'h_depart'], ['h_arret_m', 'h_arret'], ['f_depart_m', 'f_depart'], ['f_arret_m', 'f_arret']];
const clips = Object.entries(SEXES).flatMap(([cle, r]) => sexe(cle, r)), { segs, taille, b64 } = bloc(clips.map(c => c.data), K);
const but = process.argv[3] ?? new URL('../../client/public/tex/m2-mouvements.txt', ICI);
fs.writeFileSync(but, JSON.stringify({ licence: 'Microsoft Rocketbox, MIT (LICENCE-Rocketbox-MIT.txt)', clips: clips.map(c => c.index), miroirs: MIROIRS.map(([nom, de]) => ({ nom, de })), segs, taille }) + '\n' + b64);
const temps = clips.reduce((a, c) => a + c.index.dur, 0);
console.log(`${clips.length} clips et ${MIROIRS.length} miroirs, ${temps.toFixed(1)} s, ${CADENCE} images/s, ${taille} octets bruts, fichier ${fs.statSync(but).size} octets`);
console.log('captures : ' + [...new Set(Object.values(SEXES).flatMap(s => Object.values(s.clips).map(c => c.src)))].join(', '));
