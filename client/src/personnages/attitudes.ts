// Attitudes de la foule d'ambiance (T262, B552) : de 14 à 30 m une personne fait 25 à 50 pixels de haut, et les maintiens de T78 (main
// sur la hanche, à la poche) ne s'y lisent pas : tout le monde est un piquet. Ici ce qui change la SILHOUETTE. (1) Les pieds : qui prend
// des attitudes se tient pieds écartés (ECART), tout le temps, sur ses deux corps : un pied ne glisse donc jamais. (2) Les bras et la
// tête : mains sur les hanches, bras décollés du corps, bras croisés, téléphone à l'oreille, main au menton. Chacun en change lentement : il la prend en PASSAGE_ATT s, la tient, la quitte. La même fonction pose le corps
// de foule (lignes cuites par rendu.ts : appui pieds écartés, attitude tenue, montée image par image) et le personnage complet (couche
// `attitude`, Pose.attitude) : rien ne change à la bascule de 14 m. T310 : l'attitude se garde jusqu'à la caméra (elle se défaisait
// sous 12 m, là où le joueur aborde son premier groupe et où un bras fait enfin dix pixels) ; seule la main à l'oreille, qui ne tient
// aucun téléphone, se défait encore de FONDU[1] à FONDU[0] m. Bras croisés plus fréquents, main à la bretelle pour qui porte un sac,
// et ceux qui parlent se tiennent pieds écartés comme les autres (ligne ATT_PARLE).
import * as THREE from 'three';
import { B } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

type V3 = readonly [number, number, number];
/** Une attitude : directions du bras et de l'avant-bras (avant, haut, vers l'extérieur de son côté), bras « A » (côté de l'appui) puis
 *  bras « B » ; tête (lacet vers le côté A, tangage vers le haut, rad) ; part : poids dans le tirage (les silhouettes larges d'abord). */
interface Attitude { nom: string; a: readonly [V3, V3]; b: readonly [V3, V3]; lacet: number; tangage: number; part: number;
  /** seulement pour qui porte un sac à dos ou une sacoche */ sac?: boolean; /** défaite près de la caméra (FONDU) */ loin?: boolean }
// T262, deuxième passe : sur les corps de foule (110 triangles au fond) un bras levé au-dessus de l'épaule tire une « aile » du buste au
// coude (h1 surtout, chemise ample), et un avant-bras tendu loin du corps n'est qu'un trait d'un pixel. Règle : le coude reste sous la ligne
// des épaules, près du corps, et c'est l'avant-bras qui fait le geste. Retirés : main en visière, main à la nuque, bras qui montre, bras
// qui appelle (plus long bord d'un triangle du buste ou du bras × 1,6 à 2,1 ; les cinq gardés : × 1,44 au plus ; t262.test.ts).
// T310 (revue du 25 déc. : mains sur les hanches sur sept personnes debout sur vingt, trois côte à côte) : mains sur les hanches une fois
// sur dix, bras décollés seulement au loin (de près, une pose de cow-boy), bras croisés trois fois sur dix, mains dans le dos.
const HANCHE: readonly [V3, V3] = [[-0.1, -0.94, 0.32], [0.376, -0.753, -0.538]], LIBRE: readonly [V3, V3] = [[0.05, -0.95, 0.3], [0.15, -0.97, 0.18]];
export const ATTITUDES: readonly Attitude[] = [
  { nom: 'hanches', a: HANCHE, b: HANCHE, lacet: 0.35, tangage: 0, part: 1 },
  { nom: 'decolle', a: LIBRE, b: LIBRE, lacet: -0.4, tangage: 0, part: 2, loin: true },
  { nom: 'croises', a: [[0.36, -0.92, -0.06], [0.36, 0.12, -0.92]], b: [[0.36, -0.92, -0.06], [0.42, 0.26, -0.87]], lacet: -0.45, tangage: 0, part: 3 },
  { nom: 'oreille', a: [[0.2, -0.92, 0.33], [0, 0.93, -0.37]], b: LIBRE, lacet: 0.15, tangage: -0.05, part: 2, loin: true },
  { nom: 'menton', a: [[0.45, -0.88, 0.08], [0.25, 0.9, -0.36]], b: [[0.25, -0.96, 0.05], [0.4, 0.05, -0.91]], lacet: 0.2, tangage: -0.1, part: 2 },
  { nom: 'dos', a: [[-0.16, -0.97, 0.18], [-0.42, -0.62, -0.66]], b: [[-0.16, -0.97, 0.18], [-0.4, -0.72, -0.57]], lacet: -0.25, tangage: 0.04, part: 2 },
  { nom: 'bretelle', a: [[0.1, -0.98, 0.17], [0.42, 0.9, -0.12]], b: LIBRE, lacet: 0.3, tangage: 0, part: 4, sac: true },
];
/** Demi-écart des pieds (m) de qui prend des attitudes : 33 cm entre les chevilles, contre une vingtaine pour les maintiens de T73. */
export const ECART = 0.165;
/** Lignes cuites dans la texture des os de la foule, à partir du rang ATT_BOUCLES : l'appui pieds écartés de chaque côté (gauche : celui
 *  de la boucle 6, droit : boucle 7 ; ATT_APPUI images), puis par attitude et par côté l'attitude tenue (ATT_TENUE images) et sa
 *  montée (ATT_MONTE images, du poids 0 au poids 1) ; enfin (T310) la discussion pieds écartés (ATT_PARLE_F images, rang ATT_PARLE). */
