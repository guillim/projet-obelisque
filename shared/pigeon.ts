// T1323 : le jeu du pigeon, règle seule (ni rendu, ni hasard du moteur, ni allocation par pas). On est un pigeon perché sur une branche de
// platane de la rue de Maubeuge, au-dessus du trottoir ; on vise la tête des passants. Repère du jeu : `s`, mètres le long de la branche,
// du tronc (0) vers la façade ; `d`, mètres le long du trottoir, le long du regard du pigeon ; `z`, hauteur au-dessus du trottoir.
// Tout ce que fait un passant est tiré d'une graine : même graine, mêmes gestes, même partie. Dessin et commandes : client/src/jeu/pigeon*.ts.
import * as det from './maths';

/** Le platane : pied du tronc, dans le lieu `maubeuge1` ; A, sens de la branche (vers la façade ouest) ; V, sens du regard (vers le nord). */
export const ARBRE = { x: 765.2, y: 1706.4, lieu: 'maubeuge1' };
export const A = { x: -0.8796, y: 0.4756 }, V = { x: 0.4756, y: 0.8796 };
/** Point du jeu d'une place (s, d). */
export function versRue(s: number, d: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = ARBRE.x + A.x * s + V.x * d; out.y = ARBRE.y + A.y * s + V.y * d; return out;
}
/** La façade est à FACADE m du tronc, le caniveau à CANIVEAU m de l'autre côté. */
export const FACADE = 3.7, CANIVEAU = 1.4;

/** Dessus de la branche ; hauteur d'où la fiente part ; butées du pigeon sur la branche. */
export const BRANCHE_Z = 6.1, LACHER_Z = 6.06, BUTEE = [0.7, 3.25] as const;
export const G = 9.81;
/** L'accroupi, puis le temps que la queue retombe : le pigeon ne bouge pas pendant les deux. */
export const ACCROUPI = 0.5, RELEVE = 0.16;
/** Le ventre : COUPS coups, un de plus toutes les RECHARGE s. */
export const COUPS = 3, RECHARGE = 1.7;
export const DUREE = 60;
/** Le pas de côté : vitesse et accélération. */
const ALLURE = 1.7, NERF = 14;

/** Tête et épaules d'un passant debout : hauteurs du bas et du haut (m), rayon où la fiente touche (sa propre largeur comprise). */
export const TETE = { bas: 1.5, haut: 1.76, r: 0.235 }, EPAULES = { bas: 1.32, haut: 1.46, r: 0.34 };
/** Le parapluie ouvert : hauteur et rayon de la toile. */
export const PARAPLUIE = { z: 2.08, r: 0.56 };
/** Temps de chute du lâcher à une hauteur. */
export const chute = (z: number): number => Math.sqrt(2 * (LACHER_Z - z) / G);
/** De l'appui au milieu de la tête. */
export const DELAI = ACCROUPI + chute((TETE.bas + TETE.haut) / 2);

export const MARCHE = 0, COURT = 1, ARRET = 2, ABRI = 3;
/** Un passant : il marche, il court, il marche et s'arrête quelques secondes, ou il marche sous un parapluie. */
export type Genre = 0 | 1 | 2 | 3;
/** Ce que vaut une tête : en marchant, en courant, à l'arrêt ; une épaule ; une tête déjà servie, qui peste encore. */
export const POINTS = { marche: 100, court: 250, arret: 50, epaule: 25, encore: 10 }, COMBO_MAX = 5;
/** Le passant touché : il sursaute, se tient les cheveux, lève la tête et le poing, puis repart. */
export const REACTION = { sursaut: 0.45, cheveux: 1.35, poing: 2.9 };

