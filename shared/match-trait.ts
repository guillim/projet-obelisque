// T1396 : du trait du doigt au coup de pied. Le trait arrive ramené au ballon, en mètres ; ici on devine ce que le joueur a voulu, puis on arme
// le coup, qui part à l'instant du geste où le pied touche le ballon.
import { atan2, cos, hypot, sin } from './maths';
import { COUP, borne, cloche, ecartCap, evenement, faire, lancer, ligneLibre, prevoir, vitesseAuSol, adversaire, sens } from './match-balle';
import { BALLE_R, EV, GESTE, ORDRE, PHASE, PSG, TERRAIN, TRAIT_MAX, campDe } from './match-types';
import type { Etat } from './match-balle';
import type { Ecran, Trait } from './match-types';

const L = TERRAIN.demiL, BAS = BALLE_R, DEG = Math.PI / 180;
/** Réglages de la lecture (T1490). Les angles sont ceux de l'ÉCRAN : vu de la caméra basse, la profondeur est écrasée plus de trois fois.
 *  `court` : trait trop court (m sans écran, hauteurs d'écran avec) ; `sigma` : écart d'angle qui vaut un point de note ; `cone` : au-delà, personne
 *  n'est visé ; `longueur` : poids d'un trait trop court ou trop long ; `profond` : rapport de longueur d'où la passe part devant le coéquipier ;
 *  `butCone` : écart à la cage, vue en entier, qui reste un tir, près puis de loin (au-delà de `loin` m) ; `coin` : le point visé dans la cage (y) ;
 *  `cote` : écart au centre d'où le côté est voulu. */
export const TRAIT = { court: 1.2, courtEcran: 0.03, sigma: 12 * DEG, cone: 40 * DEG, longueur: 2, lointain: 1, devant: 1.2, profond: 1.4, tirMax: 35, loin: 25,
  butCone: [20 * DEG, 13 * DEG], prime: 0.5, marque: 0.6, ligne: 0.8, coin: 2.7, cote: 3.5 * DEG, courbe: 0.35, droit: 0.06, garde: 0.5, effet: 70, taille: 1.8 } as const;
/** Part du geste où le ballon part. */
export const CONTACT = 0.36, CONTACT_TOUCHE = 0.5;
/** Résultat de la dernière lecture, réutilisé à chaque trait. */
export const LU = { ordre: 0, vers: -1, x: 0, y: 0, effet: 0, force: 0, haute: false };

const DROIT = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
/** Un point de la pelouse tel qu'il est vu (`h`, voir Ecran) depuis le ballon vu en (ox, oy), et la taille à l'écran d'un mètre à cet endroit. */
const VU = { ox: 0, oy: 0, x: 0, y: 0, m: 0 };
function voir(h: Float64Array, x: number, y: number): void {
  const w = h[6] * x + h[7] * y + h[8];
  VU.x = (h[0] * x + h[1] * y + h[2]) / w - VU.ox; VU.y = (h[3] * x + h[4] * y + h[5]) / w - VU.oy; VU.m = h[0] / w;
}
/** Écart du cap `c` à une silhouette dressée en VU, haute de `t` (0 : un point au sol) ; `MIL` : distance de son milieu et écart à ce milieu. */
const MIL = { d: 0, a: 0 };
function silhouette(c: number, t: number): number {
  const pied = atan2(VU.y, VU.x), tete = atan2(VU.y + t, VU.x), my = VU.y + t / 2;
  MIL.d = hypot(VU.x, my); MIL.a = Math.abs(ecartCap(c, atan2(my, VU.x)));
  return Math.max(0, MIL.a - Math.abs(ecartCap(tete, pied)) / 2);
}
/** Trait trop long ou trop court pour une cible vue à `d` : 0 juste à sa longueur. */
const ecartLong = (trait: number, d: number) => Math.min(1.5, Math.abs(Math.log(trait / Math.max(d, 1e-3))));
/** Bornes angulaires de la cage vue depuis le ballon, autour de son centre : écart du cap `c` à elle. */
function horsCage(h: Float64Array, c: number, haut: number): number {
  voir(h, L, 0); const milieu = atan2(VU.y + haut * VU.m * 1.22, VU.x); let bas = 0, fin = 0;
  for (let k = 0; k < 4; k++) {
    voir(h, L, k & 1 ? TERRAIN.butDemi : -TERRAIN.butDemi);
    const a = ecartCap(atan2(VU.y + (k & 2 ? haut * VU.m * TERRAIN.butH : 0), VU.x), milieu); if (a < bas) bas = a; if (a > fin) fin = a;
  }
  const d = ecartCap(c, milieu);
  return d < bas ? bas - d : d > fin ? d - fin : 0;
}
/** Le coin du tir : le côté visé quand le trait le dit, sinon loin du gardien. */
function coin(m: Etat, h: Float64Array, c: number, bx: number, by: number, haut: number): number {
  voir(h, L, 0); const milieu = atan2(VU.y + haut * VU.m, VU.x), d = ecartCap(c, milieu);
  if (Math.abs(d) > TRAIT.cote) { voir(h, L, TRAIT.coin); const gauche = ecartCap(atan2(VU.y + haut * VU.m, VU.x), milieu); return d * gauche > 0 ? TRAIT.coin : -TRAIT.coin; }
  const g = 11, axe = by - by * borne((m.x[g] - bx) / Math.max(1, L - bx), 0, 1);
  return m.y[g] > axe ? -TRAIT.coin : TRAIT.coin;
}

