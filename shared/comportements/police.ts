// Les policiers de la Butte (T1247, spécification de Montmartre §6.2) : ronde, soupçon, poursuite, plaquage annoncé, raté, abandon, appel des
// collègues, un seul plaquage à la fois, saisie, menottes, carton et reprise, esquive du joueur. La DÉCISION seule : corps reçus en entrée
// (n'importe lesquels), temps (`dt`) et tirages en argument, rien de rendu, aucune allocation par pas. La comédie reste sans arme, blessure
// ni insigne réel (strictes.md) ; le plaquage est celui de tout le monde (duo.ts), le coup de poing et de pied aussi (punch.ts, kick.ts).
import { bousculeNeuf, pasBouscule, razBouscule, type Bouscule } from '../bousculade';
import { freinerCoureur } from './bousculade-pnj';
import * as det from '../maths';
import { collideStatics, horsVoitures, sightBlocked, stepWalker, WALKER_R, type WalkerConfig, type WalkerState } from '../walker';
import { fixesPres, staticGap, STATICS } from '../world';
import { borner, dansAire } from '../zones';
import { inCone } from '../punch';
import { TAKE_DOWN, TAKE_RISE } from '../takedown';
import { DUO_CTRL, takeAnchor, type Disc, type DuoAnchor } from '../duo';
import type { CarState } from '../car';

// ------------------------------------------------------------------ réglages (départ de la spécification ; distances en m, temps en s)
export const VUE_M = 18;                 // portée de la vue
export const VUE_COS = 0.6428;           // cône de 100° : cosinus de 50°
export const OUIE_M = 8;                 // il m'entend courir
export const COURSE_V = 4;               // m/s : au-delà, je cours
export const SOUPCON_S = 0.8;            // « ? » avant la poursuite
export const RONDE_V = 1.5;
export const POURSUITE_V = 7;
export const APPEL_M = 25;               // les collègues à moins de cette distance viennent aussi
export const PLAQUE_M = 1.8;             // en deçà, il se ramasse
export const RAMASSE_S = 0.35;           // le signal pour esquiver
export const PLONGE_S = 0.2;
export const SAISIE_M = 0.9;             // écart entre les centres qui fait la prise pendant le plongeon
export const ETALE_S = 1.5;              // raté : étalé, et le tour de plaquage reste pris
export const PERDU_S = 6;                // plus vu depuis : il abandonne
export const LOIN_ABANDON_M = 30;
export const RAMEUTE_S = 6;              // un collègue frappé : tout le monde accourt, sans abandon de distance
export const A_TERRE_S = TAKE_DOWN + TAKE_RISE;
export const AUTOUR_M = 2.5;             // pendant qu'un collègue plaque, les autres se tiennent là
export const ESQUIVE_M = 2, ESQUIVE_S = 0.35, ESQUIVE_REPOS_S = 1.5;
export const EFFECTIF = 5, EFFECTIF_LASSE = 3, LASSE_APRES = 3;
// La prise : saisie (plaquage commun, sans étranglement), menottes, carton, fondu ; puis je repars du pied de la butte
export const SAISIE_S = DUO_CTRL, MENOTTES_S = 2.5, CARTON_S = 2.5, FONDU_S = 0.6, PRISE_MAX_S = 8;

const RONDE: WalkerConfig = { speed: RONDE_V, accel: 10 };
const COURSE: WalkerConfig = { speed: POURSUITE_V, accel: 16 };    // une accélération modeste : ils glissent un peu
const FREINE: WalkerConfig = { ...COURSE };
const REPLAN_S = 0.2, TRACE_PAS = 1, TRACE_N = 96, RETOUR_PAS = 1.5, RETOUR_N = 64;

