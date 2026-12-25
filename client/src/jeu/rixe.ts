// T401 : les bagarres spontanées entre deux passants (règle : shared/comportements/rixe.ts). L'un est toujours un promeneur ; l'autre un
// promeneur ou un passant debout de la foule d'ambiance, qui en sort comme pour un geste (les zones de promenade sont distinctes : deux
// promeneurs seuls ne s'y croisent presque jamais). Ici : qui peut en être, les coups (ceux de
// tous, jeu/coups.ts), l'interruption, et en ligne l'annonce aux autres téléphones pour qu'ils voient la même.
import { hypot } from '@shared/maths';
import { A_NONE, A_PUNCH, M_HOLD, M_IDLE, NPC_CD, rest } from '@shared/npc';
import { choisir, FINI, finir, lancer, makeRixe, pas, porte, RIXE_ENTRE, RIXE_MIN, RIXE_PUBLIC, RIXE_VU_MAX, type Corps, type Rixe, type Vue } from '@shared/comportements/rixe';
import { marcheLibre } from '@shared/comportements/voie';
import { hauts } from '@shared/comportements/temoins';
import { canKick, canPunch, free } from '@shared/actor';
import { shielded } from '@shared/punch';
import { sightBlocked } from '@shared/walker';
import { surfaceAt } from '@shared/world';
import { VENDOR } from '@shared/camion';
import { EMOTE_MS } from '@shared/emote';
import type { PedGo } from '@shared/peds';
import { K_NONE } from '@shared/comportements/etat';
import { net, sendRixe } from '../net';
import { enNoel } from '../decor/noel';
import { cars, crepes, crowd, crowdShown, DT, goals, minds, PED_AMB, pedGo, peds, pedSt, pedVus, promo, shown, walker, world } from './monde';
import { driving, mode } from './voiture';
import { bodyOf, hugLulled, kickBy, strike } from './coups';
import { nowMs } from './etat';
import { promote } from './foule';
import { ficheDe, INVITE, veutBien } from './foule-memoire';
import { PUBLIC_RESERVE } from '@shared/comportements/public-spontane';
import { specX, specY } from '@shared/concert';
import { NPC_BLEND } from './pnj';

// la graine vient de l'instant du premier pas : d'une partie à l'autre les bagarres ne tombent pas aux mêmes moments
let etat: Rixe | null = null, essai = 0;
export const rixe = (): Rixe => etat ?? (etat = makeRixe(Math.floor(nowMs * 1000)));
/** Repart de zéro (tests). */
export function oublierRixe(): void { etat = null; essai = 0; places.clear(); }
export const enRixe = (k: number): boolean => k >= 0 && !!etat && (etat.a === k || etat.b === k);
export const coupDeRixe = (from: number, to: number): boolean => from !== to && enRixe(from) && enRixe(to);

