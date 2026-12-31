// T1227 : le cerveau des réactions visibles. Qui réagit, comment et quand, selon sa nuance de caractère ; le corps les montre
// (personnages/reaction.ts). Pur, déterministe, sans rendu, sans clé de joueur : le sujet et la cause sont des points, pour les foules
// (T1228) et entre PNJ (T1229). Tirages d'un flux à soi (jamais Mind.r) ; rien n'est alloué dans un pas.
import * as det from '../maths';
import { C_BAGARREUR, C_GARDE, C_PEUREUX } from './memoire';
import * as G from './reaction-genres';

export const N_TIMIDE = 0, N_JOVIAL = 1, N_GRINCHEUX = 2, N_CURIEUX = 3, N_PRESSE = 4;
/** Parts des nuances, sur 100 : timide, jovial, grincheux, curieux, pressé. */
export const PARTS = [20, 18, 15, 22, 25] as const;

/** Durées (s) de chaque genre ; bras croisés et figé sont tirés dans leur intervalle. */
export const DUREE: readonly number[] = [0, 0.6, 0.8, 1.5, 1.2, 1.2, 1.4, 0.7, 0.6, 0.7, 3, 0.9, 1.5, 2.5];
// T1230, empoignade : il avance à PRISE_V au plus APPROCHE_S jusqu'à PRISE_M (les corps s'arrêtent à 0,8 m l'un de l'autre), finit d'avancer jusqu'à SERRE_M,
// tient TENUE_S, repousse. S'écarter au-delà de ECHAPPE_M, ou partir à FUITE_V, défait la prise aussitôt.
export const PRISE_M = 0.9, PRISE_V = 1.3, APPROCHE_S = 1, TENUE_S = 1, SERRE_M = 0.82, ECHAPPE_M = 1.1, FUITE_V = 0.7;
export const FIGE_MIN = 0.8, FIGE_MAX = 1.6, BRAS_MIN = 2, BRAS_MAX = 5;

export const CROISE_M = 4, PRES_M = 2.4, OUBLI_M = 6;   // m : coup d'œil, puis yeux baissés (salut du jovial) ; au-delà, rencontre finie
export const VITE = 3.5, VITE_M = 3;                    // m/s, m : qui arrive droit et vite
export const EPAULE_M = 0.8, TOUCHE_M = 0.6;            // m : passer tout près, toucher
export const PLANTE_M = 1.2, LACHE_M = 1.8;             // m : planté là (hystérésis)
export const PLANTE_V = 0.4, REPART_V = 1;              // m/s : arrêté ; il repart
export const VENU_V = 0.3;                              // m/s : la cause vient d'elle-même vers moi ; sinon c'est moi qui suis venu
export const VENU_M = 0.2;                              // m : chemin fait de lui-même vers moi pour que le temps planté compte
export const PARTI_M = 3, PARTI_S = 5;                  // m, s : vraiment parti ; la séquence du planté peut recommencer
export const FACE_M = 1.7, FACE_V = 1.2;                // m, m/s : à l'arrêt, il se tourne vers qui vient lentement
export const SUIT_M = 4, SUIT_T = 4;                    // m, s : suivi de près dans le dos
export const BRUIT_M = 10;                              // m : coup vu ou bruit fort
export const AUTO_V = 6, AUTO_M = 2.2;                  // m/s, m : voiture rapide qui rase
export const COINCE_M = 3;                              // m : un craintif acculé devant qui l'a frappé
export const REPOS_SOCIAL = 8, REPOS_ALEA = 4;          // s entre deux réactions sociales d'une personne
export const REPOS_REFLEXE = 2.5;                       // s entre deux sursauts, reculs, protections
export const TIENT_S = 2;                                // s : un interposé tient sa place
export const PLAFOND = 3;                               // réactions sociales à la fois pour une même cause

/** Ce que demande la réaction aux pieds : rien, se tourner sur place, faire un pas, presser le pas (sans consigne de marche). */
export const O_RIEN = 0, O_FACE = 1, O_PAS = 2, O_PRESSE = 3;

