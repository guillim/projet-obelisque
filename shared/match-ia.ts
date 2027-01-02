// T1396 : où chacun va, et ce que décident ceux que personne ne dirige : bloc d'équipe, démarquage, appels, pressing, gardiens, porteur d'Arsenal.
// Repère d'un camp : u vers le but adverse (u = sens × x), w de même sens (w = sens × y).
import { atan2, cos, hypot, sin } from './maths';
import { PREVU_N, PREVU_PAS, adversaire, borne, cloche, ecartCap, faire, ligneLibre, occupe, sens, tirage } from './match-balle';
import { EFFECTIF } from './match-effectif';
import { aPortee, armerPasse, armerTir, tacler } from './match-trait';
import { ARBITRE, ARSENAL, GESTE, N_CORPS, N_J, PAS, PHASE, PSG, TERRAIN, campDe } from './match-types';
import type { Etat } from './match-balle';
import type { Manche } from './match-types';

const L = TERRAIN.demiL, H = TERRAIN.demil;
/** Réglages de jeu : ce qui fait la difficulté et la vie du match. Leur effet est dans PROGRESS.md, T1396. */
export const IA = {
  // gardiens : temps de réaction, vitesse de glissement et de plongeon
  reaction: 0.16, glisse: 3.2, plongeon: 5.2,
  // déplacement : accélération, freinage, cap (rad/s), rayon d'un corps
  acc: 8, frein: 12, tourne: 11, rayon: 0.36,
  // conduite : part de la vitesse de pointe avec le ballon
  conduite: 0.88,
  // tacles glissés d'Arsenal, par seconde au contact ; appels de balle par seconde
  tacle: 0.5, appel: 0.25,
} as const;

/** T1490 : combien de temps le joueur dirigé poursuit le porteur après un trait de défense (s). */
export const CHARGE = 1.3;
/** Vitesse de pointe de l'instant. */
export function pointe(m: Etat, i: number): number {
  if (i === ARBITRE) return 7;
  let v = EFFECTIF[i].vitesse; if (i > 10) v *= 0.91 + 0.1 * m.niveau;
  if (m.gene[i] > 0) v *= 0.45;
  return v;
}
/** Veut aller en (x, y) à `v` m/s au plus, et s'y arrêter ; posé, il ne repart que si sa place s'est vraiment éloignée. */
function aller(m: Etat, i: number, x: number, y: number, v: number, vif = false): void {
  const ex = x - m.x[i], ey = y - m.y[i], d = hypot(ex, ey);
  m.tx[i] = x; m.ty[i] = y;
  if (!vif && m.pose[i] && d < 1.6) { m.dx[i] = m.dy[i] = 0; return; }
  m.pose[i] = d < 0.35 && !vif ? 1 : 0;
  if (d < 0.05) { m.dx[i] = m.dy[i] = 0; return; }
  const q = Math.min(v, Math.sqrt(2 * 5 * d)) / d; m.dx[i] = ex * q; m.dy[i] = ey * q;
}
/** Allure selon la distance à faire : marche, trot, course. */
const allure = (m: Etat, i: number, d: number) => pointe(m, i) * borne(0.2 + d / 11, 0.25, 0.9);
function rejoindre(m: Etat, i: number, x: number, y: number, k = 1): void {
  aller(m, i, x, y, Math.min(pointe(m, i), allure(m, i, hypot(x - m.x[i], y - m.y[i])) * k));
}

/** Premier point de la course du ballon libre que le joueur peut atteindre : place dans RDV, temps en secondes. */
const RDV = { x: 0, y: 0, z: 0 };
function rendezVous(m: Etat, i: number, haut: number): number {
  const q = m.prevu, v = pointe(m, i) * 0.88, pas0 = (8 - m.prevuDans) * PAS;
  for (let k = 1; k < PREVU_N; k++) {
    const t = k * PREVU_PAS * PAS - pas0; if (t <= 0 || q[k * 3 + 2] > haut) continue;
    if (hypot(q[k * 3] - m.x[i], q[k * 3 + 1] - m.y[i]) <= v * t + 0.5) { RDV.x = q[k * 3]; RDV.y = q[k * 3 + 1]; RDV.z = q[k * 3 + 2]; return t; }
  }
  const k = (PREVU_N - 1) * 3; RDV.x = q[k]; RDV.y = q[k + 1]; RDV.z = q[k + 2];
  return PREVU_N * PREVU_PAS * PAS + hypot(q[k] - m.x[i], q[k + 1] - m.y[i]) / v;
}