export const ATT_BOUCLES = 18, ATT_APPUI = 12, ATT_TENUE = 2, ATT_MONTE = 9, ATT_PARLE_F = 24;
export const ATT_F: number[] = [ATT_APPUI, ATT_APPUI, ...ATTITUDES.flatMap(() => [ATT_TENUE, ATT_MONTE, ATT_TENUE, ATT_MONTE]), ATT_PARLE_F];
export const ATT_PARLE = ATT_BOUCLES + ATT_F.length - 1;
/** Rang de la boucle tenue de l'attitude a du côté c (0 ou 1) ; la montée est la suivante ; a = −1 : l'appui pieds écartés. */
export const boucleAttitude = (a: number, c: number): number => a < 0 ? ATT_BOUCLES + c : ATT_BOUCLES + 2 + (a * 2 + c) * 2;
/** Durée (s) pour prendre ou quitter une attitude. */
export const PASSAGE_ATT = 0.9;
/** Une attitude `loin` se défait de FONDU[1] à FONDU[0] m de la caméra ; toutes au loin, de LOIN[0] à LOIN[1] m (moins de 18 px de haut : un
 *  bras n'y fait plus un pixel, et la silhouette lointaine qui prend le relais vers 50 m n'a pas d'attitude). */
const FONDU = [8.5, 12], LOIN = [36, 44];
const sstep = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Part de l'attitude a montrée à d m de la caméra. */
export const fonduAttitude = (d: number, a: number): number => (ATTITUDES[a]?.loin ? sstep(FONDU[0], FONDU[1], d) : 1) * (1 - sstep(LOIN[0], LOIN[1], d));

export interface Gabarit { sr: number; ouvre: number; q: THREE.Quaternion[][][][] }
const arc = (R: THREE.Vector3[], a: number, b: number, d: V3, s: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(d[0], d[1], s * d[2]).normalize());
const BRAS = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]] as const;
const JAMBES = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]] as const;
/** Par modèle, depuis son squelette au repos : pour chaque attitude et chaque côté, les rotations des deux bras (bras, avant-bras) ;
 *  demi : demi-écart des chevilles de l'appui cuit (corps de foule), d'où l'angle qui ouvre les jambes jusqu'à ECART. */
export function gabaritAttitude(R: THREE.Vector3[], demi = Math.abs(R[B.foot_r].z)): Gabarit {
  const sr = Math.sign(R[B.upperarm_r].z) || -1;
  // q[attitude][côté][bras droit, bras gauche] : [bras, avant-bras] ou rien ; côté 0 : le bras A est le droit
  const q = ATTITUDES.map(at => [0, 1].map(c => [0, 1].map(m => { const d = m === c ? at.a : at.b, s = m === 0 ? sr : -sr; return d ? [arc(R, BRAS[m][0], BRAS[m][1], d[0], s), arc(R, BRAS[m][1], BRAS[m][2], d[1], s)] : []; })));
  return { sr, ouvre: Math.asin(Math.max(0, ECART - demi) / (R[B.thigh_r].y - R[B.foot_r].y)), q };
}
const qy = new THREE.Quaternion(), qz = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), AXE = new THREE.Vector3(1, 0, 0);
/** Pose l'attitude a du côté c au poids w sur les rotations Q (repère du corps, avant +x) : bras et tête. */
export function poserAttitude(Q: THREE.Quaternion[], z: Gabarit, a: number, c: number, w: number): void {
  const at = ATTITUDES[a], cote = c === 0 ? z.sr : -z.sr;
  for (let m = 0; m < 2; m++) { const r = z.q[a][c][m]; if (!r.length) continue; Q[BRAS[m][0]].slerp(r[0], w); Q[BRAS[m][1]].slerp(r[1], w); Q[BRAS[m][2]].slerp(r[1], w); }
  // tête : lacet vers le côté A (autour de la verticale), tangage vers le haut ; le cou en prend 40 %
  tournerTete(Q, -cote * at.lacet * w, at.tangage * w);
}
/** Tourne la tête (lacet autour de la verticale, tangage vers le haut, rad) ; le cou en prend 40 %. */
function tournerTete(Q: THREE.Quaternion[], lacet: number, tangage: number): void {
  qy.setFromAxisAngle(AY, lacet * 0.6); qz.setFromAxisAngle(AZ, tangage * 0.6); Q[B.head].premultiply(qz).premultiply(qy);
  qy.setFromAxisAngle(AY, lacet * 0.4); qz.setFromAxisAngle(AZ, tangage * 0.4); Q[B.neck_01].premultiply(qz).premultiply(qy); Q[B.head].premultiply(qz).premultiply(qy);
}
/** T310 (revue du 25 déc. : « rien ne bouge sur une personne debout pendant deux secondes ») : la tête d'une personne debout de la foule,
 *  dessinée en entier, se promène lentement (deux sinus, périodes 7,3 et 3,1 s, 0,43 rad/s au plus), à sa propre phase. Lacet puis tangage
 *  (rad) à l'instant t pour la phase p (0 à 1). Le corps de foule (au-delà de 14 m, une tête de six pixels) ne le joue pas. */
