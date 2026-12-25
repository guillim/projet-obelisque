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
/** Un bras : directions du bras, de l'avant-bras et, si elle ne suit pas l'avant-bras, de la main. */
type Membre = readonly [V3, V3, V3?];
/** Une attitude : directions du bras et de l'avant-bras (avant, haut, vers l'extérieur de son côté), bras « A » (côté de l'appui) puis
 *  bras « B » ; tête (lacet vers le côté A, tangage vers le haut, rad) ; part : poids dans le tirage (les silhouettes larges d'abord). */
interface Attitude { nom: string; a: Membre; b: Membre; lacet: number; tangage: number; part: number;
  /** seulement pour qui porte un sac à dos ou une sacoche */ sac?: boolean; /** défaite près de la caméra (FONDU) */ loin?: boolean }
// T262, deuxième passe : sur les corps de foule (110 triangles au fond) un bras levé au-dessus de l'épaule tire une « aile » du buste au
// coude (h1 surtout, chemise ample), et un avant-bras tendu loin du corps n'est qu'un trait d'un pixel. Règle : le coude reste sous la ligne
// des épaules, près du corps, et c'est l'avant-bras qui fait le geste. Retirés : main en visière, main à la nuque, bras qui montre, bras
// qui appelle (plus long bord d'un triangle du buste ou du bras × 1,6 à 2,1 ; les cinq gardés : × 1,44 au plus ; t262.test.ts).
// T310 (revue du 25 déc. : mains sur les hanches sur sept personnes debout sur vingt, trois côte à côte) : mains sur les hanches une fois
// sur dix, bras décollés seulement au loin (de près, une pose de cow-boy), bras croisés trois fois sur dix, mains dans le dos.
// T340 (B641, t340-surface.test.ts : la peau des avant-bras et des mains contre le maillage du corps, sur les cinq corps du paquet) : les
// directions sont maintenant données dans le repère du BUSTE (son lacet, lacetBuste) : l'appui tourne les épaules de 17° par rapport au
// bassin, et, données dans le repère du corps, elles enfonçaient l'avant-bras de l'épaule reculée dans la poitrine (bras croisés : 9 à
// 12 cm) et sa main dans le bassin (mains sur les hanches : 11 à 12 cm). La main sur la hanche a sa propre direction, le long de la hanche.
const HANCHE: Membre = [[-0.1, -0.94, 0.32], [0.4, -0.8, -0.44], [0.5, -0.85, -0.15]], LIBRE: Membre = [[0.05, -0.95, 0.3], [0.15, -0.97, 0.18]];
export const ATTITUDES: readonly Attitude[] = [
  { nom: 'hanches', a: HANCHE, b: HANCHE, lacet: 0.35, tangage: 0, part: 1 },
  { nom: 'decolle', a: LIBRE, b: LIBRE, lacet: -0.4, tangage: 0, part: 2, loin: true },
  { nom: 'croises', a: [[0.47, -0.88, -0.04], [0.42, 0.1, -0.9]], b: [[0.47, -0.88, -0.04], [0.48, 0.26, -0.84]], lacet: -0.45, tangage: 0, part: 3 },
  { nom: 'oreille', a: [[0.2, -0.92, 0.33], [0, 0.93, -0.37]], b: LIBRE, lacet: 0.15, tangage: -0.05, part: 2, loin: true },
  { nom: 'menton', a: [[0.45, -0.88, 0.08], [0.25, 0.9, -0.36]], b: [[0.35, -0.93, 0.05], [0.46, 0.05, -0.89]], lacet: 0.2, tangage: -0.1, part: 2 },
  { nom: 'dos', a: [[-0.16, -0.97, 0.18], [-0.42, -0.62, -0.66]], b: [[-0.16, -0.97, 0.18], [-0.4, -0.72, -0.57]], lacet: -0.25, tangage: 0.04, part: 2 },
  { nom: 'bretelle', a: [[0.1, -0.98, 0.17], [0.42, 0.9, -0.12]], b: LIBRE, lacet: 0.3, tangage: 0, part: 4, sac: true },
];
/** Demi-écart des pieds (m) de qui prend des attitudes : 33 cm entre les chevilles, contre une vingtaine pour les maintiens de T73. */
export const ECART = 0.165;
/** Lignes cuites dans la texture des os de la foule, à partir du rang ATT_BOUCLES : l'appui pieds écartés de chaque côté (gauche : celui
 *  de la boucle 6, droit : boucle 7 ; ATT_APPUI images), puis par attitude et par côté l'attitude tenue (ATT_TENUE images) et sa
 *  montée (ATT_MONTE images, du poids 0 au poids 1) ; enfin (T310) la discussion pieds écartés (ATT_PARLE_F images, rang ATT_PARLE), avec
 *  depuis T340 les grands gestes de celui qui parle (PAROLE) : 48 images au lieu de 24, payées par la boucle 4 nue, que plus personne ne
 *  joue sur un corps de foule et qui n'en garde qu'une (rendu.ts, CROWD_F). */
