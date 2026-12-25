// Attitudes de la foule d'ambiance (T262, B552) : de 14 à 30 m une personne fait 25 à 50 pixels de haut, et les maintiens de T78 (main
// sur la hanche, à la poche) ne s'y lisent pas : tout le monde est un piquet. Ici des attitudes qui changent la SILHOUETTE : bras croisés,
// main en visière, main à la nuque, main au menton, bras tendu qui montre, pieds écartés, tête tournée. Chacun en change lentement :
// il la prend en PASSAGE s, la tient, la quitte, revient à son appui. La même fonction pose le corps de foule (lignes cuites par
// rendu.ts : attitude tenue, et montée image par image) et le personnage complet (couche `attitude`, Pose.attitude) : rien ne
// change à la bascule de 14 m. Sous FONDU[1] m de la caméra l'attitude se défait (les bras redescendent quand on approche) : à
// moins de FONDU[0] m les gens sont comme avant T262.
import * as THREE from 'three';
import { B } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

type V3 = readonly [number, number, number];
/** Une attitude : directions du bras et de l'avant-bras (avant, haut, vers l'extérieur de son côté), bras « A » (côté de l'appui) puis
 *  bras « B » (absent : il garde le clip) ; tête (lacet vers le côté A, tangage vers le haut, rad) ; demi-écart des pieds (m) ;
 *  tenue (s ; 0 : jusqu'à la fin du créneau). */
interface Attitude { nom: string; a?: readonly [V3, V3]; b?: readonly [V3, V3]; lacet: number; tangage: number; ecart: number; tenue: number }
export const ATTITUDES: readonly Attitude[] = [
  { nom: 'croises', a: [[0.36, -0.92, -0.06], [0.36, 0.12, -0.92]], b: [[0.36, -0.92, -0.06], [0.42, 0.26, -0.87]], lacet: -0.45, tangage: 0, ecart: 0.17, tenue: 0 },
  { nom: 'visiere', a: [[0.62, 0.38, 0.68], [-0.1, 0.55, -0.83]], lacet: 0.3, tangage: 0.12, ecart: 0.15, tenue: 0 },
  { nom: 'nuque', a: [[-0.05, 0.45, 0.89], [-0.45, 0.3, -0.84]], lacet: -0.25, tangage: -0.15, ecart: 0.16, tenue: 0 },
  { nom: 'menton', a: [[0.45, -0.88, 0.08], [0.25, 0.9, -0.36]], b: [[0.25, -0.96, 0.05], [0.4, 0.05, -0.91]], lacet: 0.2, tangage: -0.1, ecart: 0.13, tenue: 0 },
  { nom: 'montre', a: [[0.75, 0.05, 0.66], [0.8, 0.12, 0.59]], lacet: 0.5, tangage: 0.05, ecart: 0.16, tenue: 6 },
];
/** Lignes cuites dans la texture des os de la foule, par attitude et par côté (appui gauche : boucle 6, droit : boucle 7) : l'attitude
 *  tenue (ATT_TENUE images, elle respire) puis sa montée (ATT_MONTE images, du poids 0 au poids 1). Rangs à partir de ATT_BOUCLES. */
export const ATT_BOUCLES = 18, ATT_TENUE = 6, ATT_MONTE = 8;
export const ATT_F: number[] = ATTITUDES.flatMap(() => [ATT_TENUE, ATT_MONTE, ATT_TENUE, ATT_MONTE]);
/** Rang de la boucle tenue de l'attitude a du côté c (0 ou 1) ; la montée est la suivante. */
export const boucleAttitude = (a: number, c: number): number => ATT_BOUCLES + (a * 2 + c) * 2;
/** Durée (s) pour prendre ou quitter une attitude ; créneaux de CRENEAU[0] à CRENEAU[1] s ; part des créneaux sans attitude. */
export const PASSAGE_ATT = 0.9;
const CRENEAU = [16, 30], SANS = 0.3;
/** L'attitude se défait de FONDU[1] à FONDU[0] m de la caméra. */
const FONDU = [8.5, 12];
const sstep = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Part de l'attitude montrée à d m de la caméra. */
export const fonduAttitude = (d: number): number => sstep(FONDU[0], FONDU[1], d);

export interface Gabarit { sr: number; jambe: number; pied: number; q: THREE.Quaternion[][][][] }
const arc = (R: THREE.Vector3[], a: number, b: number, d: V3, s: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(d[0], d[1], s * d[2]).normalize());
const BRAS = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]] as const;
const JAMBES = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]] as const;
/** Par modèle, depuis son squelette au repos : pour chaque attitude et chaque côté, les rotations des deux bras (bras, avant-bras). */
export function gabaritAttitude(R: THREE.Vector3[]): Gabarit {
  const sr = Math.sign(R[B.upperarm_r].z) || -1;
  // q[attitude][côté][bras droit, bras gauche] : [bras, avant-bras] ou rien ; côté 0 : le bras A est le droit
  const q = ATTITUDES.map(at => [0, 1].map(c => [0, 1].map(m => { const d = m === c ? at.a : at.b, s = m === 0 ? sr : -sr; return d ? [arc(R, BRAS[m][0], BRAS[m][1], d[0], s), arc(R, BRAS[m][1], BRAS[m][2], d[1], s)] : []; })));
  return { sr, jambe: R[B.thigh_r].y - R[B.foot_r].y, pied: Math.abs(R[B.foot_r].z), q };
}
const qy = new THREE.Quaternion(), qz = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), AXE = new THREE.Vector3(1, 0, 0);
/** Pose l'attitude a du côté c au poids w sur les rotations Q (repère du corps, avant +x). `jambes` : écarte aussi les jambes d'un bloc
 *  (corps de foule ; le personnage complet écarte ses pieds par pieds.ts, Ctx.large). */