/** Devine le coup voulu par le joueur `i` du PSG, ballon en (bx, by). Le résultat est dans LU. Ne touche pas au match, ni à son tirage. */
export function lireTrait(m: Etat, i: number, bx: number, by: number, p: Float32Array, n: number, force: number, ecran?: Ecran): number {
  LU.ordre = ORDRE.rien; LU.vers = -1; LU.effet = 0; LU.force = borne(force, 0, 1); LU.haute = false;
  if (n < 2) return LU.ordre;
  // le dessin et les cibles, tels que vus ; sans écran, sur la pelouse
  const q = ecran ? ecran.p : p, h = ecran ? ecran.h : DROIT, haut = ecran ? 1 : 0, qx = q[2 * n - 2], qy = q[2 * n - 1], trace = hypot(qx, qy);
  if (!(trace >= (ecran ? TRAIT.courtEcran : TRAIT.court))) return LU.ordre;
  const c = atan2(qy, qx);
  let fleche = 0;
  for (let k = 1; k < n - 1; k++) { const f = (qx * q[2 * k + 1] - qy * q[2 * k]) / trace; if (Math.abs(f) > Math.abs(fleche)) fleche = f; }
  // un trait bombé à gauche revient vers la droite : le ballon tourne dans le sens des aiguilles
  const courbe = borne(fleche / trace, -TRAIT.courbe, TRAIT.courbe);
  LU.effet = Math.abs(courbe) < TRAIT.droit ? 0 : -courbe / TRAIT.courbe * TRAIT.effet;
  VU.ox = VU.oy = 0; voir(h, bx, by); VU.ox = VU.x; VU.oy = VU.y;
  let mieux = 99, vers = -1, dv = 0, lv = 1;
  for (let j = 0; j < 11; j++) {
    if (j === i) continue;
    const x = m.x[j], y = m.y[j], d = hypot(x - bx, y - by);
    if (d < 2.5 || d > 60) continue;
    voir(h, x, y);
    // hors de l'image, on ne le vise guère
    const dehors = haut && (Math.abs(VU.x + VU.ox) > 1.05 || Math.abs(VU.y + VU.oy) > 0.5) ? 0.6 : 0;
    const a = silhouette(c, haut * VU.m * TRAIT.taille);
    if (a > TRAIT.cone) continue;
    let note = (a + 0.25 * MIL.a) / TRAIT.sigma + TRAIT.longueur * ecartLong(trace, MIL.d) + dehors + (j === 0 ? 0.6 : 0) + TRAIT.lointain * Math.max(0, d - 20) / 20 - TRAIT.devant * borne((x - bx) / 20, -0.5, 1);
    // la ligne libre ne fait que départager deux voisins : un trait net vers un joueur marqué va à lui
    if (note < mieux + 0.35 && ligneLibre(m, 1 - campDe(i), bx, by, x, y) < 0.5) note += 0.3;
    { let g = 9; for (let k = 11; k < 22; k++) g = Math.min(g, hypot(m.x[k] - x, m.y[k] - y)); note += TRAIT.marque * Math.max(0, 5 - g) / 5; note += TRAIT.ligne * Math.max(0, 2.5 - ligneLibre(m, 1 - campDe(i), bx, by, x, y)) / 2.5; }
    if (note < mieux) { mieux = note; vers = j; dv = d; lv = MIL.d; }
  }
  const but = hypot(L - bx, by), remise = m.phase !== PHASE.jeu;
  if (!remise && but < TRAIT.tirMax && bx < L - 0.5) {
    const hors = horsCage(h, c, haut);
    if (hors <= TRAIT.butCone[but < TRAIT.loin ? 0 : 1]) {
      voir(h, L, 0);
      // de près, l'envie de tirer l'emporte sur un coéquipier qui n'est pas nettement mieux visé
      const note = hors / TRAIT.sigma + 0.25 * ecartLong(trace, hypot(VU.x, VU.y)) + 0.25 - TRAIT.prime * (but < 16 ? 1 : but < 22 ? 0.7 : but < 28 ? 0.35 : 0);
      if (note <= mieux) { LU.ordre = ORDRE.tir; LU.x = L; LU.y = coin(m, h, c, bx, by, haut); return LU.ordre; }
    }
  }
  LU.vers = vers;
  if (vers < 0) {
    const ex = p[2 * n - 2], ey = p[2 * n - 1], corde = Math.max(1e-3, hypot(ex, ey)), d = borne(corde, 12, 45);
    LU.ordre = ORDRE.degagement; LU.x = borne(bx + ex / corde * d, 1 - L, L - 1); LU.y = borne(by + ey / corde * d, 1 - TERRAIN.demil, TERRAIN.demil - 1); LU.haute = d > 20;
  } else {
    LU.ordre = ORDRE.passe; LU.x = m.x[vers]; LU.y = m.y[vers];
    // trait bien plus long que le coéquipier : passe en profondeur, devant lui
    const plus = borne((trace / Math.max(lv, 1e-3) - TRAIT.profond) * 18, 0, 10); LU.x += (m.x[vers] - bx) / dv * plus; LU.y += (m.y[vers] - by) / dv * plus;
    LU.haute = dv > 30 || (dv > 14 && ligneLibre(m, 1 - campDe(i), bx, by, LU.x, LU.y) < 0.1) || (dv > 20 && LU.force > 0.85);
  }
  return LU.ordre;
}
/** Hauteur visée d'un tir de force `f` parti à `d` mètres de son point. */
export const hauteurTir = (d: number, f: number) => 0.35 + 1.5 * f * f + 0.012 * d;

