// T1396 : la règle du jeu et les contacts : qui prend le ballon, arrêts, duels, tacles, sorties, remises, buts, mi-temps, fin.
import { atan2, cos, hypot, sin } from './maths';
import { COUP, avancer, borne, cloche, evenement, faire, occupe, poserBalle, prevoir, sens, tirage, volLibre } from './match-balle';
import { EFFECTIF } from './match-effectif';
import { donner, meilleurePasse } from './match-ia';
import { CONTACT, CONTACT_TOUCHE, LU, armerPasse, frapper, jouerLu, relire } from './match-trait';
import { ARBITRE, ARSENAL, BALLE_R, EV, GESTE, N_CORPS, N_J, ORDRE, PAS, PERIODE_S, PHASE, PSG, TERRAIN, campDe } from './match-types';
import type { Etat } from './match-balle';
import type { Balle } from './match-types';

const L = TERRAIN.demiL, H = TERRAIN.demil;
export const REGLES = {
  entree: 8, but: 6, miTemps: 5, sortie: 1.1, auto: 5,
  // prise du ballon : portée du pied, du receveur attendu, de la tête
  pied: 0.75, receveur: 1.1, tete: 0.85,
  // duel debout : ballons chipés par seconde au contact ; tacle glissé réussi, de face et de dos
  vol: 2.6, tacle: 0.85, tacleDos: 0.6,
  // T1490 : la glissade du joueur dirigé suit le ballon (part du cap corrigée par pas), porte plus large (m) et le lui laisse dans les pieds (m/s)
  suivi: 0.25, porteeAide: 1.1, reste: 1,
  // gardien : envergure debout, allongée, chance de bloquer et de détourner
  debout: 0.8, allonge: 1.45, arret: 0.93,
} as const;

function changer(m: Etat, phase: number): void { m.phase = phase; m.phaseT = 0; m.pret = 0; }
function siffler(m: Etat): void { faire(m, ARBITRE, GESTE.siffle, 1); evenement(m, EV.sifflet, -1, m.x[ARBITRE], m.y[ARBITRE]); }

/** Place tout le monde d'un coup : changement de plan. Les places d'avant suivent, pour que l'image n'étire personne. */
function placer(m: Etat, i: number, x: number, y: number, h: number): void {
  m.x[i] = m.px[i] = x; m.y[i] = m.py[i] = y; m.h[i] = m.ph[i] = h; m.vx[i] = m.vy[i] = m.v[i] = m.dx[i] = m.dy[i] = 0;
  m.geste[i] = GESTE.aucun; m.gesteT[i] = m.gesteD[i] = m.gesteK[i] = 0; m.pose[i] = 1; m.gene[i] = m.interdit[i] = m.alerte[i] = m.ex[i] = m.ey[i] = 0; m.cap[i] = NaN;
}
/** Engagement du camp donné : seul endroit, avec l'entrée, où les corps changent de place sans courir. */
export function engager(m: Etat, camp: number): void {
  poserBalle(m, 0, 0);
  for (let i = 0; i < N_J; i++) {
    const c = campDe(i), s = sens(c), e = EFFECTIF[i]; let u = i % 11 ? Math.min(s * e.x * 0.6 - 9, -1.5) : -49, w = s * e.y * 0.9;
    const d = hypot(u, w); if (d < 10.2) { if (c !== camp) u = -Math.sqrt(Math.max(4, 104 - w * w)) - (e.poste === 'M' ? 4 : 0); else if (Math.abs(w) < 1) u = -8; }
    placer(m, i, s * u, s * w, c === PSG ? 0 : Math.PI);
  }
  const p = camp * 11 + 9, s = sens(camp); placer(m, p, -0.55 * s, 0, camp === PSG ? 0 : Math.PI);
  placer(m, ARBITRE, -7 * s, 8, 0); m.h[ARBITRE] = m.ph[ARBITRE] = atan2(-8, 7 * s);
  m.prenante = p; m.remise.x = m.remise.y = 0; m.remise.camp = m.possede = camp; m.blocX = m.blocY = 0; m.chasse[camp] = p; m.chasse[1 - camp] = (1 - camp) * 11 + 9;
  m.actif = 9; m.depuisActif = 1; m.prise = 1; m.ordreT = m.ordreN = 0; m.fete = -1;
  changer(m, PHASE.engagement);
}
/** Les deux équipes entrent en deux files et s'alignent face à la caméra. */
export function preparerEntree(m: Etat): void {
  for (let i = 0; i < N_J; i++) { const c = campDe(i), k = i - 11 * c; placer(m, i, c === PSG ? -1.2 : 1.2, -18 - 1.3 * (10 - k), Math.PI / 2); m.pose[i] = 0; }
  placer(m, ARBITRE, 0, -16, Math.PI / 2); m.pose[ARBITRE] = 0; poserBalle(m, 0, 0); changer(m, PHASE.entree);
}
/** Volontés hors du jeu : entrée, joie, mi-temps, fin. */
export function scene(m: Etat): void {
  const ph = m.phase, t = m.phaseT;
  for (let i = 0; i < N_CORPS; i++) {
    m.dx[i] = m.dy[i] = 0; m.cap[i] = NaN; if (occupe(m, i)) continue;
    const c = i === ARBITRE ? -1 : campDe(i), k = i % 11; let x = m.x[i], y = m.y[i], v = 0;
    if (ph === PHASE.entree) { x = c < 0 ? 0 : (c === PSG ? -1 : 1) * (1.4 + 1.1 * k); y = -5; v = 4.2; if (hypot(x - m.x[i], y - m.y[i]) < 0.6) m.cap[i] = -Math.PI / 2; }
    else if (ph === PHASE.but && c >= 0) {
      const marque = m.remise.camp === 1 - c, f = m.fete;
      if (marque && k > 0) {
        const s = sens(c), q = m.y[f] < 0 ? -1 : 1;
        if (i === f) { x = s * 45; y = q * 28; v = 6.2; } else { x = m.x[f] - s * (1.4 + 0.5 * (k % 3)) * 1.2 * cos(k * 0.7); y = m.y[f] - q * 1.7 - 1.5 * sin(k * 2.1); v = k < 5 && k !== f % 11 ? 4.6 : 6.4; }
        if (k < 4 && k !== f % 11) { x = m.x[i]; y = m.y[i]; v = 0; }
      } else if (!marque) { x = EFFECTIF[i].x * 0.7; y = EFFECTIF[i].y * 0.8; v = t < 2 ? 0 : 1.3; }
    } else if (ph === PHASE.miTemps) { y = -36; x = m.x[i] * 0.5; v = t < 1 ? 0 : 1.9; }
    const ex = x - m.x[i], ey = y - m.y[i], d = hypot(ex, ey); if (d < 0.25 || !v) continue;
    const q = Math.min(v, 2.5 * d) / d; m.dx[i] = ex * q; m.dy[i] = ey * q;
  }
  if (ph !== PHASE.but && ph !== PHASE.fin) return;
  // chacun son moment : joie d'un côté, dépit de l'autre
  for (let i = 0; i < N_J; i++) {
    if (m.geste[i] !== GESTE.aucun || (m.pas + i * 17) % 90) continue;
    const c = campDe(i), e = ph === PHASE.but ? (m.remise.camp === c ? -1 : 1) : Math.sign(m.score[c] - m.score[1 - c]);
    if (e > 0) faire(m, i, GESTE.joie, 2); else if (e < 0 && tirage(m) < 0.5) faire(m, i, GESTE.depit, 1.8);
  }
}

