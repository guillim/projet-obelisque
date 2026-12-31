// T314 : un caractère fixe par personne, qui décide de ce qu'elle fait quand on l'agresse et quand elle recroise quelqu'un (mémoire :
// memoire.ts). Un quart de peureux, un quart de bagarreurs, la moitié d'ordinaires, comptés en personnes ; un groupe n'en a qu'un.
//  - peureux : fuit dès le premier coup, puis s'écarte en marchant de qui l'a frappé ; qui court le rattrape ;
//  - bagarreur : poursuit jusqu'à 30 s et rend un coup, puis c'est réglé ;
//  - ordinaire : au premier coup se tourne et proteste, au deuxième rend un coup de poing ou s'en va.
// Rendre un coup n'est pas une agression (`rend`, esprit.ts) : qui l'a mérité n'en garde rien. Les amis (T22), le vendeur et qui est `calm`
// gardent leur conduite. Déterministe, sans rendu ; rien n'est tiré tant que personne n'est frappé ni câliné.
import * as det from '../maths';
import { PED_ZONES, surfaceAt } from '../world';
import { zoneAt } from '../peds';
import { E_ANGRY, E_HEART, E_HELLO, E_SURPRISE } from '../emote';
import { calmer, compter } from './bagarre';
import { C_BAGARREUR, C_GARDE, C_ORDINAIRE, C_PEUREUX, type Auteur, oublier, retenirCoup, souvenirDe, vieillir } from './memoire';
import { A_KICK, A_NONE, A_PUNCH, attacked, chase, flee, later, M_CHASE, M_FLEE, M_HOLD, M_IDLE, type Mind, NPC_CD, NPC_CD_RND, NPC_FLEE, NPC_WALK, PERSONNE_RIEN, rand, rest } from './esprit';

export const FUITE_T = 4.5;              // s de fuite d'un peureux frappé (environ 15 m à NPC_FLEE)
export const REPLI_IN = 7, REPLI_OUT = 9;   // m : il s'écarte en deçà du premier, s'arrête au-delà du second
export const REPLI_MAX = 2.6;            // m/s : il s'éloigne au pas de qui approche en marchant, au plus
export const COURSE = 3.5;               // m/s : à partir de là, qui approche court : le peureux garde son pas et se fait rattraper
export const POURSUITE_T = 30;           // s de poursuite d'un bagarreur
export const POURSUITE_RUN = 5;          // m/s : moins que la course du joueur (6,2), plus que sa marche
export const POURSUITE_LOIN = 35;        // m : au-delà, il abandonne
export const BLOQUE_T = 3, BLOQUE_D = 1; // s, m : en poursuite, moins de chemin que cela en ce temps : bloqué, il abandonne
export const P_POUSSE = 0.6;             // ordinaire frappé deux fois : part des cas où il rend le coup (sinon il s'en va)
export const P_PIED = 0.25;
export const VOIT_IN = 8, VOIT_OUT = 12; // m : il reconnaît en deçà du premier, après que la personne s'est éloignée au-delà du second
export const VOIT_CD = 30;               // s au moins entre deux reconnaissances
export const REGARD_T = 1.5;             // s : le regard vers la personne reconnue

const QUART = 0.25;
/** Caractère d'une personne (ou d'un groupe) tiré d'une graine stable : 25 % peureux, 25 % bagarreurs, 50 % ordinaires. */
export function tirerCaractere(graine: number): number {
  const u = melange(graine) / 4294967296;
  return u < QUART ? C_PEUREUX : u < 2 * QUART ? C_BAGARREUR : C_ORDINAIRE;
}
const melange = (g: number) => { let h = Math.imul(g ^ 0x5bd1e995, 0x2c1b3c6d); h ^= h >>> 15; h = Math.imul(h, 0x297a2d39); return (h ^ (h >>> 16)) >>> 0; };
/** Les caractères des `n` premiers promeneurs : les parts exactes (un quart, un quart, le reste) des personnes non exceptées, un seul par groupe (`minds[i].g`) ; `sauf` (le vendeur,
 *  les personnages à caractère) garde sa conduite et compte parmi les « autres ». Les grands groupes d'abord, chacun dans l'ordre peureux, bagarreur, ordinaire, ordinaire. */