/** Nuance d'une personne : fonction pure de son rang et de la graine. */
export function nuanceDe(cle: number, graine = 1904): number {
  let h = Math.imul(cle + 1, 0x9E3779B1) ^ Math.imul(graine | 0, 0x85EBCA6B);
  h = Math.imul(h ^ (h >>> 16), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 13), 0x297A2D39);
  let t = ((h ^ (h >>> 16)) >>> 0) % 100;
  for (let n = 0; n < PARTS.length; n++) if ((t -= PARTS[n]) < 0) return n;
  return N_PRESSE;
}

/** Celui qui réagit. `garde` : personnage à la conduite gardée. */
export interface Sujet { x: number; y: number; h: number; v: number; caractere: number; nuance: number; enfant: boolean; garde: boolean; masque: number }
export const makeSujet = (): Sujet => ({ x: 0, y: 0, h: 0, v: 0, caractere: C_GARDE, nuance: N_PRESSE, enfant: false, garde: false, masque: 0 });
/** La cause : un joueur ou un passant ; `id` la distingue (repos, plafond) ; `rancune` : un craintif en garde un mauvais souvenir. */
export interface Acteur { id: number; x: number; y: number; vx: number; vy: number; rancune: boolean;
  /** T1230 : pris par autre chose (geste, chute, engin, étreinte) : on ne l'empoigne pas */ occupe: boolean }
export const makeActeur = (): Acteur => ({ id: -99, x: 0, y: 0, vx: 0, vy: 0, rancune: false, occupe: false });

/** Réaction en cours (genre, t, d, vers : lus par le corps) et tout ce que la personne retient pour la suite. */
export interface Reac {
  genre: number; t: number; d: number; vers: number;
  r: number; acteur: number; dist: number;
  reposS: number; reposR: number;
  vu: number;                                     // rencontre en cours : 1 coup d'œil donné, 2 près (salut)
  /** s depuis qu'il a été à l'arrêt ; s planté devant lui ; étapes faites de la séquence du planté (0 à 3) ; s de suivi, et son étape */
  debout: number; plante: number; averti: number; suit: number; etapeS: number;
  /** la cause est venue d'elle-même près de lui, et le chemin qu'elle a fait (au plus VENU_M) ; contre qui la séquence a été jouée, et depuis combien de s il est parti */
  venu: boolean; pas: number; seq: number; loin: number;
  attend: number; suivant: number; suivantD: number; suivantPasse: boolean;
  ordre: number; ot: number; ox: number; oy: number; ov: number; ofh: number; ofa: boolean;
  /** vrai un seul pas : la bourrade qui suit l'empoignade */
  pousse: boolean;
  /** T1230 : s depuis que les mains tiennent la cause (0 : pas encore) ; -1 : repoussée, il finit son geste */
  tient: number;
  /** T1229 : réaction en cours née entre PNJ (elle compte dans le plafond) ; pas d'interposition : il passe avant les témoins */
  entre: boolean; impose: boolean;
}
export function makeReac(graine: number): Reac {
  return { genre: 0, t: 0, d: 0, vers: 0, r: (Math.imul(graine + 1, 0x9E3779B1) >>> 0) || 1, acteur: -99, dist: 99, reposS: 0, reposR: 0, vu: 0, debout: 0, plante: 0, averti: 0, suit: 0, etapeS: 0, venu: false, pas: 0, seq: -99, loin: 0,
    attend: 0, suivant: 0, suivantD: 0, suivantPasse: false, ordre: 0, ot: 0, ox: 0, oy: 0, ov: 0, ofh: 0, ofa: false, pousse: false, tient: 0, entre: false, impose: false };
}
/** Tout oublier (rang qui change de personne, monde qui change). */
export function raz(k: Reac): void {
  k.genre = k.t = k.d = k.reposS = k.reposR = k.vu = k.debout = k.plante = k.averti = k.suit = k.etapeS = k.attend = k.suivant = k.ordre = k.ot = k.tient = k.loin = k.pas = 0;
  k.acteur = k.seq = -99; k.dist = 99; k.pousse = k.entre = k.impose = k.venu = false;
}
const alea = (k: Reac) => { k.r = (Math.imul(k.r, 1664525) + 1013904223) >>> 0; return k.r / 4294967296; };

