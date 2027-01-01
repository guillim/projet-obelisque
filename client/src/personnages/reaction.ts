// Réactions visibles du corps (T1231) : sursaut, recul, paumes levées, corps figé, bras devant la tête, protestation, coup d'œil, salut
// de tête, épaule qui s'efface, bras croisés, geste de chasser, doigt vers la cause, empoignade. Le cerveau (shared/comportements/
// reactions.ts) écrit le genre et l'âge dans Pose.reac* ; cette couche fait seule la montée, le maintien et la retombée.
// Rien n'est un clip : chaque genre donne des consignes (buste, nuque, épaules, bassin, mains) à des ressorts sans rebond, qui partent
// tous de la pose du moment. Un genre qui en remplace un autre, ou qui est coupé, continue donc sans saut, debout comme en marchant.
// Un coup, une chute, une étreinte, une prise passent par-dessus : tout s'efface en RENDU s, avant le contact d'un poing à 0,2 s.
import * as THREE from 'three';
import { META } from '../humans-data';
import * as G from '@shared/comportements/reaction-genres';
import { AX, AZ, B, NB, sstep, tourner } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche, type Pose } from './couche';
import { chevilleVers, JAMBES } from './jambe-tenue';
import { FIN_COUP } from './batte';

/** Temps (s) où le poids s'efface quand un autre geste prend le corps, et où il revient. */
const RENDU = 0.15, REPRISE = 0.25;
/** La réaction de cette pose est en cours : elle a un genre, et son âge est dans sa durée. */
export const enReaction = (q: Pose): boolean => !!q.reac && (q.reacT ?? 0) >= 0 && (q.reacT ?? 0) < (q.reacD ?? 0);
/** Genres qui visent un point du monde (cap.ts tourne vite le corps vers eux) ; genres qui prennent tout le corps à l'arrêt (freinage.ts lui laisse la place). */
export const vise = (q: Pose): boolean => (q.reac === G.REAC_MONTRE || q.reac === G.REAC_EMPOIGNE || q.reac === G.REAC_EMPOIGNE_SUBIE) && enReaction(q);
export const prendCorps = (q: Pose): boolean => (q.reac === G.REAC_SURSAUT || q.reac === G.REAC_FIGE || q.reac === G.REAC_PROTEGE || q.reac === G.REAC_EMPOIGNE || q.reac === G.REAC_EMPOIGNE_SUBIE) && enReaction(q);

// Voies : angles en rad (tangage positif vers l'arrière, lacet positif à gauche, roulis positif à droite), longueurs en m.
// CALME : part du balancement du clip effacée ; BRAS : poids du bras gauche puis du droit ; DIR : pour chaque bras, quatre directions
// dans le repère du buste (bras, avant-bras, doigts, paume).
const TANGAGE = 0, ROULIS = 1, LACET = 2, NUQUE = 3, REGARD = 4, EPAULES = 5, BAS = 6, RECUL = 7, COTE = 8, CALME = 9, BRAS = 10, DIR = 12, NV = 36;
const OS = [[B.clavicle_l, B.upperarm_l, B.lowerarm_l, B.hand_l], [B.clavicle_r, B.upperarm_r, B.lowerarm_r, B.hand_r]] as const;
// Gestes de bras tabulés par modèle (directions, z vers l'extérieur du bras)
const DEVANT = 0, BARRE = 1, ECART = 2, PAUME = 3, SERRE = 4, TETE_A = 5, TETE_B = 6, OUVERT = 7, CROISE_A = 8, CROISE_B = 9, CHASSE_A = 10, CHASSE_B = 11, POINTE = 12, SAISIT = 13, PASSE = 14, ECARTE = 15, GARDE = 16;
/** Parts de la torsion de la main que prennent le bras et l'avant-bras ; au-delà de TORD (rad) elles s'effacent, nulles au demi-tour, où le signe change. */
const TORSION_BRAS = 0.25, TORSION = 0.62, TORD = 2.5;
const borne = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** T1319 : temps (s) où la main écarte, dans une brasse. */
const FRAYE_SORT = 0.46;

