// T400 : les bagarreurs d'un groupe viennent tous et frappent à tour de rôle (un bagarreur seul garde la conduite de T314, caractere.ts).
// Une bagarre par cible : chacun porte BG_COUPS coups au plus, alliés espacés de BG_ECART, poings et pieds, en attendant en cercle à
// BG_ANNEAU m, tourné vers elle. Personne ne frappe une cible au sol, qui court, ni dans les BG_REPIT s après qu'elle s'est relevée.
// Fin pour tous : chacun a porté ses coups, la cible est tombée BG_CHUTES fois, ou la poursuite cesse (30 s, 35 m, voiture, ballon,
// changement de monde, câlin). Alors tous sont quittes. La frapper pendant la bagarre ne la relance pas (ni coups, ni durée, ni chutes).
// Déterministe, sans rendu.
import * as det from '../maths';
import { KICK_REACH, KICK_STEP } from '../kick';
import { PUNCH_REACH, PUNCH_STEP } from '../punch';
import type { Ped } from '../peds';
import { auteurDe, type Libre, COURSE, POURSUITE_LOIN, POURSUITE_T } from './caractere';
import { C_BAGARREUR, oublier } from './memoire';
import { A_KICK, A_NONE, A_PUNCH, M_CHASE, M_HOLD, M_IDLE, type Mind, NPC_CD, NPC_CD_RND, NPC_GO, NPC_NOTHING, NPC_FIRE, NPC_STAND, NPC_STEER, rand, stepMind } from './esprit';

export const BG_COUPS = 2;               // coups portés par personne
export const BG_ECART = 0.7;             // s au moins entre deux coups sur la même cible
export const BG_REPIT = 1.5;             // s laissées à la cible une fois relevée
export const BG_CHUTES = 2;              // chutes de la cible qui mettent fin à la bagarre
export const BG_ANNEAU = 1.9;            // m : rayon du cercle d'attente
export const BG_APRES = 1.5;             // s sur place une fois la bagarre finie, avant de repartir
const PORTEE_POING = PUNCH_REACH + PUNCH_STEP * 0.9, PORTEE_PIED = KICK_REACH + KICK_STEP * 0.9;
const ELAN_LOIN = 8, ELAN = 3.2, AVANT = 0.35, V_ELAN = 3;     // m : d'où le désigné s'élance ; s avant son tour ; m/s
const P_PIED_BG = 0.5, PAS_ARC = 0.7;                        // part de coups de pied ; rad d'un pas sur le cercle
const ESSAIS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, Math.PI];
// T413 : cercles d'attente essayés, dans l'ordre : les derniers, plus loin, pour qui n'a pas de place (décor)
const ANNEAUX = [BG_ANNEAU, BG_ANNEAU * 0.7, BG_ANNEAU + 1, BG_ANNEAU + 2];
export const BG_VOISINS = 1;             // m au moins entre deux places : les corps, à leur place à 0,15 à 0,4 m près, restent à 0,8 m
const SERRE = 0.85;                      // m : un allié plus près que cela, il se remet exactement à sa place
export const BG_CALE = 1;                // s sans se rapprocher : le désigné passe la main
const CALE_PAS = 0.1, CALE_REPOS = 3;    // m qui comptent comme se rapprocher ; s avant d'être redésigné hors de portée

export interface Bagarre { cible: number; t: number; tir: number; chutes: number; bas: boolean; sonne: boolean; repit: number; elu: Mind | null; mieux: number; cale: number; vide: number }
/** Le point (x, y) est-il hors du décor et du mobilier, pour un corps debout ? */
export type Net = (x: number, y: number) => boolean;
/** La cible vue par la bagarre : bas (au sol ou pas encore debout), sonne (elle titube), serie (coups de la série en cours), v (m/s). */
export interface CibleVue { x: number; y: number; v: number; parti: boolean; bas: boolean; sonne: boolean; serie: number }

const ecartAngle = (a: number, b: number) => det.atan2(det.sin(a - b), det.cos(a - b));

