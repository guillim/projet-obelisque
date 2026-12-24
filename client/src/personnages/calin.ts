// Câlin et bercement (T5, T22 ; T59b, tiré de people.ts ; T76 : l'étreinte connaît l'autre). Chacun se penche vers l'autre jusqu'à ce
// que les poitrines se touchent presque, la tête passée de son côté gauche, et pose les mains à plat sur le dos de l'autre : bras gauche
// par-dessus son épaule et bras droit sous son bras quand les deux ont la même taille, les deux bras par-dessus les épaules du plus petit
// pour le plus grand, les deux autour de la taille du plus grand pour le plus petit. Le dos visé est celui du modèle affiché (sections
// mesurées sur son maillage), dans la pose qu'il a à l'image même : chaque personne qui câline note ses os du buste (« témoin »), l'autre les lit.
// Bercé (après le câlin), la personne somnole (boucle « torpeur »).
import * as THREE from 'three';
import { HUG_GESTURE_S, HUG_SIDE as COTE } from '@shared/hug';
import { groundSmooth } from '@shared/world';
import { META } from '../humans-data';
import { B, CLIPS, AX, AZ, eul, sstep, tourner } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';
import { hypot } from '@shared/maths';

const LULL = CLIPS.torpeur;
// Poids du geste : hugA adouci (smoothstep) et limité à HUG_RATE par seconde, pour qu'aucun coude ni poignet ne saute à l'entrée ou à la sortie (revue T5).
// HUG_UP : os redressés face à l'autre ; HUG_PENCHE : penché sans partenaire connu, PENCHE_MAX : au plus (rad) ; JEU : espace laissé entre les poitrines (m) ;
// HUG_HEAD : tête inclinée et tournée de côté (rad), HUG_SIDE : buste incliné du même côté ; ROLE_D : écart de hauteur d'épaules (m) au-delà duquel
// le plus grand passe les deux bras par-dessus ; PRES : distance entre les centres (m) où les bras se ferment (en deçà) et restent ouverts (au-delà) ;
// SERRE, BALANCE : petite pression et balancement lent pendant l'étreinte (rad),
// la pression à partir de POSE secondes (le pas d'arrivée est posé).
const HUG_UP = [B.spine_01, B.spine_02, B.spine_03, B.neck_01, B.head, B.clavicle_l, B.clavicle_r], HUG_RATE = 2.8, HUG_PENCHE = 0.13, PENCHE_MAX = 0.14, JEU = 0.015;
// LOIN : distance le long de l'axe (m) à partir de laquelle l'autre n'a pas pu venir à sa place (obstacle, retard) et où elle est tout à fait hors de
// portée de corps droits : entre les deux, le penché et l'avancée du bassin retrouvent leurs plafonds de la première passe (0,3 rad, 7 cm)
const LOIN = [0.36, 0.44, 0.3, 0.07];
// EPAULE : l'épaule du bras qui passe par-dessus avance (rad, clavicule autour de la verticale) : corps droits, le bras resterait tendu ;
// EP_BAS : celle du bras du dessous aussi, un peu moins. MONTE : la paume d'un bras trop court monte d'autant au plus (m), dessous vers
// l'aisselle de l'autre (jamais plus haut que AISSELLE sous son épaule ni sous la mienne), dessus de moitié vers le dessus de l'épaule :
// l'autre est décalé du côté du bras du dessous (pas de côté de shared/hug.ts), dont la cible au flanc était hors de portée (bras tendu à 169°).
const EPAULE = 0.3, EP_BAS = 0.25, MONTE = 0.12, AISSELLE = 0.1, VERT = new THREE.Vector3(0, 1, 0);
// AVANCE : part de l'écart des poitrines que chacun comble en avançant le bassin, pieds en place (le reste en se penchant), son plafond (m),
// et son plancher : le bassin recule d'autant quand les deux bustes sont plus épais que la distance de l'étreinte (shared/hug.ts, HUG_NEAR)
const AVANCE = [0.5, 0.045, -0.03];
const HUG_HEAD = [0.2, 0.25], HUG_SIDE = 0.03, ROLE_D = 0.07, PRES = [0.6, 1], SERRE = 0.02, BALANCE = 0.03, POIGNET = 0.1, POSE = 0.6;
// Réglage d'une étreinte (dessous, puis dessus). lat : place de la paume sur le dos, en part de la demi-largeur (vers la colonne, puis vers le
// flanc quand le bras est trop court) ; epais : distance de la paume au dos (m) ; h : hauteur de la paume par rapport à mon épaule (dessous) et à
// la sienne (dessus) ; coude : hauteur visée du coude du dessus au-dessus de sa propre épaule (m) ; bas, av : côté où part le coude du dessous
// (avant, haut, dehors), part vers l'avant de celui du dessus ; tombe : part vers le bas de la main du dessus. PORTEE : part du bras tendu.
interface Reglage { lat: number[][]; epais: number[]; incline: number[]; h: number[]; tombe: number; coude: number; bas: number[]; av: number }
const PORTEE = 0.9;
const ANCIENS: Reglage = { lat: [[0.4, 0.95], [0.3, 0.95]], epais: [0.025, 0.025], incline: [0, 0], h: [-0.15, -0.08], tombe: -0.9, coude: 0.06, bas: [-0.3, -0.7, 0.45], av: 0 };
// T241 (B188), entre deux corps du paquet : la peau de l'avant-bras entrait dans les vêtements de l'autre. `incline` : sinus dont la main se
// relève du dos vers le poignet, qui s'écarte du tissu. Cherché sur les 25 couples en gardant l'étreinte aussi fermée qu'avec le réglage des
// anciens corps : main du dessus sur l'omoplate, coudes pas plus dehors. Les anciens corps gardent leur réglage : avec un poignet plus
// écarté du dos, un avant-bras passait devant un visage.
const PAQUET: Reglage = { lat: [[0.5, 0.945], [0.3, 1]], epais: [0.04, 0.03], incline: [0.02, 0.15], h: [-0.092, -0.06], tombe: -0.86, coude: 0.06, bas: [0.03, -0.718, 0.374], av: 0.118 };
// PLI : cosinus de l'angle le plus ouvert du coude (bras du dessus 133°, du dessous 143°). Quand la place de la paume reste trop loin
// malgré le flanc et la montée (corps plus grand, épaules déportées par l'appui), le poignet s'arrête en chemin sur la ligne qui va de
// l'épaule à cette place, à moins de 1 cm d'elle sur les cas mesurés, plutôt que de tendre le bras (150° relevés dessous, 136° dessus).
const PLI = [Math.cos(133 * Math.PI / 180), Math.cos(143 * Math.PI / 180)];
const TORSE = new Set([B.pelvis, B.spine_01, B.spine_02, B.spine_03, B.neck_01, B.clavicle_l, B.clavicle_r]), OS_T = [B.spine_01, B.spine_02, B.spine_03, B.head];
// Témoin d'une personne qui câline : 4 os (position puis rotation, repère du corps), puis racine (x, sol, z du monde, cap, carrure, taille)
const REC = 34, RAC = 28;