/** Qui va au ballon, qui couvre, et quel joueur du PSG est dirigé. */
function designer(m: Etat): void {
  const b = m.balle, p = b.porteur;
  if (p < 0 && m.pas % 4 === 0) for (let i = 0; i < N_J; i++) m.eta[i] = occupe(m, i) ? 9 : rendezVous(m, i, 2.1);
  for (let c = 0; c < 2; c++) {
    const s = sens(c);
    if (p >= 0 && campDe(p) === c) { m.chasse[c] = p; m.couvre[c] = -1; continue; }
    let un = -1, d1 = 1e9, deux = -1, d2 = 1e9;
    for (let i = c * 11 + 1; i < c * 11 + 11; i++) {
      // distance au ballon, côté de son propre but de préférence ; le joueur déjà engagé garde la priorité
      let d = p < 0 ? m.eta[i] * 6 : hypot(b.x - s * 1.2 - m.x[i], b.y - m.y[i]); if (occupe(m, i)) d += 8;
      if (i === m.chasse[c]) d -= 1.8;
      // en défense, notre joueur dirigé est de préférence entre le porteur et notre but
      if (c === PSG && p >= 0 && m.x[i] - b.x > 0.5) d += 2;
      if (d < d1) { deux = un; d2 = d1; un = i; d1 = d; } else if (d < d2) { deux = i; d2 = d; }
    }
    if (p < 0 && m.recoit >= 0 && campDe(m.recoit) === c && !occupe(m, m.recoit)) un = m.recoit;
    m.chasse[c] = un; m.couvre[c] = deux === un ? -1 : deux;
  }
  m.depuisActif += PAS; m.prise = Math.min(1, m.prise + PAS / 0.35);
  const veut = m.chasse[PSG], sur = p === veut || m.recoit === veut;
  if (veut >= 0 && veut !== m.actif && (sur || (m.depuisActif > 0.6 && m.geste[m.actif] !== GESTE.tacle))) { m.actif = veut; m.depuisActif = 0; m.prise = 0; }
}

/** Place dans le bloc, en attaque ou en défense. */
function bloc(m: Etat, i: number, attaque: boolean): void {
  const c = campDe(i), s = sens(c), e = EFFECTIF[i], bu = s * e.x, bw = s * e.y, k = i - 11 * c, U = s * m.blocX, W = s * m.blocY;
  let u: number, w: number;
  if (attaque) {
    u = bu * 0.9 + U * 0.72 + 8; w = bw * 1.05 + W * 0.18;
    // les attaquants restent à hauteur des derniers défenseurs, sauf pendant un appel
    let ligne = -L; for (let j = 11 - 11 * c + 1; j < 22 - 11 * c; j++) ligne = Math.max(ligne, s * m.x[j]);
    if (k >= 8) { u = Math.min(u, Math.max(ligne - 0.5, s * m.balle.x)); if (U > 30) w *= 0.55; }
    if (m.appel[i] > 0) { u = Math.max(u, Math.min(U + 17, 46)); w = bw * 0.55 + W * 0.15; }
    u = Math.min(u, k < 5 ? 24 : 47);
  } else {
    u = bu * 0.72 + U * 0.6 - 9; w = bw * 0.62 + W * 0.42;
    u = Math.max(u, k < 5 ? -46 : -42);
  }
  // un peu de vie : personne ne tient sa place au centimètre
  u += 1.2 * sin(m.pas * 0.006 + i * 2.4); w += 1.2 * cos(m.pas * 0.0047 + i * 1.7);
  let x = s * borne(u, -47, 48), y = s * borne(w, -32, 32);
  if (attaque) { x += m.ex[i]; y += m.ey[i]; }
  else if (k < 9) {
    // marquage : côté but, plus serré quand le ballon approche
    let d0 = 8, v = -1; for (let j = 11 - 11 * c + 1; j < 22 - 11 * c; j++) { const d = hypot(m.x[j] - x, m.y[j] - y); if (d < d0) { d0 = d; v = j; } }
    if (v >= 0) {
      const gx = -s * L - m.x[v], gy = -m.y[v], g = Math.max(1, hypot(gx, gy)), serre = borne((30 - U) / 60, 0.25, 0.8) * (c === ARSENAL ? 0.35 + 0.6 * m.niveau : 1.2);
      x += (m.x[v] + gx / g * 1.8 - x) * serre; y += (m.y[v] + gy / g * 1.8 - y) * serre;
    }
  }
  m.tx[i] = borne(x, 1 - L, L - 1); m.ty[i] = borne(y, 1 - H, H - 1);
}
/** Cherche à côté de sa place un endroit où la passe arrive : tous les 24 pas, chacun son tour. */
const COTE_X = [0, 4, -4, 0, 0, 3, 3], COTE_Y = [0, 0, 0, 4.5, -4.5, 5, -5];
function demarquer(m: Etat, i: number): void {
  const c = campDe(i), b = m.balle, x0 = m.tx[i] - m.ex[i], y0 = m.ty[i] - m.ey[i]; let mieux = -99, n = 0;
  for (let k = 0; k < 7; k++) {
    const x = x0 + COTE_X[k] * sens(c), y = y0 + COTE_Y[k]; if (Math.abs(y) > H - 1 || Math.abs(x) > L - 2) continue;
    let pres = 6; for (let j = 11 - 11 * c; j < 22 - 11 * c; j++) pres = Math.min(pres, hypot(m.x[j] - x, m.y[j] - y));
    const note = pres + 1.3 * borne(ligneLibre(m, 1 - c, b.x, b.y, x, y), 0, 4) - (k ? 0.5 : 0) + (COTE_X[k] === m.ex[i] * sens(c) && COTE_Y[k] === m.ey[i] ? 0.8 : 0);
    if (note > mieux) { mieux = note; n = k; }
  }
  m.ex[i] = COTE_X[n] * sens(c); m.ey[i] = COTE_Y[n];
}