/** Après la riposte du groupe de `i`, frappé par `from` : deux bagarreurs ou plus ouvrent une bagarre, ou rejoignent celle qui vise déjà
 *  `from`. Qui y est déjà ne change pas : ni coups rendus en plus, ni durée relancée. */
export function ouvrirBagarre(minds: readonly Mind[], i: number, from: number): void {
  const g = minds[i].g; if (g < 0) return;
  let b: Bagarre | null = null;
  for (const m of minds) if (m.bg && m.bg.cible === from) { b = m.bg; break; }
  const venus = minds.filter(m => m.g === g && !m.bg && m.pours > 0 && m.to === from && m.pers.caractere === C_BAGARREUR);
  if (!b && venus.length < 2) return;
  b ??= { cible: from, t: POURSUITE_T, tir: 0, chutes: 0, bas: false, sonne: false, repit: 0, elu: null, mieux: 0, cale: 0, vide: 0 };
  for (const m of venus) { m.bg = b; m.coups = BG_COUPS; m.place = NaN; m.sx = NaN; m.pret = m.vu = false; m.attend = 0; m.coince = 0; }
}

/** Tous quittes : souvenirs effacés, chacun reste là un instant puis repart. */
function finir(minds: readonly Mind[], b: Bagarre): void {
  for (const m of minds) {
    if (m.bg !== b) continue;
    oublier(m.pers, auteurDe(minds, b.cible));
    m.bg = null; m.pours = 0; m.act = A_NONE; m.n = 0; m.mode = M_HOLD; m.t = BG_APRES; m.cd = NPC_CD + rand(m) * NPC_CD_RND;
  }
}
/** La paix faite avec l'un d'eux vaut pour tous (câlin). */
export function calmer(minds: readonly Mind[], m: Mind, from: number): void { if (m.bg && m.bg.cible === from) finir(minds, m.bg); }
/** T413 : câliné ou pris pour ami par quelqu'un d'autre, il quitte la bagarre ; les autres continuent. */
export function quitter(m: Mind): void { if (m.bg) { m.bg = null; m.pours = 0; m.act = A_NONE; m.n = 0; } }

/** Le coup de `m` a porté (ou le geste est parti contre un autre joueur, qui le juge chez lui). */
export function compter(m: Mind): void { if (m.coups > 0) m.coups--; }