/** Arme une passe de `i` vers `vers` (ou un dégagement, vers = -1) ; (x, y) : où est le receveur, ou l'espace visé. `a` : erreur, en radians. */
export function armerPasse(m: Etat, i: number, vers: number, x: number, y: number, haute: boolean, force: number, effet: number, a: number): void {
  const b = m.balle; let px = x, py = y, v = 0;
  // passe appuyée là où le receveur sera
  for (let k = 0; k < 3; k++) {
    const d = Math.max(2, hypot(px - b.x, py - b.y)), t = haute ? 0.75 + d / 24 : 0;
    v = haute ? d / t * 1.1 : Math.min(27, vitesseAuSol(d, 6.5 + 4 * force));
    const duree = CONTACT * 0.45 + (haute ? t : 1.15 * d / v);
    if (vers >= 0) { px = x + borne(0.85 * m.vx[vers] * duree, -9, 9); py = y + borne(0.85 * m.vy[vers] * duree, -9, 9); }
  }
  px = borne(px, 1.2 - L, L - 1.2); py = borne(py, 1.2 - TERRAIN.demil, TERRAIN.demil - 1.2);
  const touche = m.phase === PHASE.touche, longue = haute && hypot(px - b.x, py - b.y) > 24;
  m.coup = touche ? COUP.touche : haute ? COUP.haute : COUP.passe; m.coupJ = i; m.coupX = px; m.coupY = py; m.coupV = v; m.coupEffet = effet; m.coupVers = vers; m.coupA = a;
  m.coupZ = haute ? (m.phase === PHASE.corner ? 1.95 : 0.9) : 0;
  if (touche) { const d = hypot(px - b.x, py - b.y), k = Math.min(1, 24 / Math.max(1, d)); m.coupX = b.x + (px - b.x) * k; m.coupY = b.y + (py - b.y) * k; m.coupZ = 0.7; m.coupV = 9 + 0.35 * d * k; }
  // gardien ballon en main : toujours à la volée (geste seul : la trajectoire et la durée restent celles de la passe ou du dégagement)
  faire(m, i, touche ? GESTE.touche : longue || m.mains ? GESTE.degage : GESTE.passe, touche ? 0.7 : longue ? 0.6 : 0.45);
}
/** Arme un tir de `i` vers (y, z) sur la ligne de but adverse. */
export function armerTir(m: Etat, i: number, y: number, z: number, v: number, effet: number, a: number): void {
  m.coup = COUP.tir; m.coupJ = i; m.coupX = sens(campDe(i)) * L; m.coupY = y; m.coupZ = z; m.coupV = v; m.coupEffet = effet; m.coupVers = -1; m.coupA = a;
  faire(m, i, GESTE.frappe, 0.55);
}
/** Joue la dernière lecture avec le joueur `i`, qui a le ballon. */
export function jouerLu(m: Etat, i: number): void {
  const b = m.balle, gene = adversaire(m, i) < 1.6 ? 1.5 : 1;
  if (LU.ordre === ORDRE.tir) {
    const z = hauteurTir(hypot(L - b.x, b.y - LU.y), LU.force);
    armerTir(m, i, LU.y, z, 18 + 11 * LU.force, LU.effet, (0.032 + 0.029 * LU.force) * gene);
  } else armerPasse(m, i, LU.vers, LU.x, LU.y, LU.haute, LU.force, LU.effet, 0.022 * gene);
}