export function donnerCaracteres(minds: readonly Pick<Mind, 'g' | 'pers'>[], n: number, sauf: (i: number) => boolean = () => false, graine = 314): void {
  const unites = new Map<number, number[]>(); let part = n;
  for (let i = 0; i < n; i++) { if (sauf(i)) { part--; continue; } const k = minds[i].g >= 0 ? minds[i].g : i; const u = unites.get(k); if (u) u.push(i); else unites.set(k, [i]); }
  const ordre = [...unites.entries()].sort((a, b) => b[1].length - a[1].length || melange(graine + a[0]) - melange(graine + b[0]));
  const reste = [0, Math.round(part * QUART), Math.round(part * QUART), 0]; reste[C_ORDINAIRE] = part - reste[1] - reste[2];
  const cycle = [C_PEUREUX, C_BAGARREUR, C_ORDINAIRE, C_ORDINAIRE];
  let tour = 0;
  for (const [, u] of ordre) {
    let c = cycle[tour % 4];
    for (let e = 0; e < 4 && reste[c] < u.length; e++) c = cycle[++tour % 4];
    if (reste[c] < u.length) c = C_ORDINAIRE;
    tour++; reste[c] -= u.length;
    for (const i of u) minds[i].pers.caractere = c;
  }
}

/** A-t-il la conduite de son caractère ? Pas un ami (T22), ni qui garde sa conduite, ni qui est `calm`. */
export const aCaractere = (m: Mind) => m.pers.caractere !== C_GARDE && m.fr <= 0 && !m.calm;
/** Clé locale → de qui se souvenir : la fiche d'un promeneur, sinon la clé elle-même (joueurs). */
export const auteurDe = (minds: readonly Mind[], k: number): Auteur => k >= 0 ? minds[k]?.pers ?? k : k;
/** De qui l'on se souvient → sa clé locale actuelle ; PERSONNE_RIEN s'il n'est plus là (rendu à la foule). */
export function cleDe(minds: readonly Mind[], qui: Auteur): number {
  if (typeof qui === 'number') return qui;
  for (let j = 0; j < minds.length; j++) if (minds[j].pers === qui) return j;
  return PERSONNE_RIEN;
}
/** Le coup de `from` sur `to` est-il un coup rendu ? Alors `to` n'en garde rien. */
export const coupRendu = (minds: readonly Mind[], from: number, to: number) => from >= 0 && minds[from]?.rend === to;

function finPoursuite(m: Mind): void { m.bg = null; m.pours = 0; if (m.mode === M_CHASE || m.mode === M_HOLD || m.mode === M_FLEE) rest(m); }
/** Changement de monde : les poursuites s'arrêtent (les souvenirs restent). */
export function lacher(minds: readonly Mind[]): void { for (const m of minds) if (m.pours > 0) finPoursuite(m); }
/** Le coup du bagarreur `m` sur `to` a porté : c'est réglé, le souvenir s'efface, il repart. */
export function coupPorte(minds: readonly Mind[], m: Mind | undefined, to: number): void {
  if (!m || m.pours <= 0 || m.to !== to) return;
  if (m.bg) { compter(m); return; }                                                 // T400 : la bagarre règle les comptes à sa fin
  oublier(m.pers, auteurDe(minds, to));
  m.pours = 0; m.n = 0; m.mode = M_HOLD; m.t = 0.6; m.cd = NPC_CD + rand(m) * NPC_CD_RND;
}
/** La paix : câliné par `qui`, plus de poursuite contre lui. */
export function paix(minds: readonly Mind[], m: Mind, from: number): void {
  calmer(minds, m, from);
  if (m.pours > 0 && m.to === from) finPoursuite(m);
}

function fuir(m: Mind, ecart: number, dx: number, dy: number): void {
  const c = det.cos(ecart), s = det.sin(ecart);
  flee(m, dx * c - dy * s, dx * s + dy * c, NPC_FLEE, FUITE_T); m.evite = 0;
}
function poursuivre(m: Mind, from: number, attente: number): void {
  // T400 : en bagarre, un coup venu d'un autre ne le détourne pas
  if (m.bg && m.to !== from) return;
  const deja = m.pours > 0 && m.to === from;
  m.pours = POURSUITE_T; m.bt = 0;
  if (deja) return;
  m.act = rand(m) < P_PIED ? A_KICK : A_PUNCH; m.to = from; m.rend = from; m.mode = M_HOLD; m.t = attente; m.n = -1; m.speed = POURSUITE_RUN;
}
/** `m` (clé `moi`) vient d'être agressé par `from` ; (dx, dy) : de l'agresseur vers lui ; floored : au sol. */
export function agresse(m: Mind, minds: readonly Mind[], from: number, dx: number, dy: number, floored: boolean): void {
  if (coupRendu(minds, from, minds.indexOf(m))) return;                            // il l'avait cherché : rien à retenir
  const s = retenirCoup(m.pers, auteurDe(minds, from));
  s.vu = VOIT_CD;                                                                  // la rencontre est en cours : pas de reconnaissance par-dessus
  const c = m.pers.caractere;
  if (c === C_PEUREUX) { fuir(m, 0, dx, dy); return; }
  if (c === C_BAGARREUR) { poursuivre(m, from, 0.5); return; }
  if (s.coups < 2) { rest(m); m.regard = REGARD_T + 0.5; m.vers = from; m.dit = E_ANGRY; return; }
  if (m.cd <= 0 && !attacked(minds, from, m) && rand(m) < P_POUSSE) {
    if (floored) later(m, A_PUNCH, from); else { chase(m, A_PUNCH, from); m.mode = M_HOLD; m.t = 0.5; m.n = -1; }
    return;
  }
  flee(m, dx, dy, NPC_WALK, 4); m.evite = 0;
}
/** Le groupe d'un agressé : bagarreurs, ils viennent ensemble ; peureux, chacun fuit de son côté ; ordinaires, ils se tournent et protestent.
 *  `rang` : 1 pour le premier membre, 2 pour le second. Renvoie 1 si le membre vient se battre. */