/** Le porteur d'Arsenal, ou un joueur du PSG à qui personne ne donne d'ordre : meilleure passe. Le receveur est rendu, -1 sans bonne passe. */
const PASSE = { note: 0, haute: false };
export function meilleurePasse(m: Etat, i: number, hasard: number): number {
  const c = campDe(i), s = sens(c), b = m.balle; let vers = -1; PASSE.note = -9;
  for (let j = c * 11 + 1; j < c * 11 + 11; j++) {
    if (j === i || occupe(m, j)) continue;
    const x = m.x[j] + 0.5 * m.vx[j], y = m.y[j] + 0.5 * m.vy[j], d = hypot(x - b.x, y - b.y); if (d < 4 || d > 45) continue;
    const l = ligneLibre(m, 1 - c, b.x, b.y, x, y), haute = l < 0.5 && d > 18, libre = haute ? 0.7 : borne(l, 0, 3), esp = Math.min(6, adversaire(m, j));
    const note = 0.9 * borne(s * (x - b.x) / 18, -0.7, 1.2) + 0.28 * libre + 0.09 * esp - (d > 28 ? 0.3 : 0) + (s * x > 34 && Math.abs(y) < 14 ? 0.25 : 0) + hasard * cloche(m);
    if (note > PASSE.note) { PASSE.note = note; PASSE.haute = haute; vers = j; }
  }
  return vers;
}
/** Arme la passe choisie, avec l'erreur d'un joueur de niveau `a` (radians). */
export function donner(m: Etat, i: number, vers: number, a: number): void {
  armerPasse(m, i, vers, m.x[vers], m.y[vers], PASSE.haute, 0.5, 0, a);
}
function porteurArsenal(m: Etat, i: number): void {
  const s = -1, b = m.balle, n = m.niveau;
  m.pense -= PAS;
  if (m.pense <= 0 && !m.coup) {
    m.pense = 0.5 - 0.25 * n;
    const d = hypot(L + b.x, b.y), face = (L + b.x) / Math.max(1, d), gene = adversaire(m, i);
    const ouvert = ligneLibre(m, PSG, b.x, b.y, -L + 1.6, b.y * 0.1) > 0.2;
    let envie = face < 0.35 ? 0 : d < 11 ? 0.7 : d < 17 ? 0.28 : d < 22 ? 0.1 : d < 27 ? 0.04 : 0;
    if (!ouvert) envie *= 0.45;
    if (tirage(m) < envie) {
      const cote = tirage(m) < 0.5 ? -1 : 1, v = 20 + 6 * tirage(m);
      armerTir(m, i, cote * (1.6 + 1.5 * tirage(m)), 0.3 + 1.4 * tirage(m), v, 25 * cloche(m), 0.085 - 0.055 * n); return;
    }
    const vers = meilleurePasse(m, i, 0.3 - 0.2 * n), seuil = gene < 2 ? 0.65 : gene < 4.5 ? 1.2 : 1.7;
    if (vers >= 0 && PASSE.note > seuil) { donner(m, i, vers, 0.09 - 0.07 * n); return; }
    if (gene < 2 && b.x > 36) { armerPasse(m, i, -1, b.x - 35, b.y * 0.5 + 12 * cloche(m), true, 0.7, 0, 0.08); return; }
    // conduite : vers le but, en contournant les corps
    const axe = atan2((b.x > -22 ? b.y * 0.85 : 0) - b.y, -L - b.x); let mieux = -99;
    for (let k = -4; k <= 4; k++) {
      const cap = axe + k * 0.42, x = b.x + 4 * cos(cap), y = b.y + 4 * sin(cap); let q = cos(k * 0.42) + 0.25 * cos(cap - m.conduite);
      for (let j = 0; j < 11; j++) q -= 0.9 * Math.max(0, 1 - hypot(m.x[j] - x, m.y[j] - y) / 4.5);
      if (Math.abs(y) > H - 1.5) q -= 2; if (s * x > L - 1.5) q -= 2;
      if (q > mieux) { mieux = q; m.conduite = cap; }
    }
  }
  const v = pointe(m, i) * (0.68 + 0.18 * m.niveau); m.dx[i] = cos(m.conduite) * v; m.dy[i] = sin(m.conduite) * v;
}

