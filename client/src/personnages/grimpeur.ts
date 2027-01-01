// T1282 : le corps du grimpeur de l'Arc et du sauteur en parachute (calculé, le pack n'a pas de clip). Tout vient de nombres (`VueArc`, portée par
// `Pose.arc`) : la règle n'est jamais importée. Grimpeur : le bassin se déduit des prises (bras et jambes à leur portée), puis deux os par membre
// amènent mains et pieds sur leurs prises. Sauteur : des poses clés, mêlées selon l'étape. Entrée, sortie et changement de geste : l'écart entre
// l'image montrée et la nouvelle pose s'efface en `FONDU` s, sans figer le mouvement.
// Repère du corps : avant (x), haut (y), droite (z) ; côté 0 : droite, 1 : gauche. Contrat : docs/domaines/jeu/arc.md, « Drawing ».
import * as THREE from 'three';
import { META } from '../humans-data';
import { deuxOs } from './deux-os';
import { B, eul, NB, sstep, SUB } from './squelette';
import { ORDRE, parProfil, type Ctx, type FabriqueCouche } from './couche';

/** Gestes de `VueArc.geste` : au mur (0 à 5), puis le saut (10 à 18). */
export const ARC_TIENT = 0, ARC_MAIN = 1, ARC_SAUT = 2, ARC_RETABLIT = 3, ARC_REPOS = 4, ARC_GLISSE = 5;
export const ARC_SAC = 10, ARC_ELAN = 11, ARC_CHUTE = 12, ARC_POIGNEE = 13, ARC_OUVRE = 14, ARC_VOILE = 15, ARC_POSE = 16, ARC_ROULE = 17, ARC_BOULE = 18, ARC_RANGE = 19;
/** Ce que la pose lit ; un seul objet par personne, réécrit à chaque image. Hauteurs : au-dessus du même sol que `Pose.lift`. Le cap de la
 *  personne (`Pose.h`) regarde le mur ; `Pose.lift` est la hauteur de ses pieds. */
export interface VueArc {
  geste: number;
  /** avancement du geste, 0 à 1 */
  k: number;
  /** secondes depuis le début du geste (au mur : n'importe quelle horloge continue) */
  t: number;
  /** 0 à 1 ; sous 0,35 les bras tremblent */
  souffle: number;
  /** main en mouvement : 0 aucune, 1 gauche, 2 droite, 3 les deux */
  bouge: number;
  /** 1 : pieds dans le vide (corniche) */
  pend: number;
  /** virage, −1 gauche à 1 droite (chute, voile) */
  vire: number;
  /** point du monde regardé : la prochaine prise (x, y, hauteur) ; `voit` : 0 ne regarde rien de précis */
  vx: number; vy: number; vz: number; voit: number;
  /** points de contact sur les prises, monde (x, y, hauteur) : gauche puis droite */
  mains: Float64Array; pieds: Float64Array;
  /** T1383 : distance (m) de la racine du corps à la pierre, vers l'avant, devant le bassin et devant le buste (9 : rien) ; sens de la pierre sous
   *  chaque main (monde, gauche puis droite ; nul : droit devant) */
  ventre: number; buste: number; paumes: Float64Array;
  /** la pierre connue : distance de la racine à elle, à `l` mètres sur la droite et à la hauteur `z` ; `roche` est à qui écrit `relief` */
  relief: ((a: VueArc, l: number, z: number) => number) | null; roche: { voie: number; s: number; d: number };
  /** `ARC_RANGE` seulement, comment il s'est posé : 0 debout, 1 en roulade, 2 en boule dans la toile */
  arrive: number;
}
export const creerVueArc = (): VueArc => ({ geste: 0, k: 0, t: 0, souffle: 1, bouge: 0, pend: 0, vire: 0, vx: 0, vy: 0, vz: 0, voit: 0, arrive: 0, ventre: 9, buste: 9, paumes: new Float64Array(6), relief: null, roche: { voie: 0, s: 0, d: 0 }, mains: new Float64Array(6), pieds: new Float64Array(6) });
/** Fermeture des mains (droite, gauche) pour poing.ts : prise à moitié fermée au mur, poignées de la voile serrées, ouvertes en chute. */
export function serreArc(a: VueArc, o: [number, number]): void {
  const g = a.geste; o[0] = o[1] = g < ARC_SAC ? 0.2 : g === ARC_VOILE || g === ARC_OUVRE || g === ARC_RANGE ? 0.85 : g === ARC_CHUTE ? 0.12 : 0.4;
  if (g === ARC_POIGNEE) { o[0] = 0.9; o[1] = 0.15; }
  if (g === ARC_REPOS) o[repose(a.t) ? 1 : 0] = 0.1;
}
/** Trajet d'une main qui change de prise : part du chemin faite (0 à 1) à l'avancement `k`. Le saut se ramasse d'abord, puis la main file. */
export const trajetArc = (geste: number, k: number): number => geste === ARC_SAUT ? sstep(0.24, 0.74, k) : sstep(0.08, 0.92, k);
/** Au repos, un bras est secoué puis l'autre, 2,4 s chacun : 0 le droit, 1 le gauche. */
const repose = (t: number): number => Math.floor(t / 2.4) & 1;

// ------------------------------------------------------------------ ce que voit un autre joueur : prises d'un quadrillage fixe du mur
/** Pas du quadrillage (m), en hauteur et le long du mur. */
const PAS_Z = 0.84, PAS_S = 0.62;
const cran = (u: number): number => { const e = Math.floor(u); return e + sstep(0.56, 1, u - e); };
/**
 * Joueur distant au mur, avec sa seule position (x, y), la hauteur de ses pieds et son cap (vers le mur) : mains et pieds tiennent des points
 * fixes du mur et passent au suivant l'un après l'autre quand le corps monte ou longe. `mur` : distance (m) du corps au nu du mur, quand
 * `a.relief` ne dit rien de la pierre.
 */