export function solidaire(m: Mind, minds: readonly Mind[], from: number, dx: number, dy: number, rang: number): number {
  const s = retenirCoup(m.pers, auteurDe(minds, from)); s.vu = VOIT_CD;
  const c = m.pers.caractere;
  if (c === C_PEUREUX) { fuir(m, (rang % 2 ? 1 : -1) * (rang > 2 ? 0.4 : 0.9), dx, dy); return 0; }
  if (c === C_BAGARREUR) { poursuivre(m, from, 0.3 + 0.4 * rand(m)); return 1; }
  if (m.mode === M_IDLE) { m.regard = REGARD_T + 0.5; m.vers = from; m.dit = E_ANGRY; }
  return 0;
}

/** Où se trouve une clé : position et allure (m/s) ; parti : monté en voiture ou envolé ; null si elle a disparu. */
export interface Vu { x: number; y: number; v: number; parti: boolean }
/** Le chemin droit de (x, y) à (tx, ty) est-il libre ? */
export type Libre = (x: number, y: number, tx: number, ty: number) => boolean;
const AXES = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1];
const PAS = 3;                           // m : on regarde devant soi à cette distance
const CAPS = 16, BORD_PAS = 0.5, BORD_MAX = 30;   // caps essayés sur la chaussée, pas et portée de la recherche du trottoir (m)
/** Chemin jusqu'au premier point hors de la chaussée dans la direction (c, s) ; Infinity au-delà de BORD_MAX. */
function bord(x: number, y: number, c: number, s: number): number {
  for (let d = BORD_PAS; d <= BORD_MAX; d += BORD_PAS) if (surfaceAt(x + c * d, y + s * d) !== 'road') return d;
  return Infinity;
}
/** Sur la chaussée : au trottoir par le plus court, à l'opposé de la personne si cela ne fait pas plus du double. Le cap du moment a un
 *  quart d'avance : pas de zigzag. Jamais le long de la rue : le bord y est trop loin. */
function auTrottoir(m: Mind, x: number, y: number, loin: number, libre: Libre): boolean {
  const cap = det.atan2(m.fy, m.fx), essais: { c: number; s: number; d: number; note: number }[] = [];
  for (let k = -1; k < CAPS; k++) {
    const a = k < 0 ? cap : loin + k * 2 * Math.PI / CAPS, c = det.cos(a), s = det.sin(a), d = bord(x, y, c, s);
    if (d < Infinity) essais.push({ c, s, d, note: d * (det.cos(a - loin) < -0.01 ? 2 : 1) / (k < 0 ? 1.25 : 1) });
  }
  for (const e of essais.sort((a, b) => a.note - b.note)) {
    if (!libre(x, y, x + e.c * (e.d + 0.3), y + e.s * (e.d + 0.3))) continue;
    m.fx = e.c; m.fy = e.s; return true;
  }
  return false;
}
/** Cap de fuite : à l'opposé de (ax, ay) si possible, sinon de côté, sans buter dans un mur ni quitter sa zone piétonne ; sur la chaussée,
 *  au trottoir (auTrottoir) ; false : acculé. */
export function echappe(m: Mind, x: number, y: number, ax: number, ay: number, libre: Libre): boolean {
  const loin = det.atan2(y - ay, x - ax);
  if (surfaceAt(x, y) === 'road') return auTrottoir(m, x, y, loin, libre);
  const k = zoneAt(x, y), z = k >= 0 ? PED_ZONES[k] : null;
  const cap = det.atan2(m.fy, m.fx);
  // le cap du moment reste, tant qu'il est libre et ne ramène pas vers la personne : pas de zigzag
  for (let e = -1; e < AXES.length; e++) {
    const a = e < 0 ? cap : loin + AXES[e];
    if (e < 0 && det.cos(a - loin) < 0.3) continue;
    const c = det.cos(a), s = det.sin(a), tx = x + c * PAS, ty = y + s * PAS;
    if (z && (tx < z[0] || tx > z[1] || ty < z[2] || ty > z[3])) continue;
    if (!libre(x, y, tx, ty)) continue;
    if (surfaceAt(tx, ty) === 'road') continue;
    m.fx = c; m.fy = s; return true;
  }
  return false;
}