/** Une fois par pas, avant les esprits : compte les chutes et le répit, met fin à la bagarre, désigne qui frappe. */
export function pasBagarres(minds: readonly Mind[], corps: (k: number) => CibleVue | null, dt: number): void {
  for (let i = 0; i < minds.length; i++) {
    const b = minds[i].bg; if (!b) continue;
    let premier = true;
    for (let j = 0; j < i; j++) if (minds[j].bg === b) { premier = false; break; }
    if (premier) pasBagarre(minds, b, corps(b.cible), dt);
  }
}
function pasBagarre(minds: readonly Mind[], b: Bagarre, c: CibleVue | null, dt: number): void {
  b.t -= dt; b.tir = Math.max(0, b.tir - dt);
  const l = minds.filter(m => m.bg === b);
  if (!c || c.parti || b.t <= 0 || l.every(m => det.hypot(c.x - m.bx0, c.y - m.by0) > POURSUITE_LOIN) || l.every(m => m.coups <= 0)) { finir(minds, b); return; }
  if (c.bas && !b.bas && ++b.chutes >= BG_CHUTES) { finir(minds, b); return; }
  b.bas = c.bas; b.sonne = c.sonne;
  if (c.bas) b.repit = BG_REPIT; else b.repit = Math.max(0, b.repit - dt);
  for (const m of l) { m.attend += dt; m.coince = Math.max(0, m.coince - dt); m.to = b.cible; }
  if (l.some(m => Number.isNaN(m.place)) && !l.some(m => Number.isNaN(m.bx0))) placer(l, c);
  if (c.bas || b.repit > 0 || b.tir > AVANT || c.v >= COURSE) { b.elu = null; return; }
  // le désigné qui ne se rapproche plus (décor, gêne) passe la main
  const d = (m: Mind) => det.hypot(c.x - m.bx0, c.y - m.by0), portee = (m: Mind) => m.act === A_KICK ? PORTEE_PIED : PORTEE_POING;
  if (b.elu && b.elu.bg === b && b.elu.vu && d(b.elu) > portee(b.elu)) {
    if (d(b.elu) < b.mieux - CALE_PAS) { b.mieux = d(b.elu); b.cale = 0; }
    else if ((b.cale += dt) >= BG_CALE) { b.elu.coince = CALE_REPOS; b.elu = null; }
  }
  // celui qui s'élance le reste tant qu'il le peut ; sinon celui qui a le moins frappé, puis qui attend depuis le plus longtemps. Quand
  // quelqu'un vient de caler : d'abord qui est déjà à portée, et lui seulement faute de mieux
  if (!b.elu || b.elu.bg !== b || !(b.elu.pret || (b.vide >= BG_CALE && b.elu.vu))) {
    b.elu = null;
    // personne à portée d'élan depuis BG_CALE (pas de place près d'elle, resté derrière) : un de plus loin vient
    b.vide = l.some(m => m.pret) ? 0 : b.vide + dt;
    const gene = l.some(m => m.coince > 0);
    const rang = (m: Mind) => !gene ? 0 : d(m) <= PORTEE_PIED ? 2 : m.coince > 0 ? 0 : 1;
    for (const m of l) if ((m.pret || (b.vide >= BG_CALE && m.vu)) && (!b.elu || rang(m) > rang(b.elu) || (rang(m) === rang(b.elu) && (m.coups > b.elu.coups || (m.coups === b.elu.coups && m.attend > b.elu.attend))))) b.elu = m;
    if (b.elu) { b.elu.act = rand(b.elu) < P_PIED_BG ? A_KICK : A_PUNCH; b.mieux = d(b.elu); b.cale = 0; }
  }
  // sur une cible qui titube, un pied la couche : seulement quand ce coup la coucherait de toute façon
  if (b.elu && c.sonne && c.serie < 2) b.elu.act = A_PUNCH;
}
/** Les places sur le cercle : réparties également, dans l'ordre où ils se tiennent autour d'elle. */
function placer(l: Mind[], c: CibleVue): void {
  const a = l.map(m => ({ m, a: det.atan2(m.by0 - c.y, m.bx0 - c.x) })).sort((p, q) => p.a - q.a);
  a.forEach((p, k) => { p.m.place = a[0].a + k * 2 * Math.PI / a.length; });
}
/** La place est-elle à moins de BG_VOISINS de celle d'un allié servi avant lui (rang plus bas dans minds) ? */
function prise(minds: readonly Mind[], m: Mind, x: number, y: number): boolean {
  for (const o of minds) {
    if (o === m) return false;
    if (o.bg === m.bg && det.hypot(o.sx - x, o.sy - y) < BG_VOISINS) return true;
  }
  return false;
}
/** Le point d'attente, gardé dans m.sx, m.sy tant que la cible n'a pas bougé : sa place, sinon la plus proche dégagée (`net`), qu'on rejoint à
 *  pied depuis la cible (`libre`), à l'écart des autres ; faute de place sur le cercle, plus loin. NaN : aucune. */
function attente(minds: readonly Mind[], m: Mind, c: { x: number; y: number }, libre: Libre, net: Net): void {
  if (det.hypot(c.x - m.cx, c.y - m.cy) < 0.2) {
    // sans place, m.sy garde l'heure de l'échec : on ne cherche à nouveau qu'au bout de BG_CALE s
    if (Number.isNaN(m.sx) ? m.attend >= m.sy && m.attend - m.sy < BG_CALE : !prise(minds, m, m.sx, m.sy)) return;
  }
  m.cx = c.x; m.cy = c.y;
  for (const r of ANNEAUX) for (const e of ESSAIS) {
    const x = c.x + det.cos(m.place + e) * r, y = c.y + det.sin(m.place + e) * r;
    if (prise(minds, m, x, y) || !net(x, y) || !libre(c.x, c.y, x, y)) continue;
    m.sx = x; m.sy = y; return;
  }
  m.sx = NaN; m.sy = m.attend;
}

