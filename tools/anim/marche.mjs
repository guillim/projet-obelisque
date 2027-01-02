// Marche du joueur et des promeneurs (T1121) : de vraies marches capturées (Microsoft Rocketbox, licence MIT, notice dans
// tools/humans/proches/LICENCE-Rocketbox-MIT.md) portées sur nos 22 os. Écrit client/src/personnages/marche-data.ts, une boucle de plusieurs
// foulées différentes par sexe, au format de anim-data.ts (22 rotations, bassin, garde au sol).
// Usage, depuis client/ : node ../tools/anim/marche.mjs <dossier des .fbx>   (jamais dans le dépôt)
// Source : dépôt microsoft/Microsoft-Rocketbox, Assets/Animations/all_animations_max_motextr_xy/<nom>.max.fbx, enregistrés en <nom>.fbx.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
const three = path.resolve('node_modules/three'), mod = f => import(pathToFileURL(path.join(three, f)).href);
globalThis.window ??= globalThis;
export const THREE = await mod('build/three.module.js'), { FBXLoader } = await mod('examples/jsm/loaders/FBXLoader.js');
const { Vector3: V, Quaternion: Qn, Matrix4 } = THREE, RAD = Math.PI / 180, ICI = new URL('.', import.meta.url);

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

export const OS = 'pelvis,spine_01,spine_02,spine_03,neck_01,head,clavicle_l,upperarm_l,lowerarm_l,hand_l,clavicle_r,upperarm_r,lowerarm_r,hand_r,thigh_l,calf_l,foot_l,ball_l,thigh_r,calf_r,foot_r,ball_r'.split(',');
export const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20], O = Object.fromEntries(OS.map((n, i) => [n, i])), NB = 22;
const SRC = { pelvis: 'Pelvis', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', head: 'Head' };
for (const [s, L] of [['l', 'L'], ['r', 'R']]) for (const [a, b] of [['clavicle', 'Clavicle'], ['upperarm', 'UpperArm'], ['lowerarm', 'Forearm'], ['hand', 'Hand'], ['thigh', 'Thigh'], ['calf', 'Calf'], ['foot', 'Foot'], ['ball', 'Toe0']]) SRC[`${a}_${s}`] = `${L}_${b}`;
const lis = (f, nom) => JSON.parse(fs.readFileSync(new URL(`../../client/src/${f}`, ICI), 'utf8').match(new RegExp(`export const ${nom} = (\\{.*?\\});\\n`, 's'))[1]);
const DIRS = lis('anim-data.ts', 'ANIM').dirs, MODELES = lis('crowd-data.ts', 'CROWD_LOD').modeles;

// Repère de la source : gauche +x, haut +y, avant +z ; le nôtre : avant +x, haut +y, droite +z
const nous = v => new V(v.z, v.y, -v.x);
/** Rotation qui amène l'axe x de l'os sur `x` et son axe y au plus près de `y`. */
const repere = (x, y) => { const a = x.clone().normalize(), b = y.clone().addScaledVector(a, -y.dot(a)).normalize(); return new Qn().setFromRotationMatrix(new Matrix4().makeBasis(a, b, a.clone().cross(b))); };
const axe = (x, y, z, deg) => new Qn().setFromAxisAngle(new V(x, y, z), deg * RAD);
const sst = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

/** `sens(o, k)` : direction de l'os enfant k dans le repère de l'os o de la source (l'axe x d'un os du tronc ne passe pas par l'articulation suivante). */
function squelette(nom, sens) {
  const R = MODELES.find(m => m.nom === nom).joints.map(j => new V(...j)), C = OS.map((_, b) => { const d = DIRS[b], k = PARENT.indexOf(b); return d ? new Qn().setFromUnitVectors(R[k].clone().sub(R[b]).normalize(), new V(...d)) : new Qn(); });
  C[O.ball_l] = C[O.foot_l].clone(); C[O.ball_r] = C[O.foot_r].clone();
  // Orientation de l'os de la source quand notre os est à sa pose neutre. Tronc et pieds : pose de repos du modèle ; membres : pose en T des clips (C l'y amène).
  const X = new V(1, 0, 0), Y = new V(0, 1, 0), N = OS.map((o, b) => {
    const d = DIRS[b] && new V(...DIRS[b]);
    if (/arm/.test(o)) return repere(d, X.clone().negate());        // le coude plie vers −y de l'os, vers l'avant chez nous
    if (/thigh|calf/.test(o)) return repere(d, X);                  // le genou plie vers −y, vers l'arrière
    const s = o.slice(-1), pointe = /foot|ball/.test(o) ? R[O['ball_' + s]].clone().sub(R[O['foot_' + s]]).setY(0) : null;   // au repos les pieds du modèle s'ouvrent de 14° : l'os de la source suit le pied
    if (/foot/.test(o)) return repere(Y.clone().negate(), pointe);
    if (/ball/.test(o)) return repere(pointe, Y);
    const k = { spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'head', clavicle_l: 'upperarm_l', clavicle_r: 'upperarm_r' }[o];
    if (!k) return repere(Y, X);
    const d1 = sens(o, k), v = R[O[k]].clone().sub(R[b]), z = /clav/.test(o) ? new V(0, 0, 0) : new V(0, 0, 1);   // tronc : l'axe z de l'os est la gauche ; clavicule : l'axe y regarde l'arrière
    return z.z ? repere(v, X).multiply(repere(d1.setZ(0), new V(0, 1, 0)).invert()) : repere(v, X.clone().negate()).multiply(repere(d1, new V(0, 1, 0)).invert());
  });
  return { R, C, N, hip: R[0].y };
}

/** Lit une capture : durée T (s), n intervalles à 30 images/s, par image la place (m, notre repère) et l'orientation des 22 os de la source. */
export function lireSource(dossier, nom, corps) {
  const b = fs.readFileSync(path.join(dossier, nom + '.fbx')), g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), clip = g.animations[0];
  const os = OS.map(o => g.getObjectByName('Bip01_' + SRC[o])), mix = new THREE.AnimationMixer(g), act = mix.clipAction(clip); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
  const T = clip.duration, n = Math.round(T * 30), im = [], base = new Qn().setFromRotationMatrix(new Matrix4().makeBasis(new V(0, 0, -1), new V(0, 1, 0), new V(1, 0, 0)));
  for (let k = 0; k <= n; k++) { mix.setTime(Math.min(k / 30, T - 1e-5)); g.updateMatrixWorld(true); im.push({ p: os.map(o => nous(o.getWorldPosition(new V()).multiplyScalar(0.01))), q: os.map(o => base.clone().multiply(o.getWorldQuaternion(new Qn()))) }); }
  const sk = squelette(corps, (o, k) => im[0].p[O[k]].clone().sub(im[0].p[O[o]]).applyQuaternion(im[0].q[O[o]].clone().invert()).normalize());
  return { T, n, im, sk };
}