type V3 = readonly [number, number, number];
/** Par modèle : les quatre directions de chaque geste, l'avant de la poitrine mesuré sur son maillage pour que rien n'y entre. */
function gabarit(R: THREE.Vector3[], geo: { pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number> }) {
  const v = (a: number, b: number) => R[b].clone().sub(R[a]).normalize(), s = Math.sign(R[B.upperarm_r].z) || -1;
  const ys = R[B.upperarm_r].y, large = Math.abs(R[B.upperarm_r].z), tete = R[B.head], { pos, bi, bw } = geo, nv = pos.length / 3;
  let xc = 0.08;
  for (let j = 0; j < nv; j++) if (Math.abs(pos[j * 3 + 1] - ys + 0.14) < 0.12 && Math.abs(pos[j * 3 + 2]) < 0.12) xc = Math.max(xc, pos[j * 3]);
  // main au repos : direction des doigts et normale de la paume (axe le plus fin de ses sommets, tourné vers le corps), pour chaque main
  const main = [0, 1].map(m => {
    const h = OS[m][3], c = new THREE.Vector3(), p: THREE.Vector3[] = [];
    for (let j = 0; j < nv; j++) if (bi[j * 4] === h && bw[j * 4] > 0.6) { const u = new THREE.Vector3(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]).sub(R[h]); p.push(u); c.add(u); }
    const d = c.divideScalar(p.length).clone().normalize(), a = new THREE.Vector3().crossVectors(d, AX).normalize(), b2 = new THREE.Vector3().crossVectors(d, a), N = new THREE.Vector3(); let mieux = Infinity;
    for (let k = 0; k < 90; k++) {
      const t = k * Math.PI / 90, w = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b2, Math.sin(t)); let e = 0;
      for (const u of p) e += (u.dot(w) - c.dot(w)) ** 2;
      if (e < mieux) { mieux = e; N.copy(w); }
    }
    if (N.z * R[h].z > 0) N.negate();
    return { h: d, N };
  });
  const S = R[B.upperarm_r].clone(); S.z = large;
  const l1 = R[B.lowerarm_r].distanceTo(R[B.upperarm_r]), l2 = R[B.hand_r].distanceTo(R[B.lowerarm_r]);
  /** Poignet en `w`, coude du côté de `pole`, doigts `h`, paume `n` ; tout en (avant, haut, extérieur). */
  const vers = (w: V3, pole: V3, h: V3, n: V3): number[] => {
    const d = new THREE.Vector3(...w).sub(S), len = borne(d.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.985); d.normalize();
    const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), p = new THREE.Vector3(...pole); p.addScaledVector(d, -p.dot(d)).normalize();
    const E = d.clone().multiplyScalar(a).addScaledVector(p, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
    return mains(E.clone().normalize(), d.multiplyScalar(len).sub(E).normalize(), h, n);
  };
  const mains = (u: THREE.Vector3, f: THREE.Vector3, h: V3, n: V3): number[] => {
    const H = new THREE.Vector3(...h).normalize(), N = new THREE.Vector3(...n);
    return [...u.toArray(), ...f.toArray(), ...H.toArray(), ...N.addScaledVector(H, -N.dot(H)).normalize().toArray()];
  };
  const dir = (u: V3, f: V3, h: V3, n: V3) => mains(new THREE.Vector3(...u).normalize(), new THREE.Vector3(...f).normalize(), h, n);
  const xt = Math.max(tete.x + 0.25, xc + 0.09), t: number[][] = [];
  t[DEVANT] = vers([xc + 0.13, ys - 0.1, large + 0.03], [-0.4, -0.8, 0.5], [0.45, 0.88, -0.1], [0.85, -0.45, -0.1]);
  t[BARRE] = vers([xc + 0.17, ys - 0.11, 0.06], [-0.1, -0.7, 0.7], [0.25, 0.6, -0.75], [0.7, -0.75, -0.2]);
  t[ECART] = vers([-0.02, ys - 0.42, large + 0.2], [-0.8, 0, 0.5], [0.25, -0.9, 0.3], [0.1, -0.3, -0.9]);
  t[PAUME] = vers([xc + 0.2, ys - 0.13, large + 0.03], [-0.3, -0.9, 0.35], [0.42, 0.9, 0.05], [0.9, -0.42, -0.15]);
  t[SERRE] = vers([0.07, ys - (l1 + l2) * 0.93, large + 0.05], [-1, 0, 0.35], [0.15, -1, 0], [0, 0, -1]);
  t[TETE_A] = vers([xt + 0.05, tete.y + 0.03, -0.05], [0.3, -0.9, 0.3], [0, 0.8, -0.5], [0.8, -0.3, -0.5]);
  t[TETE_B] = vers([xt - 0.02, tete.y - 0.02, -0.03], [0.3, -0.9, 0.3], [0, 0.8, -0.5], [0.8, -0.3, -0.5]);
  t[OUVERT] = vers([0.38, ys - 0.22, large + 0.12], [-0.7, -0.6, 0.3], [0.95, 0.05, 0.25], [-0.1, 0.75, -0.6]);
  t[CROISE_A] = dir([0.47, -0.88, -0.04], [0.42, 0.1, -0.9], [0.15, 0.1, -1], [-1, 0, 0]);
  t[CROISE_B] = dir([0.47, -0.88, -0.04], [0.48, 0.26, -0.84], [0.1, 0.2, -1], [-1, 0, 0]);
  t[CHASSE_A] = vers([xc + 0.17, ys - 0.14, large * 0.5], [-0.2, -0.6, 0.8], [0.35, -0.35, -0.85], [-0.8, -0.5, 0]);
  t[CHASSE_B] = vers([0.4, ys - 0.12, large + 0.12], [-0.2, -0.7, 0.6], [0.9, 0.3, 0.3], [0.2, -1, 0]);
  t[POINTE] = dir([0.99, -0.12, 0.02], [0.99, 0.02, 0], [1, 0.02, 0], [0, -0.6, -0.8]);
  t[SAISIT] = vers([0.42, ys + 0.13, 0.17], [-0.1, -0.8, 0.6], [0.95, 0.12, -0.1], [0.1, -0.85, -0.5]);
  // T1319 : les mains passent entre les gens, les écartent paume vers le bas, puis reviennent devant ; coudes toujours décollés, pour se voir de dos
  t[PASSE] = vers([xc + 0.13, ys - 0.1, 0.15], [-0.5, 0.05, 1], [0.7, 0.3, -0.6], [0.3, -0.9, 0.3]);
  t[ECARTE] = vers([0.18, ys - 0.03, large + 0.42], [-0.5, -0.7, 0.4], [0.45, 0.35, 0.8], [0.7, -0.7, 0]);
  t[GARDE] = vers([xc + 0.18, ys - 0.17, large * 1.15], [-0.35, -0.4, 1], [0.7, 0.3, -0.6], [0.4, -0.9, 0.2]);
  const base = (m: number) => new THREE.Matrix4().makeBasis(main[m].h, main[m].N, new THREE.Vector3().crossVectors(main[m].h, main[m].N));
  return { s, t, u: [v(B.upperarm_l, B.lowerarm_l), v(B.upperarm_r, B.lowerarm_r)], f: [v(B.lowerarm_l, B.hand_l), v(B.lowerarm_r, B.hand_r)], h: [0, 1].map(m => new THREE.Quaternion().setFromRotationMatrix(base(m)).invert()) };
}