// ------------------------------------------------------------------ l'interface avec le jeu
export interface Ronde { ax: number; ay: number; bx: number; by: number }
/** Ce qu'un lieu donne à la règle : une ronde par policier (les premières sont gardées quand ils ne sont plus que trois), le nombre d'amendes. */
export interface LieuPolice { rondes: readonly Ronde[]; amendes: number }
export type EtatAgent = 'ronde' | 'soupcon' | 'poursuite' | 'ramasse' | 'plonge' | 'etale' | 'tient' | 'retour' | 'terre' | 'regarde';
export type Phase = 'aucune' | 'saisie' | 'menottes' | 'carton' | 'fondu';
export type TypeEvenement = 'soupcon' | 'alerte' | 'ramasse' | 'plonge' | 'rate' | 'abandon' | 'rameute' | 'saisie' | 'menottes' | 'carton' | 'fondu' | 'reprise' | 'annule';
export interface Evenement { type: TypeEvenement; agent: number }
export interface Agent {
  corps: WalkerState; etat: EtatAgent; t: number; perdu: number;
  /** pose d'avant l'emprunt, rendue par `rendrePolice` */
  avant: { x: number; y: number; h: number };
  sens: number; pause: number; regard: number;
  /** dernier endroit où la cible a été vue, et but de la marche en cours */
  vux: number; vuy: number; bx: number; by: number; replan: number;
  /** plongeon : départ et point visé */
  dx: number; dy: number; vx: number; vy: number;
  /** son chemin de poursuite, repris à l'envers pour rentrer */
  retour: Float64Array; nRetour: number; coince: number;
  /** T1318 : ce que lui coûtent les gens heurtés en courant après moi (celui de son corps, donné par le jeu) */ bo: Bouscule;
}
export interface Prise { phase: Phase; t: number; amende: number; /** pas la place d'aller au sol : saisie debout */ debout: boolean; ancre: DuoAnchor | null }
export interface Police {
  lieu: LieuPolice; agents: Agent[]; effectif: number; plaqueur: number; prise: Prise; arrestations: number; rameute: number; elance: boolean;
  /** les commandes du joueur sont coupées (de la saisie à la reprise) */
  verrou: boolean;
  /** la piste de la cible, que suivent ceux qu'un mur sépare d'elle */
  trace: Float64Array; nTrace: number; iTrace: number;
  /** événements du dernier pas (les `n` premiers), sans allocation */
  ev: Evenement[]; n: number;
}
export interface Tirage { r: number }
export interface EntreePolice {
  /** le corps poursuivi (la règle ne le déplace jamais) */
  cible: WalkerState;
  present: boolean;
  /** à pied, debout, hors de tout geste et de toute protection : on peut le prendre */
  libre: boolean;
  /** en pleine esquive (`intouchable`) */
  intouchable: boolean;
  /** skieur parti : plus rien ne le touche */
  elance: boolean;
  /** un appui sur l'écran (saute le carton) */
  appui: boolean;
  tirage: Tirage;
  cars: readonly CarState[];
  props: readonly Disc[];
}

/** Tirage de la règle : le même générateur que `npcChoke`, dans l'état que l'appelant garde. */
export function tirer(g: Tirage): number { g.r = (g.r * 1664525 + 1013904223) >>> 0; return g.r / 4294967296; }

const dist = (ax: number, ay: number, bx: number, by: number) => det.hypot(bx - ax, by - ay);

/** Un corps debout peut-il aller tout droit de a à b ? (aire du lieu et solides, à un demi-mètre près) */
export function voieLibre(ax: number, ay: number, bx: number, by: number): boolean {
  const n = Math.ceil(dist(ax, ay, bx, by) / 0.4);
  for (let k = 1; k <= n; k++) {
    const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
    if (!dansAire(x, y, 0.05)) return false;
    const pres = fixesPres(x, y);
    for (let i = 0, m = pres ? pres.length : STATICS.length; i < m; i++) if (staticGap(STATICS[pres ? pres[i] : i], x, y) < WALKER_R * 0.85) return false;
  }
  return true;
}

function dire(p: Police, type: TypeEvenement, agent: number): void { if (p.n >= p.ev.length) return; const e = p.ev[p.n++]; e.type = type; e.agent = agent; }
function passer(a: Agent, etat: EtatAgent): void { a.etat = etat; a.t = 0; }

/** Remet un policier au début de sa ronde, à un endroit et dans un sens tirés. */
function poster(p: Police, i: number, g: Tirage): void {
  const a = p.agents[i], r = p.lieu.rondes[i], k = tirer(g), s = a.corps;
  a.sens = tirer(g) < 0.5 ? 1 : -1; s.x = r.ax + (r.bx - r.ax) * k; s.y = r.ay + (r.by - r.ay) * k; s.vx = s.vy = 0;
  s.h = det.atan2(a.sens * (r.by - r.ay), a.sens * (r.bx - r.ax));
  a.pause = 0; a.perdu = 0; a.nRetour = 0; a.replan = 0; a.coince = 0; passer(a, 'ronde');
}