/** L'esprit d'un pas : celui d'une bagarre, sinon stepMind. */
export function stepEsprit(m: Mind, minds: readonly Mind[], self: Ped, ready: boolean, tgt: { x: number; y: number; ok: boolean } | null, libre: Libre, net: Net, dt: number): number {
  m.bx0 = self.st.x; m.by0 = self.st.y;
  if (!m.bg) return stepMind(m, minds, self, ready, tgt, dt);
  if (m.cd > 0) m.cd = Math.max(0, m.cd - dt);
  if (m.tir > 0) m.tir = Math.max(0, m.tir - dt);
  m.pret = m.vu = false;
  if (m.mode === M_HOLD) {
    m.t -= dt;
    if (m.t > 0) return NPC_STAND;
    m.mode = M_IDLE;
  }
  if (!ready || !tgt) return NPC_NOTHING;
  const b = m.bg, d = det.hypot(tgt.x - self.st.x, tgt.y - self.st.y);
  // qui titube se frappe aussi, comme pour le joueur (npcAim, lui, l'attend)
  m.vu = (tgt.ok || (b.sonne && !b.bas)) && m.coups > 0 && d <= ELAN_LOIN; m.pret = m.vu && d <= ELAN;
  if (b.elu === m && m.vu) {
    if (b.tir <= 0 && d <= (m.act === A_KICK ? PORTEE_PIED : PORTEE_POING)) return NPC_FIRE;
    if (d > BG_ANNEAU * 0.9) { m.mode = M_CHASE; NPC_GO.dx = (tgt.x - self.st.x) / d; NPC_GO.dy = (tgt.y - self.st.y) / d; NPC_GO.speed = V_ELAN; return NPC_STEER; }
  }
  attente(minds, m, tgt, libre, net);
  let x = m.sx, y = m.sy;
  if (Number.isNaN(x)) { m.mode = M_IDLE; return NPC_STAND; }
  // du mauvais côté : par le cercle, sans traverser la cible
  const a = det.atan2(self.st.y - tgt.y, self.st.x - tgt.x), tour = ecartAngle(det.atan2(y - tgt.y, x - tgt.x), a);
  if (d < BG_ANNEAU + 1 && Math.abs(tour) > PAS_ARC * 1.5) detour: for (const r of [BG_ANNEAU, BG_ANNEAU * 0.6]) for (const sens of [Math.sign(tour), -Math.sign(tour)]) {
    const s = a + sens * PAS_ARC, px = tgt.x + det.cos(s) * r, py = tgt.y + det.sin(s) * r;
    if (net(px, py) && libre(self.st.x, self.st.y, px, py)) { x = px; y = py; break detour; }
  }
  const dx = x - self.st.x, dy = y - self.st.y, e = det.hypot(dx, dy);
  // arrêté à sa place, il ne repart que si elle s'est nettement déplacée
  const serre = minds.some(o => o !== m && o.bg === b && det.hypot(o.bx0 - self.st.x, o.by0 - self.st.y) < SERRE);
  if (e < (m.mode === M_CHASE || serre ? 0.15 : 0.4)) { m.mode = M_IDLE; return NPC_STAND; }
  m.mode = M_CHASE; NPC_GO.dx = dx / e; NPC_GO.dy = dy / e; NPC_GO.speed = Math.min(m.speed, 0.4 + 2.5 * e); return NPC_STEER;
}
/** Le geste d'un membre vient de partir : les alliés attendent leur tour. */
export function membreFrappe(m: Mind): void {
  const b = m.bg!; b.tir = BG_ECART; b.elu = null; m.tir = BG_ECART; m.cd = 0; m.attend = 0; m.mode = M_HOLD; m.t = 0.6;
  if (b.cible <= -100) compter(m);
}