/** Genres sociaux : comptés dans le plafond et tenus par le repos long. */
export const social = (g: number) => g === G.REAC_PAUMES || g === G.REAC_PROTESTE || g === G.REAC_COUP_OEIL || g === G.REAC_SALUT_TETE || g === G.REAC_BRAS_CROISES || g === G.REAC_CHASSE;
/** Un personnage gardé ne prend que le regard, le sursaut et le recul ; un enfant ne proteste, ne chasse ni n'empoigne. */
export function permis(s: Sujet, g: number): boolean {
  // T1228 : les foules restreignent encore les genres (assis, spectateurs, vitrines)
  if (s.masque && !(s.masque & (1 << g))) return false;
  if (s.garde) return g === G.REAC_COUP_OEIL || g === G.REAC_SURSAUT || g === G.REAC_RECUL;
  return !s.enfant || (g !== G.REAC_PROTESTE && g !== G.REAC_CHASSE && g !== G.REAC_EMPOIGNE);
}
/** Combien de réactions sociales en cours pour cette cause ? Au plus PLAFOND. */
export function placeLibre(tous: readonly Reac[], k: Reac, acteur: number): boolean {
  let n = 0;
  for (let i = 0; i < tous.length; i++) { const o = tous[i]; if (o !== k && (o.acteur === acteur || o.entre) && o.genre !== 0 && social(o.genre)) n++; }
  return n < PLAFOND;
}
/** Lance le genre g, tourné vers le cap monde `vers` ; vrai s'il part. Le plafond et les repos refusent ; force : suite d'une réaction. */
export function lancer(k: Reac, tous: readonly Reac[], s: Sujet, g: number, vers: number, force = false): boolean {
  if (!permis(s, g)) return false;
  const soc = social(g);
  if (!force && (soc ? k.reposS : k.reposR) > 0) return false;
  if (soc && !placeLibre(tous, k, k.acteur)) return false;
  k.genre = g; k.t = 0; k.vers = vers; k.entre = false;
  k.d = g === G.REAC_BRAS_CROISES ? BRAS_MIN + (BRAS_MAX - BRAS_MIN) * alea(k) : g === G.REAC_FIGE ? FIGE_MIN + (FIGE_MAX - FIGE_MIN) * alea(k) : DUREE[g];
  if (soc) k.reposS = k.d + REPOS_SOCIAL + REPOS_ALEA * alea(k); else k.reposR = k.d + REPOS_REFLEXE;
  return true;
}
/** La réaction g après `attend` s (et, si `passe`, seulement une fois la cause qui s'éloigne). */
function puis(k: Reac, g: number, attend: number, passe = false): void { k.suivant = g; k.attend = attend; k.suivantD = 0; k.suivantPasse = passe; }
function ordonner(k: Reac, ordre: number, t: number, fh: number, ox = 0, oy = 0, ov = 0, face = true): void { k.impose = false; k.ofa = face; k.ordre = ordre; k.ot = t; k.ofh = fh; k.ox = ox; k.oy = oy; k.ov = ov; }
/** Cède tout : coup, chute, étreinte, geste, poursuite. Les repos courent. */
export function interrompre(k: Reac): void { k.genre = 0; k.suivant = 0; k.ordre = 0; k.impose = false; k.plante = k.suit = k.etapeS = k.tient = 0; k.pousse = false; }

