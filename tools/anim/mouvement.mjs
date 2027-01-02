// Départ, arrêt, virage, demi-tour et attente capturés (T1472, essai `?mouvement`) : clips de Microsoft Rocketbox (licence MIT, notice dans
// tools/humans/proches/LICENCE-Rocketbox-MIT.md) portés sur nos 22 os avec les outils de marche.mjs. Écrit client/public/tex/mouvement-v1.txt :
// une ligne de description (JSON), puis le bloc compact de blob.ts en base64.
// Usage, depuis client/ : node ../tools/anim/mouvement.mjs <dossier des .fbx>   (jamais dans le dépôt)
// Source : dépôt microsoft/Microsoft-Rocketbox, Assets/Animations/all_animations_max_motextr_xy/<nom>.max.fbx, enregistrés en <nom>.fbx.
import fs from 'node:fs';
import { OS, PARENT, bloc, fk, lireSource, mainsNeutres, THREE } from './marche.mjs';
const { Vector3: V, Quaternion: Qn } = THREE, ICI = new URL('.', import.meta.url), RAD = Math.PI / 180, O = Object.fromEntries(OS.map((n, i) => [n, i])), Y = new V(0, 1, 0);

// Une ligne par clip. corps : modèle visé ; de, a : images gardées (30 par seconde) ; saut : une image gardée sur `saut` ; angle : rotation totale (degrés, à gauche ;
// le jeu joue la droite dans le miroir) ; centre : image où les deux pieds sont posés, le bassin au milieu ; phase : [image, phase du pas] repérées
// sur la hauteur et l'avance des pieds (0 : gauche devant, posé ; 0,25 côte à côte ; 0,5 droit devant, posé ; 0,75 côte à côte)
const RECETTE = {
  depart_h: { src: 'm_walk_start', corps: 'h1', centre: 0, phase: [[0, 0.25], [5, 0.25], [13, 0.38], [21, 0.5], [29, 0.75]] },
  depart_f: { src: 'f_walk_start', corps: 'f1', centre: 0, phase: [[0, 0.25], [13, 0.5], [20, 0.6], [28, 0.75]] },
  arret_h: { src: 'm_walk_stop', corps: 'h1', centre: 60, phase: [[0, 0.75], [7, 1], [15, 1.25], [23, 1.5], [33, 1.75], [60, 1.75]] },
  arret_f: { src: 'f_walk_stop', corps: 'f1', centre: 52, a: 40, phase: [[0, 0.75], [7, 1], [23, 1.25], [40, 1.25]] },
  virage: { src: 'm_turn_left_120_to_walk', corps: 'h1', centre: 0, angle: 120, phase: [[0, -0.25], [4, -0.25], [18, 0], [20, 0.05], [37, 0.5], [46, 0.74]] },
  demitour: { src: 'm_turn_left_180_to_walk', corps: 'h1', centre: 0, angle: 180, phase: [[0, -0.25], [10, -0.25], [24, 0], [28, 0.1], [40, 0.5], [48, 0.73]] },
  attente_h: { src: 'm_idle_neutral_01', corps: 'h1', centre: 0, saut: 2 },
  attente_f: { src: 'f_idle_neutral_02', corps: 'f1', centre: 0, saut: 2 },
};

const moyenneGlissante = (a, s) => a.map((_, i) => { let t = 0, w = 0; for (let k = -Math.ceil(3 * s); k <= Math.ceil(3 * s); k++) { const g = Math.exp(-0.5 * (k / s) ** 2); t += g * a[Math.max(0, Math.min(a.length - 1, i + k))]; w += g; } return t / w; });
const lineaire = (pts, k) => { for (let j = 1; j < pts.length; j++) if (k <= pts[j][0]) { const [a, x] = pts[j - 1], [b, y] = pts[j]; return x + (y - x) * (k - a) / (b - a); } return pts.at(-1)[1]; };