/** Main : on garde ce que le poignet ajoute à l'avant-bras autour de sa position moyenne (sa pose neutre n'est pas la nôtre). */
export function mainsNeutres(im, sk, n = im.length) {
  for (const s of ['l', 'r']) { const F = O['lowerarm_' + s], H = O['hand_' + s], rel = im.slice(0, n).map(i => i.q[F].clone().invert().multiply(i.q[H])), m = rel.reduce((a, r) => { const sg = a.dot(r) < 0 ? -1 : 1; return new Qn(a.x + r.x * sg, a.y + r.y * sg, a.z + r.z * sg, a.w + r.w * sg); }, new Qn(0, 0, 0, 0)).normalize();
    im.forEach(i => { i.q[H] = i.q[F].clone().multiply(i.q[F].clone().invert().multiply(i.q[H]).multiply(m.clone().invert())).multiply(sk.N[F].clone().invert()).multiply(sk.N[H]); }); }
}

/** Une capture : par image, rotations de nos os (corrigées de leur pose neutre), bassin (écart au mouvement régulier, m) ; phase 0 : pied gauche le plus en avant. */
function capture(dossier, nom, corps) {
  const { T, n, im, sk } = lireSource(dossier, nom, corps);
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
  mainsNeutres(im, sk, n);
  return { nom, T, vit, lire };
}