/** Emprunte les corps (un par ronde au plus) et les poste. `arrestations` : celles de suite d'avant. */
export function creerPolice(lieu: LieuPolice, corps: readonly WalkerState[], tirage: Tirage, arrestations = 0): Police {
  const n = Math.min(corps.length, lieu.rondes.length, EFFECTIF);
  const agents: Agent[] = [];
  for (let i = 0; i < n; i++) {
    const c = corps[i];
    agents.push({ corps: c, etat: 'ronde', t: 0, perdu: 0, avant: { x: c.x, y: c.y, h: c.h }, sens: 1, pause: 0, regard: 0, vux: 0, vuy: 0, bx: 0, by: 0, replan: 0, dx: 0, dy: 0, vx: 0, vy: 0, retour: new Float64Array(RETOUR_N * 2), nRetour: 0, coince: 0, bo: bousculeNeuf() });
  }
  const p: Police = {
    lieu, agents, effectif: Math.min(n, arrestations >= LASSE_APRES ? EFFECTIF_LASSE : EFFECTIF), plaqueur: -1,
    prise: { phase: 'aucune', t: 0, amende: 0, debout: false, ancre: null }, arrestations, rameute: 0, elance: false, verrou: false,
    trace: new Float64Array(TRACE_N * 2), nTrace: 0, iTrace: 0,
    ev: Array.from({ length: 12 }, (): Evenement => ({ type: 'annule', agent: -1 })), n: 0,
  };
  for (let i = 0; i < n; i++) poster(p, i, tirage);
  return p;
}

/** Fin de la chasse : chaque corps retrouve sa place et son cap d'avant l'emprunt, la commande est rendue. */
export function rendrePolice(p: Police): void {
  for (const a of p.agents) { const s = a.corps; s.x = a.avant.x; s.y = a.avant.y; s.h = a.avant.h; s.vx = s.vy = 0; passer(a, 'ronde'); }
  p.plaqueur = -1; p.prise.phase = 'aucune'; p.prise.ancre = null; p.verrou = false; p.rameute = 0; p.effectif = 0;
}

/** Ce policier voit-il la cible ? En poursuite il regarde partout, sinon dans son cône. */
export function voit(a: Agent, cible: WalkerState): boolean {
  const s = a.corps, poursuit = a.etat === 'poursuite' || a.etat === 'ramasse' || a.etat === 'plonge';
  const d = dist(s.x, s.y, cible.x, cible.y);
  if (d > (poursuit ? LOIN_ABANDON_M : VUE_M)) return false;
  if (!poursuit && !inCone(s.x, s.y, s.h, cible.x, cible.y, VUE_COS)) return false;
  return !sightBlocked(s.x, s.y, cible.x, cible.y);
}
const entend = (a: Agent, c: WalkerState) => dist(a.corps.x, a.corps.y, c.x, c.y) <= OUIE_M && det.hypot(c.vx, c.vy) > COURSE_V;