function temps(k: Reac, s: Sujet, tous: readonly Reac[], dt: number): void {
  k.pousse = false;
  if (k.reposS > 0) k.reposS -= dt;
  if (k.reposR > 0) k.reposR -= dt;
  if (k.genre !== 0 && (k.t += dt) >= k.d) { k.genre = 0; k.t = k.tient = 0; }
  if (k.ordre !== 0 && (k.ot -= dt) <= 0) {
    // qui s'est interposé (T1229) reste là, face à l'auteur, le temps de ses paumes
    if (k.impose && k.ordre === O_PAS) { k.ordre = O_FACE; k.ot = TIENT_S; } else { k.ordre = 0; k.impose = false; }
  }
  if (k.suivant !== 0 && k.genre === 0) {
    if (k.suivantPasse) { if (k.attend > 0 && (k.attend -= dt) <= 0) k.suivant = 0; return; }   // attend que la cause s'éloigne (pasReaction)
    if ((k.attend -= dt) <= 0) { const g = k.suivant; k.suivant = k.suivantD; k.suivantD = k.attend = 0; lancer(k, tous, s, g, k.vers, true); }
  }
}

/** Un pas pour une personne libre (debout, sans geste, rien de plus pressé). `a` : la cause la plus proche, null si aucune à OUBLI_M. */
export function pasReaction(k: Reac, tous: readonly Reac[], s: Sujet, a: Acteur | null, dt: number): void {
  temps(k, s, tous, dt);
  if (k.genre === G.REAC_EMPOIGNE) { if (a && a.id === k.acteur) { empoigne(k, s, a, dt); return; } lacher(k); }
  // une approche, une séquence : elle ne recommence que si celui contre qui elle a été jouée est vraiment parti
  if (k.averti > 0 && (!a || a.id !== k.seq || det.hypot(a.x - s.x, a.y - s.y) > PARTI_M)) { if ((k.loin += dt) >= PARTI_S) { k.averti = 0; k.seq = -99; } }
  else k.loin = 0;
  if (!a) { k.acteur = -99; k.dist = 99; k.vu = 0; k.venu = false; k.pas = 0; k.debout = k.plante = k.suit = k.etapeS = 0; return; }
  if (a.id !== k.acteur) { k.acteur = a.id; k.dist = 99; k.vu = 0; k.venu = false; k.pas = 0; k.plante = k.suit = k.etapeS = 0; }
  k.debout = s.v < 0.25 ? 0 : k.debout + dt;
  const dx = a.x - s.x, dy = a.y - s.y, d = det.hypot(dx, dy), avant = k.dist; k.dist = d;
  if (d > OUBLI_M) { k.vu = 0; k.venu = false; k.pas = 0; return; }
  const vers = det.atan2(dy, dx), va = det.hypot(a.vx, a.vy), n = d > 0.01 ? d : 0.01;
  // vitesse de la cause vers moi (> 0 : elle vient), et ce que je vois devant moi
  const vient = -(a.vx * dx + a.vy * dy) / n, devant = (det.cos(s.h) * dx + det.sin(s.h) * dy) / n;
  const approche = avant > 90 ? vient > 0.3 : d < avant - 0.001;
  // qui est venu vers qui : on ne s'en prend qu'à qui s'est approché de lui-même
  if (d >= LACHE_M) { k.venu = false; k.pas = 0; }
  else {
    // chemin net : reculer le défait ; un petit pas ne suffit pas
    if (vient > VENU_V || vient < -VENU_V) k.pas = Math.max(0, Math.min(VENU_M, k.pas + vient * dt));
    if (d < FACE_M && vient > VENU_V) k.venu = true;
  }

  // il attendait que la cause soit passée (grincheux bousculé)
  if (k.suivantPasse && k.suivant !== 0 && k.genre === 0 && d > avant && d > 1) { const g = k.suivant; k.suivant = 0; k.suivantPasse = false; lancer(k, tous, s, g, vers, true); }

  // on arrive droit et vite
  if (va >= VITE && d < VITE_M && vient > 0.85 * va && k.genre !== G.REAC_SURSAUT) {
    if (s.nuance === N_TIMIDE && !s.garde) lancer(k, tous, s, G.REAC_RECUL, vers);
    else if (lancer(k, tous, s, G.REAC_SURSAUT, vers)) {
      if (s.nuance === N_GRINCHEUX) puis(k, G.REAC_PROTESTE, 4, true);
      // un pas de côté, du côté où il est déjà par rapport à la trajectoire
      const cote = a.vx * -dy - a.vy * -dx >= 0 ? 1 : -1;
      if (!s.garde) ordonner(k, O_PAS, 0.45, vers, -a.vy / va * cote, a.vx / va * cote, 1.3);
    }
    return;
  }
  // on le touche : recul du côté touché, puis coup d'œil
  if (d < TOUCHE_M && avant >= TOUCHE_M && va + s.v > 0.3 && (k.reposR <= 0 || k.genre === G.REAC_EPAULE)) {
    // c'est lui qui est entré dans quelqu'un d'immobile : un petit recul, sans rien reprocher
    const g = va <= PLANTE_V ? G.REAC_RECUL : s.nuance === N_JOVIAL ? G.REAC_PAUMES : s.nuance === N_GRINCHEUX ? G.REAC_PROTESTE : G.REAC_RECUL;
    // bousculé de nouveau : la séquence du planté peut reprendre
    if (vient > VENU_V) k.averti = k.plante = 0;
    // un contact passe avant le repos social ; un second contact attend le repos des réflexes
    if (lancer(k, tous, s, permis(s, g) ? g : G.REAC_RECUL, vers, true)) { k.reposR = k.d + REPOS_REFLEXE; puis(k, G.REAC_COUP_OEIL, 0.1); }
    return;
  }
  // on passe tout près : l'épaule s'efface, en marchant
  if (d < EPAULE_M && avant >= EPAULE_M && s.v > 0.5 && va > 0.3 && s.nuance !== N_PRESSE) { lancer(k, tous, s, G.REAC_EPAULE, vers); return; }

  // le craintif acculé devant qui l'a frappé : figé, puis il se protège
  if (s.caractere === C_PEUREUX && a.rancune && d < COINCE_M && s.v < 0.2) {
    if (lancer(k, tous, s, G.REAC_FIGE, vers)) puis(k, G.REAC_PROTEGE, 0);
    return;
  }

  // planté là : qui était à l'arrêt (ou vient de l'être) reste et se tourne vers qui vient lentement, au lieu de filer ; le temps
  // ne compte que de près. Qui entre dedans en marchant le laisse s'écarter.
  const pris = k.plante > 0, compte = k.plante > 0.001;
  if (k.venu && k.debout < 2 && !s.garde && d < (pris ? LACHE_M : FACE_M) && va < (pris ? REPART_V : FACE_V) && !(d < 0.8 && va > PLANTE_V)) {
    plante(k, tous, s, vers, d < (compte ? LACHE_M : PLANTE_M) && va < (compte ? REPART_V : PLANTE_V) && k.pas >= VENU_M ? dt : 0, a.occupe); return;
  }
  k.plante = 0;

  // suivi de près, dans le dos, tous deux en marche
  const dos = devant < -0.7 && d < SUIT_M && s.v > 0.5 && va > 0.5 && (a.vx * det.cos(s.h) + a.vy * det.sin(s.h)) > 0.3;
  if (dos || (k.etapeS === 2 && d < SUIT_M + 1)) { suivi(k, tous, s, vers, dt); return; }
  if (k.suit > 0) { k.suit -= dt; if (k.suit <= 0) { k.suit = 0; k.etapeS = 0; } return; }

  // on se croise : un coup d'œil, puis les yeux baissent (jovial : un salut) ; pressé : rien
  if (d < CROISE_M && approche && k.vu === 0 && devant > 0.3 && va + s.v > 0.3) {
    k.vu = 1;
    if (s.nuance !== N_PRESSE) lancer(k, tous, s, G.REAC_COUP_OEIL, vers);
  } else if (d < PRES_M && approche && k.vu === 1 && devant > -0.2) {
    k.vu = 2;
    if (s.nuance === N_JOVIAL && !s.garde && (k.genre === 0 || k.genre === G.REAC_COUP_OEIL) && placeLibre(tous, k, k.acteur)) lancer(k, tous, s, G.REAC_SALUT_TETE, vers, true);
  }
}

