// Commun aux importateurs de captures Microsoft Rocketbox (T1121 marche.mjs, T1471 mouvements.mjs ; licence MIT, notice dans
// tools/humans/proches/LICENCE-Rocketbox-MIT.md) : lecture d'un .fbx, orientation de nos 22 os, chaîne des os, bloc compact de tools/blob.py.
// Se lance depuis client/ (Three.js vient de ses node_modules).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
const three = path.resolve('node_modules/three'), mod = f => import(pathToFileURL(path.join(three, f)).href);
globalThis.window ??= globalThis;
const THREE = await mod('build/three.module.js'), { FBXLoader } = await mod('examples/jsm/loaders/FBXLoader.js');
export const { Vector3: V, Quaternion: Qn, Matrix4 } = THREE, RAD = Math.PI / 180, ICI = new URL('.', import.meta.url);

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
export const axe = (x, y, z, deg) => new Qn().setFromAxisAngle(new V(x, y, z), deg * RAD);
export const sst = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

/** `sens(o, k)` : direction de l'os enfant k dans le repère de l'os o de la source (l'axe x d'un os du tronc ne passe pas par l'articulation suivante). */
export function squelette(nom, sens) {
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

/** Un .fbx : durée (s) et, par image à 30 par seconde, place (m) et rotation de nos os dans notre repère. */
export function lireFbx(dossier, nom) {
  const b = fs.readFileSync(path.join(dossier, nom + '.fbx')), g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), clip = g.animations[0];
  const os = OS.map(o => g.getObjectByName('Bip01_' + SRC[o])), mix = new THREE.AnimationMixer(g), act = mix.clipAction(clip); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
  const T = clip.duration, n = Math.round(T * 30), im = [], base = new Qn().setFromRotationMatrix(new Matrix4().makeBasis(new V(0, 0, -1), new V(0, 1, 0), new V(1, 0, 0)));
  for (let k = 0; k <= n; k++) { mix.setTime(Math.min(k / 30, T - 1e-5)); g.updateMatrixWorld(true); im.push({ p: os.map(o => nous(o.getWorldPosition(new V()).multiplyScalar(0.01))), q: os.map(o => base.clone().multiply(o.getWorldQuaternion(new Qn()))) }); }
  return { T, n, im };
}
/** Directions des os du tronc dans la source, pour `squelette`. */
export const sensDe = im => (o, k) => im[0].p[O[k]].clone().sub(im[0].p[O[o]]).applyQuaternion(im[0].q[O[o]].clone().invert()).normalize();

export const fk = (q, bas, sk) => { const P = [], Q = q.map((a, b) => a.clone().multiply(sk.C[b])); P[0] = sk.R[0].clone().add(bas); for (let b = 1; b < NB; b++) { const p = PARENT[b]; P[b] = sk.R[b].clone().sub(sk.R[p]).applyQuaternion(Q[p]).add(P[p]); } return { P, Q }; };
export const lisse = (a, s) => { const n = a.length, r = Math.ceil(s * 3); return a.map((_, i) => { let t = 0, w = 0; for (let k = -r; k <= r; k++) { const g = Math.exp(-0.5 * (k / s) ** 2); t += g * a[((i + k) % n + n) % n]; w += g; } return t / w; }); };

/** Main : on garde ce que le poignet ajoute à l'avant-bras autour de sa position moyenne (sa pose neutre n'est pas la nôtre). `ref` : images dont on prend la moyenne. */
export function redresserMains(im, ref, sk) {
  for (const s of ['l', 'r']) { const F = O['lowerarm_' + s], H = O['hand_' + s], rel = ref.map(i => i.q[F].clone().invert().multiply(i.q[H])), m = rel.reduce((a, r) => { const sg = a.dot(r) < 0 ? -1 : 1; return new Qn(a.x + r.x * sg, a.y + r.y * sg, a.z + r.z * sg, a.w + r.w * sg); }, new Qn(0, 0, 0, 0)).normalize();
    im.forEach(i => { i.q[H] = i.q[F].clone().multiply(i.q[F].clone().invert().multiply(i.q[H]).multiply(m.clone().invert())).multiply(sk.N[F].clone().invert()).multiply(sk.N[H]); }); }
}

/** Jambe à deux os : longueur au genou, puis toute la jambe tournée depuis la hanche ; la cheville va en `but`, le pied garde son orientation. `P` : places données par fk. */
export function poserJambe(q, P, sk, s, but) {
  const L1 = sk.R[O.calf_l].distanceTo(sk.R[O.thigh_l]), L2 = sk.R[O.foot_l].distanceTo(sk.R[O.calf_l]), [t, m, a] = ['thigh_', 'calf_', 'foot_'].map(o => O[o + s]);
  const H = P[t], K = P[m], A = P[a], d = Math.min(0.998 * (L1 + L2), but.distanceTo(H)), u = H.clone().sub(K), v = A.clone().sub(K), ax = u.clone().cross(v).normalize();
  const q1 = new Qn().setFromAxisAngle(ax, Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)) - u.angleTo(v)), A2 = v.clone().applyQuaternion(q1).add(K), q2 = new Qn().setFromUnitVectors(A2.sub(H).normalize(), but.clone().sub(H).normalize());
  q[m].premultiply(q1).premultiply(q2); q[t].premultiply(q2);
}

/** Une image au format des clips : 22 rotations (x, y, z ; w positif), dans `data` à partir de `o`. */
export function ecrireRotations(data, o, q) { q.forEach((r, b) => { const s = r.w < 0 ? -1 : 1; [r.x, r.y, r.z].forEach((x, j) => { data[o + b * 3 + j] = Math.round(x * s * 32767); }); }); }

/** Bloc compact de tools/blob.py : un segment par clip (`k` nombres par image), écart d'une image à la précédente, zigzag, octets faibles puis forts. */
export function bloc(donnees, k) {
  const segs = []; let taille = 0;
  for (const d of donnees) { segs.push([taille, d.length, 16, k, 1, -1]); taille += d.byteLength; }
  const brut = new Uint8Array(taille);
  segs.forEach(([o, n], q) => { const a = donnees[q], m = n / k; for (let c = 0; c < k; c++) { let prec = 0; for (let i = 0; i < m; i++) { const v = a[c + i * k] & 0xffff; let d = (v - prec) & 0xffff; prec = v; if (d >= 0x8000) d -= 0x10000; const zz = ((d << 1) ^ (d >> 31)) & 0xffff, j = o + c * m + i; brut[j] = zz & 255; brut[j + n] = zz >> 8; } } });
  return { segs, taille, b64: zlib.deflateRawSync(Buffer.from(brut), { level: 9 }).toString('base64') };
}