function poursuivre(a: Agent, cible: WalkerState): void {
  a.vux = cible.x; a.vuy = cible.y; a.perdu = 0; a.replan = 0; a.coince = 0;
  // le point de départ de la poursuite, pour rentrer
  if (a.etat === 'ronde' || a.etat === 'soupcon' || a.etat === 'regarde') { a.nRetour = 0; noterRetour(a); }
  passer(a, 'poursuite');
}
function noterRetour(a: Agent): void {
  const s = a.corps, q = a.retour, n = a.nRetour;
  if (n > 0 && dist(q[2 * n - 2], q[2 * n - 1], s.x, s.y) < RETOUR_PAS) return;
  // plein : on n'en garde qu'un sur deux
  if (n >= RETOUR_N) { for (let k = 0; k < RETOUR_N / 2; k++) { q[2 * k] = q[4 * k]; q[2 * k + 1] = q[4 * k + 1]; } a.nRetour = RETOUR_N / 2; }
  q[2 * a.nRetour] = s.x; q[2 * a.nRetour + 1] = s.y; a.nRetour++;
}
function noterTrace(p: Police, c: WalkerState): void {
  const q = p.trace, d = (p.iTrace + TRACE_N - 1) % TRACE_N;
  if (p.nTrace > 0 && dist(q[2 * d], q[2 * d + 1], c.x, c.y) < TRACE_PAS) return;
  q[2 * p.iTrace] = c.x; q[2 * p.iTrace + 1] = c.y; p.iTrace = (p.iTrace + 1) % TRACE_N; if (p.nTrace < TRACE_N) p.nTrace++;
}
/** But de marche vers (x, y) : tout droit si la voie est libre, sinon le point le plus récent de la piste de la cible qu'on atteint tout droit. */
function viser(p: Police, a: Agent, x: number, y: number): void {
  const s = a.corps; a.bx = x; a.by = y;
  if (voieLibre(s.x, s.y, x, y)) return;
  for (let k = 1; k <= p.nTrace; k++) {
    const j = (p.iTrace + TRACE_N - k) % TRACE_N, qx = p.trace[2 * j], qy = p.trace[2 * j + 1];
    if (dist(s.x, s.y, qx, qy) > 0.8 && voieLibre(s.x, s.y, qx, qy)) { a.bx = qx; a.by = qy; return; }
  }
}
/** Ce que `pasBouscule` rend à l'arrêt : personne ne le lit. */
const FIN = { x: 0, y: 0 };
function marcher(a: Agent, x: number, y: number, c: WalkerConfig, cars: readonly CarState[], dt: number): number {
  const s = a.corps, dx = x - s.x, dy = y - s.y, d = det.hypot(dx, dy), k = d > 0.25 ? 1 / d : 0;
  // T1318 : à la course, les gens heurtés le freinent et le dévient, à la règle de tout le monde
  if (c === COURSE && k > 0) { const v = freinerCoureur(FREINE, a.bo, s.vx, s.vy, dx * k, dy * k, c.speed, c.accel, dt); stepWalker(s, v.x, v.y, FREINE, cars, dt); }
  else {
    // T1332 : arrêté en pleine poursuite, il finit son geste et sa reprise, comme un promeneur (peds.ts)
    if (c === COURSE) pasBouscule(a.bo, 0, 0, FIN, dt);
    stepWalker(s, dx * k, dy * k, c, cars, dt);
  }
  return d;
}
function tourner(s: WalkerState, cap: number, dt: number): void { const d = det.atan2(det.sin(cap - s.h), det.cos(cap - s.h)); s.h += d * Math.min(1, 8 * dt); }
const face = (s: WalkerState, c: WalkerState, dt: number) => tourner(s, det.atan2(c.y - s.y, c.x - s.x), dt);

function abandonner(p: Police, i: number): void { dire(p, 'abandon', i); const a = p.agents[i]; a.coince = 0; passer(a, 'retour'); }

/** L'alerte d'un policier : il poursuit, et les collègues proches viennent aussi. */
function alerter(p: Police, i: number, cible: WalkerState): void {
  dire(p, 'alerte', i); poursuivre(p.agents[i], cible);
  const s = p.agents[i].corps;
  for (let j = 0; j < p.effectif; j++) {
    const b = p.agents[j];
    if (j !== i && (b.etat === 'ronde' || b.etat === 'soupcon' || b.etat === 'retour') && dist(s.x, s.y, b.corps.x, b.corps.y) < APPEL_M) poursuivre(b, cible);
  }
}

/** Coup de poing, de pied ou plaquage reçu par un policier (le corps tombe et se relève par les règles communes) : les autres accourent. */
export function frapper(p: Police, i: number, cible: WalkerState, duree = A_TERRE_S): void {
  if (i < 0 || i >= p.effectif) return;
  const a = p.agents[i];
  if (p.plaqueur === i) { p.plaqueur = -1; if (p.prise.phase !== 'aucune') annuler(p, i); }
  passer(a, 'terre'); a.pause = duree; p.rameute = RAMEUTE_S;
  dire(p, 'rameute', i);
  for (let j = 0; j < p.effectif; j++) { const b = p.agents[j]; if (j !== i && b.etat !== 'terre' && b.etat !== 'etale' && b.etat !== 'ramasse' && b.etat !== 'plonge' && b.etat !== 'tient') poursuivre(b, cible); }
}

/** La prise est rompue (cible partie, policier frappé) : commande rendue sur-le-champ. */
function annuler(p: Police, i: number): void { p.prise.phase = 'aucune'; p.prise.ancre = null; p.verrou = false; p.plaqueur = -1; dire(p, 'annule', i); }