export function grimpeDeLoin(a: VueArc, x: number, y: number, haut: number, h: number, t: number, mur = 0.42): void {
  const c = Math.cos(h), s = Math.sin(h), cote = x * s - y * c;
  a.geste = ARC_TIENT; a.k = 0; a.t = t; a.souffle = 1; a.bouge = 0; a.pend = 0; a.vire = 0; a.voit = 1;
  for (let m = 0; m < 4; m++) {
    // phases en croix : main droite, pied gauche, main gauche, pied droit
    const main = m < 2, gauche = (m & 1) === 0, sg = gauche ? -1 : 1, ph = (main ? 0 : 0.25) + (gauche ? 0.5 : 0);
    const uz = haut / PAS_Z + ph, us = cote / PAS_S + ph, z = (cran(uz) - ph + 0.06) * PAS_Z + (main ? 1.62 : 0.18), l = (cran(us) - ph + 0.06) * PAS_S + sg * (main ? 0.25 : 0.17);
    const fz = uz - Math.floor(uz), fs = us - Math.floor(us), leve = 0.07 * Math.max(Math.sin(Math.PI * Math.max(0, (fz - 0.56) / 0.44)), Math.sin(Math.PI * Math.max(0, (fs - 0.56) / 0.44)));
    let d = mur;
    if (a.relief) {
      // du point tenu au suivant, puis jamais dans la pierre ; au fond d'un creux, la main reste à portée du buste
      const a0 = (Math.floor(us) - ph + 0.06) * PAS_S + sg * (main ? 0.25 : 0.17) - cote, b0 = (Math.floor(uz) - ph + 0.06) * PAS_Z + (main ? 1.62 : 0.18), p = sstep(0.56, 1, fs), q = sstep(0.56, 1, fz);
      const A = a.relief(a, a0, b0), B = p ? a.relief(a, a0 + PAS_S, b0) : A, C = q ? a.relief(a, a0, b0 + PAS_Z) : A, D = p && q ? a.relief(a, a0 + PAS_S, b0 + PAS_Z) : p ? B : C;
      d = Math.min(A + (B - A) * p + (C - A) * q + (A - B - C + D) * p * q, a.relief(a, l - cote, z), (main ? a.buste : a.ventre) + 0.3);
    }
    d -= leve; const o = main ? a.mains : a.pieds, r = gauche ? 0 : 3; o[r] = x + c * d + s * (l - cote); o[r + 1] = y + s * d - c * (l - cote); o[r + 2] = z;
  }
  a.vx = x + c * mur; a.vy = y + s * mur; a.vz = haut + 2.6;
}

/** Étapes connues d'un autre joueur (un nombre sur le réseau) ; 0 et `LOIN_TERRASSE` : il marche, sans vue. */
export const LOIN_MUR = 1, LOIN_TERRASSE = 2, LOIN_CHUTE = 3, LOIN_VOILE = 4, LOIN_BOULE = 5;
/** La vue d'un autre joueur d'après ce qu'on sait de lui : `pas` son étape, `depuis` les secondes écoulées depuis qu'on l'a vue commencer (comptées
 *  ici), sa place, sa hauteur `haut`, son cap `h`, l'horloge `t`. Faux : il marche, ne pas lui donner de vue. Aucune allocation. */
export function vueDeLoin(a: VueArc, pas: number, depuis: number, x: number, y: number, haut: number, h: number, t: number): boolean {
  if (pas === LOIN_MUR) { grimpeDeLoin(a, x, y, haut, h, t); return true; }
  if (!(pas >= LOIN_CHUTE && pas <= LOIN_BOULE)) return false;
  const s = Math.max(0, depuis), ouvre = pas === LOIN_VOILE && s < 0.7;
  a.geste = pas === LOIN_CHUTE ? ARC_CHUTE : pas === LOIN_BOULE ? ARC_BOULE : ouvre ? ARC_OUVRE : ARC_VOILE; a.t = pas === LOIN_CHUTE || ouvre ? s : t;
  a.k = ouvre ? s / 0.7 : pas === LOIN_BOULE ? Math.min(1, s / 4) : 1; a.souffle = 1; a.bouge = 0; a.pend = 0; a.vire = 0; a.voit = 0; return true;
}

// ------------------------------------------------------------------ poses clés
// Une pose : bassin (x, y, z du modèle, m), puis tours (roulis, lacet, tangage) du bassin, du dos et de la tête ; poignets depuis l'épaule dans le
// repère du buste (longueurs de bras), coudes ; chevilles depuis la hanche dans le repère du bassin (longueurs de jambe), genoux ; pointes des
// pieds (rad, négatif : pointées) ; épaules levées (rad). Droite puis gauche ; z vers le dehors de chaque côté.
const BAS = 0, DOS = 6, TETE = 9, MAIN = 12, COUDE = 18, PIED = 24, GENOU = 30, POINTE = 36, EPAULE = 38, NV = 40;
interface Cle { p: number[]; b?: number[]; d?: number[]; t?: number[]; m: number[]; ml?: number[]; c?: number[]; cl?: number[]; j: number[]; jl?: number[]; g?: number[]; a?: number; e?: number }
const cle = (o: Cle): Float32Array => {
  const v = new Float32Array(NV), pose = (r: number, a: number[], b: number[]) => { for (let q = 0; q < 3; q++) { v[r + q] = a[q]; v[r + 3 + q] = q === 2 ? -b[q] : b[q]; } };
  v.set(o.p, BAS); v.set(o.b ?? [0, 0, 0], BAS + 3); v.set(o.d ?? [0, 0, 0], DOS); v.set(o.t ?? [0, 0, 0], TETE);
  pose(MAIN, o.m, o.ml ?? o.m); const c = o.c ?? [-0.6, -0.5, 0.5]; pose(COUDE, c, o.cl ?? c); pose(PIED, o.j, o.jl ?? o.j); const g = o.g ?? [1, 0.1, 0.15]; pose(GENOU, g, g);
  v[POINTE] = v[POINTE + 1] = o.a ?? 0; v[EPAULE] = v[EPAULE + 1] = o.e ?? 0; return v;
};
/** Hauteur du bassin debout, en part de la jambe : écrite 1 dans les poses clés, puis mise à l'échelle de chaque corps. */
const DEBOUT = cle({ p: [0, 1, 0], m: [0.08, -0.94, 0.14], j: [0, -0.985, 0.02] });
const SAC1 = cle({ p: [0, 0.97, 0], b: [0, -0.15, -0.12], d: [0, -0.25, -0.2], t: [0, 0, -0.3], m: [0.55, -0.62, 0.02], ml: [0.5, -0.68, -0.1], j: [0, -0.96, 0.05] });
const SAC2 = cle({ p: [0, 0.99, 0], b: [0, 0.2, 0], d: [0.05, 0.35, 0.02], t: [0, -0.3, -0.05], m: [-0.28, 0.42, 0.28], c: [0.2, 0.6, 0.9], ml: [0.45, -0.3, -0.35], cl: [0.2, -0.8, 0.6], j: [0, -0.97, 0.05], e: 0.1 });
const SAC3 = cle({ p: [0, 0.99, 0], b: [0, -0.15, -0.03], d: [-0.05, -0.32, -0.08], t: [0, 0.2, -0.1], m: [0.42, -0.2, -0.2], c: [0.1, -0.8, 0.7], ml: [-0.35, -0.55, 0.3], cl: [-0.8, 0.1, 0.8], j: [0, -0.97, 0.05] });
const SAC4 = cle({ p: [0, 1, 0], d: [0, 0, 0.08], t: [0, 0, -0.12], m: [0.38, -0.32, 0.0], c: [0, -0.9, 0.7], j: [0, -0.985, 0.05], e: 0.06 });
const RAMASSE = cle({ p: [0.02, 0.8, 0], b: [0, 0, -0.35], d: [0, 0, -0.3], t: [0, 0, 0.45], m: [-0.55, -0.62, 0.25], j: [0.1, -0.76, 0.03], jl: [-0.3, -0.75, 0.03] });
const ENVOL = cle({ p: [0.1, 1.08, 0], b: [0, 0, -0.42], d: [0, 0, 0.12], t: [0, 0, 0.3], m: [0.45, 0.72, 0.32], c: [0.1, -0.5, 0.9], j: [0.42, -0.62, 0.04], jl: [-0.42, -0.86, 0.04], a: -0.5, e: 0.25 });
const CHUTE = cle({ p: [0, 1.02, 0], b: [0, 0, -1.36], d: [0, 0, 0.3], t: [0, 0, 0.62], m: [-0.08, 0.46, 0.72], c: [-0.15, -0.55, 1], j: [-0.42, -0.74, 0.26], g: [1, -0.2, 0.25], a: -0.6, e: 0.12 });
const TIRE = cle({ p: [0, 1.02, 0], b: [0.08, 0, -1.3], d: [0, 0, 0.25], t: [0, 0.1, 0.4], m: [0.2, -0.66, 0.02], c: [-0.3, -0.1, 1], ml: [0.05, 0.9, 0.12], cl: [-0.1, -0.3, 1], j: [-0.42, -0.74, 0.26], g: [1, -0.2, 0.25], a: -0.6 });
const CHOC = cle({ p: [0.1, 1.1, 0], b: [0, 0, 0.62], d: [0, 0, -0.42], t: [0, 0, -0.35], m: [0.35, 0.66, 0.4], c: [0.2, -0.4, 1], j: [0.45, -0.8, 0.16], a: -0.3, e: 0.35 });
const CONTRE = cle({ p: [-0.05, 1, 0], b: [0, 0, -0.2], d: [0, 0, 0.05], t: [0, 0, 0.2], m: [0.2, 0.7, 0.3], c: [0.1, -0.7, 0.8], j: [-0.12, -0.93, 0.1], a: -0.5, e: 0.25 });
const VOILE = cle({ p: [0, 1.02, 0], b: [0, 0, 0.2], d: [0, 0, -0.1], t: [0, 0, -0.18], m: [0.2, 0.62, 0.2], c: [0.35, -0.7, 0.8], j: [0.5, -0.72, 0.06], a: -0.3, e: 0.22 });
const BAISSE = cle({ p: [0, 1.02, 0], b: [0, 0, 0.12], d: [0, 0, -0.1], t: [0, 0, -0.22], m: [0.22, -0.42, 0.26], c: [-0.6, -0.4, 0.8], j: [0.28, -0.9, 0.05], a: 0.15, e: 0 });
const PLIE = cle({ p: [0, 0.68, 0], b: [0, 0, -0.45], d: [0, 0, -0.4], t: [0, 0, 0.2], m: [0.6, -0.5, 0.05], j: [0, -0.68, 0.08] });
const ROULE = cle({ p: [0, 0.4, 0], b: [0, 0, -0.3], d: [0, 0, -1.0], t: [0, 0, -0.7], m: [0.55, -0.5, -0.1], c: [0, -0.5, 1], j: [0.36, -0.36, 0.1], g: [1, 0.5, 0.2], a: -0.2 });
const PELOTE = cle({ p: [0, 0.3, 0], b: [1.2, 0, -0.2], d: [0, 0, -1.1], t: [0, 0, -0.7], m: [0.52, -0.2, -0.22], c: [0.2, -0.9, 0.5], j: [0.4, -0.3, 0.06], g: [1, 0.6, 0.2], a: -0.4 });
const GENOUX = cle({ p: [-0.12, 0.5, 0], b: [0, 0, -0.75], d: [0, 0, -0.35], t: [0, 0, 0.5], m: [0.72, -0.62, 0.05], j: [-0.1, -0.5, 0.1], a: 0.2 });
const PENAUD = cle({ p: [0, 0.98, 0], d: [0, 0, -0.08], t: [0, 0, 0.05], m: [0.42, -0.42, 0.42], c: [-0.7, -0.6, 0.2], j: [0, -0.965, 0.07], e: 0.22 });