const moyenne = l => { const r = new Qn(0, 0, 0, 0), a = l[0][0]; for (const [q, w] of l) { const s = a.dot(q) < 0 ? -w : w; r.set(r.x + q.x * s, r.y + q.y * s, r.z + q.z * s, r.w + q.w * s); } return r.normalize(); };
export const fk = (q, bas, sk) => { const P = [], Q = q.map((a, b) => a.clone().multiply(sk.C[b])); P[0] = sk.R[0].clone().add(bas); for (let b = 1; b < NB; b++) { const p = PARENT[b]; P[b] = sk.R[b].clone().sub(sk.R[p]).applyQuaternion(Q[p]).add(P[p]); } return { P, Q }; };
const lisse = (a, s) => { const n = a.length, r = Math.ceil(s * 3); return a.map((_, i) => { let t = 0, w = 0; for (let k = -r; k <= r; k++) { const g = Math.exp(-0.5 * (k / s) ** 2); t += g * a[((i + k) % n + n) % n]; w += g; } return t / w; }); };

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
  const L1 = sk.R[O.calf_l].distanceTo(sk.R[O.thigh_l]), L2 = sk.R[O.foot_l].distanceTo(sk.R[O.calf_l]);
  im.forEach((i, k) => { i.bas.z -= centre; const { P, Q } = fk(i.q, i.bas, sk);
    S.forEach((s, c) => { const sg = c ? 1 : -1, [t, m, a] = ['thigh_', 'calf_', 'foot_'].map(o => O[o + s]), but = P[a].clone(); but.z += sg * r.ecart - (moy[c] - centre); but.x = P[0].x + r.pas * (but.x - P[0].x);
      // jambe à deux os : longueur au genou, puis toute la jambe tournée depuis la hanche ; le pied garde son orientation
      const H = P[t], K = P[m], A = P[a], d = Math.min(0.998 * (L1 + L2), but.distanceTo(H)), u = H.clone().sub(K), v = A.clone().sub(K), ax = u.clone().cross(v).normalize();
      const q1 = new Qn().setFromAxisAngle(ax, Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)) - u.angleTo(v)), A2 = v.clone().applyQuaternion(q1).add(K), q2 = new Qn().setFromUnitVectors(A2.sub(H).normalize(), but.clone().sub(H).normalize());
      i.q[m].premultiply(q1).premultiply(q2); i.q[t].premultiply(q2); }); });
  const fin = im.map(i => fk(i.q, i.bas, sk).P), hb = fin.map(p => Math.min(...S.flatMap(s => ['foot_', 'ball_'].map(o => p[O[o + s]].y - sol(O[o + s]))))), garde = lisse(hb.map(h => Math.max(0, h - Math.min(...hb))), 0.8);
  console.log(r.corps, 'foulée', (longueur / F).toFixed(3), 'm', (duree / F).toFixed(3), 's ; déport du bassin ±', ((Math.max(...lat) - Math.min(...lat)) * 50).toFixed(1), 'cm ; garde max', (Math.max(...garde) * 100).toFixed(1), 'cm ; écart d’origine', ((moy[1] - moy[0]) * 100).toFixed(1), 'cm ; sol', (min * 100).toFixed(1));
  const data = new Int16Array(N * 70), dur = duree / F;
  im.forEach((i, k) => { i.q.forEach((q, b) => { const s = q.w < 0 ? -1 : 1; [q.x, q.y, q.z].forEach((x, j) => { data[k * 70 + b * 3 + j] = Math.round(x * s * 32767); }); }); [i.bas.x, i.bas.y, i.bas.z].forEach((x, j) => { data[k * 70 + 66 + j] = Math.round(x / sk.hip * 20000); }); data[k * 70 + 69] = Math.round(garde[k] / sk.hip * 20000); });
  return { data, n: N, foulees: F, dur: +dur.toFixed(4), speed: +(longueur / duree / sk.hip).toFixed(4) };
}

/** Bloc compact de tools/blob.py : un segment par clip (70 entiers par image), écart d'une image à la précédente, zigzag, octets faibles puis forts ; `off` : début de chaque clip, en entiers. */
export function bloc(sorties) {
  const segs = [], off = []; let taille = 0;
  for (const s of sorties) { segs.push([taille, s.data.length, 16, 70, 1, -1]); off.push(taille / 2); taille += s.data.byteLength; }
  const brut = new Uint8Array(taille);
  segs.forEach(([o, n, , k], q) => { const a = sorties[q].data, m = n / k; for (let c = 0; c < k; c++) { let prec = 0; for (let i = 0; i < m; i++) { const v = a[c + i * k] & 0xffff; let d = (v - prec) & 0xffff; prec = v; if (d >= 0x8000) d -= 0x10000; const zz = ((d << 1) ^ (d >> 31)) & 0xffff, j = o + c * m + i; brut[j] = zz & 255; brut[j + n] = zz >> 8; } } });
  return { segs, off, taille, b64: zlib.deflateRawSync(Buffer.from(brut), { level: 9 }).toString('base64') };
}

function ecrire(dossier) {
  const sorties = Object.entries(RECETTE).map(([nom, r]) => ({ nom, ...boucle(dossier, r) })), { segs, off, taille, b64 } = bloc(sorties);
  const clips = sorties.map((s, k) => ({ name: s.nom, n: s.n, foulees: s.foulees, dur: s.dur, speed: s.speed, off: off[k] })), but = new URL('../../client/src/personnages/marche-data.ts', ICI);
  fs.writeFileSync(but, ['// Fichier généré par tools/anim/marche.mjs — ne pas modifier à la main.',
    '// Marches capturées de Microsoft Rocketbox (licence MIT, © Microsoft ; notice : tools/humans/proches/LICENCE-Rocketbox-MIT.md), portées sur nos 22 os.',
    `export const MARCHE = ${JSON.stringify({ clips, segs, taille })};`, `export const MARCHE_BIN = '${b64}';`, ''].join('\n'));
  console.log('octets bruts', taille, 'fichier', fs.statSync(but).size);
}

// lancé seul ; mouvement.mjs n'en prend que les fonctions
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) ecrire(process.argv[2]);