// --- prise du ballon ---
/** Pas entre le début du geste et l'instant où le corps dessiné (personnages/football.ts) est au ballon. */
export const DEVANCE = { tete: 8, controle: 7, capte: 8 } as const;
/** Le gardien peut-il prendre ce ballon des mains ? */
const auxMains = (m: Etat, i: number, x: number) => i % 11 === 0 && sens(campDe(i)) * x < -L + TERRAIN.surfaceX;
/** Le receveur d'un ballon haut l'amortit-il de la poitrine plutôt que de jouer de la tête ? */
const deLaPoitrine = (m: Etat, i: number) => i === m.recoit && (sens(campDe(i)) * m.balle.x < 36 || Math.abs(m.balle.y) > 15) && !(campDe(i) === PSG && m.ordreT > 0);
/** Fait vivre le geste `geste` de `i` s'il n'a pas été lancé d'avance ; sinon il continue. */
function geste(m: Etat, i: number, g: number, duree: number, k: number): void {
  if (m.geste[i] !== g || !m.devance[i]) faire(m, i, g, duree, k); else m.devance[i] = 0;
}
const futur: Balle = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, effet: 0, porteur: -1 };
/** Le ballon libre va-t-il rencontrer quelqu'un dans les prochains pas ? Son geste part dès maintenant, pour que le corps dessiné soit au
 *  ballon à l'instant où la règle le joue. Rien d'autre ne change : ni tirage, ni trajectoire. */