export const reaction: FabriqueCouche = k => {
  const { n, rest, Q, P } = k;
  // z : valeur et vitesse de chaque voie ; poids : part laissée par les autres gestes ; vif : quelque chose à montrer ou à rendre ;
  // sens : côté de la cause, choisi au début (1 gauche, -1 droite) ; joue, age : genre et âge de l'image précédente ; fige : côté de l'appui
  const z = new Float32Array(n * NV * 2), poids = new Float32Array(n), vif = new Uint8Array(n), sens = new Int8Array(n), joue = new Uint8Array(n), age = new Float32Array(n);
  const but = new Float32Array(NV), dur = new Float32Array(NV), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qu = new THREE.Quaternion(), qf = new THREE.Quaternion(), qh = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const vA = new THREE.Vector3(), vu = new THREE.Vector3(), vf = new THREE.Vector3(), vh = new THREE.Vector3(), vn = new THREE.Vector3(), vb = new THREE.Vector3(), cib = [new THREE.Vector3(), new THREE.Vector3()], AY = new THREE.Vector3(0, 1, 0);
  const gab = parProfil(rest, R => gabarit(R, k.geo(rest.indexOf(R))));
  // place et poids de la personne en cours, lus par Z : une fonction créée dans run serait un objet par image
  let zo = 0, zv = 0; const Z = (j: number) => z[zo + j * 2] * zv;
  const tourne = (axe: THREE.Vector3, a: number, b: number) => { if (a !== 0) { q1.setFromAxisAngle(axe, a); tourner(Q, b, q1); } };
  /** Consigne du bras m (0 gauche, 1 droit) : le geste g, tourné de `a` vers l'extérieur du bras, au poids w. */
  const bras = (t: number[][], s: number, m: number, g: number, w: number, a = 0) => {
    const o = DIR + m * 12, d = t[g], c = Math.cos(a), e = Math.sin(a), sm = m ? s : -s;
    for (let j = 0; j < 12; j += 3) { but[o + j] = d[j] * c - d[j + 2] * e; but[o + j + 1] = d[j + 1]; but[o + j + 2] = sm * (d[j] * e + d[j + 2] * c); }
    but[BRAS + m] = w;
  };
  const tousDeux = (t: number[][], s: number, g: number, w: number) => { bras(t, s, 0, g, w); bras(t, s, 1, g, w); };
  return {
    etat: [z, poids, vif, sens, joue, age],
    etapes: [{ ordre: ORDRE.REACTION, run(c) {
      const { i, q, R, dt } = c, reac = enReaction(q) ? q.reac! : G.REAC_RIEN, o = i * NV * 2;
      if (c.fresh) { z.fill(0, o, o + NV * 2); poids[i] = 1; vif[i] = joue[i] = 0; }
      // rien en cours ni à rendre : presque tout le monde, presque toujours
      if (reac === G.REAC_RIEN && vif[i] === 0) { joue[i] = 0; return; }
      // T1228 : assis pour de bon, la tête, le buste et les bras réagissent ; pendant qu'on s'assoit ou se lève, rien
      const assis = q.assise === 1;
      const pris = c.duo || q.grimpe !== undefined || (q.batteT ?? FIN_COUP) < FIN_COUP || q.act !== undefined || c.tilt > 0 || c.tombe > 0 || (q.hang ?? 0) > 0 || q.selfie === 2 || !!q.hug || !!q.lull || (q.elan ?? 0) > 0
        || !!q.trott || !!q.glisse || (!!q.assise && !assis) || !!q.huddle || q.wagon !== undefined || (q.loop ?? -1) >= 0 || (reac === G.REAC_FRAYE && q.emo !== undefined);
      if (pris) poids[i] = Math.max(0, poids[i] - dt / RENDU);
      else poids[i] = vif[i] ? Math.min(1, poids[i] + dt / REPRISE) : 1;
      if (pris && poids[i] === 0) { z.fill(0, o, o + NV * 2); vif[i] = joue[i] = 0; return; }
      vif[i] = 1;
      const T = q.reacT ?? 0, D = q.reacD ?? 0, W = borne(q.reacW ?? 1, 0, 1), { t, s, u, f, h } = gab(c.pf);
      let a = 0;
      if (reac !== G.REAC_RIEN) {
        // angle vers la cause, positif à gauche ; le côté se choisit une fois : une cause juste derrière ne fait pas basculer le corps
        a = (q.reacVers ?? c.rh) - c.rh; a = Math.atan2(Math.sin(a), Math.cos(a));
        if (joue[i] !== reac || T < age[i]) sens[i] = a >= 0 ? 1 : -1;
        if (a * sens[i] < -2.2) a += sens[i] * 2 * Math.PI;
      }
      joue[i] = reac; age[i] = T;
      // lb : lacet du buste dans le clip ; les bras, donnés dans le repère du buste, visent la cause malgré lui
      vb.copy(AX).applyQuaternion(Q[B.spine_03]); const lb = Math.atan2(-vb.z, vb.x);
      // la main droite qui tient quelque chose le garde : l'autre fait le geste
      const tient = !!(q.hold || q.tel || q.selfie || q.sert || q.batte), g = sens[i], m = tient || g > 0 ? 0 : 1, dehors = borne(m ? lb - a : a - lb, -0.3, 1.9);
      but.fill(0); dur.fill(14);
      // reste avant la fin : la retombée part assez tôt pour que le corps soit rendu à la fin de la durée
      const reste = D - T, tenu = reste > Math.min(0.34, D * 0.4);
      if (!tenu) dur.fill(17);
      else switch (reac) {
        case G.REAC_SURSAUT:
          // la tête, puis les épaules, les bras, les genoux : à mi-course vers 80, 110, 160 et 250 ms
          dur.fill(44);
          if (T > 0.04) { but[NUQUE] = -0.3; but[REGARD] = borne(a, -0.5, 0.5); }
          if (T > 0.07) { but[EPAULES] = 0.42; but[TANGAGE] = -0.16; }
          if (T > 0.1) tousDeux(t, s, DEVANT, 0.9);
          if (T > 0.19) { but[BAS] = 0.07; but[RECUL] = -0.02; }
          dur[BAS] = dur[RECUL] = 30; dur.fill(31, BRAS);
          break;
        case G.REAC_RECUL:
          dur.fill(20); but[TANGAGE] = 0.33 * Math.cos(a); but[ROULIS] = 0.3 * Math.sin(a); but[NUQUE] = -0.2; but[REGARD] = borne(a, -0.9, 0.9); but[EPAULES] = 0.14;
          but[RECUL] = -0.1 * Math.cos(a); but[COTE] = 0.08 * Math.sin(a); but[BAS] = 0.03;
          bras(t, s, m, BARRE, 1, borne(dehors, 0, 0.7)); bras(t, s, 1 - m, ECART, 0.75);
          break;
        case G.REAC_PAUMES:
          but[TANGAGE] = 0.17; but[NUQUE] = -0.1; but[EPAULES] = 0.1; but[LACET] = borne(a * 0.4, -0.4, 0.4); but[REGARD] = borne(a - but[LACET], -0.8, 0.8); but[RECUL] = -0.03; tousDeux(t, s, PAUME, 1);
          break;
        case G.REAC_FIGE:
          dur.fill(24); but[CALME] = 0.85; but[EPAULES] = 0.3; but[NUQUE] = -0.06; but[REGARD] = borne(a, -0.6, 0.6); tousDeux(t, s, SERRE, 0.95);
          break;
        case G.REAC_PROTEGE:
          dur.fill(19); but[TANGAGE] = -0.34; but[NUQUE] = -0.3; but[EPAULES] = 0.25; but[BAS] = 0.12; but[RECUL] = -0.06; bras(t, s, 0, TETE_A, 1); bras(t, s, 1, TETE_B, 1);
          break;
        case G.REAC_PROTESTE:
          but[TANGAGE] = -0.15; but[NUQUE] = 0.12; but[LACET] = borne(a * 0.35, -0.4, 0.4); but[REGARD] = borne(a - but[LACET], -0.9, 0.9); but[EPAULES] = 0.1;
          bras(t, s, m, OUVERT, 1, borne(dehors - Math.abs(but[LACET]), -0.25, 1.2));
          // la main ponctue ce qu'il dit : trois battements en une seconde
          but[DIR + m * 12 + 4] += 0.2 * Math.sin(T * 6 * Math.PI);
          break;
        case G.REAC_COUP_OEIL:
          dur.fill(20); but[REGARD] = borne(a, -1.15, 1.15);
          if (T > 0.09) but[LACET] = borne(a * 0.3, -0.45, 0.45);
          break;
        case G.REAC_SALUT_TETE:
          dur.fill(20); but[REGARD] = borne(a, -0.5, 0.5); if (T < 0.24) { but[NUQUE] = -0.42; but[TANGAGE] = -0.04; }
          break;
        case G.REAC_EPAULE:
          // l'épaule du côté de la cause s'efface, la tête reste dans l'axe de la marche
          but[LACET] = g * 0.58; but[REGARD] = -g * 0.42; but[ROULIS] = g * 0.05;
          break;
        case G.REAC_HEURT:
          // l'épaule heurtée part en arrière, le buste plonge un peu, l'autre bras s'ouvre pour l'équilibre
          dur.fill(24); but[LACET] = g * 0.7; but[REGARD] = -g * 0.4; but[ROULIS] = g * 0.26; but[TANGAGE] = T < 0.1 ? 0.06 : -0.24; but[EPAULES] = 0.12; but[BAS] = 0.03;
          bras(t, s, m, DEVANT, 0.7); bras(t, s, 1 - m, ECART, 1);
          break;
        case G.REAC_TREBUCHE:
          // arrêté net par l'épaule, puis le buste passe devant les pieds et se balance, bras écartés, le temps de rattraper ses appuis
          dur.fill(20); but[LACET] = T < 0.14 ? g * 0.6 : g * 0.3 * Math.cos(T * 7); but[REGARD] = -but[LACET] * 0.6; but[TANGAGE] = T < 0.1 ? 0.1 : -0.5; but[ROULIS] = g * 0.36 * Math.cos(T * 7);
          but[EPAULES] = 0.16; but[BAS] = 0.07; but[NUQUE] = 0.06; bras(t, s, m, T < 0.14 ? DEVANT : ECART, 1); bras(t, s, 1 - m, ECART, 1);
          break;
        case G.REAC_FRAYE: {
          // une brasse lente : la main passe devant, l'épaule avec elle, puis écarte vers le contact réel ; l'autre garde le buste. Seul à peine
          // frôlé (force faible), le bras du bon côté joue presque seul. La force règle ici l'ampleur, jamais le rythme.
          const d = m ? -1 : 1, seul = sstep(0.5, 0.75, W), sort = T > 0.2 && T < 0.2 + FRAYE_SORT;
          dur.fill(12); dur.fill(18, BRAS, DIR); but[LACET] = d * (T < 0.2 ? -0.3 : sort ? -0.12 : 0) * (0.5 + 0.5 * W); but[REGARD] = -but[LACET] * 0.8; but[TANGAGE] = -0.1 * W; but[ROULIS] = sort ? d * -0.05 * W : 0; but[EPAULES] = 0.07;
          bras(t, s, m, T < 0.2 ? PASSE : sort ? ECARTE : GARDE, 0.7 + 0.3 * seul, sort && g === d ? borne(Math.abs(a) - 0.9, -0.3, 0.35) : 0); bras(t, s, 1 - m, GARDE, seul);
          break;
        }
        case G.REAC_BRAS_CROISES:
          dur.fill(12); but[TANGAGE] = 0.05; but[NUQUE] = 0.04; but[COTE] = g * 0.055; but[ROULIS] = -g * 0.04; but[BAS] = 0.012; but[REGARD] = borne(a, -0.6, 0.6); bras(t, s, m, CROISE_A, 1); bras(t, s, 1 - m, CROISE_B, 1);
          break;
        case G.REAC_CHASSE:
          // deux revers de main : ramenée, lancée, ramenée, lancée
          dur.fill(22); but[TANGAGE] = 0.05; but[LACET] = borne(a * 0.3, -0.3, 0.3); but[REGARD] = borne(a - but[LACET], -0.8, 0.8);
          bras(t, s, m, T < 0.16 || T > 0.32 && T < 0.44 ? CHASSE_A : CHASSE_B, 1, borne(dehors - Math.abs(but[LACET]), 0, 1));
          break;
        case G.REAC_MONTRE:
          but[LACET] = borne(a * 0.35, -0.55, 0.55); but[REGARD] = borne(a - but[LACET], -1, 1); but[TANGAGE] = -0.04; bras(t, s, m, POINTE, 1, borne((m ? -1 : 1) * (a - lb - but[LACET]), -0.5, 1.9));
          break;
        case G.REAC_EMPOIGNE:
          // les mains arrivent sur l'autre (empoignade.ts), les deux se balancent, puis tout le buste repousse
          dur.fill(20); but[TANGAGE] = reste < G.EMPOIGNE_POUSSEE ? -0.44 : -0.34 - 0.6 * c.serre + 0.05 * Math.sin(T * 8); but[ROULIS] = 0.05 * Math.sin(T * 6); but[NUQUE] = 0.14 + 0.9 * Math.max(0, c.serre); but[EPAULES] = 0.16; but[BAS] = 0.12;
          but[RECUL] = reste < G.EMPOIGNE_POUSSEE ? 0.11 : 0.07 + 0.9 * c.serre; but[CALME] = 0.7; tousDeux(t, s, SAISIT, 1);
          break;
        case G.REAC_EMPOIGNE_SUBIE:
          // secoué : le buste part en arrière, puis résiste, tête rentrée ; une main monte vers le bras qui tient
          dur.fill(20); but[TANGAGE] = T < 0.16 ? 0.12 : -0.28 - 0.8 * c.serre + 0.06 * Math.sin(T * 8 + 2); but[ROULIS] = 0.07 * Math.sin(T * 6 + 2.6); but[LACET] = 0.06 * Math.sin(T * 7); but[NUQUE] = 0.08; but[EPAULES] = 0.24;
          but[BAS] = 0.1; but[RECUL] = T < 0.16 ? -0.03 : 0.06 + 0.4 * c.serre; but[CALME] = 0.6; bras(t, s, m, DEVANT, 1); bras(t, s, 1 - m, ECART, 0.5);
          break;
      }
      const force = reac === G.REAC_FRAYE ? 1 : W;
      if (tient) but[BRAS + 1] = 0;
      // le bassin et les jambes d'un assis ne bougent pas ; son buste ne penche qu'à moitié
      if (assis) { but[BAS] = but[RECUL] = but[COTE] = but[CALME] = 0; but[TANGAGE] *= 0.5; but[ROULIS] *= 0.5; }
      for (let j = 0; j < DIR; j++) but[j] *= force;
      let fort = 0;
      for (let j = 0; j < NV; j++) {
        const y = o + j * 2;
        if (j >= DIR) {
          // directions : prises d'un coup tant que le bras n'est pas parti, gardées quand il redescend
          const p = BRAS + (j < DIR + 12 ? 0 : 1);
          if (but[p] === 0) { z[y + 1] = 0; continue; }
          if (Math.abs(z[o + p * 2]) < 0.02) { z[y] = but[j]; z[y + 1] = 0; continue; }
        }
        const w = dur[j], e = Math.exp(-w * dt), d = z[y] - but[j], tt = (z[y + 1] + w * d) * dt;
        z[y] = but[j] + (d + tt) * e; z[y + 1] = (z[y + 1] - w * tt) * e;
        if (j < DIR) fort = Math.max(fort, Math.abs(z[y]), Math.abs(z[y + 1]) * 0.05);
      }
      if (reac === G.REAC_RIEN && fort < 5e-4) { z.fill(0, o, o + NV * 2); vif[i] = 0; return; }
      const v = sstep(0, 1, poids[i]) * (1 - c.calin) * (1 - Math.max(c.gs, c.dw)); if (v <= 0) return;
      zo = o; zv = v;
      // les genoux et le bassin : entiers à l'arrêt, 40 % en marche, rien en courant (la foulée commande)
      const sol = assis ? 0 : (1 - 0.6 * sstep(0, 1.4, c.sp)) * (1 - sstep(1.6, 3, c.sp)), bas = Z(BAS) * sol, rec = Z(RECUL) * sol, cote = Z(COTE) * sol, tan = Z(TANGAGE), rou = Z(ROULIS), lac = Z(LACET), nuq = Z(NUQUE), reg = Z(REGARD), epa = Z(EPAULES), cal = Z(CALME) * sol;
      for (let l = 0; l < 2; l++) cib[l].copy(P[JAMBES[l][2]]);
      if (cal > 0) for (let l = 0; l < 6; l++) Q[l].slerp(vraiRepos, cal);
      P[B.pelvis].x += rec; P[B.pelvis].y -= bas; P[B.pelvis].z += cote;
      // buste : un quart au bassin à l'arrêt, le reste arrondi le long de la colonne
      const bz = 0.25 * sol; tourne(AZ, tan * bz, B.pelvis); tourne(AZ, tan * (0.4 - bz * 0.4), B.spine_01); tourne(AZ, tan * (0.6 - bz * 0.6), B.spine_03);
      tourne(AX, rou * 0.5, B.spine_01); tourne(AX, rou * 0.5, B.spine_03);
      tourne(AY, lac * 0.3, B.spine_01); tourne(AY, lac * 0.35, B.spine_02); tourne(AY, lac * 0.35, B.spine_03);
      tourne(AY, reg * 0.4, B.neck_01); tourne(AY, reg * 0.6, B.head);
      // la tête : hoche dans son propre plan, et compense les deux tiers du buste pour garder le regard à l'horizon
      const hoche = nuq - tan * 0.65; vb.copy(AZ).applyAxisAngle(AY, lac + reg); tourne(vb, hoche * 0.5, B.neck_01); tourne(vb, hoche * 0.5, B.head); tourne(AX, -rou * 0.6, B.head);
      for (let l = 0; l < 2; l++) {
        const cl = OS[l][0], up = OS[l][1], fo = OS[l][2], ha = OS[l][3], w = borne(Z(BRAS + l), 0, 1);
        tourne(AX, -(l ? s : -s) * epa, cl);
        if (w <= 0) continue;
        const y = o + (DIR + l * 12) * 2, T3 = Q[B.spine_03];
        lire(vu, y); lire(vf, y + 6); lire(vh, y + 12); lire(vn, y + 18); vn.addScaledVector(vh, -vn.dot(vh)).normalize();
        // l'avant-bras part du bras et se plie au coude, comme le vrai : sa torsion se mesure depuis là
        qu.setFromUnitVectors(u[l], vu); qf.setFromUnitVectors(vb.copy(f[l]).applyQuaternion(qu), vf).multiply(qu); qh.setFromRotationMatrix(m4.makeBasis(vh, vn, vb.crossVectors(vh, vn))).multiply(h[l]);
        // torsion de la main autour de l'avant-bras : le bras et l'avant-bras en prennent leur part, le poignet garde le reste
        q1.copy(qf).invert().premultiply(qh); let ang = 2 * Math.atan2(q1.x * vf.x + q1.y * vf.y + q1.z * vf.z, q1.w); if (ang > Math.PI) ang -= 2 * Math.PI; else if (ang < -Math.PI) ang += 2 * Math.PI;
        ang *= 1 - sstep(TORD, Math.PI, Math.abs(ang));
        qf.premultiply(q1.setFromAxisAngle(vf, ang * TORSION)); qu.premultiply(q1.setFromAxisAngle(vu, ang * TORSION_BRAS));
        // chaque os se mêle dans le repère de celui qui le porte : mêlé dans celui du monde, un avant-bras ramené devant le buste passe le demi-tour
        // et le mélange change de côté d'un coup (T1319, main à 30 m/s)
        q1.copy(Q[fo]).invert().multiply(Q[ha]).slerp(q2.copy(qf).invert().multiply(qh), w); qh.copy(q1);
        q1.copy(Q[up]).invert().multiply(Q[fo]).slerp(q2.copy(qu).invert().multiply(qf), w); qf.copy(q1);
        Q[up].slerp(qu.premultiply(T3), w); Q[fo].copy(Q[up]).multiply(qf); Q[ha].copy(Q[fo]).multiply(qh);
      }
      for (let j = 1; j < NB; j++) { const pa = META.parent[j]; P[j].copy(vA.copy(R[j]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      if (!assis) for (let l = 0; l < 2; l++) chevilleVers(R, P, Q, JAMBES[l], cib[l]);
    } }],
  };
  function lire(x: THREE.Vector3, y: number) { x.set(z[y], z[y + 2], z[y + 4]).normalize(); }
};
const vraiRepos = new THREE.Quaternion();