function dejaPris(k: Reac, tous: readonly Reac[]): boolean {
  for (let i = 0; i < tous.length; i++) { const o = tous[i]; if (o !== k && o.genre === G.REAC_EMPOIGNE && o.acteur === k.acteur) return true; }
  return false;
}
/** T1230 : la prise se défait, sans bourrade ; le corps rend ses bras tout seul. */
function lacher(k: Reac): void { k.genre = 0; k.t = k.tient = k.ordre = 0; }
function empoigne(k: Reac, s: Sujet, a: Acteur, dt: number): void {
  const dx = a.x - s.x, dy = a.y - s.y, d = det.hypot(dx, dy), n = d > 0.01 ? d : 0.01;
  k.dist = d; k.vers = det.atan2(dy, dx);
  // repoussée : il finit son geste, tourné vers elle
  if (k.tient < 0) { ordonner(k, O_FACE, 0.25, k.vers); return; }
  if (a.occupe || d > (k.tient > 0 ? ECHAPPE_M : LACHE_M) || (a.vx * dx + a.vy * dy) / n > FUITE_V) { lacher(k); return; }
  if (k.tient > 0 || d <= PRISE_M) {
    if (k.tient === 0) k.d = k.t + TENUE_S + G.EMPOIGNE_PART;
    k.tient += dt;
    // il finit d'avancer jusqu'au contact des corps
    if (d > SERRE_M) ordonner(k, O_PAS, 0.25, k.vers, dx / n, dy / n, 0.5); else ordonner(k, O_FACE, 0.25, k.vers);
    if (k.d - k.t <= G.EMPOIGNE_PART) { k.pousse = true; k.tient = -1; }
  } else if (k.t > APPROCHE_S) lacher(k);
  else ordonner(k, O_PAS, 0.25, k.vers, dx / n, dy / n, PRISE_V);
}
function plante(k: Reac, tous: readonly Reac[], s: Sujet, vers: number, dt: number, occupe: boolean): void {
  if (k.seq !== k.acteur) { k.seq = k.acteur; k.averti = 0; }
  const avant = k.plante; k.plante += dt > 0 ? dt : avant > 0 ? 0 : 1e-6;
  // il se tourne de tout le corps, sauf parti
  if (k.ordre === O_RIEN || k.ordre === O_FACE) ordonner(k, O_FACE, 0.25, vers);
  // chaque étape une seule fois par approche (averti)
  if (avant < 2 && k.plante >= 2 && k.averti < 1) {
    k.averti = 1;
    lancer(k, tous, s, G.REAC_RECUL, vers, true);
    ordonner(k, O_PAS, 0.5, vers, -det.cos(vers), -det.sin(vers), 1);
  } else if (avant < 5 && k.plante >= 5 && k.averti < 2) {
    k.averti = 2;
    if (s.nuance === N_TIMIDE) partir(k, tous, s, vers);
    else if (s.nuance === N_GRINCHEUX && !s.enfant) lancer(k, tous, s, G.REAC_CHASSE, vers, true);
    else if (s.nuance === N_CURIEUX) lancer(k, tous, s, G.REAC_COUP_OEIL, vers, true);
    else if (s.caractere === C_BAGARREUR) lancer(k, tous, s, G.REAC_BRAS_CROISES, vers, true);
    else if (s.nuance === N_JOVIAL) lancer(k, tous, s, G.REAC_PAUMES, vers, true);
  } else if (avant < 9 && k.plante >= 9 && k.averti === 2) {
    k.averti = 3;
    // il insiste après deux avertissements : le bagarreur empoigne et repousse, les autres s'en vont (le curieux reste)
    if (s.caractere === C_BAGARREUR && !s.enfant) { if (!occupe && !dejaPris(k, tous) && lancer(k, tous, s, G.REAC_EMPOIGNE, vers, true)) k.tient = 0; }
    else if (s.nuance !== N_CURIEUX) partir(k, tous, s, vers);
  }
}
function partir(k: Reac, tous: readonly Reac[], s: Sujet, vers: number): void {
  lancer(k, tous, s, G.REAC_COUP_OEIL, vers, true);
  ordonner(k, O_PAS, 3, vers + Math.PI, -det.cos(vers), -det.sin(vers), 1.3, false);
}
// 1,5 s : un coup d'œil ; 4 s : il presse le pas ; 2 s plus tard il se retourne et fait face
function suivi(k: Reac, tous: readonly Reac[], s: Sujet, vers: number, dt: number): void {
  const avant = k.suit; k.suit = Math.min(k.suit + dt, 8);
  if (s.garde) return;
  if (avant < 1.5 && k.suit >= 1.5) lancer(k, tous, s, G.REAC_COUP_OEIL, vers, true);
  if (avant < SUIT_T && k.suit >= SUIT_T) { k.etapeS = 1; ordonner(k, O_PRESSE, 2, vers); lancer(k, tous, s, G.REAC_COUP_OEIL, vers, true); }
  else if (k.etapeS === 1 && k.ordre !== O_PRESSE) {
    k.etapeS = 2; ordonner(k, O_FACE, 2, vers);
    lancer(k, tous, s, s.nuance === N_GRINCHEUX && !s.enfant ? G.REAC_PROTESTE : G.REAC_BRAS_CROISES, vers, true);
  }
  // le face-à-face fini, il ne recommence pas tout de suite
  else if (k.etapeS === 2 && k.ordre !== O_FACE) { k.etapeS = 3; k.suit = 0; }
  if (k.ordre === O_FACE) k.ofh = vers;
}