function devancer(m: Etat): void {
  const b = m.balle, e = futur;
  e.x = b.x; e.y = b.y; e.z = b.z; e.vx = b.vx; e.vy = b.vy; e.vz = b.vz; e.effet = b.effet;
  for (let k = 1; k <= DEVANCE.tete; k++) {
    const x0 = e.x, y0 = e.y, ux = (avancer(e, PAS), e.x - x0), uy = e.y - y0, l2 = ux * ux + uy * uy + 1e-9;
    let qui = -1, tot = 9;
    for (let i = 0; i < N_J; i++) {
      const g = m.geste[i]; if (g === GESTE.auSol || g === GESTE.tacle || m.interdit[i] > k * PAS || m.rate[i]) continue;
      const ax = m.x[i] + m.vx[i] * k * PAS - x0, ay = m.y[i] + m.vy[i] * k * PAS - y0; if (Math.abs(ax) > 3 || Math.abs(ay) > 3) continue;
      const n = borne((ax * ux + ay * uy) / l2, 0, 1), d = hypot(n * ux - ax, n * uy - ay), mains = auxMains(m, i, e.x);
      const port = mains ? REGLES.debout : e.z > 1.3 ? REGLES.tete : i === m.recoit ? REGLES.receveur : REGLES.pied;
      if (d > port || e.z > 2.6 || (!mains && e.z > 2.4)) continue;
      if (n + d * 0.1 < tot) { tot = n + d * 0.1; qui = i; }
    }
    if (qui < 0) continue;
    const i = qui; if (m.geste[i] && !(m.geste[i] === GESTE.controle && e.z > 1.3)) return;
    if (auxMains(m, i, e.x)) lancerGeste(m, i, GESTE.capte, 0.5, borne(e.z - 1.1, -1, 1), DEVANCE.capte - k);
    // le receveur qui l'amortira de la poitrine saute de même : c'est le même élan
    else if (e.z > 1.3) { lancerGeste(m, i, GESTE.tete, 0.6, borne((e.z - 1.7) / 0.6, -1, 1), DEVANCE.tete - k); }
    else if (k <= DEVANCE.controle && hypot(e.vx, e.vy) > 5) lancerGeste(m, i, GESTE.controle, 0.35, 0, DEVANCE.controle - k);
    return;
  }
}
/** Lance d'avance le geste, déjà vieux de `pas` pas si le ballon arrive plus tôt que son contact. */
function lancerGeste(m: Etat, i: number, g: number, duree: number, k: number, pas: number): void {
  if (pas < 0) return;
  faire(m, i, g, duree, k); m.gesteT[i] = pas * PAS; m.devance[i] = 1;
}