/** Le ballon quitte le joueur : à appeler quand le geste arrive au contact. */
export function frapper(m: Etat): void {
  const b = m.balle, i = m.coupJ, c = campDe(i), tir = m.coup === COUP.tir || m.coup === COUP.tete, err = cloche(m) * m.coupA;
  let x = m.coupX, y = m.coupY, z = m.coupZ;
  const dx = x - b.x, dy = y - b.y, d = hypot(dx, dy);
  if (tir) { y += err * d; z = Math.max(BAS, z + cloche(m) * m.coupA * d * 0.75); }
  else { const k = cos(err), s = sin(err), l = 1 + 1.5 * cloche(m) * m.coupA; x = b.x + (dx * k - dy * s) * l; y = b.y + (dx * s + dy * k) * l; }
  const haut = b.z > 0.5 || m.coup !== COUP.passe;
  lancer(b, x, y, haut ? z : BAS, m.coupV, m.coupEffet, !haut);
  b.porteur = -1; m.mains = 0; m.interdit[i] = 0.5; m.dernier = i; m.rate.fill(0); m.cadre = 0;
  m.recoit = m.coupVers; m.passeur = -1; m.tireur = -1;
  if (tir) { m.tireur = i; m.tirs[c as 0 | 1]++; evenement(m, EV.frappe, i, b.x, b.y); }
  else { if (m.coupVers >= 0) { m.passes[c as 0 | 1]++; m.passeur = i; } evenement(m, EV.passe, i, b.x, b.y); }
  m.vise = c === PSG ? m.coupVers : -1;
  m.coup = COUP.aucun; m.vol = 0; prevoir(m);
}


/** Garde un trait donné trop tôt : il sera relu d'où le ballon sera reçu. */
export function garder(m: Etat, t: Trait): void {
  const n = Math.min(t.n, TRAIT_MAX); for (let k = 0; k < 2 * n; k++) m.ordreP[k] = t.p[k];
  m.ordreN = n; m.ordreForce = t.force; m.ordreT = TRAIT.garde;
  const e = t.ecran; m.ordreVu = e ? 1 : 0;
  if (e) { for (let k = 0; k < 2 * n; k++) m.ordreE.p[k] = e.p[k]; m.ordreE.h.set(e.h); }
}
/** Relit le trait gardé, d'où le ballon est reçu. */
export const relire = (m: Etat, i: number) => lireTrait(m, i, m.balle.x, m.balle.y, m.ordreP, m.ordreN, m.ordreForce, m.ordreVu ? m.ordreE : undefined);
/** Une glissade partie maintenant de `i` toucherait-elle le ballon ? Rend le cap à prendre, NaN sinon. */
export function aPortee(m: Etat, i: number): number {
  const b = m.balle; if (b.z > 0.6) return NaN;
  const dx = b.x + 0.2 * b.vx - m.x[i], dy = b.y + 0.2 * b.vy - m.y[i], d = hypot(dx, dy); if (d > 5) return NaN;
  const ux = dx / Math.max(d, 1e-3), uy = dy / Math.max(d, 1e-3), v = borne(hypot(m.vx[i], m.vy[i]) + 1, 5.5, 7.5);
  for (let t = 0.05; t < 0.28; t += 0.04)
    if (hypot(m.x[i] + ux * (v * t + 0.55) - b.x - b.vx * t, m.y[i] + uy * (v * t + 0.55) - b.y - b.vy * t) < 0.7) return atan2(uy, ux);
  return NaN;
}
/** Tacle du joueur `i` dans la direction (ux, uy) : le ballon proche attire la glissade. */
export function tacler(m: Etat, i: number, ux: number, uy: number): void {
  const b = m.balle, px = b.x + 0.18 * b.vx - m.x[i], py = b.y + 0.18 * b.vy - m.y[i], d = hypot(px, py);
  if (d > 0.3 && d < 4.5 && (px * ux + py * uy) / d > 0.5) { ux = px / d; uy = py / d; }
  const v = borne(hypot(m.vx[i], m.vy[i]) + 1, 5.5, 7.5); m.vx[i] = ux * v; m.vy[i] = uy * v; m.cap[i] = atan2(uy, ux);
  faire(m, i, GESTE.tacle, 0.6, sin(ecartCap(atan2(py, px), m.h[i])) < 0 ? -1 : 1); m.alerte[i] = 0;
}