function convertir(dossier, nom, r) {
  const { n, im, sk } = lireSource(dossier, r.src, r.corps), N = (r.angle ?? 0) * RAD, fin = Math.min(n, r.a ?? n);
  // cap du corps : moyenne des hanches et des épaules (l'axe gauche → droite), lissée ; un virage ne revient jamais en arrière
  const axeZ = (i, a, b) => { const d = i.p[O[b]].clone().sub(i.p[O[a]]); return Math.atan2(d.x, d.z); };
  let suite = 0; const brutCap = im.map(i => { const c = (() => { const a = axeZ(i, 'thigh_l', 'thigh_r'), b = axeZ(i, 'upperarm_l', 'upperarm_r'); return a + 0.5 * Math.atan2(Math.sin(b - a), Math.cos(b - a)); })(); suite += Math.atan2(Math.sin(c - suite), Math.cos(c - suite)); return suite; });
  const capL = moyenneGlissante(brutCap, 2), c0 = capL[0], c1 = Math.max(...capL); let haut = 0;
  const cap = capL.map(c => N ? (haut = Math.max(haut, Math.min(1, (c - c0) / (c1 - c0)))) : 0);
  mainsNeutres(im, sk);
  // mètres de la source → corps visé, par hauteur de hanche
  const ech = sk.hip / im[r.centre].p[0].y, u = new V(Math.cos(N), 0, -Math.sin(N)), pieds = (im[r.centre].p[O.foot_l].clone().add(im[r.centre].p[O.foot_r]).multiplyScalar(0.5));
  const origine = im[0].p[0].clone().setY(0), centreZ = pieds.z - im[r.centre].p[0].z;
  let loin = 0; const images = [], avance = [];
  for (let k = 0; k <= fin; k += r.saut ?? 1) {
    const i = im[k], rot = new Qn().setFromAxisAngle(Y, -cap[k] * N), p = i.p[0].clone().setY(0).sub(origine);
    // la racine n'avance que dans la direction de sortie ; ce que le bassin fait d'autre reste dans la pose
    if (r.phase) loin = Math.max(loin, p.dot(u));
    const reste = p.addScaledVector(u, -loin).applyQuaternion(rot);
    const q = i.q.map((a, b) => rot.clone().multiply(a).multiply(sk.N[b].clone().invert()));
    for (const s of ['l', 'r']) for (const o of ['foot_', 'ball_']) q[O[o + s]].multiply(sk.C[O[o + s]].clone().invert());
    images.push({ q, bas: new V(reste.x * ech, (i.p[0].y - im[r.centre].p[0].y) * ech, (reste.z - centreZ) * ech) }); avance.push(loin * ech / sk.hip);
  }
  const hb = images.map(i => { const P = fk(i.q, i.bas, sk).P; return Math.min(...['foot_l', 'ball_l', 'foot_r', 'ball_r'].map(o => P[O[o]].y - sk.R[O[o]].y)); }), min = Math.min(...hb), garde = moyenneGlissante(hb.map(h => h - min), 0.8);
  const M = images.length, data = new Int16Array(M * 70), rond = (x, d) => +x.toFixed(d), pas = (r.saut ?? 1);
  images.forEach((i, k) => { i.q.forEach((q, b) => { const s = q.w < 0 ? -1 : 1; [q.x, q.y, q.z].forEach((x, j) => { data[k * 70 + b * 3 + j] = Math.round(x * s * 32767); }); }); [i.bas.x, i.bas.y, i.bas.z, garde[k]].forEach((x, j) => { data[k * 70 + 66 + j] = Math.round(x / sk.hip * 20000); }); });
  console.log(nom, r.src, M, 'images', (M * pas / 30).toFixed(2), 's ; avance', (avance.at(-1) * sk.hip).toFixed(2), 'm ; sol', (min * 100).toFixed(1), 'cm ; garde max', (Math.max(...garde) * 100).toFixed(1), 'cm ; bassin z', images[0].bas.z.toFixed(3), images.at(-1).bas.z.toFixed(3));
  return { nom, data, n: M, ips: 30 / pas, ...(r.phase && { avance: avance.map(x => rond(x, 4)), phase: images.map((_, k) => rond(lineaire(r.phase, k), 3)) }), ...(N && { angle: rond(N, 4), cap: cap.slice(0, M).map(x => rond(x, 4)) }) };
}

const sorties = Object.entries(RECETTE).map(([nom, r]) => convertir(process.argv[2], nom, r)), { segs, off, taille, b64 } = bloc(sorties);
const plan = { clips: sorties.map(({ data, ...s }, k) => ({ ...s, off: off[k] })), segs, taille }, but = new URL('../../client/public/tex/mouvement-v1.txt', ICI);
fs.writeFileSync(but, `${JSON.stringify(plan)}\n${b64}\n`);
console.log('octets bruts', taille, 'fichier', fs.statSync(but).size);