/** Gardien : se place sur la bissectrice, sort sur les ballons à sa portée, plonge sur les tirs. */
function gardien(m: Etat, i: number): void {
  const c = campDe(i), s = sens(c), b = m.balle, u = s * b.x, w = s * b.y, U = s * m.x[i], adv = b.porteur >= 0 && campDe(b.porteur) !== c;
  m.cap[i] = atan2(b.y - m.y[i], b.x - m.x[i]);
  if (b.porteur < 0 && m.phase === PHASE.jeu) {
    // le ballon file-t-il vers la cage ? où et quand passe-t-il à ma hauteur ?
    const vu = s * b.vx;
    if (vu < -7 && u > U && u < 20) {
      const q = m.prevu; let k = 1; while (k < PREVU_N && s * q[k * 3] > U) k++;
      const g = Math.min(PREVU_N - 1, k), t = (u - U) / -vu, y = q[g * 3 + 1], z = q[g * 3 + 2], a = q[g * 3 - 2];
      const f = k < PREVU_N ? borne((s * q[g * 3 - 3] - U) / Math.max(0.01, s * (q[g * 3 - 3] - q[g * 3])), 0, 1) : 1, yc = a + (y - a) * f;
      if (k < PREVU_N && Math.abs(yc) < 5.2 && z < 3.2) {
        m.alerte[i] += PAS;
        if (m.alerte[i] > IA.reaction + (c === ARSENAL ? 0.05 * (1 - m.niveau) : 0.05)) {
          const e = yc - m.y[i], loin = Math.abs(e) - 0.75;
          if (loin > IA.glisse * t * 0.8 && t < 0.62 && t > 0.05) {
            const v = borne(loin / Math.max(0.15, t), 1.5, IA.plongeon) * (e < 0 ? -1 : 1);
            // à gauche du joueur : cap + 90° ; le gardien regarde le ballon, donc vers +u
            faire(m, i, GESTE.plongeon, 0.75, borne(s * e / 2.6, -1, 1)); m.vx[i] = 0; m.vy[i] = v; return;
          }
          m.dx[i] = 0; m.dy[i] = borne(e * 8, -IA.glisse, IA.glisse); return;
        }
      }
    } else m.alerte[i] = 0;
    // ballon libre dans la surface : il sort s'il est le premier
    const t = rendezVous(m, i, 2.5), ru = s * RDV.x, rw = Math.abs(RDV.y);
    if (ru < -L + 15 && rw < 17) {
      let autre = 9; for (let j = 11 - 11 * c; j < 22 - 11 * c; j++) autre = Math.min(autre, m.eta[j]);
      const ami = m.recoit >= 0 && campDe(m.recoit) === c ? 1 : 0;
      if (t < autre - 0.1 - ami && !ami) { aller(m, i, RDV.x, RDV.y, pointe(m, i), true); return; }
    }
  } else m.alerte[i] = 0;
  const gx = -s * L, d = hypot(b.x - gx, b.y); let avance = borne(0.5 + d * 0.085, 0.7, 7);
  if (adv && d < 17) {
    // face-à-face : il réduit l'angle si aucun défenseur n'est entre le ballon et la cage
    const ouvert = ligneLibre(m, c, b.x, b.y, gx + s * 9, b.y * 0.4) > 1.2;
    if ((d < 9 || (ouvert && d < 12)) && Math.abs(w) < 9) { aller(m, i, b.x + 0.15 * m.vx[b.porteur], b.y + 0.15 * m.vy[b.porteur], pointe(m, i) * 0.85, true); return; }
    if (ouvert && Math.abs(w) < 14) avance = Math.max(avance, Math.min(5.5, d * 0.38));
  }
  const k = avance / Math.max(d, 1); aller(m, i, gx + (b.x - gx) * k, b.y * k, d < 30 ? 4.6 : 3, d < 30);
}