export const ATT_BOUCLES = 18, ATT_APPUI = 12, ATT_TENUE = 2, ATT_MONTE = 9, ATT_PARLE_F = 48;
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

export interface Gabarit { sr: number; ouvre: number; q: THREE.Quaternion[][][][]; /** gestes de parole : p[clé][bras droit, bras gauche] = [bras, avant-bras] ou rien */ p: THREE.Quaternion[][][] }
// T340 (B640 : à la caméra du jeu un groupe fait 40 à 50 px de haut, une pose immobile ne s'y lit pas, un mouvement si) : celui qui parle
// fait de grands gestes. Une boucle (celle de la discussion, crowd.ph) en trois temps puis un repos : la main droite explique (avant-bras
// levé qui bat vers l'extérieur), les deux mains s'ouvrent et s'écartent, le bras gauche montre sur le côté. Le coude reste sous la ligne
// des épaules (règle de T262 : pas d'aile sur le corps de 110 triangles ; t262.test.ts le mesure aussi sur ces images), c'est le haut du
// bras décollé de 35 à 45° et l'avant-bras à l'horizontale qui portent la main à un demi-mètre du flanc. Clés : endroit de la boucle
// (0 à 1), bras droit, bras gauche ([bras, avant-bras] : avant, haut, vers l'extérieur de son côté) ; absent : les bras de la discussion.
type Bras = readonly [V3, V3];
const qc = new THREE.Quaternion(), qm = new THREE.Quaternion();
/** Lacet du buste posé (autour de la verticale), dans qc : les directions des bras sont données dans ce repère. */
const lacetBuste = (Q: THREE.Quaternion[]) => { const s = Q[B.spine_03]; qc.set(0, s.y, 0, s.w).normalize(); };
const E1: Bras = [[0.26, -0.86, 0.43], [0.55, 0.7, 0.45]], E2: Bras = [[0.2, -0.83, 0.52], [0.5, 0.15, 0.85]], O1: Bras = [[0.2, -0.86, 0.47], [0.55, 0.1, 0.83]],
  O2: Bras = [[0.13, -0.83, 0.54], [0.35, 0.12, 0.93]], M1: Bras = [[0.08, -0.82, 0.56], [0.25, -0.1, 0.96]], M2: Bras = [[0.16, -0.84, 0.52], [0.3, 0.3, 0.9]];
export const PAROLE: readonly { u: number; d?: Bras; g?: Bras }[] = [
  { u: 0 }, { u: 0.13, d: E1 }, { u: 0.22, d: E2 }, { u: 0.31, d: E1 }, { u: 0.43, d: O1, g: O1 }, { u: 0.54, d: O2, g: O2 }, { u: 0.64, d: O1, g: O1 },
  { u: 0.75, g: M1 }, { u: 0.83, g: M2 }, { u: 0.95 }, { u: 1 },
];
const arc = (R: THREE.Vector3[], a: number, b: number, d: V3, s: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(d[0], d[1], s * d[2]).normalize());
const BRAS = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]] as const;
const JAMBES = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]] as const;
/** Par modèle, depuis son squelette au repos : pour chaque attitude et chaque côté, les rotations des deux bras (bras, avant-bras) ;
 *  demi : demi-écart des chevilles de l'appui cuit (corps de foule), d'où l'angle qui ouvre les jambes jusqu'à ECART. */