/** Le joueur a le ballon : au pied, ou en main pour un gardien dans sa surface. */
function prendre(m: Etat, i: number): void {
  const b = m.balle, c = campDe(i), vite = hypot(b.vx, b.vy);
  if (m.passeur >= 0 && campDe(m.passeur) === c && m.passeur !== i) m.reussies[c as 0 | 1]++;
  b.porteur = i; m.dernier = i; m.recoit = m.vise = m.tireur = m.passeur = -1; m.possede = c; m.pense = c === ARSENAL ? 0.28 - 0.16 * m.niveau : 0; m.conduite = m.h[i];
  m.garde = c === PSG ? 0.6 : 0.35; m.pret = 0; m.coup = 0; b.effet = 0;
  m.mains = i % 11 === 0 && sens(c) * b.x < -L + TERRAIN.surfaceX && Math.abs(b.y) < TERRAIN.surfaceDemi ? 1 : 0;
  if (m.mains) { if (m.geste[i] !== GESTE.plongeon) geste(m, i, GESTE.capte, 0.5, borne(b.z - 1.1, -1, 1)); }
  else if (vite > 5 && !occupe(m, i) && !(b.z > 1.3 && m.geste[i] === GESTE.tete)) geste(m, i, GESTE.controle, 0.35, 0);
  evenement(m, EV.controle, i, b.x, b.y);
  if (c === PSG) {
    if (m.actif !== i) { m.actif = i; m.depuisActif = 0; m.prise = 0; }
    m.charge = 0;
    if (m.ordreT > 0) { m.ordreT = 0; if (relire(m, i)) jouerLu(m, i); }
  }
}
/** Le ballon frappe un corps et repart, amorti. */
function devier(m: Etat, i: number): void {
  const b = m.balle, dx = b.x - m.x[i], dy = b.y - m.y[i], d = Math.max(0.05, hypot(dx, dy)), v = 0.35 * hypot(b.vx, b.vy), a = atan2(dy, dx) + 0.5 * cloche(m);
  b.vx = cos(a) * v; b.vy = sin(a) * v; b.vz = Math.abs(b.vz) * 0.3 + 2.2 * tirage(m); b.effet = 0; b.z = Math.max(b.z, BALLE_R + 0.01);
  if (d < 0.45) { b.x = m.x[i] + dx / d * 0.45; b.y = m.y[i] + dy / d * 0.45; }
  m.dernier = i; m.recoit = m.vise = m.passeur = -1; m.interdit[i] = 0.25; prevoir(m); evenement(m, EV.rebond, i, b.x, b.y);
}
function compterCadre(m: Etat): void { if (m.tireur >= 0 && !m.cadre) { m.cadre = 1; m.cadres[campDe(m.tireur) as 0 | 1]++; } }
/** Le gardien touche-t-il ce ballon ? Rend 1 s'il l'a pris ou détourné. */
function arreter(m: Etat, i: number, d: number, rx: number, ry: number): number {
  const b = m.balle, c = campDe(i), s = sens(c), dive = m.geste[i] === GESTE.plongeon, v = hypot(b.vx, b.vy), vers = s * b.vx < -6;
  let port: number = REGLES.debout;
  if (dive) port = m.gesteK[i] * s * ry > 0 || Math.abs(ry) < 0.4 ? REGLES.debout + (REGLES.allonge - REGLES.debout + 0.3) * borne(m.gesteT[i] / 0.3, 0, 1) : 0.5;
  if (Math.abs(ry) > port || Math.abs(rx) > 0.6 || d > 1.8 || b.z > (dive ? 2.2 : 2.55)) return 0;
  if (m.rate[i]) return 0;
  m.rate[i] = 1;
  const tendu = Math.abs(ry) / port, p = REGLES.arret - 0.012 * Math.max(0, v - 16) - 0.28 * tendu * tendu * (vers ? 1 : 0) - (c === ARSENAL ? 0.06 * (1 - m.niveau) : 0.04);
  if (tirage(m) > p) return 0;
  const tir = m.tireur >= 0 && campDe(m.tireur) !== c && vers;
  if (tir) { compterCadre(m); evenement(m, EV.arret, i, b.x, b.y); if (v > 17) evenement(m, EV.occasion, m.tireur, b.x, b.y); }
  if (v < 12 || tirage(m) < 0.75 - 0.025 * (v - 12) - 0.35 * tendu) { prendre(m, i); return 1; }
  // détourné : autour du poteau, ou sur le côté devant lui
  const q = (b.y === m.y[i] ? b.y : ry) < 0 ? -1 : 1, dehors = q * b.y > 2.4 && tirage(m) < 0.55;
  b.vx = s * (dehors ? -3.5 : 3 + 4 * tirage(m)); b.vy = q * (dehors ? 9 : 4 + 4 * tirage(m)); b.vz = 1 + 2.5 * tirage(m); b.effet = 0;
  m.dernier = i; m.recoit = m.vise = m.passeur = -1; m.interdit[i] = 0.5; prevoir(m);
  return 1;
}
/** Tête : au but devant la cage, sinon dégagée ou remise à un coéquipier. */
function teter(m: Etat, i: number): void {
  const b = m.balle, c = campDe(i), s = sens(c), u = s * b.x, but = hypot(L - u, b.y);
  // le saut déjà lancé continue (une passe armée plus bas réécrit le geste)
  const deja = m.geste[i] === GESTE.tete && m.devance[i] ? m.gesteT[i] : 0;
  let lu = 0;
  if (c === PSG && m.ordreT > 0) { lu = relire(m, i); m.ordreT = 0; }
  if (lu === ORDRE.tir || (!lu && but < 15 && Math.abs(b.y) < 13)) {
    m.coup = COUP.tete; m.coupX = s * L; m.coupY = lu ? LU.y : (tirage(m) < 0.5 ? -1 : 1) * (1.2 + 1.8 * tirage(m)); m.coupZ = 0.3 + 1.6 * tirage(m); m.coupV = 13 + 3 * tirage(m); m.coupA = 0.09; m.coupVers = -1;
  } else {
    const vers = lu ? LU.vers : u < -25 ? -1 : meilleurePasse(m, i, 0.2);
    if (vers >= 0) { armerPasse(m, i, vers, m.x[vers], m.y[vers], false, 0.2, 0, 0.1); m.coupV = Math.min(m.coupV, 12); }
    else { m.coupX = borne(b.x + s * 16, 1 - L, L - 1); m.coupY = borne(b.y * 1.3 + 4 * cloche(m), 1 - H, H - 1); m.coupV = 11; m.coupA = 0.1; m.coupVers = -1; }
    m.coup = COUP.haute; m.coupZ = 0.3;
  }
  m.coupJ = i; m.coupEffet = 0; faire(m, i, GESTE.tete, 0.6, borne((b.z - 1.7) / 0.6, -1, 1)); m.gesteT[i] = deja; frapper(m);
}
/** Le ballon libre rencontre-t-il quelqu'un pendant ce pas ? Le premier rencontré est servi. */
function rencontres(m: Etat): void {
  const b = m.balle, ux = b.x - b.px, uy = b.y - b.py, l2 = ux * ux + uy * uy + 1e-9, v = hypot(b.vx, b.vy);
  if (v < 7) m.rate.fill(0);
  let qui = -1, tot = 9, dq = 0, rx = 0, ry = 0;
  for (let i = 0; i < N_J; i++) {
    if (m.interdit[i] > 0 || m.geste[i] === GESTE.auSol || m.geste[i] === GESTE.tacle) continue;
    const ax = m.x[i] - b.px, ay = m.y[i] - b.py; if (Math.abs(ax) > 3 || Math.abs(ay) > 3) continue;
    const k = borne((ax * ux + ay * uy) / l2, 0, 1), ex = k * ux - ax, ey = k * uy - ay, d = hypot(ex, ey);
    const mainsOk = auxMains(m, i, b.x);
    const port = mainsOk ? 1.8 : b.z > 1.3 ? REGLES.tete : i === m.recoit ? REGLES.receveur : REGLES.pied;
    if (d > port || b.z > 2.6 || (!mainsOk && b.z > 2.4) || (m.rate[i] && d > 0.34)) continue;
    if (k + d * 0.1 < tot) { tot = k + d * 0.1; qui = i; dq = d; rx = ex; ry = ey; }
  }
  if (qui < 0) return;
  const i = qui, c = campDe(i);
  if (auxMains(m, i, b.x)) { if (arreter(m, i, dq, rx, ry)) return; if (dq < 0.3 && v > 8 && b.z < 1.9 && tirage(m) < 0.8) devier(m, i); return; }
  const ennemi = m.tireur >= 0 ? campDe(m.tireur) !== c : m.passeur >= 0 && campDe(m.passeur) !== c, w = hypot(b.vx - m.vx[i], b.vy - m.vy[i]);
  if (m.rate[i]) { if (b.z < 1.85 && v > 4) devier(m, i); return; }
  m.rate[i] = 1;
  if (b.z > 1.3 && deLaPoitrine(m, i) && tirage(m) < 0.8) { prendre(m, i); return; }
  // le receveur fait écran de son corps : on ne lui prend pas le ballon sous le pied
  const ecran = ennemi && m.recoit >= 0 && hypot(m.x[m.recoit] - b.x, m.y[m.recoit] - b.y) < 2.5 ? (c === ARSENAL ? 0.1 + 0.5 * m.niveau : 0.8) : 1;
  if (b.z > 1.3) { if (tirage(m) < (ennemi ? 0.6 * ecran : 0.85)) teter(m, i); return; }
  let p = i === m.recoit ? 1.02 - Math.max(0, w - 21) * 0.05 : ennemi ? 1.2 - w / 27 : 1.1 - w / 32;
  if (m.tireur >= 0) p = w > 14 ? 0 : p; else if (ennemi && c === ARSENAL) p *= 0.1 + 0.6 * m.niveau;
  if (tirage(m) < p * ecran) prendre(m, i); else if (ecran === 1 && dq < 0.34 && v > 4) devier(m, i);
}