function saisir(p: Police, i: number, e: EntreePolice): void {
  const a = p.agents[i], s = a.corps, c = e.cible;
  const ancre = takeAnchor(s.x, s.y, c.x, c.y, c.h, e.cars, e.props);
  p.prise.phase = 'saisie'; p.prise.t = 0; p.prise.ancre = ancre; p.prise.debout = ancre === null;
  p.prise.amende = Math.floor(tirer(e.tirage) * p.lieu.amendes); p.verrou = true; s.vx = s.vy = 0; passer(a, 'tient');
  dire(p, 'saisie', i);
}

/** Déplacement imposé (plongeon, esquive) : par pas de 15 cm au plus, pour ne sauter ni mur mince ni grille. */
function glisser(s: WalkerState, dx: number, dy: number, cars: readonly CarState[]): void {
  const n = Math.max(1, Math.ceil(det.hypot(dx, dy) / 0.15));
  for (let k = 0; k < n; k++) { const x0 = s.x, y0 = s.y; s.x += dx / n; s.y += dy / n; collideStatics(s, x0, y0); horsVoitures(s, cars); borner(s, WALKER_R); }
}

function pasPrise(p: Police, e: EntreePolice, dt: number): void {
  const q = p.prise, i = p.plaqueur; q.t += dt;
  const menottes = SAISIE_S, carton = menottes + MENOTTES_S, fondu = carton + CARTON_S;
  if (q.phase === 'saisie' && q.t >= menottes) { q.phase = 'menottes'; dire(p, 'menottes', i); }
  if (q.phase === 'menottes' && q.t >= carton) { q.phase = 'carton'; dire(p, 'carton', i); }
  // un appui saute le carton
  else if (q.phase === 'carton' && (e.appui || q.t >= fondu)) { q.phase = 'fondu'; q.t = fondu; dire(p, 'fondu', i); }
  if ((q.phase === 'fondu' && q.t >= fondu + FONDU_S) || q.t >= PRISE_MAX_S) {
    q.phase = 'aucune'; q.ancre = null; p.verrou = false; p.plaqueur = -1; p.rameute = 0; p.arrestations++; p.nTrace = p.iTrace = 0;
    if (p.arrestations >= LASSE_APRES && p.effectif > EFFECTIF_LASSE) {
      for (let j = EFFECTIF_LASSE; j < p.effectif; j++) { const s = p.agents[j].corps, av = p.agents[j].avant; s.x = av.x; s.y = av.y; s.h = av.h; s.vx = s.vy = 0; }
      p.effectif = EFFECTIF_LASSE;
    }
    for (let j = 0; j < p.effectif; j++) poster(p, j, e.tirage);
    dire(p, 'reprise', i);
  }
}