export const PASSANTS = 12;
/** Un passant entre à ENTREE m devant (ou derrière, pour qui va dans le sens du regard) et sort de l'autre côté. */
export const ENTREE = { devant: 11, derriere: -6 };
export interface Passant {
  la: boolean; n: number; genre: Genre; s: number; d: number; /** place au pas précédent */ s0: number; d0: number;
  /** +1 : il va dans le sens du regard ; -1 : il vient vers le pigeon. */ sens: 1 | -1;
  /** allure choisie, allure du moment */ v: number; va: number; /** sa ligne sur le trottoir */ ligne: number;
  /** où il s'arrête, combien de temps, ce qui reste (-1 : pas encore arrêté) */ halte: number; pause: number; reste: number;
  /** s depuis qu'il est touché à la tête, -1 sinon ; tache sur la tête ou l'épaule */ touche: number; tache: 0 | 1 | 2; /** couleur, corps */ look: number;
}
export interface Fiente { la: boolean; s: number; d: number; z: number; vz: number; z0: number }
export const SOL = 0, SUR_TETE = 1, SUR_EPAULE = 2, SUR_TOILE = 3;
/** Ce qu'une fiente a touché ; `n` : numéro croissant, le client lit les nouveaux. */
export interface Coup { n: number; quoi: 0 | 1 | 2 | 3; qui: number; s: number; d: number; z: number; points: number; combo: number }
export const COUPS_GARDES = 8;
export interface Partie {
  graine: number; h: number; t: number; fini: boolean;
  s: number; s0: number; vs: number; /** s depuis l'appui, -1 : au repos */ geste: number; lache: boolean;
  ventre: number; tires: number;
  score: number; tetes: number; epaules: number; combo: number; meilleur: number;
  passants: Passant[]; fientes: Fiente[]; coups: Coup[]; nCoups: number; prochain: number; entres: number;
}