// --- ballon porté ---
/** Volée du gardien : part du geste où il lâche le ballon, hauteur où le pied le prend (m). */
export const VOLEE = { lache: 0.1, pied: 0.66 } as const;
function porter(m: Etat): void {
  const b = m.balle, i = b.porteur, h = m.h[i];
  if (m.phase !== PHASE.jeu && !m.mains) { b.vx = b.vy = b.vz = 0; return; }
  const v = m.v[i], lance = m.geste[i] === GESTE.touche;
  const d = m.mains ? (lance ? 0.05 : 0.32) : 0.42 + 0.035 * v * (1 + 0.8 * sin(m.pas * 0.28)), z = m.mains ? (lance ? 2.1 : m.geste[i] === GESTE.plongeon || m.geste[i] === GESTE.auSol ? 0.3 : 1.15) : BALLE_R;
  let x = m.x[i] + cos(h) * d, y = m.y[i] + sin(h) * d;
  // le ballon porté ne sort pas tout seul : le pouce n'a pas à viser la ligne
  if (!m.mains) { x = borne(x, 0.3 - L, L - 0.3); y = borne(y, 0.3 - H, H - 0.3); }
  else if (m.phase === PHASE.touche) y = borne(y, -H - 0.05, H + 0.05);
  const ex = x - b.x, ey = y - b.y, e = hypot(ex, ey), k = Math.min(0.35, (0.12 + v * PAS * 1.2) / Math.max(e, 1e-6));
  b.x += m.vx[i] * PAS * 0.65 + ex * k; b.y += m.vy[i] * PAS * 0.65 + ey * k;
  // dégagement à la volée : lâché des mains, il tombe de plus en plus vite jusqu'à la hauteur du pied
  const chute = m.mains && m.geste[i] === GESTE.degage ? borne((m.gesteT[i] / m.gesteD[i] - VOLEE.lache) / (CONTACT - VOLEE.lache), 0, 1) : 0;
  if (chute > 0) b.z = z + (VOLEE.pied - z) * chute * chute; else b.z += borne((z - b.z) * 0.25, -0.12, 0.12);
  b.vx = (b.x - b.px) / PAS; b.vy = (b.y - b.py) / PAS; b.vz = (b.z - b.pz) / PAS; b.effet = 0;
  if (!m.mains && hypot(b.x - m.x[i], b.y - m.y[i]) > 1.7) { lacher(m); return; }
  const s = sens(campDe(i));
  if (!m.mains && s * b.x > L - 0.9 && Math.abs(b.y) < 3.3 && !m.coup) {
    // arrivé devant la cage vide, le ballon est poussé au fond
    m.coup = COUP.tir; m.coupJ = i; m.coupX = s * L; m.coupY = b.y; m.coupZ = 0.3; m.coupV = 10; m.coupEffet = 0; m.coupA = 0; m.coupVers = -1; faire(m, i, GESTE.frappe, 0.5); frapper(m);
  }
}
function lacher(m: Etat): void { m.balle.porteur = -1; m.coup = 0; m.mains = 0; m.recoit = m.vise = m.tireur = m.passeur = -1; m.rate.fill(0); m.balle.vz = 0; if (m.balle.z < BALLE_R) m.balle.z = BALLE_R; prevoir(m); }
/** Duels debout autour du porteur. */
function duels(m: Etat): void {
  const b = m.balle, p = b.porteur, c = campDe(p); if (m.garde > 0 || m.mains) return;
  for (let j = 11 - 11 * c; j < 22 - 11 * c; j++) {
    if (occupe(m, j) || m.interdit[j] > 0 || m.gene[j] > 0) continue;
    const dx = m.x[j] - b.x, dy = m.y[j] - b.y, d = hypot(dx, dy), g = j % 11 === 0; if (d > (g ? 1.25 : 0.85)) continue;
    const dos = cos(m.h[p]) * (m.x[j] - m.x[p]) + sin(m.h[p]) * (m.y[j] - m.y[p]) < -0.15;
    let q: number = g ? 8 : REGLES.vol * (dos ? 0.3 : 1); if (!g && c === PSG) q *= 0.2 + 0.7 * m.niveau;
    // T1490 : le gardien se baisse d'abord et ne prend qu'à l'instant où ses mains arrivent, si le ballon est encore là
    if (g && m.geste[j] === GESTE.capte && m.devance[j]) { if (Math.abs(m.gesteT[j] - DEVANCE.capte * PAS) > PAS) continue; }
    else if (tirage(m) >= q * PAS) continue;
    else if (g) { if (!m.geste[j]) lancerGeste(m, j, GESTE.capte, 0.5, borne(b.z - 1.1, -1, 1), 0); continue; }
    evenement(m, g ? EV.arret : EV.tacle, j, b.x, b.y); m.gene[p] = 0.7; m.interdit[p] = 0.8; prendre(m, j); m.garde = 0.8; return;
  }
}
function tacles(m: Etat, i: number): void {
  const b = m.balle; if (m.alerte[i] || m.gesteT[i] > 0.35 || b.z > 0.6 || m.mains || m.phase !== PHASE.jeu) return;
  const aide = i === m.actif && campDe(i) === PSG;
  if (aide) {
    const dx = b.x - m.x[i], dy = b.y - m.y[i], d = hypot(dx, dy), w = hypot(m.vx[i], m.vy[i]);
    if (d > 0.2 && d < 3.5) { m.vx[i] += REGLES.suivi * (dx / d * w - m.vx[i]); m.vy[i] += REGLES.suivi * (dy / d * w - m.vy[i]); m.cap[i] = atan2(m.vy[i], m.vx[i]); }
  }
  const v = Math.max(0.1, hypot(m.vx[i], m.vy[i])), ux = m.vx[i] / v, uy = m.vy[i] / v, p = b.porteur;
  if (hypot(m.x[i] + 0.55 * ux - b.x, m.y[i] + 0.55 * uy - b.y) > (aide ? REGLES.porteeAide : 0.85) || (p >= 0 && campDe(p) === campDe(i))) return;
  m.alerte[i] = 1;
  if (p >= 0) {
    const dos = ux * cos(m.h[p]) + uy * sin(m.h[p]) > 0.5;
    if (tirage(m) > (dos ? REGLES.tacleDos : REGLES.tacle) * (campDe(i) === ARSENAL ? 0.45 + 0.6 * m.niveau : 1)) return;
    m.gene[p] = 0.9; m.interdit[p] = 0.8;
  }
  lacher(m); m.alerte[i] = 2; m.dernier = i; m.possede = campDe(i);
  const v2 = aide ? REGLES.reste : 4.5; b.vx = ux * v2 + cloche(m) * 0.6; b.vy = uy * v2 + cloche(m) * 0.6; prevoir(m); evenement(m, EV.tacle, i, b.x, b.y);
}