/** Coup vu ou bruit fort à `d` m, venu du cap `vers` : sursaut, figé, puis selon la distance. Aucun plafond : ce sont des réflexes. */
export function bruit(k: Reac, tous: readonly Reac[], s: Sujet, vers: number, d: number): void {
  if (d > BRUIT_M || !lancer(k, tous, s, G.REAC_SURSAUT, vers)) return;
  if (s.garde) return;
  if (s.caractere === C_PEUREUX) { puis(k, G.REAC_PROTEGE, 0); return; }
  const apres = d < 4 ? G.REAC_RECUL : d < 7 ? G.REAC_PAUMES : G.REAC_MONTRE;
  puis(k, G.REAC_FIGE, 0); k.suivantD = apres;
  ordonner(k, O_FACE, 1.8, vers);
}
/** Une voiture rapide le rase : sursaut, se protège, bond de côté, puis proteste vers elle. (nx, ny) : de la voiture vers lui. */
export function rase(k: Reac, tous: readonly Reac[], s: Sujet, vers: number, nx: number, ny: number): void {
  if (k.genre === G.REAC_PROTEGE || !lancer(k, tous, s, G.REAC_SURSAUT, vers)) return;
  if (s.garde) return;
  puis(k, G.REAC_PROTEGE, 0); k.suivantD = s.enfant ? 0 : G.REAC_PROTESTE;
  ordonner(k, O_PAS, 0.4, vers, nx, ny, 2.2);
}
/** Ce qu'il vient de reconnaître : bon souvenir, un salut ; mauvais, recul (craintif) ou bras croisés. */
export function reconnu(k: Reac, tous: readonly Reac[], s: Sujet, vers: number, bon: boolean): void {
  lancer(k, tous, s, bon ? G.REAC_SALUT_TETE : s.caractere === C_PEUREUX ? G.REAC_RECUL : G.REAC_BRAS_CROISES, vers);
}
/** Il vient d'être frappé et proteste (l'ordinaire), une fois remis. */
export function frappe(k: Reac, vers: number): void { k.averti = k.plante = 0; puis(k, G.REAC_PROTESTE, 0.3); k.vers = vers; }
/** Il prend la fuite : il se protège puis regarde par-dessus l'épaule, en courant. */
export function fuite(k: Reac, tous: readonly Reac[], s: Sujet, vers: number): void {
  if (lancer(k, tous, s, G.REAC_PROTEGE, vers, true)) puis(k, G.REAC_COUP_OEIL, 0.4);
}