function pasAgent(p: Police, i: number, e: EntreePolice, dt: number): void {
  const a = p.agents[i], s = a.corps, c = e.cible;
  a.t += dt;
  // à terre : le jeu déplace le corps (chute, relevé)
  if (a.etat === 'terre') { if (a.t >= a.pause) { a.pause = 0; poursuivre(a, c); } return; }
  if (a.etat === 'tient' || a.etat === 'regarde') { marcher(a, s.x, s.y, COURSE, e.cars, dt); face(s, c, dt); return; }
  if (a.etat === 'etale') {
    marcher(a, s.x, s.y, COURSE, e.cars, dt);
    if (a.t >= ETALE_S) { if (p.plaqueur === i) p.plaqueur = -1; poursuivre(a, c); }
    return;
  }
  if (a.etat === 'ramasse') {
    marcher(a, s.x, s.y, COURSE, e.cars, dt); face(s, c, dt);
    // la cible n'est plus prenable : il se relève
    if (!e.libre) { p.plaqueur = -1; poursuivre(a, c); return; }
    if (a.t >= RAMASSE_S) {
      // le point visé est fixé ici, avec l'avance de la course : courir droit ne suffit pas, il faut changer de direction
      a.dx = s.x; a.dy = s.y; a.vx = c.x + c.vx * PLONGE_S; a.vy = c.y + c.vy * PLONGE_S; passer(a, 'plonge'); dire(p, 'plonge', i);
    }
    return;
  }
  if (a.etat === 'plonge') {
    const u = Math.min(1, a.t / PLONGE_S), du = u - Math.min(1, Math.max(0, a.t - dt) / PLONGE_S);
    glisser(s, (a.vx - a.dx) * du, (a.vy - a.dy) * du, e.cars);
    if (u >= 0.5 && e.libre && !e.intouchable && dist(s.x, s.y, c.x, c.y) <= SAISIE_M && !sightBlocked(s.x, s.y, c.x, c.y)) saisir(p, i, e);
    else if (u >= 1) { passer(a, 'etale'); dire(p, 'rate', i); }
    return;
  }

  const vu = e.present && voit(a, c), percu = vu || (e.present && entend(a, c));
  if (a.etat === 'ronde') {
    if (percu) { passer(a, 'soupcon'); dire(p, 'soupcon', i); return; }
    const r = p.lieu.rondes[i];
    if (a.pause > 0) { a.pause -= dt; marcher(a, s.x, s.y, RONDE, e.cars, dt); tourner(s, a.regard, dt); return; }
    const bx = a.sens > 0 ? r.bx : r.ax, by = a.sens > 0 ? r.by : r.ay;
    if (marcher(a, bx, by, RONDE, e.cars, dt) < 0.4) {
      // au bout : une pause, le regard ailleurs, puis demi-tour
      a.sens = -a.sens; a.pause = 1 + tirer(e.tirage) * 1.5; a.regard = s.h + (tirer(e.tirage) < 0.5 ? 1.6 : -1.6);
    }
    return;
  }
  if (a.etat === 'soupcon') {
    marcher(a, s.x, s.y, RONDE, e.cars, dt); face(s, c, dt);
    if (a.t >= SOUPCON_S) { if (percu) alerter(p, i, c); else passer(a, 'ronde'); }
    return;
  }
  if (a.etat === 'retour') {
    if (percu) { passer(a, 'soupcon'); dire(p, 'soupcon', i); return; }
    const r = p.lieu.rondes[i];
    let bx = r.ax, by = r.ay;
    if (a.nRetour > 0) { bx = a.retour[2 * a.nRetour - 2]; by = a.retour[2 * a.nRetour - 1]; }
    const x0 = s.x, y0 = s.y, d = marcher(a, bx, by, RONDE, e.cars, dt);
    a.coince = dist(x0, y0, s.x, s.y) < 0.3 * RONDE_V * dt ? a.coince + dt : 0;
    if (d < 0.8) { if (a.nRetour > 0) a.nRetour--; else { a.sens = 1; a.pause = 0; passer(a, 'ronde'); } }
    // coincé et personne pour le voir : il est reposé à sa ronde, le retour reste borné
    else if (a.coince > 3 && dist(s.x, s.y, c.x, c.y) > VUE_M) poster(p, i, e.tirage);
    return;
  }

  // poursuite
  const d = dist(s.x, s.y, c.x, c.y);
  if (vu || p.rameute > 0) { a.vux = c.x; a.vuy = c.y; a.perdu = 0; } else a.perdu += dt;
  if (a.perdu >= PERDU_S || (p.rameute <= 0 && d > LOIN_ABANDON_M)) { abandonner(p, i); return; }
  noterRetour(a);
  if (p.plaqueur < 0 && vu && e.libre && d < PLAQUE_M) { p.plaqueur = i; passer(a, 'ramasse'); dire(p, 'ramasse', i); return; }
  if (p.plaqueur >= 0 && d < AUTOUR_M) { marcher(a, s.x, s.y, COURSE, e.cars, dt); face(s, c, dt); return; }
  a.replan -= dt;
  if (a.replan <= 0) {
    a.replan = REPLAN_S;
    const avance = vu ? Math.min(0.5, d / POURSUITE_V) : 0;
    viser(p, a, a.vux + (vu ? c.vx * avance : 0), a.vuy + (vu ? c.vy * avance : 0));
  }
  if (marcher(a, a.bx, a.by, COURSE, e.cars, dt) < 0.4) {
    a.replan = Math.min(a.replan, 0);
    // arrivé là où il m'a perdu : il cherche autour de lui
    if (!vu) s.h += 2.5 * dt;
  }
}