/** Avance les gestes ; le ballon part quand le pied arrive. Un coup dont le geste ou le ballon a été perdu est oublié. */
function gestes(m: Etat): void {
  const b = m.balle;
  if (m.coup && b.porteur !== m.coupJ) m.coup = 0;
  for (let i = 0; i < N_CORPS; i++) {
    m.gene[i] -= PAS; m.interdit[i] -= PAS;
    const g = m.geste[i]; if (!g) continue;
    m.gesteT[i] += PAS;
    if (g === GESTE.tacle) tacles(m, i);
    if (m.coup && m.coupJ === i && m.gesteT[i] >= m.gesteD[i] * (g === GESTE.touche ? CONTACT_TOUCHE : CONTACT)) {
      const arret = m.phase !== PHASE.jeu; frapper(m);
      if (arret) { m.possede = campDe(i); m.prenante = -1; changer(m, PHASE.jeu); }
    }
    if (m.gesteT[i] < m.gesteD[i]) continue;
    if (g === GESTE.capte && b.porteur === i && m.mains) m.gesteT[i] = m.gesteD[i];
    else if (g === GESTE.tacle && m.alerte[i] !== 2) faire(m, i, GESTE.auSol, 0.9, m.gesteK[i]);
    else if (g === GESTE.plongeon) faire(m, i, GESTE.auSol, 0.55, m.gesteK[i]);
    else if (g === GESTE.auSol && b.porteur === i && m.mains) faire(m, i, GESTE.capte, 0.5);
    else { m.geste[i] = GESTE.aucun; m.gesteT[i] = m.gesteD[i] = m.gesteK[i] = 0; if (g === GESTE.tacle || g === GESTE.plongeon) m.alerte[i] = 0; }
  }
}