const COIN_A = [0, 0, 4, -11, 47.4, 1.5, 44, -2.5, 4, 11, 41, 3.5, 33, -4, 32, 9, 47.2, -5, 45.5, 4.8, 41.5, -7.5];
const MARQUE = [0, 9, 2, 3, 8, 5, 10, 6, 7, -1, 4];
/** Places d'un corner : attaquants dans la surface, défenseurs côté but, un homme devant. */
function coin(m: Etat, i: number): void {
  const c = campDe(i), s = sens(m.remise.camp), cote = m.remise.y < 0 ? -1 : 1, k = i - 11 * c; let a = k, pres = 0;
  if (c !== m.remise.camp) { a = MARQUE[k]; pres = 1; if (a < 0) { rejoindre(m, i, s * 8, 0); return; } }
  const u = COIN_A[2 * a] + pres * (a === 1 || a === 4 ? -3 : 0.9), w = COIN_A[2 * a + 1] * cote * (pres ? 0.85 : 1);
  rejoindre(m, i, s * u, w, 1.25);
}
/** Écarte un adversaire du ballon arrêté : rayon, ou surface entière pour un renvoi. */
function ecarter(m: Etat, i: number): void {
  const p = m.phase, r = m.remise; if (campDe(i) === r.camp || p === PHASE.sortie) return;
  if (p === PHASE.renvoi) { const s = sens(r.camp); if (s * m.tx[i] < -L + 18 && Math.abs(m.ty[i]) < 22) m.tx[i] = s * (-L + 18.5); return; }
  const ray = p === PHASE.touche ? 3 : TERRAIN.rond + 0.3, dx = m.tx[i] - r.x, dy = m.ty[i] - r.y, d = hypot(dx, dy);
  if (d < ray) { const q = ray / Math.max(d, 0.1); if (d < 0.1) m.ty[i] = r.y - (r.y < 0 ? -1 : 1) * ray; else { m.tx[i] = r.x + dx * q; m.ty[i] = borne(r.y + dy * q, 1 - H, H - 1); } }
}