export function poserAttitude(Q: THREE.Quaternion[], z: Gabarit, a: number, c: number, w: number, jambes: boolean): void {
  const at = ATTITUDES[a], cote = c === 0 ? z.sr : -z.sr;
  for (let m = 0; m < 2; m++) { const r = z.q[a][c][m]; if (!r.length) continue; Q[BRAS[m][0]].slerp(r[0], w); Q[BRAS[m][1]].slerp(r[1], w); Q[BRAS[m][2]].slerp(r[1], w); }
  // tête : lacet vers le côté A (autour de la verticale), tangage vers le haut ; le cou en prend 40 %
  qy.setFromAxisAngle(AY, -cote * at.lacet * w * 0.6); qz.setFromAxisAngle(AZ, at.tangage * w * 0.6); Q[B.head].premultiply(qz).premultiply(qy);
  qy.setFromAxisAngle(AY, -cote * at.lacet * w * 0.4); qz.setFromAxisAngle(AZ, at.tangage * w * 0.4); Q[B.neck_01].premultiply(qz).premultiply(qy); Q[B.head].premultiply(qz).premultiply(qy);
  if (!jambes) return;
  const e = Math.max(0, at.ecart - z.pied) / z.jambe * w;
  for (let m = 0; m < 2; m++) { qy.setFromAxisAngle(AXE, (m === 0 ? -z.sr : z.sr) * e); for (const b of JAMBES[m]) Q[b].premultiply(qy); }
}

const tirage = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export interface AttFoule {
  /** cette personne prend des attitudes ; son côté (0 : appui de la boucle 6, 1 : boucle 7) */
  qui: Uint8Array; cote: Uint8Array;
  /** attitude du créneau en cours à l'instant t (−1 : aucune) et son poids (0 à 1) */
  att(i: number, t: number): number; poids(i: number, t: number): number;
  /** elle la prend ou la quitte à l'instant t : on ne change pas de corps au milieu */
  passe(i: number, t: number): boolean;
}
/** n personnes ; appui(i) : 0 ou 1 pour quelqu'un debout en appui sur une jambe qui peut prendre des attitudes, −1 sinon. Pur : la même
 *  personne fait la même chose au même instant sur ses deux corps. */
export function attitudesFoule(n: number, appui: (i: number) => number): AttFoule {
  const qui = new Uint8Array(n), cote = new Uint8Array(n), K = ATTITUDES.length;
  for (let i = 0; i < n; i++) { const c = appui(i); if (c >= 0) { qui[i] = 1; cote[i] = c; } }
  const duree = (i: number) => CRENEAU[0] + (CRENEAU[1] - CRENEAU[0]) * tirage(i, 21);
  const creneau = (i: number, t: number) => t / duree(i) + tirage(i, 22) + 8;
  const att = (i: number, t: number) => { if (!qui[i]) return -1; const s = Math.floor(creneau(i, t)); return tirage(i, 100 + s) < SANS ? -1 : Math.min(K - 1, Math.floor(tirage(i, 300 + s) * K)); };
  const poids = (i: number, t: number) => { const a = att(i, t); if (a < 0) return 0; const u = creneau(i, t), L = duree(i), age = (u - Math.floor(u)) * L, fin = ATTITUDES[a].tenue || L;
    return sstep(0, PASSAGE_ATT, age) * (1 - sstep(fin - PASSAGE_ATT, fin, age)); };
  return { qui, cote, att, poids, passe: (i, t) => { const w = poids(i, t); return w > 0 && w < 1; } };
}

/** Vitesse du poids sur le personnage complet (1/s) : il suit l'horaire, plus lent que SUIT ; un geste, une prise, une chute le
 *  reprennent en 1 / COUPE s (parti avant le contact d'un coup, 0,2 s). */
const SUIT = 4, COUPE = 6.5;
/** Couche du personnage complet : Pose.attitude (rang × 2 + côté) et Pose.attitudeW (poids voulu). */
export const attitude: FabriqueCouche = k => {
  const { n, rest, Q } = k, w = new Float32Array(n), quoi = new Float32Array(n), tab: Gabarit[] = [];
  return {
    etat: [w, quoi],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q } = c;
        const pris = c.duo || q.grimpe || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.hold || q.batte || q.hug || q.lull || q.tel || q.loop !== undefined || q.speed > 0.3;
        const cible = q.attitude !== undefined && !pris ? q.attitudeW ?? 0 : 0;
        if (q.attitude !== undefined && (c.fresh || w[i] === 0)) quoi[i] = q.attitude;
        w[i] = c.fresh ? cible : w[i] + Math.max(-(pris ? COUPE : SUIT) * c.dt, Math.min(SUIT * c.dt, cible - w[i]));
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c, p = w[i] * (1 - c.calin); if (p < 0.002) return;
        const z = tab[pf] ??= gabaritAttitude(rest[pf]), a = quoi[i] >> 1;
        poserAttitude(Q, z, a, quoi[i] & 1, p, false); c.large = Math.max(c.large, ATTITUDES[a].ecart * p);
      } },
    ],
  };
};