export const lacetLent = (t: number, p: number): number => 0.2 * Math.sin(2 * Math.PI * (t / 7.3 + p)) + 0.1 * Math.sin(2 * Math.PI * (t / 3.1 + 2.7 * p));
const tangageLent = (t: number, p: number): number => 0.04 * Math.sin(2 * Math.PI * (t / 5.3 + 1.9 * p));
/** Écarte les jambes d'un bloc jusqu'à ECART (corps de foule seulement : le personnage complet écarte ses pieds par pieds.ts, Ctx.large). */
export function ecarterJambes(Q: THREE.Quaternion[], z: Gabarit): void {
  for (let m = 0; m < 2; m++) { qy.setFromAxisAngle(AXE, (m === 0 ? -z.sr : z.sr) * z.ouvre); for (const b of JAMBES[m]) Q[b].premultiply(qy); }
}

/** Vitesse du poids sur le personnage complet (1/s) : il suit l'horaire, plus lent que SUIT ; un geste, une prise, une chute le
 *  reprennent en 1 / COUPE s (parti avant le contact d'un coup, 0,2 s). */
const SUIT = 4, COUPE = 6.5;
/** Couche du personnage complet : Pose.attitudeE (pieds écartés, 0 ou 1), Pose.attitude (rang × 2 + côté) et Pose.attitudeW (poids voulu des bras). */
export const attitude: FabriqueCouche = k => {
  const { n, rest, Q } = k, w = new Float32Array(n), e = new Float32Array(n), quoi = new Float32Array(n), tab: Gabarit[] = [];
  return {
    etat: [w, e, quoi],
    etapes: [
      { ordre: ORDRE.LISSAGE, run(c) {
        const { i, q } = c;
        // T310 : un câlin reprend les bras à SUIT, pas à COUPE (gardée de près, une attitude défaite à 6,5/s sous les bras du câlin faisait
        // 8 à 11 cm de main par image à la sortie de la foule ; les bras du câlin passent de toute façon par-dessus)
        const coupe = c.duo || q.grimpe || q.act !== undefined || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.selfie || q.huddle || q.hold || q.batte || q.tel || q.loop !== undefined || q.speed > 0.3, pris = coupe || q.hug || q.lull;
        const cible = q.attitude !== undefined && !pris ? q.attitudeW ?? 0 : 0, ce = pris ? 0 : q.attitudeE ?? 0;
        if (q.attitude !== undefined && (c.fresh || w[i] === 0)) quoi[i] = q.attitude;
        w[i] = c.fresh ? cible : w[i] + Math.max(-(coupe ? COUPE : SUIT) * c.dt, Math.min(SUIT * c.dt, cible - w[i]));
        e[i] = c.fresh ? ce : e[i] + Math.max(-SUIT * c.dt, Math.min(SUIT * c.dt, ce - e[i]));
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c; if (e[i] > 0) c.large = Math.max(c.large, ECART * c.ex * e[i]);
        const p = w[i];
        if (p >= 0.002) poserAttitude(Q, tab[pf] ??= gabaritAttitude(rest[pf]), quoi[i] >> 1, quoi[i] & 1, p);
        const v = e[i] * (1 - c.calin); if (v < 0.002) return;
        const x = c.q.x * 0.731 + c.q.y * 0.377, ph = x - Math.floor(x); tournerTete(Q, lacetLent(c.t, ph) * v, tangageLent(c.t, ph) * v);
      } },
    ],
  };
};