/** Volontés de tous pour ce pas. */
export function penser(m: Etat, j: Manche): void {
  const b = m.balle, ph = m.phase, arret = ph === PHASE.touche || ph === PHASE.corner || ph === PHASE.renvoi || ph === PHASE.sortie;
  if (ph === PHASE.jeu) { designer(m); m.charge -= PAS; } else m.charge = 0;
  const poss = ph === PHASE.jeu ? (b.porteur >= 0 ? campDe(b.porteur) : m.possede) : m.remise.camp;
  // le bloc suit le ballon avec un temps de retard, et passe en douceur de l'attaque à la défense
  const bx = arret ? m.remise.x : b.x, by = arret ? m.remise.y : b.y; m.blocX += (bx - m.blocX) * 1.6 * PAS; m.blocY += (by - m.blocY) * 1.6 * PAS;
  for (let i = 0; i < N_J; i++) {
    m.dx[i] = m.dy[i] = 0; m.cap[i] = m.geste[i] === GESTE.tacle ? m.cap[i] : NaN;
    const c = campDe(i), k = i - 11 * c; m.appel[i] -= PAS;
    if (occupe(m, i)) continue;
    if (ph === PHASE.engagement) continue;
    if (arret && i === m.prenante) {
      const r = m.remise, s = sens(c), dehors = ph === PHASE.touche ? 0.45 : 0;
      // derrière le ballon, prêt à le jouer vers le terrain
      const qx = ph === PHASE.touche ? 0 : ph === PHASE.corner ? 0.35 * s : -0.6 * s, qy = ph === PHASE.touche ? (r.y < 0 ? -1 : 1) * dehors : ph === PHASE.corner ? (r.y < 0 ? -0.35 : 0.35) : 0;
      if (b.porteur !== i) aller(m, i, r.x + qx, r.y + qy, pointe(m, i), true);
      m.cap[i] = m.coup ? atan2(m.coupY - m.y[i], m.coupX - m.x[i]) : atan2((ph === PHASE.corner ? 0 : r.y * 0.6) - m.y[i], r.x + (ph === PHASE.corner ? -6 * s : 8 * s) - m.x[i]);
      continue;
    }
    if (b.porteur === i) {
      if (m.coup) {
        m.cap[i] = atan2(m.coupY - m.y[i], m.coupX - m.x[i]); m.dx[i] = m.vx[i] * 0.97; m.dy[i] = m.vy[i] * 0.97;
      } else if (k > 0 && c === ARSENAL) porteurArsenal(m, i);
    } else if (ph === PHASE.corner) { if (k === 0) gardien(m, i); else coin(m, i); }
    else if (k === 0) gardien(m, i);
    else if (ph === PHASE.jeu && i === m.chasse[c]) {
      // l'adversaire d'une passe met un moment à la lire
      if (b.porteur < 0 && m.passeur >= 0 && campDe(m.passeur) !== c && m.vol < (c === ARSENAL ? 0.7 - 0.45 * m.niveau : 0.2)) { m.dx[i] = m.vx[i]; m.dy[i] = m.vy[i]; }
      else if (b.porteur < 0) {
        const t = rendezVous(m, i, m.recoit === i ? 1.2 : 2.1), d = hypot(RDV.x - m.x[i], RDV.y - m.y[i]);
        // il va à la rencontre du ballon, sans se presser s'il a le temps
        aller(m, i, RDV.x, RDV.y, Math.min(pointe(m, i), Math.max(2.5, 1.5 * d / Math.max(0.15, t))), d > 0.25);
      } else {
        const p = b.porteur, s = sens(c), d = hypot(b.x - m.x[i], b.y - m.y[i]), anticipe = borne(d * 0.09, 0.05, 0.9);
        const derriere = s * (m.x[i] - b.x) > 0.3 ? 0.9 : 0.1;
        aller(m, i, b.x + m.vx[p] * anticipe - s * derriere, b.y + m.vy[p] * anticipe - borne(b.y, -1, 1) * 0.15, pointe(m, i) * (c === ARSENAL ? 0.74 + 0.24 * m.niveau : 1), true);
        if (c === ARSENAL && d < 2 && d > 0.8 && tirage(m) < IA.tacle * (0.3 + 1.4 * m.niveau) * PAS) { tacler(m, i, (b.x - m.x[i]) / d, (b.y - m.y[i]) / d); continue; }
      }
    } else if (ph === PHASE.jeu && i === m.couvre[c] && poss !== c && b.porteur >= 0 && hypot(b.x - m.x[i], b.y - m.y[i]) < 16) {
      const gx = -sens(c) * L - b.x, gy = -b.y * 0.8, g = Math.max(1, hypot(gx, gy));
      // il couvre côté but ; devant sa surface, il serre
      const r = -sens(c) * b.x > (c === PSG ? 5 : 22) ? 1.6 : 4.5; rejoindre(m, i, b.x + gx / g * r, b.y + gy / g * r, 1.7);
    } else {
      bloc(m, i, poss === c);
      if (poss === c) {
        if (ph === PHASE.jeu && k >= 5 && k !== 6 && m.appel[i] < -2.5 && b.porteur > 0 && b.porteur !== 11 && tirage(m) < IA.appel * PAS) m.appel[i] = 2.3;
        if ((m.pas + i * 5) % 24 === 0) demarquer(m, i);
        if (ph === PHASE.touche && (i === m.couvre[c] || i === m.chasse[c])) { const o = i === m.couvre[c] ? 1 : -1; m.tx[i] = borne(m.remise.x + o * 7, 2 - L, L - 2); m.ty[i] = m.remise.y * (o > 0 ? 0.78 : 0.7); }
      }
      if (arret) ecarter(m, i);
      if (m.appel[i] > 0 && poss === c) aller(m, i, m.tx[i], m.ty[i], pointe(m, i)); else rejoindre(m, i, m.tx[i], m.ty[i], ph === PHASE.jeu ? 1 : 1.1);
    }
    if (c === PSG && i === m.actif && ph === PHASE.jeu) diriger(m, i, j);
  }
  arbitre(m);
}
/** L'ordre « va lui prendre le ballon » : droit sur lui à fond, puis la glissade dès qu'elle le touche. Rend false quand l'ordre tombe. */
function chasser(m: Etat, i: number): boolean {
  const b = m.balle, p = b.porteur;
  if (m.mains || (p >= 0 ? campDe(p) : m.recoit >= 0 ? campDe(m.recoit) : m.possede) !== ARSENAL) { m.charge = 0; return false; }
  // ballon libre que personne ne lui dispute : il le ramasse en courant
  let dispute = p >= 0; for (let j = 11; j < 22 && !dispute; j++) dispute = hypot(m.x[j] - b.x, m.y[j] - b.y) < 1.8;
  const cap = dispute && (!m.geste[i] || m.devance[i]) ? aPortee(m, i) : NaN;
  if (cap === cap) { tacler(m, i, cos(cap), sin(cap)); m.charge = 0; return true; }
  const t = Math.min(0.7, hypot(b.x - m.x[i], b.y - m.y[i]) / 9), x = b.x + b.vx * t - m.x[i], y = b.y + b.vy * t - m.y[i], q = pointe(m, i) / Math.max(0.1, hypot(x, y));
  m.dx[i] = x * q; m.dy[i] = y * q; m.pose[i] = 0;
  return true;
}
/** Le pouce : il remplace peu à peu la volonté du joueur, et laisse au receveur de quoi aller au ballon. */
function diriger(m: Etat, i: number, j: Manche): void {
  if (m.coup && m.coupJ === i) return;
  if (m.charge > 0 && chasser(m, i)) return;
  const n = hypot(j.x, j.y), porte = m.balle.porteur === i;
  if (!(n > 0.12)) return;
  const r = n > 1 ? 1 / n : 1, v = pointe(m, i) * (porte ? IA.conduite : 1), vise = m.dx[i] * j.x + m.dy[i] * j.y > 0.4 * n * hypot(m.dx[i], m.dy[i]);
  // en défense, un pouce à peu près vers le ballon suffit : la course reste celle d'un défenseur
  const k = m.prise * (m.recoit === i ? 0.1 : !porte && vise && m.balle.porteur > 10 ? 0.4 : 1);
  m.dx[i] += (j.x * r * v - m.dx[i]) * k; m.dy[i] += (j.y * r * v - m.dy[i]) * k; m.pose[i] = 0;
  if (porte && i === 0) {
    // ballon en main, il reste dans sa surface
    if (m.x[i] > 2 - L + TERRAIN.surfaceX - 3) m.dx[i] = Math.min(0, m.dx[i]);
    if (Math.abs(m.y[i]) > TERRAIN.surfaceDemi - 2 && m.y[i] * m.dy[i] > 0) m.dy[i] = 0;
    m.dx[i] *= 0.45; m.dy[i] *= 0.45;
  }
}
function arbitre(m: Etat): void {
  const b = m.balle, i = ARBITRE; m.cap[i] = NaN; m.dx[i] = m.dy[i] = 0;
  if (m.phase === PHASE.entree || m.phase === PHASE.fin || m.phase === PHASE.miTemps) return;
  // à une dizaine de mètres du ballon, du côté opposé à la caméra quand il peut
  const x = borne(m.blocX * 0.9 - 6, -42, 42), y = borne(m.blocY * 0.7 + 9, -26, 26), d = hypot(b.x - m.x[i], b.y - m.y[i]);
  if (d < 5) aller(m, i, m.x[i] + (m.x[i] - b.x), m.y[i] + (m.y[i] - b.y) + 1, 5, true); else rejoindre(m, i, x, y);
}

