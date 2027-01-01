// T1396 : du trait du doigt au coup de pied. Le trait arrive ramené au ballon, en mètres ; ici on devine ce que le joueur a voulu, puis on arme
// le coup, qui part à l'instant du geste où le pied touche le ballon.
import { atan2, cos, hypot, sin } from './maths';
import { COUP, borne, cloche, ecartCap, evenement, faire, lancer, ligneLibre, prevoir, vitesseAuSol, adversaire, sens } from './match-balle';
import { BALLE_R, EV, GESTE, ORDRE, PHASE, PSG, TERRAIN, TRAIT_MAX, campDe } from './match-types';
import type { Etat } from './match-balle';
import type { Trait } from './match-types';

const L = TERRAIN.demiL, BAS = BALLE_R, DEG = Math.PI / 180;
/** Réglages de la lecture (propriétaire : « simple à prendre en main »). */
export const TRAIT = { court: 1.2, cone: 25 * DEG, tirMax: 35, tirDemi: 6.7, ami: 8 * DEG, amiPart: 0.6, courbe: 0.35, droit: 0.05, garde: 0.5, effet: 70 } as const;
/** Part du geste où le ballon part. */
export const CONTACT = 0.36, CONTACT_TOUCHE = 0.5;
/** Résultat de la dernière lecture, réutilisé à chaque trait. */
export const LU = { ordre: 0, vers: -1, x: 0, y: 0, effet: 0, force: 0, haute: false };

/** Devine le coup voulu par le joueur `i` du PSG, ballon en (bx, by). Le résultat est dans LU. */
export function lireTrait(m: Etat, i: number, bx: number, by: number, p: Float32Array, n: number, force: number): number {
  LU.ordre = ORDRE.rien; LU.vers = -1; LU.effet = 0; LU.force = borne(force, 0, 1); LU.haute = false;
  if (n < 2) return LU.ordre;
  const ex = p[2 * n - 2], ey = p[2 * n - 1], corde = hypot(ex, ey);
  if (!(corde >= TRAIT.court)) return LU.ordre;
  const ux = ex / corde, uy = ey / corde, cap = atan2(uy, ux);
  let fleche = 0;
  for (let k = 1; k < n - 1; k++) { const c = ux * p[2 * k + 1] - uy * p[2 * k]; if (Math.abs(c) > Math.abs(fleche)) fleche = c; }
  // un trait bombé à gauche revient vers la droite : le ballon tourne dans le sens des aiguilles
  const courbe = borne(fleche / corde, -TRAIT.courbe, TRAIT.courbe);
  LU.effet = Math.abs(courbe) < TRAIT.droit ? 0 : -courbe / TRAIT.courbe * TRAIT.effet;
  const but = hypot(L - bx, by), remise = m.phase !== PHASE.jeu;
  if (!remise && but < TRAIT.tirMax && ux > 0.05) {
    const y = by + uy / ux * (L - bx);
    if (Math.abs(y) < TRAIT.tirDemi) {
      let ami = false;
      for (let j = 1; j < 11; j++) {
        if (j === i) continue;
        const d = hypot(m.x[j] - bx, m.y[j] - by);
        if (d > 2 && d < TRAIT.amiPart * but && Math.abs(ecartCap(atan2(m.y[j] - by, m.x[j] - bx), cap)) < TRAIT.ami) ami = true;
      }
      if (!ami) {
        // un trait qui passe d'un mètre à côté de la cage vise le poteau : au-delà, le tir manque vraiment le cadre
        const a = Math.abs(y), vise = a < 4.7 ? Math.min(a, 3.2) : 3.2 + (a - 4.7) * 0.7;
        LU.ordre = ORDRE.tir; LU.x = L; LU.y = y < 0 ? -vise : vise;
        return LU.ordre;
      }
    }
  }
  let mieux = 9, vers = -1, dv = 0;
  for (let j = 0; j < 11; j++) {
    if (j === i) continue;
    const dx = m.x[j] + 0.5 * m.vx[j] - bx, dy = m.y[j] + 0.5 * m.vy[j] - by, d = hypot(dx, dy);
    if (d < 2.5 || d > 60) continue;
    const a = Math.abs(ecartCap(atan2(dy, dx), cap));
    if (a > TRAIT.cone) continue;
    const note = a / TRAIT.cone + 0.5 * Math.min(1.5, Math.abs(d - corde) / Math.max(corde, 8)) + (j === 0 ? 0.3 : 0);
    if (note < mieux) { mieux = note; vers = j; dv = d; }
  }
  LU.vers = vers;
  if (vers < 0) {
    LU.ordre = ORDRE.degagement; const d = borne(corde, 12, 45);
    LU.x = borne(bx + ux * d, 1 - L, L - 1); LU.y = borne(by + uy * d, 1 - TERRAIN.demil, TERRAIN.demil - 1); LU.haute = d > 20;
  } else {
    LU.ordre = ORDRE.passe; LU.x = m.x[vers]; LU.y = m.y[vers];
    // trait bien plus long que le coéquipier : passe en profondeur, devant lui
    const plus = borne((corde - dv - 5) * 0.6, 0, 10); LU.x += ux * plus; LU.y += uy * plus;
    LU.haute = dv > 30 || (dv > 14 && ligneLibre(m, 1 - campDe(i), bx, by, LU.x, LU.y) < 0.1) || (dv > 20 && LU.force > 0.85);
  }
  return LU.ordre;
}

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
    const d = hypot(L - b.x, b.y - LU.y), z = 0.35 + 1.5 * LU.force * LU.force + 0.012 * d;
    armerTir(m, i, LU.y, z, 18 + 11 * LU.force, LU.effet, (0.018 + 0.016 * LU.force) * gene);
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
}
/** Tacle du joueur `i` dans la direction (ux, uy) : le ballon proche attire la glissade. */
export function tacler(m: Etat, i: number, ux: number, uy: number): void {
  const b = m.balle, px = b.x + 0.18 * b.vx - m.x[i], py = b.y + 0.18 * b.vy - m.y[i], d = hypot(px, py);
  if (d > 0.3 && d < 4.5 && (px * ux + py * uy) / d > 0.5) { ux = px / d; uy = py / d; }
  const v = borne(hypot(m.vx[i], m.vy[i]) + 1, 5.5, 7.5); m.vx[i] = ux * v; m.vy[i] = uy * v; m.cap[i] = atan2(uy, ux);
  faire(m, i, GESTE.tacle, 0.6, sin(ecartCap(atan2(py, px), m.h[i])) < 0 ? -1 : 1); m.alerte[i] = 0;
}