// On ne se bagarre pas un cœur au-dessus de la tête : qui a donné ou reçu un câlin, ou eu une bulle (affichée ou en attente), depuis
// moins de CALME_MS n'en commence pas. Noté par personne (sa fiche, qui la suit hors de la foule), pas par place de réserve.
export const CALME_MS = 20_000;
const BULLE_MS = EMOTE_MS + 700;                  // la bulle la plus tardive (câlin reçu) a alors disparu
const emus = new WeakMap<object, number>(), places = new Map<number, number>();   // places : réserve, où la bulle reste après son occupant
/** Câlin (calins.ts) ou bulle (emoticones.ts) du promeneur ou de la place de réserve i, maintenant. */
export function marquer(i: number): void { if (minds[i]) emus.set(minds[i].pers, nowMs); if (i >= PED_AMB) places.set(i, nowMs); }
const recent = (t: number | undefined) => t !== undefined && nowMs - t < CALME_MS;
const emu = (qui: object) => recent(emus.get(qui));
/** Ce qui doit rester vrai du début à la fin : ni ami, ni calmé, ni le vendeur, ni à la file du camion, ni protégé, ni là-haut. */
function disponible(i: number): boolean {
  const p = peds[i], m = minds[i];
  return i >= 0 && i !== VENDOR && shown(i) && (i >= PED_AMB || i < pedVus) && !enNoel() && !m.calm && m.fr <= 0 && p.sur <= 0 && p.fly.ph === 0 && p.fly.alt <= 0
    && !hugLulled(i) && !shielded(p) && crepes.line.indexOf(i) < 0 && crepes.arr[i] < 0;
}
const loinDuPublic = (x: number, y: number) => { const [x0, x1, y0, y1] = crowd.box; return hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) >= RIXE_PUBLIC; };
// Dans les paires et les annonces, un passant de la foule est désigné par PASSANT + son rang dans la foule (le même sur tous les téléphones)
export const PASSANT = 1000;
/** Passant d'ambiance debout, à sa place, qu'on peut tirer de la foule (il faut laisser au joueur ses places de réserve). */
function passant(c: number): boolean {
  const a = c - crowd.n0, amb = crowd.amb;
  if (enNoel() || crowdShown !== PED_AMB || a < 0 || c >= amb.fin || c >= crowd.n || amb.kind[a] !== 0 || crowd.out[c] || crowd.assis?.[c]) return false;
  let libres = 0; for (let k = 0; k < promo.length; k++) if (promo[k] < 0) libres++;
  // sa fiche, et la place de réserve qu'il prendrait : une bulle de qui l'occupait avant s'y voit encore
  return libres > PUBLIC_RESERVE && !emu(ficheDe(c)) && !(nowMs - (places.get(PED_AMB + promo.indexOf(-1)) ?? -1e12) < BULLE_MS) && Math.abs(crowd.ox[c]) + Math.abs(crowd.oy[c]) < 0.1 && surfaceAt(specX(crowd, c), specY(crowd, c)) !== 'road' && loinDuPublic(specX(crowd, c), specY(crowd, c));
}
/** Pour commencer, en plus : debout, sans rien d'autre à faire, hors de la chaussée et loin du public. */
function seul(i: number): boolean {
  const m = minds[i], q = pedSt[i];
  return disponible(i) && !emu(m.pers) && free(peds[i]) && m.mode === M_IDLE && m.cd <= 0 && m.pours <= 0 && !pedGo[i] && goals.kind[i] === K_NONE && !(peds[i].lead >= 0 && goals.kind[peds[i].lead] !== K_NONE) && surfaceAt(q.x, q.y) !== 'road' && loinDuPublic(q.x, q.y);
}
// ce que je vois : seul un objet à hauteur d'yeux cache (témoins, T316) ; la voie entre les deux, elle, doit être libre pour de bon
const voit = (ax: number, ay: number, bx: number, by: number) => !hauts(ax, ay, bx, by);
const voie = (ax: number, ay: number, bx: number, by: number) => !sightBlocked(ax, ay, bx, by) && marcheLibre(ax, ay, bx, by, world.props, null);
// les candidats : les promeneurs d'abord (rang < n), puis les passants près de moi
const pos: { x: number; y: number }[] = [], cles: number[] = [];
function candidats(x: number, y: number): number {
  pos.length = cles.length = 0;
  for (let i = 0; i < pedVus; i++) { pos.push(pedSt[i]); cles.push(i); }
  for (let c = crowd.n0; c < (crowd.amb?.fin ?? 0); c++) if (hypot(specX(crowd, c) - x, specY(crowd, c) - y) < RIXE_VU_MAX + RIXE_ENTRE && passant(c)) { pos.push({ x: specX(crowd, c), y: specY(crowd, c) }); cles.push(PASSANT + c); }
  return pos.length;
}
// jamais deux passants entre eux, ni deux qui marchent ensemble, ni de part et d'autre d'une chaussée
const opposables = (u: number, v: number) => {
  const i = cles[u], j = cles[v], a = pos[u], b = pos[v];
  if (i >= PASSANT) return false;
  if (surfaceAt((a.x + b.x) / 2, (a.y + b.y) / 2) === 'road') return false;
  return j >= PASSANT ? veutBien(j - PASSANT, i) : peds[i].grp < 0 || peds[i].grp !== peds[j].grp;
};
const vue: Vue = { x: 0, y: 0, h: 0 }, ca: Corps = { x: 0, y: 0, libre: false }, cb: Corps = { x: 0, y: 0, libre: false };

function tenir(i: number, autre: number): void { const m = minds[i]; m.mode = M_HOLD; m.act = A_PUNCH; m.to = autre; m.t = 1; m.n = 0; }
const tenu = (i: number, autre: number) => { const m = minds[i]; return m.mode === M_HOLD && m.act === A_PUNCH && m.to === autre; };
/** Fin, voulue ou non : qui est encore à elle reprend sa promenade ; qui a été pris par autre chose garde sa réaction. */
export function abandonner(): void {
  const x = etat; if (!x || x.a < 0) return;
  for (const [i, autre] of [[x.a, x.b], [x.b, x.a]]) if (tenu(i, autre)) { rest(minds[i]); minds[i].act = A_NONE; minds[i].cd = NPC_CD; }
  finir(x);
}
/** j : promeneur, ou PASSANT + rang dans la foule (il en sort). Faux : plus de place de réserve. */
function commencer(i: number, j: number, graine: number): boolean {
  const b = j >= PASSANT ? promote(j - PASSANT, INVITE) : j; if (b < 0) return false;
  lancer(rixe(), i, b, graine); tenir(i, b); tenir(b, i); return true;
}