/** Les policiers ne se chevauchent pas, et ne traversent pas celui qu'ils poursuivent. */
function ecarter(p: Police, cible: WalkerState | null): void {
  const min = 2 * WALKER_R;
  for (let i = 0; i < p.effectif; i++) {
    const a = p.agents[i]; if (a.etat === 'terre' || a.etat === 'tient' || a.etat === 'plonge') continue;
    const s = a.corps, x0 = s.x, y0 = s.y;
    for (let j = -1; j < p.effectif; j++) {
      if (j === i) continue;
      const o = j < 0 ? cible : p.agents[j].corps; if (!o) continue;
      const d = dist(o.x, o.y, s.x, s.y);
      if (d >= min || d < 1e-6) continue;
      const k = (min - d) / d * (j < 0 ? 1 : 0.5); s.x += (s.x - o.x) * k; s.y += (s.y - o.y) * k;
    }
    if (s.x !== x0 || s.y !== y0) { collideStatics(s, x0, y0); borner(s, WALKER_R); }
  }
}

/** Un pas de la règle. Les corps des policiers sont déplacés (solides, voitures, aire), la cible jamais. */
export function pasPolice(p: Police, e: EntreePolice, dt: number): void {
  p.n = 0;
  // cible partie (lieu quitté, déconnexion) : chacun rentre, la commande est rendue
  if (!e.present) {
    if (p.prise.phase !== 'aucune') annuler(p, p.plaqueur);
    p.plaqueur = -1; p.rameute = 0;
    for (let i = 0; i < p.effectif; i++) { const a = p.agents[i]; if (a.etat !== 'ronde' && a.etat !== 'retour') abandonner(p, i); }
  }
  // parti en skis : ils s'arrêtent là et regardent (la prise déjà commencée va à son terme)
  if (e.elance && p.prise.phase === 'aucune' && !p.elance) {
    p.elance = true; p.plaqueur = -1; p.arrestations = 0;
    for (let i = 0; i < p.effectif; i++) if (p.agents[i].etat !== 'terre') passer(p.agents[i], 'regarde');
  } else if (!e.elance && p.elance) { p.elance = false; for (let i = 0; i < p.effectif; i++) abandonner(p, i); }
  if (p.prise.phase !== 'aucune') pasPrise(p, e, dt);
  if (p.rameute > 0) p.rameute -= dt;
  noterTrace(p, e.cible);
  for (let i = 0; i < p.effectif; i++) { pasAgent(p, i, e, dt); if (p.agents[i].etat !== 'poursuite') razBouscule(p.agents[i].bo, dt); }
  ecarter(p, e.present ? e.cible : null);
}

// ------------------------------------------------------------------ l'esquive du joueur (bouton ESQUIVER, à la place de PIED)
export interface Esquive { t: number; repos: number; dx: number; dy: number }
export const creerEsquive = (): Esquive => ({ t: 0, repos: 0, dx: 0, dy: 0 });
/** En pleine esquive : rien ne le prend. */
export const intouchable = (q: Esquive): boolean => q.t > 0;
/** Pas de côté, du côté du stick (mx, my, repère du monde) ; sans stick, à l'opposé de la menace. false : en cours ou au repos. */
export function esquiver(q: Esquive, corps: WalkerState, mx: number, my: number, menace?: WalkerState): boolean {
  if (q.t > 0 || q.repos > 0) return false;
  const rx = det.sin(corps.h), ry = -det.cos(corps.h);
  let k = mx * rx + my * ry;
  if (Math.abs(k) < 0.2) k = menace ? (corps.x - menace.x) * rx + (corps.y - menace.y) * ry : 1;
  const sens = k < 0 ? -1 : 1;
  q.dx = rx * sens; q.dy = ry * sens; q.t = ESQUIVE_S; q.repos = 0; return true;
}
/** Avance l'esquive et son repos ; true tant que le corps est déplacé par elle (le stick ne le mène plus). Ni mur ni voiture traversés. */
export function pasEsquive(q: Esquive, corps: WalkerState, cars: readonly CarState[], dt: number): boolean {
  if (q.t <= 0) { if (q.repos > 0) q.repos = Math.max(0, q.repos - dt); return false; }
  const h = Math.min(dt, q.t), pas = ESQUIVE_M * h / ESQUIVE_S;
  glisser(corps, q.dx * pas, q.dy * pas, cars);
  corps.vx = corps.vy = 0; q.t -= h; if (q.t <= 1e-9) { q.t = 0; q.repos = ESQUIVE_REPOS_S; }
  return true;
}