// --- sorties et remises ---
function marquer(m: Etat): void {
  const b = m.balle, camp = b.x > 0 ? PSG : ARSENAL, k = m.nButs; compterCadre(m);
  // -1 : personne ne l'a touché
  const t = m.tireur >= 0 && campDe(m.tireur) === camp ? m.tireur : m.dernier;
  m.score[camp]++;
  if (k < m.buts.length) { m.buts[k] = t; m.butsMin[k] = m.minute; m.butsCamp[k] = camp; m.nButs++; }
  m.fete = t >= 0 && campDe(t) === camp ? t : camp * 11 + 9; if (m.fete % 11 === 0) m.fete = camp * 11 + 9;
  m.remise.x = m.remise.y = 0; m.remise.camp = 1 - camp; m.recoit = m.vise = -1; m.ordreT = 0;
  evenement(m, EV.but, t, b.x, b.y); siffler(m); changer(m, PHASE.but);
}
function sorties(m: Etat): void {
  const b = m.balle; if (m.dansBut) { marquer(m); return; }
  const fond = Math.abs(b.x) > L + BALLE_R; if (!fond && Math.abs(b.y) <= H + BALLE_R) return;
  const r = m.remise, der = Math.max(0, campDe(Math.max(0, m.dernier))), sx = b.x < 0 ? -1 : 1, sy = b.y < 0 ? -1 : 1;
  if (!fond) { r.x = borne(b.x, 1 - L, L - 1); r.y = sy * (H + 0.02); r.camp = 1 - der; m.sortant = PHASE.touche; }
  else {
    const defend = sx > 0 ? ARSENAL : PSG;
    if (m.tireur >= 0 && Math.abs(b.y) < TERRAIN.butDemi + 1.5 && b.z < TERRAIN.butH + 1.2) evenement(m, EV.occasion, m.tireur, b.x, b.y);
    if (der === defend) { r.x = sx * (L - 0.3); r.y = sy * (H - 0.3); r.camp = 1 - defend; m.sortant = PHASE.corner; }
    else { r.x = sx * (L - TERRAIN.petiteX); r.y = sy * 5; r.camp = defend; m.sortant = PHASE.renvoi; }
  }
  m.recoit = m.vise = m.passeur = -1; m.ordreT = 0; m.prenante = -1;
  evenement(m, EV.sortie, m.dernier, b.x, b.y); changer(m, PHASE.sortie);
}
function ouvrirRemise(m: Etat): void {
  const r = m.remise, c = r.camp; poserBalle(m, r.x, r.y); let un = c * 11, d1 = 1e9, deux = -1, d2 = 1e9, trois = -1;
  if (m.sortant !== PHASE.renvoi) for (let i = c * 11 + 1; i < c * 11 + 11; i++) {
    const k = i - c * 11, d = hypot(m.x[i] - r.x, m.y[i] - r.y) + (m.sortant === PHASE.corner && k !== 8 && k !== 10 ? 500 : 0);
    if (d < d1) { trois = deux; deux = un; d2 = d1; un = i; d1 = d; } else if (d < d2) { trois = deux; deux = i; d2 = d; }
  }
  m.prenante = un; m.couvre[c] = deux; m.chasse[c] = trois < 0 ? deux : trois; m.possede = c; m.appel.fill(0);
  if (c === PSG) { m.actif = un; m.depuisActif = 0; m.prise = 1; }
  m.ordreT = m.ordreN = 0; changer(m, m.sortant);
}
/** Joue la remise d'office : Arsenal, ou un joueur du PSG qui n'a rien tracé. */
function jouerRemise(m: Etat, i: number): void {
  const c = campDe(i), base = c * 11, a = c === PSG ? 0.03 : 0.05 - 0.02 * m.niveau;
  if (m.phase === PHASE.corner) {
    const n = tirage(m), vers = base + (n < 0.3 ? 2 : n < 0.55 ? 3 : n < 0.8 ? 9 : 5);
    armerPasse(m, i, vers, m.x[vers], m.y[vers], true, 0.5, 15 * cloche(m), a); return;
  }
  const vers = meilleurePasse(m, i, 0.15);
  if (vers < 0) armerPasse(m, i, base + 6, m.x[base + 6], m.y[base + 6], false, 0.4, 0, a); else donner(m, i, vers, a);
}
/** Le preneur est au ballon : il attend le trait, ou joue seul. */
function attendre(m: Etat, delai: number): void {
  const i = m.prenante, c = campDe(i); m.pret += PAS;
  if (m.coup) return;
  if (c === PSG) {
    if (m.ordreN > 0) { const lu = relire(m, i); m.ordreN = 0; if (lu) { jouerLu(m, i); return; } }
    if (m.pret < REGLES.auto) return;
  } else if (m.pret < delai) return;
  jouerRemise(m, i);
}
function jeu(m: Etat): void {
  const b = m.balle; m.t += PAS; m.garde -= PAS; m.ordreT -= PAS; m.vol += PAS;
  const c = b.porteur >= 0 ? campDe(b.porteur) : m.possede; m.possession[c as 0 | 1] += PAS;
  m.minute = Math.min(45 * m.periode, Math.floor((m.periode - 1) * 45 + 45 * m.t / PERIODE_S));
  if (b.porteur >= 0 && m.mains && !m.coup) {
    m.pret += PAS; if (m.pret > (c === PSG ? 4 : 1.7)) jouerRemise(m, b.porteur);
  }
  // on ne siffle pas pendant un tir ni devant la cage, trois secondes de plus au maximum
  if (m.t < PERIODE_S || (m.t < PERIODE_S + 3 && (m.tireur >= 0 || (Math.abs(b.x) > 34 && !m.mains)))) return;
  m.recoit = m.vise = m.tireur = -1; m.coup = 0; if (b.porteur >= 0) { b.porteur = -1; m.mains = 0; }
  siffler(m); evenement(m, m.periode === 1 ? EV.periode : EV.fin, -1, 0, 0); changer(m, m.periode === 1 ? PHASE.miTemps : PHASE.fin);
}