/** Fait vivre les corps : accélération bornée, cap adouci, corps qui ne se traversent pas. */
export function bouger(m: Etat): void {
  const b = m.balle;
  for (let i = 0; i < N_CORPS; i++) {
    const g = m.geste[i]; let dx = m.dx[i], dy = m.dy[i], a: number = IA.acc;
    if (g === GESTE.tacle) { const k = m.gesteT[i] < 0.35 ? 0.985 : 0.88; dx = m.vx[i] * k; dy = m.vy[i] * k; a = 99; }
    else if (g === GESTE.plongeon) { const k = m.gesteT[i] < 0.45 ? 1 : 0.86; dx = m.vx[i] * k; dy = m.vy[i] * k; a = 99; }
    else if (g === GESTE.auSol) { dx = dy = 0; a = IA.frein; }
    else if (dx * m.vx[i] + dy * m.vy[i] < 0 || hypot(dx, dy) < hypot(m.vx[i], m.vy[i])) a = IA.frein;
    const ex = dx - m.vx[i], ey = dy - m.vy[i], e = hypot(ex, ey), k = e > a * PAS ? a * PAS / e : 1;
    m.vx[i] += ex * k; m.vy[i] += ey * k;
    m.x[i] += m.vx[i] * PAS; m.y[i] += m.vy[i] * PAS;
    const v = hypot(m.vx[i], m.vy[i]); m.v[i] = v < 0.02 ? 0 : v;
    // T1490 : le plongeon part de côté le long de la ligne ; le corps finit de lui faire face, sinon il s'étire à côté du ballon
    if (g === GESTE.plongeon) { m.h[i] = ecartCap(m.h[i] + borne(ecartCap(sens(campDe(i)) > 0 ? 0 : Math.PI, m.h[i]), -IA.tourne * PAS, IA.tourne * PAS), 0); continue; }
    if (g === GESTE.auSol) continue;
    const voulu = m.cap[i] === m.cap[i] ? m.cap[i] : v > 0.6 ? atan2(m.vy[i], m.vx[i]) : atan2(b.y - m.y[i], b.x - m.x[i]);
    const q = ecartCap(voulu, m.h[i]), max = (m.coup && m.coupJ === i ? 15 : IA.tourne) * PAS;
    m.h[i] = ecartCap(m.h[i] + borne(q * 0.3, -max, max), 0);
  }
  const r = 2 * IA.rayon;
  for (let n = 0; n < 3; n++) {
    for (let i = 0; i < N_CORPS; i++) for (let j = i + 1; j < N_CORPS; j++) {
      const dx = m.x[j] - m.x[i], dy = m.y[j] - m.y[i]; if (dx > r || dx < -r || dy > r || dy < -r) continue;
      const d = hypot(dx, dy); if (d >= r) continue;
      const ux = d > 1e-4 ? dx / d : 1, uy = d > 1e-4 ? dy / d : 0, e = (r - d) / 2;
      m.x[i] -= ux * e; m.y[i] -= uy * e; m.x[j] += ux * e; m.y[j] += uy * e;
      const v = (m.vx[j] - m.vx[i]) * ux + (m.vy[j] - m.vy[i]) * uy;
      if (v < 0) { m.vx[i] += ux * v / 2; m.vy[i] += uy * v / 2; m.vx[j] -= ux * v / 2; m.vy[j] -= uy * v / 2; }
    }
    for (let i = 0; i < N_CORPS; i++) bords(m, i);
  }
}
/** Ni dans la cage, ni à travers un poteau, ni dans la tribune. */
function bords(m: Etat, i: number): void {
  const r = IA.rayon, mx = L + TERRAIN.herbe - 0.6, my = H + TERRAIN.herbe - 0.6;
  m.x[i] = borne(m.x[i], -mx, mx); m.y[i] = borne(m.y[i], -my, my);
  const s = m.x[i] < 0 ? -1 : 1, x = s * m.x[i], demi = TERRAIN.butDemi + 2 * TERRAIN.poteau + r;
  if (x <= L - r || x >= L + TERRAIN.butProf + r || Math.abs(m.y[i]) >= demi) return;
  const avant = x - (L - r), cote = demi - Math.abs(m.y[i]), fond = L + TERRAIN.butProf + r - x;
  if (avant <= cote && avant <= fond) { m.x[i] = s * (L - r); if (s * m.vx[i] > 0) m.vx[i] = 0; }
  else if (cote <= fond) { m.y[i] = m.y[i] < 0 ? -demi : demi; m.vy[i] = 0; }
  else { m.x[i] = s * (L + TERRAIN.butProf + r); m.vx[i] = 0; }
}