const passantVide = (): Passant => ({ la: false, n: 0, genre: 0, s: 0, d: 0, s0: 0, d0: 0, sens: 1, v: 0, va: 0, ligne: 0, halte: 0, pause: 0, reste: -1, touche: -1, tache: 0, look: 0 });
export function nouvellePartie(graine: number): Partie {
  const p: Partie = {
    graine: 0, h: 0, t: 0, fini: false, s: 0, s0: 0, vs: 0, geste: -1, lache: false, ventre: 0, tires: 0, score: 0, tetes: 0, epaules: 0, combo: 0, meilleur: 0,
    passants: Array.from({ length: PASSANTS }, passantVide), fientes: Array.from({ length: 4 }, () => ({ la: false, s: 0, d: 0, z: 0, vz: 0, z0: 0 })),
    coups: Array.from({ length: COUPS_GARDES }, () => ({ n: -1, quoi: 0 as const, qui: 0, s: 0, d: 0, z: 0, points: 0, combo: 0 })), nCoups: 0, prochain: 0, entres: 0,
  };
  return recommencer(p, graine);
}
/** Remet la même partie à zéro (REJOUER ne crée rien). */
export function recommencer(p: Partie, graine: number): Partie {
  p.graine = graine >>> 0; p.h = (graine >>> 0) || 1; p.t = 0; p.fini = false; p.s = p.s0 = 2; p.vs = 0; p.geste = -1; p.lache = false; p.ventre = COUPS; p.tires = 0;
  p.score = p.tetes = p.epaules = p.combo = p.meilleur = 0; p.nCoups = 0; p.entres = 0;
  for (const q of p.passants) q.la = false;
  for (const f of p.fientes) f.la = false;
  for (const c of p.coups) c.n = -1;
  // la rue n'est pas vide au premier regard : trois passants sont déjà en chemin
  for (let k = 0; k < 3; k++) entrer(p, 2.5 + 3 * k);
  p.prochain = 1.2; return p;
}
function tirer(p: Partie): number {
  p.h = (p.h + 0x6d2b79f5) | 0; let t = p.h;
  t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
/** Les lignes du trottoir, du tronc à la façade ; l'arrêt est au milieu (téléphone) ou devant la façade (il regarde la vitre). */
const LIGNES = [0.85, 1.45, 2.05, 2.65, 3.2];
/** Secondes entre deux entrées au temps t : la rue se remplit. */
export const cadence = (t: number): number => 2.5 - 1.35 * Math.min(1, t / 45);

/** Un nouveau passant, déjà `avance` mètres sur son chemin ; rien si la rue est pleine. */
function entrer(p: Partie, avance = 0): void {
  let q: Passant | null = null;
  for (let j = 0; j < p.passants.length; j++) { const c = p.passants[j]; if (!c.la) { q = c; break; } }
  // les tirages se font même rue pleine : la suite de la partie n'en dépend pas
  const a = tirer(p), b = tirer(p), c = tirer(p), e = tirer(p), f = tirer(p), g = tirer(p), h = tirer(p);
  if (!q) return;
  const dur = Math.min(1, p.t / 40), coureur = 0.14 + 0.16 * dur, abri = 0.07 + 0.09 * dur;
  q.genre = a < coureur ? COURT : a < coureur + abri ? ABRI : a < coureur + abri + 0.22 ? ARRET : MARCHE;
  q.la = true; q.n = p.entres++; q.look = Math.floor(h * 4096);
  // un coureur arrive de face : on le voit venir de loin ; dans le dos du pigeon il passerait sans laisser le temps de viser
  q.sens = q.genre === COURT ? -1 : b < 0.58 ? -1 : 1;
  q.v = q.genre === COURT ? 2.5 + 0.5 * c : 1.05 + 0.4 * c; q.va = q.v;
  q.d = q.d0 = (q.sens < 0 ? ENTREE.devant : ENTREE.derriere) + q.sens * avance;
  q.halte = -0.5 + 4 * e; q.pause = 3 + 3 * f; q.reste = -1; q.touche = -1; q.tache = 0;
  // la ligne la moins gênée, à partir de celle qui est tirée
  let mieux = 0, pire = Infinity;
  for (let k = 0; k < LIGNES.length; k++) {
    const i = (Math.floor(g * LIGNES.length) + k) % LIGNES.length; let n = 0;
    for (let j = 0; j < p.passants.length; j++) { const o = p.passants[j]; if (o !== q && o.la && Math.abs(o.ligne - LIGNES[i]) < 0.5) n += o.sens === q.sens && Math.abs(o.v - q.v) < 0.5 ? (Math.abs(o.d - q.d) < 2 ? 3 : 0.4) : 1; }
    if (n < pire - 1e-9) { pire = n; mieux = i; }
  }
  q.ligne = q.s = q.s0 = LIGNES[mieux];
}

/** Arrêté maintenant (halte ou réaction) : il vaut moins. */
export const immobile = (q: Passant): boolean => q.va < 0.25;

function marcher(p: Partie, q: Passant, dt: number): void {
  q.s0 = q.s; q.d0 = q.d;
  let but = q.v;
  if (q.touche >= 0) { q.touche += dt; if (q.touche < REACTION.poing) but = 0; else q.touche = -1; }
  else if (q.genre === ARRET && q.reste !== 0) {
    if (q.reste < 0 && (q.d - q.halte) * q.sens >= -0.35) q.reste = q.pause;
    if (q.reste > 0) { but = 0; q.reste = Math.max(0, q.reste - dt); }
  }
  // il ne traverse personne : quelqu'un de plus lent ou d'en face, sur sa ligne, se contourne du côté libre
  let cible = q.ligne;
  if (but > 0) for (let j = 0; j < p.passants.length; j++) { const o = p.passants[j];
    if (o === q || !o.la) continue;
    const devant = (o.d - q.d) * q.sens; if (devant < -0.45 || devant > 2.4) continue;
    if (o.sens === q.sens && o.va >= q.va - 0.05 && devant > 0.6) continue;
    const de = o.s - cible; if (Math.abs(de) > 0.52) continue;
    const gauche = o.s - 0.56, droite = o.s + 0.56;
    cible = (o.s > q.s && gauche > 0.72) || droite > 3.3 ? gauche : droite;
    if (devant > 0 && devant < 0.55 && Math.abs(o.s - q.s) < 0.4) but = Math.min(but, 0.35);
  }
  const k = q.genre === COURT ? 5 : 3.2;
  q.va += Math.max(-k * 1.6 * dt, Math.min(k * dt, but - q.va));
  q.d += q.sens * q.va * dt;
  if (q.va > 0.2) q.s += Math.max(-0.75 * dt, Math.min(0.75 * dt, cible - q.s));
  if (q.sens < 0 ? q.d < ENTREE.derriere : q.d > ENTREE.devant) q.la = false;
}

/** Le plus près que la fiente passe de l'axe d'un corps pendant qu'elle traverse [bas, haut], au cours du pas (les deux bougent) ; Infinity si elle n'y est pas.
 *  `OU.k` : le moment du plus près, de 0 à 1. */
const OU = { k: 0 };
function passe(f: Fiente, q: Passant, bas: number, haut: number): number {
  const h = f.z0 - f.z; if (h <= 0 || f.z0 <= bas || f.z > haut) return Infinity;
  const k0 = Math.max(0, (f.z0 - haut) / h), k1 = Math.min(1, (f.z0 - bas) / h);
  const ax = q.s0 - f.s, ay = q.d0 - f.d, bx = q.s - q.s0, by = q.d - q.d0, n = bx * bx + by * by;
  const k = Math.max(k0, Math.min(k1, n > 1e-12 ? -(ax * bx + ay * by) / n : k0));
  OU.k = k; return det.hypot(ax + bx * k, ay + by * k);
}
function noter(p: Partie, quoi: 0 | 1 | 2 | 3, qui: number, f: Fiente, z: number, points: number): void {
  const c = p.coups[p.nCoups % COUPS_GARDES];
  c.n = p.nCoups++; c.quoi = quoi; c.qui = qui; c.s = f.s; c.d = f.d; c.z = z; c.points = points; c.combo = p.combo; f.la = false;
}
function tomber(p: Partie, f: Fiente, dt: number): void {
  f.z0 = f.z; f.vz += G * dt; f.z -= (f.vz - G * dt / 2) * dt;
  for (let i = 0; i < p.passants.length; i++) {
    const q = p.passants[i]; if (!q.la) continue;
    if (q.genre === ABRI && q.touche < 0 && passe(f, q, PARAPLUIE.z - 0.02, PARAPLUIE.z) < PARAPLUIE.r) { p.combo = 0; noter(p, SUR_TOILE, i, f, PARAPLUIE.z, 0); return; }
    if (passe(f, q, TETE.bas, TETE.haut) < TETE.r) {
      if (q.touche >= 0) { p.score += POINTS.encore; noter(p, SUR_TETE, i, f, TETE.haut, POINTS.encore); return; }
      const base = immobile(q) ? POINTS.arret : q.genre === COURT ? POINTS.court : POINTS.marche;
      p.combo = Math.min(COMBO_MAX, p.combo + 1); p.meilleur = Math.max(p.meilleur, p.combo); p.tetes++;
      const pts = base * p.combo; p.score += pts; q.touche = 0; q.tache = 1;
      noter(p, SUR_TETE, i, f, TETE.haut, pts); return;
    }
    if (q.touche < 0 && passe(f, q, EPAULES.bas, EPAULES.haut) < EPAULES.r) { p.epaules++; p.score += POINTS.epaule; if (!q.tache) q.tache = 2; noter(p, SUR_EPAULE, i, f, EPAULES.haut, POINTS.epaule); return; }
  }
  if (f.z <= 0.01) { f.z = 0; p.combo = 0; noter(p, SOL, -1, f, 0, 0); }
}

/** Secondes entières qui restent ; 0, jamais moins, quand la dernière fiente finit sa chute après la fin. */
export const restant = (p: Partie): number => Math.max(0, Math.ceil(DUREE - p.t - 1e-6));
/** L'appui sur le bouton : faux si le ventre est vide, si un geste est en cours ou si la partie est finie. */
export function appuyer(p: Partie): boolean {
  if (p.fini || p.geste >= 0 || p.ventre < 1 || p.t >= DUREE) return false;
  p.geste = 0; p.lache = false; p.ventre -= 1; p.tires++; p.vs = 0; return true;
}
/** Un pas de `dt` s ; `cote` : de -1 (vers le tronc) à 1 (vers la façade). Au bout des 60 s, une fiente déjà partie finit sa chute. */
export function avancer(p: Partie, dt: number, cote: number): void {
  if (p.fini) return;
  p.t += dt; p.s0 = p.s;
  if (p.ventre < COUPS) p.ventre = Math.min(COUPS, p.ventre + dt / RECHARGE);
  if (p.geste >= 0) {
    p.geste += dt; p.vs = 0;
    if (!p.lache && p.geste >= ACCROUPI) {
      p.lache = true;
      for (let j = 0; j < p.fientes.length; j++) { const f = p.fientes[j]; if (!f.la) { f.la = true; f.s = p.s; f.d = 0; f.z = f.z0 = LACHER_Z; f.vz = 0; break; } }
    }
    if (p.geste >= ACCROUPI + RELEVE) p.geste = -1;
  } else {
    const but = Math.max(-1, Math.min(1, cote)) * ALLURE;
    p.vs += Math.max(-NERF * dt, Math.min(NERF * dt, but - p.vs)); p.s += p.vs * dt;
    if (p.s < BUTEE[0]) { p.s = BUTEE[0]; p.vs = 0; } else if (p.s > BUTEE[1]) { p.s = BUTEE[1]; p.vs = 0; }
  }
  for (let j = 0; j < p.passants.length; j++) { const q = p.passants[j]; if (q.la) marcher(p, q, dt); }
  let enLair = p.geste >= 0 && !p.lache;
  for (let j = 0; j < p.fientes.length; j++) { const f = p.fientes[j]; if (f.la) { tomber(p, f, dt); enLair ||= f.la; } }
  p.prochain -= dt; if (p.prochain <= 0) { entrer(p); p.prochain += cadence(p.t); }
  if (p.t >= DUREE && !enLair) { p.t = DUREE; p.fini = true; }
}

/** La rue continue pendant l'aide et la carte de fin : les passants vont leur chemin, le chronomètre et le pigeon ne bougent pas. */
export function flaner(p: Partie, dt: number): void {
  p.s0 = p.s; p.vs = 0;
  for (let j = 0; j < p.passants.length; j++) { const q = p.passants[j]; if (q.la) marcher(p, q, dt); }
  p.prochain -= dt; if (p.prochain <= 0) { entrer(p); p.prochain += cadence(p.t); }
}

// ------------------------------------------------------------------ record du téléphone
export const CLE_RECORD_PIGEON = 'obelisque.pigeon';
export interface RecordPigeon { score: number; tetes: number; combo: number; /** aide déjà lue */ vu: boolean; /** une partie finie au moins : 0 point est alors un record */ joue?: boolean }
export function lireRecordPigeon(texte: string | null): RecordPigeon {
  let o: unknown = null; try { o = JSON.parse(texte ?? 'null'); } catch { /* abîmé : comme s'il n'y en avait pas */ }
  const n = (o && typeof o === 'object' ? o : {}) as Partial<RecordPigeon>, dans = (v: unknown, max: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
  return { score: dans(n.score, 60000), tetes: dans(n.tetes, 60), combo: dans(n.combo, COMBO_MAX), vu: n.vu === true, ...((n.joue === true || dans(n.score, 60000) > 0) && { joue: true }) };
}
/** Le record après une partie ; `neuf` : le score est battu. */
export function noterRecord(r: RecordPigeon, p: Pick<Partie, 'score' | 'tetes' | 'meilleur'>): { r: RecordPigeon; neuf: boolean } {
  const neuf = p.score > r.score;
  return { neuf, r: { score: Math.max(r.score, p.score), tetes: Math.max(r.tetes, p.tetes), combo: Math.max(r.combo, p.meilleur), vu: true, joue: true } };
}