/** Gestes, ballon, contacts et règle, une fois les corps déplacés. */
export function arbitrer(m: Etat): void {
  const b = m.balle, avant = m.phase; gestes(m);
  if (b.porteur >= 0) { if (m.phase === PHASE.jeu && b.porteur >= 0) duels(m); if (b.porteur >= 0) porter(m); }
  else if (m.phase === PHASE.jeu || m.phase === PHASE.sortie || m.phase === PHASE.but || m.phase === PHASE.miTemps || m.phase === PHASE.fin) {
    if (--m.prevuDans <= 0) prevoir(m);
    volLibre(m);
    if (m.phase === PHASE.jeu) { rencontres(m); if (m.recoit >= 0 && hypot(b.vx, b.vy) < 2) m.recoit = m.vise = -1; if (b.porteur < 0) sorties(m); if (b.porteur < 0 && m.phase === PHASE.jeu) devancer(m); }
  }
  if (m.phase === avant) m.phaseT += PAS;
  switch (m.phase) {
    case PHASE.entree: if (m.phaseT >= REGLES.entree) engager(m, PSG); break;
    case PHASE.engagement: if (b.porteur < 0 && m.phaseT > 0.8) { b.porteur = m.prenante; siffler(m); } if (b.porteur >= 0) attendre(m, 0.5); break;
    case PHASE.jeu: jeu(m); break;
    case PHASE.sortie: if (m.phaseT >= REGLES.sortie) ouvrirRemise(m); break;
    case PHASE.touche: case PHASE.corner: case PHASE.renvoi: {
      const i = m.prenante;
      // un preneur gêné en route joue quand même au bout de huit secondes : aucune remise ne reste en plan
      if (b.porteur < 0 && !occupe(m, i) && ((hypot(m.x[i] - b.x, m.y[i] - b.y) < 0.95 && m.v[i] < 1.5) || m.phaseT > 8)) { b.porteur = i; m.dernier = i; m.mains = m.phase === PHASE.touche ? 1 : 0; }
      if (b.porteur === i) attendre(m, m.phase === PHASE.corner ? 2.2 : m.phase === PHASE.touche ? 0.6 : 1.1);
      break;
    }
    case PHASE.but: if (m.phaseT >= REGLES.but) engager(m, m.remise.camp); break;
    case PHASE.miTemps: if (m.phaseT >= REGLES.miTemps) { m.periode = 2; m.t = 0; engager(m, ARSENAL); } break;
  }
}