/** Durée (s) où s'efface l'écart avec l'image d'avant, au changement de geste, à l'entrée et à la sortie. */
const FONDU = 0.24;
/** Prise : le contact est à cette distance du poignet le long des doigts, le poignet à cette distance de la pierre ; cheville au-dessus et en retrait de la pointe. */
export const DOIGTS = 0.09, POIGNET = 0.045;
const CHEVILLE_H = 0.075, CHEVILLE_R = 0.15, MAX_BRAS = 0.985, MAX_JAMBE = 0.97;
/** Du milieu du bassin à la pierre, du bassin au buste (m), et sinus de l'inclinaison permise. */
const VENTRE = 0.16, TRONC = 0.42, PENCHE = 0.55;
const PAR = NB * 4 + 3;
const borne = (v: number, m: number): number => v < -m ? -m : v > m ? m : v;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export const grimpeur: FabriqueCouche = k => {
  const { n, rest, Q, P } = k, V3 = THREE.Vector3;
  // par personne : dernier geste (−1 aucun), temps du fondu (≥ FONDU : fini), image montrée et écart à effacer (os puis bassin), balancier (angle et
  // vitesse, avant et côté), appui des pieds, regard (lacet, tangage), part de la pose dans la racine
  const vu = new Int16Array(n).fill(-1), fond = new Float32Array(n).fill(9), montre = new Float32Array(n * PAR), ecart = new Float32Array(n * PAR), bal = new Float32Array(n * 4), appui = new Float32Array(n), mire = new Float32Array(n * 2), part = new Float32Array(n), avance = new Float32Array(n);
  const J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]], CLAV = [B.clavicle_r, B.clavicle_l], DOSOS = [B.spine_01, B.spine_02, B.spine_03];
  const mesures = parProfil(rest, R => ({
    bras: R[B.upperarm_r].distanceTo(R[B.lowerarm_r]) + R[B.lowerarm_r].distanceTo(R[B.hand_r]), jambe: R[B.thigh_r].distanceTo(R[B.calf_r]) + R[B.calf_r].distanceTo(R[B.foot_r]),
    hanche: R[B.pelvis].y - R[B.thigh_r].y, cheville: R[B.foot_r].y, dehors: Math.abs(R[B.foot_r].z),
    // paume au repos (comme escalade.ts) : axe des doigts, normale de la paume, et leur produit ; transposée : du repos au repère de la main
    main: A.map(([, la, ha], s) => { const f = R[ha].clone().sub(R[la]).normalize(), pf = rest.indexOf(R), p = new V3(0, 0, s ? 1 : -1).applyQuaternion(k.corr[0][ha]).applyQuaternion(k.corr[pf][ha].clone().invert());
      p.addScaledVector(f, -p.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, p, f.clone().cross(p)).transpose(); }),
  }));
  const V = new Float32Array(NV), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), v = new V3(), pole = new V3(), M = new THREE.Matrix4();
  // cibles de l'image : poignet et assiette de chaque main, cheville et pointe de chaque pied, et leur poids
  const cm = [new V3(), new V3()], qm = [new THREE.Quaternion(), new THREE.Quaternion()], wm = [0, 0], cp = [new V3(), new V3()], ap = [0, 0], op = [0, 0], wp = [0, 0], doigts = [new V3(), new V3()], paume = [new V3(), new V3()], prise = [new V3(), new V3()], marche = [new V3(), new V3()];
  let ch = 1, sh = 0, ox = 0, oy = 0, oz = 0, kx = 1, ky = 1, devant = 9, mienne: VueArc | null = null;
  const versModele = (o: THREE.Vector3, a: Float64Array, r: number): void => { const X = a[r] - ox, Y = a[r + 1] - oy; o.set((X * ch + Y * sh) / kx, (a[r + 2] - oz) / ky, (X * sh - Y * ch) / kx); };
  const met = (a: Float32Array): void => { V.set(a); };
  const mele = (a: Float32Array, w: number): void => { for (let q = 0; q < NV; q++) V[q] += (a[q] - V[q]) * w; };
  const fk = (R: THREE.Vector3[]): void => { for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa]).add(P[pa]); } };
  /** Tronc, tête et épaules de V : rotations de tous les os (membres dans l'axe du tronc), sans position. */
  const tronc = (): void => {
    eul(qa, V[3], V[4], V[5]); for (let b = 0; b < NB; b++) Q[b].copy(qa);
    // chaque vertèbre prend un tiers du tour, dans le repère de celle d'avant
    eul(qb, V[DOS] / 3, V[DOS + 1] / 3, V[DOS + 2] / 3); for (let j = 0; j < 3; j++) { const s = SUB[DOSOS[j]]; for (let o = 0; o < s.length; o++) Q[s[o]].multiply(qb); }
    eul(qb, V[TETE] * 0.4, V[TETE + 1] * 0.4, V[TETE + 2] * 0.4); Q[B.neck_01].multiply(qb); eul(qb, V[TETE], V[TETE + 1], V[TETE + 2]); Q[B.head].multiply(qb);
    for (let s = 0; s < 2; s++) { const e = V[EPAULE + s] * (s ? 1 : -1); if (e) { eul(qb, e, 0, 0); const l = SUB[CLAV[s]]; for (let o = 0; o < l.length; o++) Q[l[o]].multiply(qb); } }
  };
  /** Assiette d'une main : doigts et paume voulus (repère du modèle), et le poignet qui met le contact des doigts sur `p`. */
  const tenir = (pf: number, s: number, p: THREE.Vector3): void => {
    const f = doigts[s].normalize(), n0 = paume[s]; n0.addScaledVector(f, -n0.dot(f)).normalize(); v.copy(f).cross(n0);
    M.makeBasis(f, n0, v).multiply(mesures(pf).main[s]); qm[s].setFromRotationMatrix(M); cm[s].copy(p).addScaledVector(f, -DOIGTS).addScaledVector(n0, -POIGNET);
  };
  // où la pose sans fondu met les quatre membres : le fondu y ramène ce qui est tenu, dans la même part (sinon la part compterait deux fois)
  const vm = [new V3(), new V3()], vp = [new V3(), new V3()], vqm = [new THREE.Quaternion(), new THREE.Quaternion()], vqp = [new THREE.Quaternion(), new THREE.Quaternion()];
  /** Jusqu'où va le pied libre `v` devant la pierre ; une arête au-dessus ou au-dessous compte déjà, de moins en moins avec la distance. */
  const avant = (a: VueArc): number => {
    const z = oz + v.y * ky, l = v.z * kx, b = Math.ceil((z + 0.45) / 0.08); let m = a.relief!(a, l, z);
    for (let j = Math.floor((z - 0.45) / 0.08); j <= b; j++) m = Math.min(m, a.relief!(a, l, j * 0.08) + 3 * Math.abs(j * 0.08 - z)); return m / kx - 0.1;
  };
  /** Un membre à sa cible, sorti de la pierre : tant que l'articulation ou un os y entre, le coude ou le genou se ramène vers le dehors. */
  const membre = (R: THREE.Vector3[], o: number[], e: number): void => {
    deuxOs(P, Q, R, o[0], o[1], o[2], v, pole, true); const a = mienne; if (!a) return;
    for (let n = 0; n < 6; n++) {
      let m = 0; for (let j = 1; j < 9; j++) { const w = j < 5 ? j / 4 : (j - 4) / 5, A = P[o[j < 5 ? 0 : 1]], B = P[o[j < 5 ? 1 : 2]], x = A.x + (B.x - A.x) * w, y = A.y + (B.y - A.y) * w, z = A.z + (B.z - A.z) * w; m = Math.max(m, x * kx + e - a.relief!(a, z * kx, oz + y * ky)); }
      if (m < 0.005) return; pole.x -= 8 * m; pole.y *= 0.8; deuxOs(P, Q, R, o[0], o[1], o[2], v, pole, true);
    }
  };
  /** Membres : cibles libres de V, tirées vers les prises selon `wm` et `wp` ; `libre` faux : ce qui n'est pas tenu garde la pose en cours. */
  const membres = (R: THREE.Vector3[], pf: number, libre: boolean): void => {
    const g = mesures(pf);
    for (let s = 0; s < 2; s++) {
      const a = A[s], j = J[s], h = Q[a[2]];
      if (libre || wm[s] > 0) {
        if (libre) v.set(V[MAIN + s * 3], V[MAIN + s * 3 + 1], V[MAIN + s * 3 + 2]).multiplyScalar(g.bras).applyQuaternion(Q[B.spine_03]).add(P[a[0]]); else v.copy(P[a[2]]);
        v.lerp(libre ? cm[s] : vm[s], wm[s]); pole.set(V[COUDE + s * 3], V[COUDE + s * 3 + 1], V[COUDE + s * 3 + 2]).applyQuaternion(Q[B.spine_03]);
        membre(R, a, 0.05); if (wm[s] > 0) h.slerp(libre ? qm[s] : vqm[s], wm[s]);
      }
      if (!libre && !(wp[s] > 0)) continue;
      if (libre) v.set(V[PIED + s * 3], V[PIED + s * 3 + 1], V[PIED + s * 3 + 2]).multiplyScalar(g.jambe).applyQuaternion(Q[B.pelvis]).add(P[j[0]]); else v.copy(P[j[2]]);
      v.x = Math.min(v.x, libre && mienne ? avant(mienne) : devant); v.lerp(libre ? cp[s] : vp[s], wp[s]); pole.set(V[GENOU + s * 3], V[GENOU + s * 3 + 1], V[GENOU + s * 3 + 2]).applyQuaternion(Q[B.pelvis]);
      membre(R, j, 0.07); if (libre) Q[j[2]].copy(Q[j[1]]).multiply(eul(qa, 0, 0, V[POINTE + s]));
      if (wp[s] > 0) Q[j[2]].slerp(libre ? eul(qa, 0, op[s], ap[s]) : vqp[s], wp[s]); Q[j[3]].copy(Q[j[2]]);
    }
  };
  /** Pied posé à plat au sol du repère, à (x, z) ; `leve` : hauteur (m). */
  const poser = (pf: number, s: number, x: number, leve: number, w: number, tang = 0): void => {
    const g = mesures(pf), sg = s ? -1 : 1; cp[s].set(x, g.cheville + leve, sg * Math.max(0.1, g.dehors)); op[s] = -0.16 * sg; ap[s] = tang; wp[s] = w;
  };

  // ---------------------------------------------------------------- au mur
  const p = new V3(), veut = new V3();
  /** Le grimpeur : écrit V, les cibles des membres et le bassin. */
  const mur = (c: Ctx, a: VueArc): void => {
    const { i, pf, R, dt } = c, g = mesures(pf), ge = a.geste, kk = a.k, t = a.t, u = i * 4;
    mienne = a.relief && ge !== ARC_REPOS && ge !== ARC_RETABLIT ? a : null; met(DEBOUT); for (let s = 0; s < 2; s++) { versModele(prise[s], a.mains, s ? 0 : 3); versModele(marche[s], a.pieds, s ? 0 : 3); }
    const faible = 1 - sstep(0.05, 0.35, a.souffle), saut = ge === ARC_SAUT, retab = ge === ARC_RETABLIT, repos = ge === ARC_REPOS, glisse = ge === ARC_GLISSE;
    const mx = (prise[0].x + prise[1].x) / 2, my = (prise[0].y + prise[1].y) / 2, mz = (prise[0].z + prise[1].z) / 2;
    // le balancier : la prise du saut lance les jambes en avant et de côté ; les pieds posés l'arrêtent
    if (saut && avance[i] < 0.74 && kk >= 0.74 && vu[i] === ge) { bal[u + 1] += 2.6; bal[u + 3] -= borne(mz * 5, 2); }
    avance[i] = kk;
    for (let q = 0; q < 2; q++) { const o = u + q * 2, am = 1.7 + 7 * appui[i]; bal[o + 1] += (-21 * bal[o] - am * bal[o + 1]) * dt; bal[o] = borne(bal[o] + bal[o + 1] * dt, 0.6); }
    const vol = saut ? sstep(0.26, 0.42, kk) * (1 - sstep(0.84, 1, kk)) : 0, ramasse = saut ? sstep(0, 0.16, kk) * (1 - sstep(0.2, 0.4, kk)) : 0;
    const pendu = Math.max(a.pend, vol, retab ? 1 : 0), souffleV = 1.9 + 3.2 * (1 - a.souffle), respire = Math.sin(t * souffleV) * (0.012 + 0.03 * (1 - a.souffle));
    appui[i] += borne((1 - pendu) - appui[i], dt * 6); if (c.fresh) appui[i] = 1 - pendu; const pose = appui[i];
    // un pied libre ne traverse pas le mur (sous la corniche, rien devant)
    devant = a.pend > 0.5 || retab ? 9 : Math.min(mx - 0.2, a.ventre / kx - VENTRE);
    // le poids passe sur la main et le pied qui tiennent ; l'épaule de la main qui part monte et se tourne vers le mur
    const part1 = a.bouge === 1 ? -1 : a.bouge === 2 ? 1 : 0, passe = Math.sin(Math.PI * borne(kk, 1)) * (ge === ARC_MAIN ? 1 : 0), dh = prise[0].y - prise[1].y;
    V[3] = -borne((marche[0].y - marche[1].y) * 0.22, 0.16) * pose; V[4] = 0.16 * part1 * passe; V[5] = 0.03 + bal[u];
    V[3] += bal[u + 2] * 0.8; V[DOS] = -borne(dh * 0.3, 0.26) - V[3] * 0.4; V[DOS + 1] = 0.14 * part1 * passe + borne((prise[0].x - prise[1].x) * 0.5, 0.25); V[DOS + 2] = -0.05 + respire - 0.5 * bal[u] - 0.16 * ramasse;
    // T1383 : le tronc suit la pierre, du bassin au buste ; ce que l'inclinaison ne rattrape pas éloigne le bassin
    const penche = retab || repos ? 0 : Math.asin(borne((a.ventre - a.buste) / kx / TRONC, PENCHE)), loin = Math.min(a.ventre / kx, a.buste / kx + TRONC * Math.sin(penche)) - VENTRE; V[5] += penche;
    // coudes vers le bas, un peu en dehors et en arrière ; genoux ouverts vers les côtés : le mur est devant
    const trem = faible * 0.16;
    for (let s = 0; s < 2; s++) {
      const sg = s ? -1 : 1, q = s * 3; V[COUDE + q] = -0.55 + trem * Math.sin(t * 57 + s); V[COUDE + q + 1] = -1; V[COUDE + q + 2] = sg * (0.55 + trem * Math.sin(t * 49 + 2 * s));
      V[GENOU + q] = lerp(1, -0.3, pose); V[GENOU + q + 1] = 0.35 * pose; V[GENOU + q + 2] = sg * lerp(0.2, 1, pose);
      V[EPAULE + s] = 0.2 + borne((prise[s].y - my) * 0.5, 0.18) + 0.18 * pendu;
      // jambes dans le vide : l'une presque tendue, l'autre pliée, qui battent un peu
      const bat = Math.sin(t * 2.3 + s * 2.4) * 0.07; V[PIED + q] = (s ? 0.1 : -0.1) + bat - 0.3 * vol * (s ? 0.3 : 1); V[PIED + q + 1] = s ? -0.8 : -0.95; V[PIED + q + 2] = sg * 0.08; V[POINTE + s] = -0.55;
      doigts[s].set(0.12, 1, borne(prise[s].z - (mz + sg * 0.2), 0.5) * 0.7); wm[s] = 1; wp[s] = pose;
      // la paume regarde la pierre, les doigts la longent
      const r = s ? 0 : 3, X = a.paumes[r], Y = a.paumes[r + 1], n = paume[s].set(X * ch + Y * sh, a.paumes[r + 2], X * sh - Y * ch); if (n.lengthSq() < 0.1) n.set(1, 0, 0); else { n.normalize(); doigts[s].normalize().addScaledVector(n, -doigts[s].dot(n)); }
      if (part1 === sg || (saut && (a.bouge === 3 || part1 === sg))) prise[s].x -= 0.07 * Math.sin(Math.PI * trajetArc(ge, kk));
    }
    // la main vers la prise suivante
    let hx = mx - 0.29, hz = mz * 0.55 + (marche[0].z + marche[1].z) * 0.225 - 0.1 * part1 * passe;
    // la pierre est connue : il reste devant la sienne, sous la racine
    if (a.ventre < 8) hz *= 0.25;
    if (glisse) { const l = sstep(0.55, 0.8, kk); for (let s = 0; s < 2; s++) { marche[s].y += (Math.sin(t * 15 + s * 3.1) * 0.05 - 0.05); marche[s].x -= 0.03 + 0.03 * Math.sin(t * 15 + s * 3.1 + 1); prise[s].y += Math.sin(t * 41 + s) * 0.004; }
      wm[0] = 1 - l; V[MAIN] = -0.25; V[MAIN + 1] = 0.5 + 0.25 * Math.sin(t * 11); V[MAIN + 2] = 0.72; V[4] -= 0.4 * l; hx -= 0.08 + 0.08 * l; }
    for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1; op[s] = -0.5 * sg; ap[s] = 0.12; cp[s].set(marche[s].x - CHEVILLE_R, marche[s].y + CHEVILLE_H, marche[s].z - 0.05 * sg); }
    if (repos) {
      // debout sur le replat, une main au mur, l'autre bras pend et se secoue
      const l = repose(t), f = t / 2.4 - Math.floor(t / 2.4), w = sstep(0, 0.14, f) * (1 - sstep(0.86, 1, f)), sg = l ? -1 : 1;
      V[3] = 0.05 * sg * w; V[4] = 0.12 * sg * w; V[5] = 0; V[DOS] = -0.04 * sg * w; V[DOS + 1] = 0; V[DOS + 2] = 0.02 + respire * 1.6;
      for (let s = 0; s < 2; s++) { const s2 = s ? -1 : 1; poser(pf, s, 0.03 - 0.08 * s, 0, 1); V[EPAULE + s] = respire * 1.5; V[GENOU + s * 3] = 1; V[GENOU + s * 3 + 1] = 0; V[GENOU + s * 3 + 2] = 0.2 * s2;
        // la prise d'une main : celle de la règle si le bras l'atteint, sinon le mur à hauteur d'épaule
        prise[s].y = Math.min(prise[s].y, 1.62 / ky); prise[s].z = borne(prise[s].z, 0.42); if (prise[s].x > 0.62) wm[s] = 0; doigts[s].set(0.1, 1, 0.12 * s2); }
      const m = MAIN + l * 3; V[m] = 0.12 + 0.03 * Math.sin(t * 19); V[m + 1] = -0.88; V[m + 2] = sg * (0.3 + 0.05 * Math.sin(t * 23)); wm[l] = Math.min(wm[l], 1 - w); V[COUDE + l * 3] = -0.3; V[COUDE + l * 3 + 1] = -0.2;
      p.set(0, V[1] * debout(pf), -0.04 * sg * w); regard(c, a, 0.4); return;
    }
    // le bassin : entre ce que veulent les jambes et ce que veulent les bras, puis à la portée de chaque membre
    P[B.pelvis].set(0, 0, 0); tronc(); fk(R);
    const epY = (P[A[0][0]].y + P[A[1][0]].y) / 2, py = (marche[0].y + marche[1].y) / 2;
    const yJ = py + CHEVILLE_H + 0.8 * g.jambe + g.hanche, yB = my - DOIGTS - 0.55 * g.bras - epY, yP = my - DOIGTS - 0.94 * g.bras - epY;
    veut.set(lerp(mx - 0.2, hx, pose) + 0.85 * bal[u] - 0.1 * ramasse, lerp(yP, (yJ + yB) / 2, pose) - 0.16 * ramasse - (glisse ? 0.16 : 0), lerp(mz, hz, pose) - 0.75 * bal[u + 2]);
    p.copy(veut); if (!retab) p.x = Math.min(p.x, mx - 0.19, loin);
    for (let s = 0; s < 2; s++) tenir(pf, s, prise[s]);
    for (let e = 0; e < 5; e++) {
      for (let s = 0; s < 2; s++) if (wp[s] > 0) { v.copy(cp[s]).sub(P[J[s][0]]).sub(p); const d = v.length(), l = MAX_JAMBE * g.jambe; if (d > l) p.addScaledVector(v, (1 - l / d) * wp[s] * 0.8); }
      for (let s = 0; s < 2; s++) if (wm[s] > 0) { v.copy(cm[s]).sub(P[A[s][0]]).sub(p); const d = v.length(), l = MAX_BRAS * g.bras; if (d > l) p.addScaledVector(v, (1 - l / d) * wm[s]); }
      if (!retab) p.x = Math.min(p.x, loin);
    }
    if (retab) retablir(c, a, kk, mx, my, mz);
    regard(c, a, 1 - 0.6 * vol);
  };
  /** Se rétablir sur un rebord : traction, buste par-dessus, bras tendus en appui, un pied puis l'autre, debout à la racine. */
  const retablir = (c: Ctx, a: VueArc, kk: number, mx: number, my: number, mz: number): void => {
    const { pf } = c, g = mesures(pf), h = debout(pf);
    const haut = sstep(0.06, 0.46, kk), sort = sstep(0.4, 0.72, kk), leve = sstep(0.66, 0.96, kk), pen = haut * (1 - leve) * sstep(0.3, 1.1, a.buste / kx), x0 = p.x, y0 = p.y, z0 = p.z;
    V[5] -= 0.75 * pen; V[DOS + 2] -= 0.35 * pen; V[EPAULE] = V[EPAULE + 1] = 0.35 * (1 - haut); V[3] *= 1 - haut; V[DOS] *= 1 - haut;
    p.set(lerp(lerp(x0, mx - 0.3, haut), mx + 0.12, sort), lerp(lerp(y0, my + 0.1, haut), my + 0.42, sort), z0); p.x = lerp(p.x, 0, leve); p.y = lerp(p.y, h, leve); p.z = lerp(p.z, 0, leve);
    for (let s = 0; s < 2; s++) {
      const sg = s ? -1 : 1, q = s * 3; doigts[s].set(0.12 + 1.2 * haut, 1 - haut, -0.35 * sg * haut); paume[s].set(1 - haut, -haut, 0); tenir(pf, s, prise[s]); wm[s] = 1 - sstep(0.66, 0.8, kk);
      // coudes hauts et en arrière pendant la poussée
      V[COUDE + q] = lerp(-0.4, -1, haut); V[COUDE + q + 1] = lerp(-1, 0.5, haut); V[COUDE + q + 2] = sg * lerp(0.4, 0.9, haut); V[MAIN + q] = 0.15; V[MAIN + q + 1] = -0.9; V[MAIN + q + 2] = 0.2 * sg;
      // pied droit d'abord sur le rebord, le gauche pousse puis le rejoint ; à la fin ils sont sous la racine
      const m0 = s ? 0.62 : 0.4, m1 = s ? 0.86 : 0.62, m = sstep(m0, m1, kk), l = Math.max(0, Math.sin(Math.PI * borne((kk - m0) / (m1 - m0), 1))) * (kk > m0 ? 1 : 0), fin = sstep(0.86, 1, kk);
      v.set(lerp(mx + 0.16 - 0.1 * s, 0, fin), lerp(my, 0, fin) + g.cheville + 0.14 * l, lerp(mz + 0.13 * sg, Math.max(0.1, g.dehors) * sg, fin)); cp[s].copy(v); op[s] = -0.2 * sg; ap[s] = -0.5 * l; wp[s] = m;
      V[PIED + q] = lerp(-0.1, -0.35, haut) + 0.1 * s; V[PIED + q + 1] = lerp(-0.92, -0.62, haut * (1 - s * 0.6)); V[PIED + q + 2] = 0.12 * sg; V[GENOU + q] = 1; V[GENOU + q + 1] = 0.3; V[GENOU + q + 2] = lerp(0.3, 0.9, s ? 0 : pen) * sg;
    }
  };
  /** La tête cherche la prise suivante (`vx`, `vy`, `vz`), à vitesse bornée. */
  const regard = (c: Ctx, a: VueArc, w: number): void => {
    const o = c.i * 2, X = a.vx - ox, Y = a.vy - oy, x = X * ch + Y * sh, z = X * sh - Y * ch, y = a.vz - oz - (p.y + 0.62) * ky, d = Math.sqrt(x * x + z * z + 0.04);
    const la = a.voit * w * borne(Math.atan2(-z + p.z, Math.max(0.25, x)), 0.75), ta = a.voit * w * borne(Math.atan2(y, d), 0.8), e = c.ease(9);
    mire[o] += (la - mire[o]) * e; mire[o + 1] += (ta - mire[o + 1]) * e; V[TETE + 1] += mire[o]; V[TETE + 2] += mire[o + 1];
  };
  const debout = (pf: number): number => { const g = mesures(pf); return g.cheville + g.hanche + 0.985 * g.jambe; };

  // ---------------------------------------------------------------- le saut
  /** Suite de poses clés : `x` de 0 à `cles.length − 1`, douce à chaque clé. */
  const suite = (cles: Float32Array[], x: number): void => { const e = Math.max(0, Math.min(cles.length - 2, Math.floor(x))); met(cles[e]); mele(cles[e + 1], sstep(0, 1, x - e)); };
  const S_SAC = [DEBOUT, SAC1, SAC2, SAC3, SAC4, DEBOUT], S_RANGE = [DEBOUT, PLIE, SAC1, DEBOUT], S_OUVRE = [TIRE, CHOC, CONTRE, VOILE];
  /** Le sauteur : écrit V, les pieds posés et le bassin. Rend faux si le corps garde sa pose de course. */
  const saute = (c: Ctx, a: VueArc): boolean => {
    const { pf, i } = c, ge = a.geste, kk = borne(a.k, 1), t = a.t, vire = borne(a.vire, 1); wm[0] = wm[1] = wp[0] = wp[1] = 0; devant = 9; mire[i * 2] *= 0.9; mire[i * 2 + 1] *= 0.9;
    let sol = 0;
    if (ge === ARC_SAC) { suite(S_SAC, kk * 5); sol = 1; }
    // posé : il se baisse, ramène la toile à lui, la passe dans le sac et se relève
    else if (ge === ARC_RANGE) { suite(S_RANGE, kk * 3); sol = 1; }
    else if (ge === ARC_ELAN) { if (kk < 0.7) return false; met(RAMASSE); mele(ENVOL, sstep(0.78, 1, kk)); }
    else if (ge === ARC_CHUTE || ge === ARC_POIGNEE) {
      // du bond à plat ventre en 0,7 s ; l'air fait trembler bras et jambes, un virage couche le corps et baisse un bras
      met(ENVOL); mele(CHUTE, ge === ARC_POIGNEE ? 1 : sstep(0.05, 0.7, t)); const f = Math.sin(t * 13) * 0.02 + Math.sin(t * 21.7) * 0.012;
      V[MAIN + 1] += f - 0.1 * vire; V[MAIN + 4] += f + 0.02 * Math.sin(t * 17) + 0.1 * vire; V[MAIN] += 0.22 * vire; V[MAIN + 3] -= 0.22 * vire; V[3] += 0.34 * vire; V[4] -= 0.12 * vire; V[TETE + 1] -= 0.35 * vire;
      V[PIED] += 0.03 * Math.sin(t * 11); V[PIED + 3] += 0.03 * Math.sin(t * 12.3 + 1); if (ge === ARC_POIGNEE) mele(TIRE, sstep(0, 1, kk));
    } else if (ge === ARC_OUVRE) suite(S_OUVRE, kk < 0.5 ? kk / 0.5 : kk < 0.76 ? 1 + (kk - 0.5) / 0.26 : 2 + (kk - 0.76) / 0.24);
    else if (ge === ARC_VOILE) sousVoile(vire, t);
    else if (ge === ARC_POSE) {
      // les deux poignées tirées, un pied touche, deux pas qui s'amortissent, debout
      sousVoile(0, t); mele(BAISSE, sstep(0, 0.2, kk)); mele(DEBOUT, sstep(0.5, 1, kk)); V[5] -= 0.14 * sstep(0.2, 0.4, kk) * (1 - sstep(0.7, 1, kk));
      const touche = sstep(0.14, 0.26, kk); V[1] -= 0.09 * touche * (1 - sstep(0.75, 1, kk));
      const d = kk < 0.55 ? lerp(0.34, -0.3, sstep(0.2, 0.55, kk)) : lerp(-0.3, 0, sstep(0.68, 0.94, kk)), g = lerp(-0.1, 0.3, sstep(0.24, 0.5, kk)) * (1 - sstep(0.55, 0.85, kk));
      poser(pf, 0, d, kk > 0.66 ? 0.09 * Math.sin(Math.PI * sstep(0.66, 0.95, kk)) : 0, touche, kk > 0.4 && kk < 0.8 ? -0.45 * Math.sin(Math.PI * (kk - 0.4) / 0.4) : 0);
      poser(pf, 1, g, 0.1 * Math.sin(Math.PI * sstep(0.2, 0.52, kk)), touche); sol = -1;
    } else if (ge === ARC_ROULE) {
      met(BAISSE); mele(PLIE, sstep(0, 0.14, kk)); mele(ROULE, sstep(0.12, 0.26, kk)); const r = sstep(0.14, 0.66, kk); mele(PLIE, sstep(0.6, 0.72, kk)); mele(DEBOUT, sstep(0.72, 1, kk));
      V[5] -= 6.2831853 * r; V[3] += 0.5 * Math.sin(Math.PI * r); V[1] -= 0.06 * Math.sin(Math.PI * r); const w = kk < 0.4 ? sstep(0, 0.08, kk) * (1 - sstep(0.16, 0.28, kk)) : sstep(0.6, 0.7, kk); poser(pf, 0, 0.05, 0, w); poser(pf, 1, -0.05, 0, w); sol = -1;
    } else if (ge === ARC_BOULE) {
      // roulé dans la toile, il se tortille par à-coups, se redresse à genoux, puis debout, penaud
      met(BAISSE); mele(PELOTE, sstep(0, 0.12, kk)); const w = sstep(0.1, 0.2, kk) * (1 - sstep(0.6, 0.68, kk)), b = w * (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.6)));
      V[3] += 0.3 * b * Math.sin(t * 9); V[4] += 0.35 * b * Math.sin(t * 7.3 + 1); V[5] += 0.18 * b * Math.sin(t * 11); V[1] += 0.03 * b * Math.abs(Math.sin(t * 9)); V[TETE + 1] += 0.5 * b * Math.sin(t * 6.1);
      for (let s = 0; s < 2; s++) { V[PIED + s * 3] += 0.3 * b * Math.sin(t * 10 + s * 3); V[PIED + s * 3 + 1] -= 0.18 * b * Math.max(0, Math.sin(t * 10 + s * 3)); V[MAIN + s * 3] += 0.25 * b * Math.sin(t * 8 + s * 2.5); V[MAIN + s * 3 + 1] += 0.2 * b * Math.sin(t * 9.4 + s); }
      mele(GENOUX, sstep(0.62, 0.76, kk)); mele(PENAUD, sstep(0.78, 0.92, kk)); V[TETE + 1] += 0.5 * Math.sin((kk - 0.84) * 34) * sstep(0.84, 0.88, kk) * (1 - sstep(0.96, 1, kk)); mele(DEBOUT, sstep(0.96, 1, kk));
      const d = sstep(0.76, 0.86, kk); poser(pf, 0, 0.05, 0.1 * Math.sin(Math.PI * d), d); poser(pf, 1, -0.03, 0, d); sol = -1;
    }
    if (sol > 0) { poser(pf, 0, 0, 0, 1); poser(pf, 1, 0, 0, 1); }
    V[TETE + 1] += mire[i * 2]; V[TETE + 2] += mire[i * 2 + 1]; p.set(V[0], V[1] * debout(pf), V[2]); return true;
  };
  /** Assis sous la voile, une main par poignée : celle du côté du virage descend, l'autre monte, le corps se penche dedans. */
  const sousVoile = (vire: number, t: number): void => {
    met(VOILE); const f = Math.sin(t * 1.7) * 0.03; V[3] = 0.32 * vire + f; V[4] = -0.2 * vire; V[5] += Math.sin(t * 1.25 + 1) * 0.035; V[TETE + 1] = -0.45 * vire; V[TETE] = -0.12 * vire;
    for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1, d = Math.max(0, vire * sg), l = Math.max(0, -vire * sg); V[MAIN + s * 3 + 1] += -0.8 * d + 0.14 * l; V[MAIN + s * 3] += 0.06 * d; V[MAIN + s * 3 + 2] += sg * 0.12 * d; V[EPAULE + s] -= 0.2 * d; V[PIED + s * 3] += 0.04 * Math.sin(t * 1.9 + s * 2); }
  };

  // ---------------------------------------------------------------- l'image
  const range = (o: number, T: Float32Array): void => { for (let b = 0; b < NB; b++) { const q = Q[b], r = o + b * 4; T[r] = q.x; T[r + 1] = q.y; T[r + 2] = q.z; T[r + 3] = q.w; } const h = P[B.pelvis], r = o + NB * 4; T[r] = h.x; T[r + 1] = h.y; T[r + 2] = h.z; };
  // part tenue de chaque main et de chaque pied (droite, gauche), qui suit ce que veut le geste à vitesse bornée : rien ne saute sur sa prise
  const tenu = new Float32Array(n * 4);
  // dernières cibles des quatre membres (repère du modèle) : une cible qui bondit (règle qui coupe un geste) lâche le membre, qui y revient en fondu
  const cible = new Float32Array(n * 12);
  const unite = new THREE.Quaternion();
  return {
    etat: [vu, fond, montre, ecart, bal, appui, mire, part, avance, tenu, cible],
    etapes: [{ ordre: ORDRE.ESCALADE + 0.5, run(c) {
      const { i, q, pf, R, dt } = c, a = q.arc; if (!a && fond[i] >= FONDU && vu[i] < 0) { part[i] = 0; return; }
      if (c.fresh) { vu[i] = -1; fond[i] = 9; part[i] = 0; bal.fill(0, i * 4, i * 4 + 4); mire[i * 2] = mire[i * 2 + 1] = 0; }
      ch = Math.cos(c.rh); sh = Math.sin(c.rh); ox = q.x; oy = q.y; oz = q.lift ?? 0; kx = c.ex; ky = c.ey;
      const o = i * PAR, avant = vu[i];
      // au premier geste, l'image d'avant est la pose ordinaire
      if (avant < 0 && a) range(o, montre);
      mienne = null; const joue = !!a && (a.geste < ARC_SAC ? (mur(c, a), true) : saute(c, a)), ge = joue ? a!.geste : -1, pas = c.fresh ? 1 : dt * 5.5;
      let bond = false; const large = Math.max(0.06, (a?.relief ? 15 : 6) * dt) ** 2; for (let m = 0; m < 4; m++) { const l = m < 2 ? cm[m] : cp[m - 2], r = i * 12 + m * 3, dx = l.x - cible[r], dy = l.y - cible[r + 1], dz = l.z - cible[r + 2]; if (!c.fresh && joue && tenu[i * 4 + m] > 0 && dx * dx + dy * dy + dz * dz > large) { tenu[i * 4 + m] = 0; bond = true; } cible[r] = l.x; cible[r + 1] = l.y; cible[r + 2] = l.z; }
      for (let s = 0; s < 2; s++) { const u = i * 4 + s; if (!joue) wm[s] = wp[s] = 0; tenu[u] += borne(wm[s] - tenu[u], pas); tenu[u + 2] += borne(wp[s] - tenu[u + 2], pas); wm[s] = sstep(0, 1, tenu[u]); wp[s] = sstep(0, 1, tenu[u + 2]); }
      if (joue) { P[B.pelvis].copy(p); tronc(); fk(R); membres(R, pf, true); fk(R); }
      if ((ge !== avant || bond) && !c.fresh) {
        for (let b = 0; b < NB; b++) { const r = o + b * 4; qa.copy(Q[b]).conjugate(); qb.set(montre[r], montre[r + 1], montre[r + 2], montre[r + 3]).multiply(qa); if (qb.w < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w); ecart[r] = qb.x; ecart[r + 1] = qb.y; ecart[r + 2] = qb.z; ecart[r + 3] = qb.w; }
        const r = o + NB * 4, h = P[B.pelvis]; ecart[r] = montre[r] - h.x; ecart[r + 1] = montre[r + 1] - h.y; ecart[r + 2] = montre[r + 2] - h.z; fond[i] = 0;
      }
      vu[i] = ge;
      if (fond[i] < FONDU) {
        fond[i] += dt; const w = 1 - sstep(0, FONDU, fond[i]);
        if (w > 0) {
          for (let m = 0; m < 2; m++) { vm[m].copy(P[A[m][2]]); vqm[m].copy(Q[A[m][2]]); vp[m].copy(P[J[m][2]]); vqp[m].copy(Q[J[m][2]]); }
          for (let b = 0; b < NB; b++) { const r = o + b * 4; qb.set(ecart[r], ecart[r + 1], ecart[r + 2], ecart[r + 3]); qa.copy(unite).slerp(qb, w); Q[b].premultiply(qa); }
          const r = o + NB * 4, h = P[B.pelvis]; h.x += ecart[r] * w; h.y += ecart[r + 1] * w; h.z += ecart[r + 2] * w; fk(R); if (joue) { membres(R, pf, false); fk(R); }
        }
      }
      part[i] += borne((joue ? 1 : 0) - part[i], c.fresh ? 1 : dt / FONDU); range(o, montre);
    } },
    // le corps entier est dans la pose : ni penché de course, ni couché de virage dans la racine
    { ordre: ORDRE.RACINE - 0.5, run(c) { const w = part[c.i]; if (w > 0) { c.lean *= 1 - w; c.pitch *= 1 - w; } } }],
  };
};