// Qui marche avec l'un des deux s'arrête et les regarde : sinon il continue de suivre et pousse l'autre devant lui (vu en jeu).
const spectateurs: PedGo[] = Array.from({ length: PED_AMB }, () => ({ dx: 0, dy: 0, speed: 0 }));
function attendre(a: number, b: number): void {
  const mx = (pedSt[a].x + pedSt[b].x) / 2, my = (pedSt[a].y + pedSt[b].y) / 2;
  for (let j = 0; j < pedVus && j < PED_AMB; j++) {
    const g = peds[j].grp; if (j === a || j === b || g < 0 || (g !== peds[a].grp && g !== peds[b].grp) || minds[j].mode !== M_IDLE || minds[j].fr > 0 || !free(peds[j])) continue;
    spectateurs[j].fh = Math.atan2(my - pedSt[j].y, mx - pedSt[j].x); pedGo[j] = spectateurs[j];
  }
}
/** À la fin de stepNpcs : la consigne de la bagarre passe avant la promenade. */
export function stepBagarre(): void {
  const x = rixe();
  if (x.a < 0) {
    if (x.attente > 0) { x.attente -= DT; return; }
    essai -= DT; if (essai > 0) return; essai = 1;
    const s = mode === 'foot' ? walker : cars[driving].s; vue.x = s.x; vue.y = s.y; vue.h = s.h;
    const paire = choisir(x, pos, candidats(s.x, s.y), vue, u => cles[u] >= PASSANT || seul(cles[u]), voie, voit, opposables); if (!paire) return;
    const [u, v] = paire, i = cles[u], j = cles[v], graine = (x.r ^ Math.floor(nowMs)) >>> 0, a = pos[u], b = pos[v];
    if (commencer(i, j, graine) && net.online) sendRixe(i, j, graine, a.x, a.y, b.x, b.y);
    return;
  }
  const { a, b } = x;
  // interrompue : pris ailleurs (coup reçu, câlin, prise, voiture, file, ami, monde changé, foule réduite)
  if (!disponible(a) || !disponible(b) || !tenu(a, b) || !tenu(b, a) || ((peds[a].down > 0 || peds[b].down > 0) && !x.coups.slice(0, x.n).some(c => c.k === 2))) { abandonner(); return; }
  ca.x = pedSt[a].x; ca.y = pedSt[a].y; ca.libre = free(peds[a]); cb.x = pedSt[b].x; cb.y = pedSt[b].y; cb.libre = free(peds[b]);
  const r = pas(x, ca, cb, DT);
  if (r === FINI) { abandonner(); return; }
  tenir(a, b); tenir(b, a); pedGo[a] = x.ordres[0]; pedGo[b] = x.ordres[1]; attendre(a, b);
  if (r < 0) return;
  const c = x.coups[r], de = c.par ? b : a, sur = c.par ? a : b;
  if (!(c.pied ? canKick : canPunch)(bodyOf(de))) return;
  (c.pied ? kickBy : strike)(de, sur, c.c, c.k); porte(x);
}

// Une bagarre lancée sur un autre téléphone, avec ses deux promeneurs : la même ici, s'ils sont libres de ce côté.
net.onRixe = (_from, i, j, graine, x, y, u, v) => {
  const e = rixe(); if (e.a >= 0) return;
  const libre = (k: number) => disponible(k) && !emu(minds[k].pers) && free(peds[k]);
  if (i === j || i >= PED_AMB || !libre(i) || !(j >= PASSANT ? passant(j - PASSANT) : j < PED_AMB && libre(j)) || !commencer(i, j, graine)) { e.attente = Math.max(e.attente, RIXE_MIN); return; }
  // ils rejoignent la pose annoncée en glissant, comme pour un geste relayé (plaquage.ts onNpc)
  for (const [k, px, py] of [[e.a, x, y], [e.b, u, v]]) {
    const q = peds[k], d = hypot(px - q.st.x, py - q.st.y); q.st.vx = q.st.vy = 0;
    if (d < 6) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: px, y1: py, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = px; q.st.y = py; }
  }
};