interface Bras { Lu: number; Lf: number; Lh: number; sz: number; f0: THREE.Vector3; iF: THREE.Matrix4; iH: THREE.Matrix4 }
/** Gabarit d'un modèle au repos : bras, épaules (hauteur de l'articulation, demi-écart, dessus du trapèze), devant de la
 *  poitrine, tête (centre, rayon), et deux sections du tronc (taille puis omoplates : hauteur, centre, demi-profondeur, demi-largeur). */
interface Gabarit { l: Bras; r: Bras; yS: number; zS: number; yT: number; xf: number; tete: THREE.Vector3; rT: number; s0: number[]; s1: number[] }

export const calin: FabriqueCouche = k => {
  const { n, rest, corr, Q, P, mix, geo } = k;
  const hugA = new Float32Array(n), lullA = new Float32Array(n), hugW = new Float32Array(n), brasW = new Float32Array(n), age = new Float32Array(n), pres = new Float32Array(n);
  // rôle des bras, gardé du début du geste jusqu'à ce qu'ils soient retombés : 0 les deux dessous, 1 gauche dessus et droit dessous, 2 les deux dessus, 3 pas encore choisi
  const role = new Uint8Array(n).fill(3);
  const rec = new Float32Array(n * REC), recT = new Float64Array(n).fill(-1e9), recPf = new Int16Array(n);
  // cible de chaque bras, dans le repère du corps : poignet par rapport à l'épaule, direction du coude, direction de la main, normale du dos ; figée quand le câlin cesse
  const gel = new Float32Array(n * 24), connu = new Uint8Array(n), mem = new Float32Array(n * 5);
  // penché appliqué à l'image précédente, et ce que la pose ajoute à l'écart des poitrines prévu d'après les corps au repos (bassin en retrait, buste redressé)
  const penP = new Float32Array(n), avP = new Float32Array(n), dec = new Float32Array(n);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qj = new THREE.Quaternion();
  const hT = new THREE.Vector3(), hE = new THREE.Vector3(), hP = new THREE.Vector3(), hU = new THREE.Vector3(), hF = new THREE.Vector3(), hN = new THREE.Vector3(), hD = new THREE.Vector3(), hM = new THREE.Matrix4(), hQ = new THREE.Quaternion(), hS = new THREE.Quaternion();
  const vP = new THREE.Vector3(), vN = new THREE.Vector3(), vD = new THREE.Vector3();

  const mesurer = (pf: number): Gabarit => {
    const R = rest[pf], C = corr[pf], C0 = corr[0], { pos, bi, bw } = geo(pf), nv = pos.length / 3;
    const yS = (R[B.upperarm_l].y + R[B.upperarm_r].y) / 2, zS = Math.abs(R[B.upperarm_l].z - R[B.upperarm_r].z) / 2, u = yS / 1.42;
    // os dominant de chaque sommet
    const dom = new Uint8Array(nv);
    for (let i = 0; i < nv; i++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[i * 4 + j] > m) { m = bw[i * 4 + j]; dom[i] = bi[i * 4 + j]; } }
    // Par os : axe, creux du coude (devant) et paume (vers le corps) au repos. Ces deux directions sont celles du profil 0 ramenées par la
    // correction de pose de repos : un modèle du paquet, dont le repos n'est pas le nôtre, plie le coude et tourne la paume comme les clips.
    const bras = (up: number, lo: number, ha: number): Bras => {
      const a0 = R[lo].clone().sub(R[up]), f0 = R[ha].clone().sub(R[lo]), Lu = a0.length(), Lf = f0.length(), sz = Math.sign(R[up].z) || 1; a0.normalize(); f0.normalize();
      const vers = (b: number, x: number, z: number, axe: THREE.Vector3) => { const v = new THREE.Vector3(x, 0, z).applyQuaternion(C0[b]).applyQuaternion(C[b].clone().invert()); return v.addScaledVector(axe, -v.dot(axe)).normalize(); };
      const n0 = vers(up, 1, 0, a0), p0 = vers(ha, 0, -sz, f0);
      let s = 0, c = 0; for (let i = 0; i < nv; i++) if (dom[i] === ha) { s += (pos[i * 3] - R[ha].x) * f0.x + (pos[i * 3 + 1] - R[ha].y) * f0.y + (pos[i * 3 + 2] - R[ha].z) * f0.z; c++; }
      return { Lu, Lf, Lh: s / c, sz, f0, iF: new THREE.Matrix4().makeBasis(a0, n0, a0.clone().cross(n0)).transpose(), iH: new THREE.Matrix4().makeBasis(f0, p0, f0.clone().cross(p0)).transpose() };
    };
    const h0 = R[B.pelvis].y + 0.1 * u, h1 = yS - 0.08 * u, bande = 0.035 * u, sec = [[h0, 1e9, -1e9, 0], [h1, 1e9, -1e9, 0]];
    let yT = yS, xf = -1e9, tx = 0, ty = 0, tz = 0, t2 = 0, tn = 0;
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = Math.abs(pos[i * 3 + 2]);
      if (dom[i] === B.head && y > R[B.head].y) { tx += x; ty += y; tz += pos[i * 3 + 2]; t2 += x * x + z * z; tn++; }
      if (!TORSE.has(dom[i])) continue;
      for (const s of sec) if (Math.abs(y - s[0]) < bande) { if (z < 0.5 * zS) { s[1] = Math.min(s[1], x); s[2] = Math.max(s[2], x); } s[3] = Math.max(s[3], z); }
      if (z > 0.35 * zS && z < 0.65 * zS) yT = Math.max(yT, y);
      if (z < 0.6 * zS && y > yS - 0.2 * u && y < yS - 0.05 * u) xf = Math.max(xf, x);
    }
    const section = (s: number[]) => [s[0], (s[1] + s[2]) / 2, (s[2] - s[1]) / 2, s[3]];
    tn = Math.max(tn, 1); tx /= tn; ty /= tn; tz /= tn;
    return { l: bras(B.upperarm_l, B.lowerarm_l, B.hand_l), r: bras(B.upperarm_r, B.lowerarm_r, B.hand_r), yS, zS, yT, xf,
      tete: new THREE.Vector3(tx, ty, tz).sub(R[B.head]), rT: Math.sqrt(1.5 * Math.max(1e-4, t2 / tn - tx * tx - tz * tz)), s0: section(sec[0]), s1: section(sec[1]) };
  };
  const table: Gabarit[] = [], gab = (pf: number) => table[pf] ??= mesurer(pf);

  // Ce que l'étape CALIN publie pour l'étape ETREINTE de la même personne : l'autre est connu, son témoin, le passage de son repère au mien
  let suivi = false, actif = false, oJ = 0, cF = 1, sF = 0, tX = 0, tY = 0, tZ = 0, exJ = 1, eyJ = 1, exI = 1, eyI = 1, dH = 0;
  const versMoi = (v: THREE.Vector3, point: boolean) => {
    const X = v.x * (point ? exJ : 1), Z = v.z * (point ? exJ : 1), x = X * cF + Z * sF, z = -X * sF + Z * cF;
    if (point) v.set((x + tX) / exI, (v.y * eyJ + tY) / eyI, (z + tZ) / exI); else v.set(x, v.y, z);
  };
  // Point du dos de l'autre à la hauteur h et à l'écart latéral zl de son repos, porté par sa pose : vP le point, vN la normale du dos,
  // vD la direction de la main (à plat sur le dos, vers la colonne, et vers le haut pour `haut` > 0), dans mon repère
  const dos = (G: Gabarit, R: THREE.Vector3[], h: number, zl: number, haut: number) => {
    const t = Math.max(0, Math.min(1.2, (h - G.s0[0]) / (G.s1[0] - G.s0[0]))), xc = G.s0[1] + (G.s1[1] - G.s0[1]) * t, a = G.s0[2] + (G.s1[2] - G.s0[2]) * t, wd = G.s0[3] + (G.s1[3] - G.s0[3]) * t;
    const r = Math.max(-0.95, Math.min(0.95, zl / wd)), x = xc - a * Math.sqrt(1 - r * r);
    vN.set((x - xc) / (a * a), 0, r / wd).normalize();
    vD.set(vN.z, 0, -vN.x); if (vD.z * zl > 0) vD.negate(); vD.y = haut; vD.normalize();
    const o = h >= R[B.spine_03].y ? 2 : h >= R[B.spine_02].y ? 1 : 0, b = OS_T[o], e = oJ + o * 7;
    qj.set(rec[e + 3], rec[e + 4], rec[e + 5], rec[e + 6]);
    vP.set(x - R[b].x, h - R[b].y, r * wd - R[b].z).applyQuaternion(qj); vP.x += rec[e]; vP.y += rec[e + 1]; vP.z += rec[e + 2];
    vN.applyQuaternion(qj); vD.applyQuaternion(qj); versMoi(vP, true); versMoi(vN, false); versMoi(vD, false);
  };

  // Devant de la poitrine d'une personne d'après son témoin `o`, dans son repère (vP)
  const poitrine = (o: number, G: Gabarit, R: THREE.Vector3[]) => {
    const e = o + 14; qj.set(rec[e + 3], rec[e + 4], rec[e + 5], rec[e + 6]);
    vP.set(G.xf - R[B.spine_03].x, G.yS - 0.12 - R[B.spine_03].y, -R[B.spine_03].z).applyQuaternion(qj); vP.x += rec[e]; vP.y += rec[e + 1]; vP.z += rec[e + 2];
  };
  // Poignet visé (par rapport à l'épaule `up`, dans vP) pour une paume posée à la part r de la demi-largeur du dos, à la hauteur h de son repos ; retourne sa distance à l'épaule
  let Gj = table[0], Rj = rest[0], hBas = 0, hHaut = 0, face = 1, T = ANCIENS;
  const viser = (A: Bras, up: number, dessus: boolean, r: number, h: number) => {
    if (dessus) dos(Gj, Rj, h, face * A.sz * r * Gj.zS, T.tombe); else dos(Gj, Rj, h, face * A.sz * r * Gj.s0[3], 0.4);
    const e = dessus ? 1 : 0, li = T.incline[e]; vD.multiplyScalar(Math.sqrt(1 - li * li)).addScaledVector(vN, -li);
    return vP.addScaledVector(vN, T.epais[e]).addScaledVector(vD, -A.Lh).sub(P[up]).length();
  };

  return {
    etat: [hugA, lullA, hugW, brasW, age, pres, role, rec, recT, recPf, gel, connu, mem, penP, avP, dec],
    gabarit(pf) { const G = gab(pf); return [...G.s0, ...G.s1, G.yT, G.xf, G.rT, G.tete.x, G.tete.y, G.tete.z, G.l.Lh, G.r.Lh]; },
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q, dt } = c;
        hugA[i] += ((q.hug ? 1 : 0) - hugA[i]) * c.ease(9); hugW[i] += Math.max(-HUG_RATE * dt, Math.min(HUG_RATE * dt, sstep(0, 1, hugA[i]) - hugW[i])); lullA[i] += ((q.lull ? 1 : 0) - lullA[i]) * c.ease(4);
        c.calin = hugA[i]; c.berceA = lullA[i]; c.berce = 0.3 * lullA[i] * (1 - hugA[i]);
      } },
      { ordre: ORDRE.BASE_BERCE, run(c) { mix.add(LULL, (c.t + c.i) / LULL.dur * LULL.n, (1 - c.sol) * c.berce); } },
      { ordre: ORDRE.CALIN, run(c) {
        const { i, q, pf, C } = c, w = hugW[i], j = q.avec ?? -1;
        actif = w > 0.005; suivi = false;
        if (!actif) { role[i] = 3; brasW[i] = age[i] = connu[i] = penP[i] = avP[i] = dec[i] = 0; return; }
        const G = gab(pf), hl = G.l.sz;
        let th = HUG_PENCHE, tour = 1, baisse = 0, sens = 1, av = 0;
        if (q.hug) age[i] += c.dt;
        if (q.hug && j >= 0 && j !== i && c.t - recT[j] < 0.25) {
          // L'autre, d'après son témoin (de cette image s'il est posé avant moi, de la précédente sinon)
          suivi = true; oJ = j * REC; sens = i < j ? 1 : -1;
          const Gj = gab(recPf[j]), o = oJ + RAC, dx = rec[o] - q.x, dz = rec[o + 2] + q.y, ci = Math.cos(c.rh), si = Math.sin(c.rh), f = rec[o + 3] - c.rh;
          cF = Math.cos(f); sF = Math.sin(f); tX = dx * ci - dz * si; tZ = dx * si + dz * ci; exJ = rec[o + 4]; eyJ = rec[o + 5]; exI = c.ex; eyI = c.ey;
          tY = rec[o + 1] - groundSmooth(q.x, q.y) - (q.floor ?? 0) - (q.lift ?? 0);
          const d = hypot(dx, dz), sI = G.yS * eyI, sJ = Gj.yS * eyJ + tY, RI = rest[pf], RJ = rest[recPf[j]];
          // avancée, à la hauteur y, des deux bustes par radian de penché (réparti sur spine_01 et spine_02)
          const bras = (y: number) => Math.max(0.1, 0.55 * (2 * y - RI[B.spine_01].y * eyI - RJ[B.spine_01].y * eyJ - tY) + 0.45 * (2 * y - RI[B.spine_02].y * eyI - RJ[B.spine_02].y * eyJ - tY));
          dH = sI - sJ; if (role[i] === 3) role[i] = dH > ROLE_D ? 2 : dH < -ROLE_D ? 0 : 1;
          // Penché : autant que les poitrines le permettent, et pas plus que la tête du plus petit devant le buste de l'autre
          const yc = Math.min(sI, sJ) - 0.1, loin = Math.max(0, Math.min(1, (tX - LOIN[0]) / (LOIN[1] - LOIN[0]))); let dp = tX;
          if (!c.fresh && c.t - recT[i] < 0.25) {
            // écart des poitrines à l'image d'avant, ramené à deux bustes droits : il corrige la distance prévue d'après les corps au repos
            poitrine(oJ, Gj, RJ); versMoi(vP, true); const xj = vP.x; poitrine(i * REC, G, RI);
            dec[i] += (xj - vP.x + penP[i] * bras(yc) + 2 * avP[i] - (tX - G.xf * exI - Gj.xf * exJ) - dec[i]) * c.ease(8); dp += dec[i];
          }
          // ce qu'il reste à combler à hauteur de poitrine, puis là où la tête de l'un arrive devant le buste de l'autre
          const kc = dp - G.xf * exI - Gj.xf * exJ - JEU;
          const hI = (RI[B.head].y + G.tete.y) * eyI, hJ = (RJ[B.head].y + Gj.tete.y) * eyJ + tY;
          const sousJ = Gj.yT * eyJ + tY - (hI - G.rT * eyI), sousI = G.yT * eyI - (hJ - Gj.rT * eyJ);
          const kI = sousJ > 0 ? kc + (G.xf - RI[B.head].x - G.tete.x - 0.6 * G.rT) * exI : 9, kJ = sousI > 0 ? kc + (Gj.xf - RJ[B.head].x - Gj.tete.x - 0.6 * Gj.rT) * exJ : 9;
          // le bassin n'avance pas plus que les ventres ne le permettent (devant de la section de la taille)
          av = Math.max(AVANCE[2], Math.min(AVANCE[1] + (LOIN[3] - AVANCE[1]) * loin, AVANCE[0] * Math.min(kc, kI, kJ), (tX - (G.s0[1] + G.s0[2]) * exI - (Gj.s0[1] + Gj.s0[2]) * exJ - JEU) / 2));
          th = Math.max(0.015, Math.min(PENCHE_MAX + (LOIN[2] - PENCHE_MAX) * loin, (kc - 2 * av) / bras(yc), (kI - 2 * av) / bras(hI), (kJ - 2 * av) / bras(hJ)));
          // la tête qui arrive contre le buste de l'autre se tourne davantage ; celle du plus grand se baisse un peu
          tour = 1 + 1.2 * sstep(0.02, 0.14, sousJ); baisse = 0.18 * sstep(0.02, 0.14, sousI);
          pres[i] = 1 - sstep(PRES[0], PRES[1], d);
          mem[i * 5] = th; mem[i * 5 + 1] = tour; mem[i * 5 + 2] = baisse; mem[i * 5 + 3] = sens; mem[i * 5 + 4] = av;
        } else if (connu[i]) { th = mem[i * 5]; tour = mem[i * 5 + 1]; baisse = mem[i * 5 + 2]; sens = mem[i * 5 + 3]; av = mem[i * 5 + 4]; }   // câlin fini : le buste garde son penché le temps que les bras retombent
        const a = Math.min(1, Math.max(0, (age[i] - POSE) / (HUG_GESTURE_S - POSE))), serre = Math.sin(Math.PI * a) ** 2, pr = suivi || connu[i] ? pres[i] : 1;
        for (let k = 0; k < HUG_UP.length; k++) Q[HUG_UP[k]].slerp(C[HUG_UP[k]], 0.85 * w);   // buste redressé face à l'autre (ni torsion ni voûte du clip d'attente)
        P[B.pelvis].x += avP[i] = av * pr * w;   // le bassin avance, les pieds restent (pieds.ts)
        // pieds écartés d'au moins le pas de côté de la règle : les quatre lignes de pieds s'intercalent, quel que soit l'écart du modèle
        c.large = suivi || connu[i] ? COTE * pr * w : 0;
        const pen = penP[i] = (th * pr + SERRE * serre) * w, bal = sens * BALANCE * Math.sin(age[i] * 3.6) * w * pr;
        qb.setFromAxisAngle(AZ, -0.55 * pen); qc.setFromAxisAngle(AX, bal); qb.multiply(qc); tourner(Q, B.spine_01, qb);
        qb.setFromAxisAngle(AZ, -0.45 * pen); qc.setFromAxisAngle(AX, hl * HUG_SIDE * w); qb.multiply(qc); tourner(Q, B.spine_02, qb);
        eul(qb, hl * HUG_HEAD[0] * w, -hl * HUG_HEAD[1] * tour * w, -baisse * w); tourner(Q, B.neck_01, qb);
        if (role[i] < 3) for (let e = 0; e < 2; e++) { qb.setFromAxisAngle(VERT, (e ? -hl : hl) * (role[i] > e ? EPAULE : EP_BAS) * w * pr); tourner(Q, e ? B.clavicle_r : B.clavicle_l, qb); }
      } },
      { ordre: ORDRE.ETREINTE, run(c) {
        const { i, q, pf, R } = c;
        if (q.hug) {
          const o = i * REC; for (let e = 0; e < OS_T.length; e++) { P[OS_T[e]].toArray(rec, o + e * 7); Q[OS_T[e]].toArray(rec, o + e * 7 + 3); }
          rec[o + RAC] = q.x; rec[o + RAC + 1] = groundSmooth(q.x, q.y) + (q.floor ?? 0) + (q.lift ?? 0); rec[o + RAC + 2] = -q.y; rec[o + RAC + 3] = c.rh; rec[o + RAC + 4] = c.ex; rec[o + RAC + 5] = c.ey;
          recT[i] = c.t; recPf[i] = pf;
        }
        if (!actif) return;
        const G = gab(pf), g0 = i * 24;
        if (suivi) {
          const pj = recPf[q.avec!]; Gj = gab(pj); Rj = rest[pj]; T = Math.min(pf, pj) >= META.profiles.length ? PAQUET : ANCIENS; face = cF < 0 ? -1 : 1;
          // dessous : à hauteur de ma poitrine, entre la taille et le dessous des bras de l'autre (hauteurs de son repos)
          hBas = Math.max(Gj.s0[0], Math.min(Gj.yS - 0.22, (G.yS * eyI + T.h[0] - tY) / eyJ)); hHaut = Gj.yS + T.h[1];
          for (let e = 0; e < 2; e++) {
            const A = e ? G.r : G.l;
            const dessus = role[i] > e, o = g0 + e * 12, up = e ? B.upperarm_r : B.upperarm_l;
            // la paume près de la colonne si le bras y arrive, sinon d'autant plus près du flanc qu'il lui manque de longueur
            const LAT = T.lat[dessus ? 1 : 0], L = PORTEE * (A.Lu + A.Lf), h = dessus ? hHaut : hBas, d1 = viser(A, up, dessus, LAT[1], h), d0 = viser(A, up, dessus, LAT[0], h);
            if (d0 > L && d0 > d1) viser(A, up, dessus, LAT[0] + (LAT[1] - LAT[0]) * Math.min(1, (d0 - L) / (d0 - d1)), h);
            if (d1 > L) {
              // le flanc même est trop loin : la paume monte de ce qu'il manque, vers l'aisselle (dessous) ou le dessus de l'épaule (dessus)
              const hm = dessus ? h + MONTE / 2 : Math.max(h, Math.min(h + MONTE, Gj.yS - AISSELLE, (G.yS * eyI - AISSELLE - tY) / eyJ)), d2 = viser(A, up, dessus, LAT[1], hm);
              if (d2 < L) viser(A, up, dessus, LAT[1], h + (hm - h) * (d1 - L) / (d1 - d2));
            }
            const lim = Math.sqrt(A.Lu * A.Lu + A.Lf * A.Lf - 2 * A.Lu * A.Lf * PLI[dessus ? 0 : 1]); if (vP.lengthSq() > lim * lim) vP.setLength(lim);
            vP.toArray(gel, o);
            // coude : vers le haut, juste ce qu'il faut pour que l'avant-bras passe sur l'épaule de l'autre (vers le bas quand elle est plus
            // basse), peu dehors ; dessous : vers le bas et l'arrière, le long des côtes
            // (la part vers le haut se déduit du triangle du bras : le coude arrive à T.coude au-dessus de l'épaule, moins l'écart de hauteur)
            const dd = Math.min((A.Lu + A.Lf) * 0.995, vP.length()), ca = (A.Lu * A.Lu - A.Lf * A.Lf + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(1e-6, A.Lu * A.Lu - ca * ca));
            const haut = Math.max(-0.5, Math.min(0.95, (T.coude - Math.max(0, dH) - ca / dd * vP.y) / hh));
            gel[o + 3] = dessus ? T.av : T.bas[0]; gel[o + 4] = dessus ? haut : T.bas[1]; gel[o + 5] = A.sz * (dessus ? Math.sqrt(1 - haut * haut) : T.bas[2]);
            vD.toArray(gel, o + 6); vN.toArray(gel, o + 9);
          }
          connu[i] = 1;
        }
        // Bras : poids du geste, tant qu'une cible est connue ; ouverts tant que l'autre est loin
        const but = connu[i] ? hugW[i] * pres[i] : 0, wb = brasW[i] = c.fresh ? but : brasW[i] + Math.max(-HUG_RATE * c.dt, Math.min(HUG_RATE * c.dt, but - brasW[i]));
        if (wb <= 0) return;
        const sw = Math.min(1, wb * 4);
        for (let e = 0; e < 2; e++) {
          const A = e ? G.r : G.l;
          const o = g0 + e * 12, up = e ? B.upperarm_r : B.upperarm_l, lo = e ? B.lowerarm_r : B.lowerarm_l, ha = e ? B.hand_r : B.hand_l;
          // Le poignet va en ligne droite de sa place dans le clip à sa place dans le câlin (et le coude de sa direction du clip à la sienne) :
          // au début et à la fin du geste, aucun os ne prend le long chemin d'une rotation (revue T5)
          hE.copy(P[lo]).sub(P[up]).normalize(); hT.copy(P[ha]).sub(P[up]); hP.fromArray(gel, o); hT.lerp(hP, wb);
          const d = Math.max(Math.abs(A.Lu - A.Lf) + 0.01, Math.min((A.Lu + A.Lf) * 0.995, hT.length())); hT.normalize();
          hN.fromArray(gel, o + 3).normalize().multiplyScalar(wb).addScaledVector(hE, 1 - wb); hP.copy(hN).addScaledVector(hT, -hN.dot(hT));
          if (hP.lengthSq() < 1e-8) hP.set(0, 1, A.sz).addScaledVector(hT, -(hT.y + A.sz * hT.z)); hP.normalize();
          const ca = (A.Lu * A.Lu - A.Lf * A.Lf + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, A.Lu * A.Lu - ca * ca));
          hE.copy(hT).multiplyScalar(ca).addScaledVector(hP, hh); hU.copy(hE).divideScalar(A.Lu); hF.copy(hT).multiplyScalar(d).sub(hE).divideScalar(A.Lf);
          hN.copy(hF).addScaledVector(hU, -hF.dot(hU)).normalize(); hE.crossVectors(hU, hN);
          hQ.setFromRotationMatrix(hM.makeBasis(hU, hN, hE).multiply(A.iF));                                   // bras : axe et creux du coude
          hP.copy(A.f0).applyQuaternion(hQ); hS.setFromUnitVectors(hP, hF).multiply(hQ);                         // avant-bras : charnière du coude
          // main : à plat sur le dos (paume contre lui), le poignet plié au plus de POIGNET (cosinus) ; l'avant-bras prend la moitié de la torsion
          hD.fromArray(gel, o + 6); const cs = hD.dot(hF); if (cs < POIGNET) hD.addScaledVector(hF, (POIGNET - cs) * 1.3).normalize();
          hD.multiplyScalar(wb).addScaledVector(hF, 1 - wb).normalize();
          hN.fromArray(gel, o + 9).negate(); hN.addScaledVector(hD, -hN.dot(hD)).normalize(); hE.crossVectors(hD, hN);
          qa.setFromRotationMatrix(hM.makeBasis(hD, hN, hE).multiply(A.iH));
          hP.set(A.iH.elements[1], A.iH.elements[5], A.iH.elements[9]).applyQuaternion(hS); hN.addScaledVector(hF, -hN.dot(hF)).normalize();
          const tw = Math.atan2(hT.crossVectors(hP, hN).dot(hF), hP.dot(hN));
          Q[up].slerp(hQ, sw);                                                                               // positions : celles du calcul ; seule la torsion des os se fond
          Q[lo].slerp(qb.setFromAxisAngle(hF, tw * 0.5 * wb).multiply(hS), sw);
          Q[ha].slerp(qa, sw);
          P[lo].copy(hT.copy(R[lo]).sub(R[up]).applyQuaternion(Q[up])).add(P[up]); P[ha].copy(hT.copy(R[ha]).sub(R[lo]).applyQuaternion(Q[lo])).add(P[lo]);
        }
      } },
    ],
  };
};
