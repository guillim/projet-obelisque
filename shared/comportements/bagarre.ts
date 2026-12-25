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
const ELAN = 3.2, AVANT = 0.35, V_ELAN = 3;     // m : d'où le désigné s'élance ; s avant son tour ; m/s
const P_PIED_BG = 0.5, PAS_ARC = 0.7, ECART_PLACES = 0.6;   // part de coups de pied ; rad d'un pas sur le cercle ; rad entre deux places
const ESSAIS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, Math.PI];

export interface Bagarre { cible: number; t: number; tir: number; chutes: number; bas: boolean; sonne: boolean; repit: number; elu: Mind | null }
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
  b ??= { cible: from, t: POURSUITE_T, tir: 0, chutes: 0, bas: false, sonne: false, repit: 0, elu: null };
  for (const m of venus) { m.bg = b; m.coups = BG_COUPS; m.place = NaN; m.pret = false; m.attend = 0; }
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
  for (const m of l) m.attend += dt;
  if (l.some(m => Number.isNaN(m.place)) && !l.some(m => Number.isNaN(m.bx0))) placer(l, c);
  if (c.bas || b.repit > 0 || b.tir > AVANT || c.v >= COURSE) { b.elu = null; return; }
  // celui qui s'élance le reste tant qu'il le peut ; sinon celui qui a le moins frappé, puis qui attend depuis le plus longtemps
  if (!b.elu || b.elu.bg !== b || !b.elu.pret) {
    b.elu = null;
    for (const m of l) if (m.pret && (!b.elu || m.coups > b.elu.coups || (m.coups === b.elu.coups && m.attend > b.elu.attend))) b.elu = m;
    if (b.elu) b.elu.act = rand(b.elu) < P_PIED_BG ? A_KICK : A_PUNCH;
  }
  // sur une cible qui titube, un pied la couche : seulement quand ce coup la coucherait de toute façon
  if (b.elu && c.sonne && c.serie < 2) b.elu.act = A_PUNCH;
}
/** Les places sur le cercle : réparties également, dans l'ordre où ils se tiennent autour d'elle. */
function placer(l: Mind[], c: CibleVue): void {
  const a = l.map(m => ({ m, a: det.atan2(m.by0 - c.y, m.bx0 - c.x) })).sort((p, q) => p.a - q.a);
  a.forEach((p, k) => { p.m.place = a[0].a + k * 2 * Math.PI / a.length; });
}
/** Le point d'attente : sa place, sinon la plus proche qui soit libre (décor) et à l'écart des autres places. */
const point = { x: 0, y: 0, ok: false };
function attente(minds: readonly Mind[], m: Mind, c: { x: number; y: number }, libre: Libre): typeof point {
  for (const r of [BG_ANNEAU, BG_ANNEAU * 0.7]) for (const e of ESSAIS) {
    const a = m.place + e;
    if (e !== 0 && minds.some(o => o !== m && o.bg === m.bg && Math.abs(ecartAngle(o.place, a)) < ECART_PLACES)) continue;
    const x = c.x + det.cos(a) * r, y = c.y + det.sin(a) * r;
    if (!libre(c.x, c.y, x, y)) continue;
    point.x = x; point.y = y; point.ok = true; return point;
  }
  point.ok = false; return point;
}

/** L'esprit d'un pas : celui d'une bagarre, sinon stepMind. */
export function stepEsprit(m: Mind, minds: readonly Mind[], self: Ped, ready: boolean, tgt: { x: number; y: number; ok: boolean } | null, libre: Libre, dt: number): number {
  m.bx0 = self.st.x; m.by0 = self.st.y;
  if (!m.bg) return stepMind(m, minds, self, ready, tgt, dt);
  if (m.cd > 0) m.cd = Math.max(0, m.cd - dt);
  if (m.tir > 0) m.tir = Math.max(0, m.tir - dt);
  m.pret = false;
  if (m.mode === M_HOLD) {
    m.t -= dt;
    if (m.t > 0) return NPC_STAND;
    m.mode = M_IDLE;
  }
  if (!ready || !tgt) return NPC_NOTHING;
  const b = m.bg, d = det.hypot(tgt.x - self.st.x, tgt.y - self.st.y);
  // qui titube se frappe aussi, comme pour le joueur (npcAim, lui, l'attend)
  m.pret = (tgt.ok || (b.sonne && !b.bas)) && m.coups > 0 && d <= ELAN;
  if (b.elu === m && m.pret) {
    if (b.tir <= 0 && d <= (m.act === A_KICK ? PORTEE_PIED : PORTEE_POING)) return NPC_FIRE;
    if (d > BG_ANNEAU * 0.9) { m.mode = M_CHASE; NPC_GO.dx = (tgt.x - self.st.x) / d; NPC_GO.dy = (tgt.y - self.st.y) / d; NPC_GO.speed = V_ELAN; return NPC_STEER; }
  }
  let { x, y, ok } = attente(minds, m, tgt, libre);
  if (!ok) { m.mode = M_IDLE; return NPC_STAND; }
  // du mauvais côté : par le cercle, sans traverser la cible
  const a = det.atan2(self.st.y - tgt.y, self.st.x - tgt.x), tour = ecartAngle(det.atan2(y - tgt.y, x - tgt.x), a);
  if (d < BG_ANNEAU + 1 && Math.abs(tour) > PAS_ARC * 1.5) { const s = a + Math.sign(tour) * PAS_ARC; x = tgt.x + det.cos(s) * BG_ANNEAU; y = tgt.y + det.sin(s) * BG_ANNEAU; }
  const dx = x - self.st.x, dy = y - self.st.y, e = det.hypot(dx, dy);
  // arrêté à sa place, il ne repart que si elle s'est nettement déplacée
  if (e < (m.mode === M_CHASE ? 0.15 : 0.4)) { m.mode = M_IDLE; return NPC_STAND; }
  m.mode = M_CHASE; NPC_GO.dx = dx / e; NPC_GO.dy = dy / e; NPC_GO.speed = Math.min(m.speed, 0.4 + 2.5 * e); return NPC_STEER;
}
/** Le geste d'un membre vient de partir : les alliés attendent leur tour. */
export function membreFrappe(m: Mind): void {
  const b = m.bg!; b.tir = BG_ECART; b.elu = null; m.tir = BG_ECART; m.cd = 0; m.attend = 0; m.mode = M_HOLD; m.t = 0.6;
  if (b.cible <= -100) compter(m);
}