export function gabaritAttitude(R: THREE.Vector3[], demi = Math.abs(R[B.foot_r].z)): Gabarit {
  const sr = Math.sign(R[B.upperarm_r].z) || -1;
  // q[attitude][côté][bras droit, bras gauche] : [bras, avant-bras] ou rien ; côté 0 : le bras A est le droit
  const q = ATTITUDES.map(at => [0, 1].map(c => [0, 1].map(m => { const d = m === c ? at.a : at.b, s = m === 0 ? sr : -sr; return d ? [arc(R, BRAS[m][0], BRAS[m][1], d[0], s), arc(R, BRAS[m][1], BRAS[m][2], d[1], s), arc(R, BRAS[m][1], BRAS[m][2], d[2] ?? d[1], s)] : []; })));
  const p = PAROLE.map(k => [k.d, k.g].map((d, m) => { const s = m === 0 ? sr : -sr; return d ? [arc(R, BRAS[m][0], BRAS[m][1], d[0], s), arc(R, BRAS[m][1], BRAS[m][2], d[1], s)] : []; }));
  return { sr, ouvre: Math.asin(Math.max(0, ECART - demi) / (R[B.thigh_r].y - R[B.foot_r].y)), q, p };
}
const qy = new THREE.Quaternion(), qz = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), AXE = new THREE.Vector3(1, 0, 0);
/** Pose l'attitude a du côté c au poids w sur les rotations Q (repère du corps, avant +x) : bras et tête. */
export function poserAttitude(Q: THREE.Quaternion[], z: Gabarit, a: number, c: number, w: number): void {
  const at = ATTITUDES[a], cote = c === 0 ? z.sr : -z.sr;
  lacetBuste(Q);
  for (let m = 0; m < 2; m++) { const r = z.q[a][c][m]; if (!r.length) continue; Q[BRAS[m][0]].slerp(qm.multiplyQuaternions(qc, r[0]), w); Q[BRAS[m][1]].slerp(qm.multiplyQuaternions(qc, r[1]), w); Q[BRAS[m][2]].slerp(qm.multiplyQuaternions(qc, r[2]), w); }
  // tête : lacet vers le côté A (autour de la verticale), tangage vers le haut ; le cou en prend 40 %
  tournerTete(Q, -cote * at.lacet * w, at.tangage * w);
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** T340 : pose au poids w les gestes de celui qui parle, à l'endroit u (0 à 1) de sa boucle de discussion. La même fonction cuit les
 *  lignes ATT_PARLE du corps de foule (au milieu de chaque image) et pose le personnage complet. Entre deux clés : passage adouci. */
export function poserParole(Q: THREE.Quaternion[], z: Gabarit, u: number, w: number): void {
  u -= Math.floor(u); let k = 0; while (k < PAROLE.length - 2 && PAROLE[k + 1].u <= u) k++;
  const s = sstep(PAROLE[k].u, PAROLE[k + 1].u, u); lacetBuste(Q);
  for (let m = 0; m < 2; m++) {
    const r0 = z.p[k][m], r1 = z.p[k + 1][m]; if (!r0.length && !r1.length) continue;
    const p = w * (!r0.length ? s : !r1.length ? 1 - s : 1); if (p <= 0) continue;
    if (r0.length && r1.length) { qa.copy(r0[0]).slerp(r1[0], s); qb.copy(r0[1]).slerp(r1[1], s); } else { const r = r0.length ? r0 : r1; qa.copy(r[0]); qb.copy(r[1]); }
    qa.premultiply(qc); qb.premultiply(qc);
    Q[BRAS[m][0]].slerp(qa, p); Q[BRAS[m][1]].slerp(qb, p); Q[BRAS[m][2]].slerp(qb, p);
  }
}
/** Endroit de la boucle que montre le corps de foule : le milieu de l'image cuite. */
export const imageParole = (u: number): number => (Math.floor((u - Math.floor(u)) * ATT_PARLE_F) + 0.5) / ATT_PARLE_F;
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
/** T340 : la tête de qui écoute va vers celui qui parle à VERS rad/s au plus, de VERS_MAX rad au plus (le corps lui fait déjà face,
 *  T292), et ne garde que ECOUTE de sa promenade ; celui qui parle promène la sienne ORATEUR fois plus loin, d'un auditeur à l'autre. */
const VERS = 2.5, VERS_MAX = 0.7, ECOUTE = 0.6, ORATEUR = 1.5, AMPLE = 1.5;
/** Plus grand pas (part de boucle) de l'endroit des gestes de parole d'une image à l'autre qui soit une suite et non un saut (une image cuite : 1/48). */
const SAUT = 0.05;
/** Couche du personnage complet : Pose.attitudeE (pieds écartés, 0 ou 1), Pose.attitude (rang × 2 + côté) et Pose.attitudeW (poids voulu des bras) ;
 *  T340 : Pose.parole (endroit de la boucle de qui parle) et Pose.attitudeVers (lacet, dans le repère du corps, vers celui qu'on écoute). */
export const attitude: FabriqueCouche = k => {
  const { n, rest, Q } = k, w = new Float32Array(n), e = new Float32Array(n), quoi = new Float32Array(n), tab: Gabarit[] = [];
  // T340 : poids et endroit des gestes de parole, lacet de la tête vers l'orateur, ampleur de sa promenade
  const wp = new Float32Array(n), up = new Float32Array(n), vy = new Float32Array(n), am = new Float32Array(n).fill(1);
  return {
    etat: [w, e, quoi, wp, up, vy, am],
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
        // l'endroit de la boucle ne saute jamais sous un geste en cours : la simulation le déplace quand la personne est bousculée ou se
        // retourne (crowd.ph change de boucle) ; le geste garde alors son endroit, retombe, et ne reprend au nouvel endroit qu'à poids nul
        let suite = q.parole !== undefined;
        if (q.parole !== undefined) { const du = q.parole - up[i], e = Math.abs(du - Math.round(du)); if (c.fresh || wp[i] < 0.002 || e < SAUT) up[i] = q.parole; else suite = false; }
        const cp = suite && !pris ? 1 : 0;
        wp[i] = c.fresh ? cp : wp[i] + Math.max(-(coupe ? COUPE : SUIT) * c.dt, Math.min(SUIT * c.dt, cp - wp[i]));
        const cv = q.attitudeVers === undefined || pris ? 0 : Math.max(-VERS_MAX, Math.min(VERS_MAX, q.attitudeVers)), ca = q.parole !== undefined ? ORATEUR : q.attitudeVers !== undefined ? ECOUTE : 1;
        vy[i] = c.fresh ? cv : vy[i] + Math.max(-VERS * c.dt, Math.min(VERS * c.dt, cv - vy[i])); am[i] = c.fresh ? ca : am[i] + Math.max(-AMPLE * c.dt, Math.min(AMPLE * c.dt, ca - am[i]));
      } },
      { ordre: ORDRE.TENUE, run(c) {
        const { i, pf } = c; if (e[i] > 0) c.large = Math.max(c.large, ECART * c.ex * e[i]);
        const p = w[i];
        const z = tab[pf] ??= gabaritAttitude(rest[pf]); let propre = 0;
        // lacet que l'attitude donne à la tête (poserAttitude) : qui écoute le rend, sa tête va vers celui qui parle
        if (p >= 0.002) { const a = quoi[i] >> 1; poserAttitude(Q, z, a, quoi[i] & 1, p); propre = -((quoi[i] & 1) === 0 ? z.sr : -z.sr) * ATTITUDES[a].lacet * p; }
        if (wp[i] >= 0.002) poserParole(Q, z, up[i], wp[i]);
        const v = e[i] * (1 - c.calin); if (v < 0.002) return;
        const x = c.q.x * 0.731 + c.q.y * 0.377, ph = x - Math.floor(x); const ecoute = Math.max(0, Math.min(1, (1 - am[i]) / (1 - ECOUTE)));
        tournerTete(Q, (lacetLent(c.t, ph) * am[i] + vy[i]) * v - propre * ecoute * v, tangageLent(c.t, ph) * v);
      } },
    ],
  };
};