/** Un pas de caractère et de mémoire, avant stepMind. `ou` : où est une clé ; `pret` : debout et libre. Coût nul sans souvenir. */
export function stepCaractere(m: Mind, minds: readonly Mind[], x: number, y: number, ou: (k: number) => Vu | null, libre: Libre, pret: boolean, dt: number): void {
  if (m.regard > 0) m.regard = Math.max(0, m.regard - dt);
  if (m.pours > 0) pasPoursuite(m, minds, x, y, ou, pret, dt);
  const p = m.pers; if (p.souvenirs.length === 0) return;
  vieillir(p, dt, m.fr > 0 ? auteurDe(minds, m.fl) : undefined);
  if (!aCaractere(m)) return;
  for (const s of p.souvenirs) {
    const k = cleDe(minds, s.qui), v = k === PERSONNE_RIEN ? null : ou(k);
    if (!v || v.parti) { s.loin = true; continue; }
    const d = det.hypot(v.x - x, v.y - y);
    if (d > VOIT_OUT) s.loin = true;
    else if (d < VOIT_IN && s.loin && s.vu <= 0 && pret && m.mode === M_IDLE) {
      s.loin = false; s.vu = VOIT_CD; m.vers = k; m.regard = REGARD_T;
      m.dit = s.bon ? (rand(m) < 0.5 ? E_HELLO : E_HEART) : p.caractere === C_PEUREUX ? E_SURPRISE : E_ANGRY;
    }
    if (p.caractere === C_PEUREUX && !s.bon && pret) replier(m, x, y, k, v, d, libre, dt);
  }
}
// Le peureux : en fuite, il choisit son chemin ; ensuite, il s'écarte en marchant de qui l'a frappé quand il approche
function replier(m: Mind, x: number, y: number, k: number, v: Vu, d: number, libre: Libre, dt: number): void {
  const fuit = m.mode === M_FLEE && m.speed >= NPC_FLEE;
  const repli = m.mode === M_FLEE && !fuit;
  if (!fuit && !(d < (repli ? REPLI_OUT : REPLI_IN) && (m.mode === M_IDLE || repli))) return;
  m.evite -= dt;
  if (m.evite <= 0) {
    m.evite = 0.4;
    if (!echappe(m, x, y, v.x, v.y, libre)) { rest(m); m.regard = 0.5; m.vers = k; return; }   // acculé : il reste sur place, tourné vers elle
  } else if (!fuit && !repli) return;
  if (fuit) return;
  if (!repli) { m.mode = M_FLEE; m.act = A_NONE; }
  m.t = 0.5; m.speed = v.v < COURSE ? Math.min(REPLI_MAX, Math.max(NPC_WALK, v.v + 0.3)) : NPC_WALK;
}
// Le bagarreur : la poursuite dure ses 30 s quoi qu'il lui arrive (au sol, titubant), et repart dès qu'il le peut
function pasPoursuite(m: Mind, minds: readonly Mind[], x: number, y: number, ou: (k: number) => Vu | null, pret: boolean, dt: number): void {
  m.pours -= dt;
  const v = ou(m.to);
  // le temps écoulé, la personne partie (voiture, ballon), trop loin, ou une autre à sa place (rang réemployé) : il abandonne
  if (m.pours <= 0 || !v || v.parti || det.hypot(v.x - x, v.y - y) > POURSUITE_LOIN || (m.to >= 0 && !souvenirDe(m.pers, auteurDe(minds, m.to)))) { finPoursuite(m); return; }
  if (!m.bg && m.mode === M_IDLE && pret && !attacked(minds, m.to, m)) { chase(m, m.act === A_KICK ? A_KICK : A_PUNCH, m.to); m.speed = POURSUITE_RUN; m.bt = 0; }
  if (m.mode !== M_CHASE || !pret || det.hypot(v.x - x, v.y - y) < 2.5) { m.bt = 0; return; }
  if (m.bt === 0) { m.bx = x; m.by = y; }
  if ((m.bt += dt) >= BLOQUE_T) { if (det.hypot(x - m.bx, y - m.by) < BLOQUE_D) finPoursuite(m); m.bt = 0; }
}
