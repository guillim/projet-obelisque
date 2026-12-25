// But « aller au concert » (T311, T351) : un promeneur seul, ou un petit groupe entier, gagne des places libres au bord du public, y regarde
// et danse comme les autres, côte à côte, puis repart ensemble d'où il est venu et reprend ses buts. Sans la foule (g.public absent), jamais
// tenté et rien n'est tiré ; ses tirages sont à part (g.rc) : ceux des autres buts ne bougent pas. Le meneur porte le but, ses suiveurs
// reçoivent leurs consignes d'ici. Qui est interrompu au bord du public rentre ensuite en le contournant (rentre).
// Ils restent des promeneurs ordinaires (mêmes gestes, mêmes effets) ; le client lit auPublic() pour les faire danser.
import * as det from '../maths';
import { type Crowd, SPEC_N, specX, specY, SINGER, STAGE, STAGE_FRONT } from '../concert';
import type { Ped } from '../peds';
import { sightBlocked } from '../walker';
import { staticGap, STATICS, surfaceAt, type Prop } from '../world';
import { type But, type Debut, type Goals, leader, P_WAIT, P_WALK, type Pas, steady, V_STROLL } from './etat';
import { barreLaNuit, suitMeneur } from './groupe';
import { drop } from './trottoir';
import { marcheLibre } from './voie';

export const K_CONCERT = 5;
export const AU_CONCERT_MAX = 6;          // personnes en même temps, route comprise et suiveurs comptés : la place ne se vide pas
const CONCERT_PRES = 70;                  // m de la scène : en deçà, ils y vont volontiers ; au-delà, c'est rare (LOIN_P) et peu à la fois
const LOIN_MAX = 3;                       // dont venus de loin (un groupe de trois tient)
const LOIN_P = 0.12, GROUPE_P = 0.35;     // chance par essai : venir de loin ; y emmener son groupe
const RAYON = 8.75, ANGLE = 1.2;          // arc des places : juste derrière le dernier rang (8,1 m), et un peu sur les côtés
const COTE = 0.85;                        // m entre deux membres d'un groupe, côte à côte sur l'arc
const LIBRE = 0.75, FRANC = 0.6;          // m : autour d'une place libre ; entre le trajet et la place d'un spectateur
const PIETINE = 3, ATTEND = 25, ARRIVENT = 12;         // s : le meneur attend un suiveur à la traîne en chemin ; puis dans le public, avant de compter son temps
const LIE = 4;                            // m : un suiveur plus loin que cela de son meneur est à la traîne
// Points par où l'on contourne le public : un arc plus large que celui des places, et les deux côtés de la scène
const AUTOUR: [number, number][] = [[STAGE.x - 9.9, STAGE_FRONT + 0.8], ...[-1.45, -1.16, -0.87, -0.58, -0.29, 0, 0.29, 0.58, 0.87, 1.16, 1.45].map(a => [STAGE.x + det.sin(a) * 9.9, STAGE_FRONT + det.cos(a) * 9.9] as [number, number]), [STAGE.x + 9.9, STAGE_FRONT + 0.8]];

const rc = (g: Goals) => (g.rc = (g.rc * 1664525 + 1013904223) >>> 0) / 4294967296;
/** Le promeneur i est-il arrivé dans le public (il regarde et danse) ? */
export const auPublic = (g: Goals, i: number) => g.au[i] === 1 || g.kind[i] === K_CONCERT && g.ph[i] === P_WAIT && g.t[i] > 0;
/** Les suiveurs du meneur i (rangs au-delà du sien). */
const suite = (peds: Ped[], i: number) => peds[i].grp === i ? peds.map((_, j) => j).filter(j => peds[j].lead === i) : [];
/** Qui mène k vers le public (lui-même ou son meneur), -1 sinon. */
const mene = (g: Goals, peds: Ped[], k: number) => { const l = peds[k].lead >= 0 ? peds[k].lead : k; return l < g.n && g.kind[l] === K_CONCERT && g.t[l] > 0 ? l : -1; };

/** En route pour le public, dedans, ou sur le retour (lui ou son meneur) : la file du camion ne l'appelle pas. */
export const versLeConcert = (g: Goals, peds: Ped[], i: number) => { const l = peds[i].lead >= 0 ? peds[i].lead : i; return l < g.n && g.kind[l] === K_CONCERT; };
/** Personne à la place (x, y) ni en route vers elle ? (i : qui demande, avec son groupe) */
function libre(g: Goals, peds: Ped[], i: number, x: number, y: number): boolean {
  const c = g.public!;
  for (const a of g.autres ?? []) if (det.hypot(a.x - x, a.y - y) < LIBRE) return false;
  for (let j = 0; j < c.n; j++) if (!c.out[j] && Math.abs(specX(c, j) - x) < LIBRE && Math.abs(specY(c, j) - y) < LIBRE && det.hypot(specX(c, j) - x, specY(c, j) - y) < LIBRE) return false;
  for (let j = 0; j < peds.length; j++) {
    if (j === i || peds[j].lead === i) continue;
    if (det.hypot(peds[j].st.x - x, peds[j].st.y - y) < LIBRE || j < g.n && mene(g, peds, j) >= 0 && det.hypot(g.x[j] - x, g.y[j] - y) < LIBRE) return false;
  }
  return true;
}
/** Le trajet droit passe-t-il à côté des places des spectateurs (et non à travers le public) ? */
function contourne(c: Crowd, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, n = Math.min(SPEC_N, c.n);
  for (let j = 0; j < n; j++) {
    const u = Math.max(0, Math.min(1, ((c.hx[j] - x0) * dx + (c.hy[j] - y0) * dy) / l2));
    // poussé tout contre un spectateur, il peut encore s'en éloigner : il suffit que le trajet ne l'en rapproche pas
    if (det.hypot(x0 + dx * u - c.hx[j], y0 + dy * u - c.hy[j]) < Math.min(FRANC, det.hypot(x0 - c.hx[j], y0 - c.hy[j]) - 0.02)) return false;
  }
  return true;
}
/** À pied et tout droit de (x0, y0) à la place (x, y) : ni décor, ni public, ni chaussée (un point tous les mètres). */
function route(g: Goals, x0: number, y0: number, x: number, y: number, props?: Prop[]): boolean {
  if (!contourne(g.public!, x0, y0, x, y) || sightBlocked(x0, y0, x, y) || barreLaNuit(x0, y0, x, y)) return false;
  const n = Math.ceil(det.hypot(x - x0, y - y0));
  for (let k = 1; k < n; k++) if (surfaceAt(x0 + (x - x0) * k / n, y0 + (y - y0) * k / n) === 'road') return false;
  return marcheLibre(x0, y0, x, y, props, null);
}
/** Choisit des places libres côte à côte, une par membre, qu'on gagne à pied, chacune écrite dans g.x, g.y. Le meneur est au milieu d'un
 *  trio ; chacun prend le côté qu'il tient en marchant (slot). */
function place(g: Goals, peds: Ped[], i: number, mates: number[], props?: Prop[]): boolean {
  const s = peds[i].st;
  for (let n = 0; n < 8; n++) {
    const a = (rc(g) * 2 - 1) * ANGLE, r = RAYON + rc(g) * 0.5, x = STAGE.x + det.sin(a) * r, y = STAGE_FRONT + det.cos(a) * r;
    if (!libre(g, peds, i, x, y) || STATICS.some(q => staticGap(q, x, y) < 0.45)) continue;
    // sa gauche, en arrivant : de quel côté de l'arc elle tombe
    const sens = -(y - s.y) * det.cos(a) - (x - s.x) * det.sin(a) >= 0 ? 1 : -1;
    const pts = mates.map(j => { const b = a + sens * Math.sign(peds[j].slot) * COTE / r; return [STAGE.x + det.sin(b) * r, STAGE_FRONT + det.cos(b) * r]; });
    if (pts.some(([px, py], k) => !libre(g, peds, i, px, py) || STATICS.some(q => staticGap(q, px, py) < 0.45) || !route(g, peds[mates[k]].st.x, peds[mates[k]].st.y, px, py, props))) continue;
    if (!route(g, s.x, s.y, x, y, props)) continue;
    g.x[i] = x; g.y[i] = y; mates.forEach((j, k) => { g.x[j] = pts[k][0]; g.y[j] = pts[k][1]; });
    return true;
  }
  return false;
}
/** Vers chez lui (ex, ey) sans traverser le public : tout droit si la voie est libre, sinon par le point qui en fait le tour au plus court. */
function versChezLui(g: Goals, i: number, x: number, y: number): boolean {
  const c = g.public!, hx = g.ex[i], hy = g.ey[i];
  if (contourne(c, x, y, hx, hy)) { g.x[i] = hx; g.y[i] = hy; return true; }
  let best = 1e9;
  for (const [px, py] of AUTOUR) {
    const d = det.hypot(px - x, py - y); if (d < 1 || !contourne(c, x, y, px, py) || STATICS.some(q => staticGap(q, px, py) < 0.45)) continue;
    const cout = d + det.hypot(hx - px, hy - py) + (contourne(c, px, py, hx, hy) ? 0 : 20);
    if (cout < best) { best = cout; g.x[i] = px; g.y[i] = py; }
  }
  // pris au milieu du public : tout droit, la foule s'ouvre
  if (best === 1e9) { g.x[i] = hx; g.y[i] = hy; }
  return false;
}
/** Repart vers l'endroit d'où il est venu (t = 0 : sur le retour). */
function repart(g: Goals, peds: Ped[], i: number): void { g.t[i] = 0; g.ph[i] = P_WALK; g.stuck[i] = 0; g.clear[i] = 0; g.hold[i] = 0; versChezLui(g, i, peds[i].st.x, peds[i].st.y); }

/** Interrompu en allant au public ou depuis lui : libre de nouveau, il rentre en le contournant s'il est entre lui et chez lui. true : but repris. */
export function rentre(g: Goals, peds: Ped[], i: number): boolean {
  const p = peds[i], s = p.st;
  g.ret[i] = 0;
  if (!g.public || det.hypot(s.x - g.ex[i], s.y - g.ey[i]) < 3) return false;
  if (contourne(g.public, s.x, s.y, g.ex[i], g.ey[i])) { p.tx = g.ex[i]; p.ty = g.ey[i]; p.wait = 0.4; return false; }
  g.kind[i] = K_CONCERT; g.fx[i] = SINGER.x; g.fy[i] = SINGER.y; g.lim[i] = 60; repart(g, peds, i);
  return true;
}

function debut(c: Debut): boolean {
  const { g, peds, i } = c, s = peds[i].st;
  if (!g.public || g.calme) return false;
  const d = det.hypot(s.x - STAGE.x, s.y - STAGE_FRONT), loin = d > CONCERT_PRES, mates = suite(peds, i);
  if (mates.length && rc(g) >= GROUPE_P) return false;
  if (loin && rc(g) >= LOIN_P) return false;
  // tout le groupe doit pouvoir venir : debout, sans autre consigne, ni ami de quelqu'un, et à ses côtés
  if (mates.some(j => j >= c.shown || j >= g.n || !!c.go[j] || c.busy?.(j) || !steady(peds[j], j) || det.hypot(peds[j].st.x - s.x, peds[j].st.y - s.y) > LIE)) return false;
  let n = mates.length + 1, nl = loin ? n : 0;
  for (let k = 0; k < g.n; k++) { const l = mene(g, peds, k); if (l < 0) continue; n++; if (g.loin[l]) nl++; }
  if (n > AU_CONCERT_MAX || nl > LOIN_MAX || !place(g, peds, i, mates, c.props)) return false;
  g.kind[i] = K_CONCERT; g.ph[i] = P_WALK; g.ex[i] = s.x; g.ey[i] = s.y; g.fx[i] = SINGER.x; g.fy[i] = SINGER.y; g.t[i] = 25 + rc(g) * 35; g.stuck[i] = 0; g.clear[i] = 0; g.hold[i] = 0;
  g.loin[i] = loin ? 1 : 0; g.lim[i] = 40 + det.hypot(g.x[i] - s.x, g.y[i] - s.y) / V_STROLL * 1.5;
  for (const j of mates) g.stuck[j] = 0;
  return true;
}
/** Les suiveurs : à côté du meneur en chemin ; près du but, chacun à sa place, tourné vers la scène. Rend ce que fait le groupe : 0 ils y
 *  sont tous, 1 en route, 2 l'un traîne (tombé, pris par un geste, resté loin), 3 à l'aller ou dans le public, l'un n'est plus des leurs
 *  (ami de quelqu'un, file). Sur le retour, celui-là est laissé à ce qu'il fait : le meneur rentre quand même (T353). */
function mates(c: Pas, placer: boolean): number {
  const { g, peds, i, shown, go, busy } = c, L = peds[i].st;
  let etat = 0, parti = false;
  for (const j of suite(peds, i)) {
    const q = peds[j]; if (j >= shown) continue;
    if (busy?.(j)) { parti = true; continue; }
    if (go[j] || !steady(q, j)) { etat = 2; continue; }
    const s = q.st, o = g.gos[j], dx = g.x[j] - s.x, dy = g.y[j] - s.y, d = det.hypot(dx, dy);
    if (placer && (d < 3 || contourne(g.public!, s.x, s.y, g.x[j], g.y[j]))) {
      // arrivé, ou tenu tout près par un corps depuis PIETINE s : il s'arrête là, sans marcher sur place
      const la = d < 0.35 || d < 1.5 && g.stuck[j] > PIETINE;
      o.dx = d > 0.01 ? dx / d : 0; o.dy = d > 0.01 ? dy / d : 0; o.speed = la ? 0 : Math.min(1.3, 0.3 + d * 1.5);
      o.fh = la ? det.atan2(SINGER.y - s.y, SINGER.x - s.x) : undefined;
      if (!la) g.stuck[j] = det.hypot(s.vx, s.vy) < 0.25 ? g.stuck[j] + c.dt : Math.max(0, g.stuck[j] - c.dt);
      if (la) g.au[j] = 1; else etat = Math.max(etat, 1);
    } else {
      const f = suitMeneur(peds, q, q.speed); o.dx = f.dx; o.dy = f.dy; o.speed = f.speed; o.fh = Number.isNaN(f.fh) ? undefined : f.fh;
      etat = Math.max(etat, det.hypot(s.x - L.x, s.y - L.y) > LIE ? 2 : placer ? 1 : 0);
    }
    o.keep = false; o.sep = true; go[j] = o;
  }
  return parti && g.t[i] > 0 ? 3 : etat;
}
/** En chemin (aller ou retour) : la place prise entre-temps, ils en choisissent d'autres, sinon ils repartent ; le meneur attend qui traîne ;
 *  un trajet sans fin, ou un ami qu'on lui prend, est abandonné. */
function marche(c: Pas): boolean {
  const { g, peds, i, p, d, dt, props } = c;
  if ((g.clear[i] += dt) > g.lim[i]) { g.ret[i] = 1; drop(g, i, p, 30); return false; }
  if (g.calme && g.t[i] > 0) repart(g, peds, i);
  if (g.t[i] > 0 && d < 3 && !libre(g, peds, i, g.x[i], g.y[i]) && !place(g, peds, i, suite(peds, i), props)) repart(g, peds, i);
  // sur le retour, le point visé est revu à mesure qu'il avance autour du public
  if (g.t[i] <= 0 && d < 1.5) versChezLui(g, i, p.st.x, p.st.y);
  const etat = mates(c, g.t[i] > 0 && d < 4);
  if (etat === 3) { g.ret[i] = 1; drop(g, i, p, 30); return false; }
  if (etat !== 2) g.hold[i] = 0;
  else if ((g.hold[i] += dt) < ATTEND) c.halte = true;
  else if (g.t[i] > 0) repart(g, peds, i);
  return true;
}
/** À leurs places, le temps passe (une fois tous là) ; puis le retour, ensemble, et au bout un autre but. */
function attente(c: Pas): boolean {
  const { g, peds, i, p, dt } = c;
  if (g.t[i] <= 0) {
    if (det.hypot(p.st.x - g.ex[i], p.st.y - g.ey[i]) > 1) { g.ph[i] = P_WALK; return true; }
    drop(g, i, p, 40 + rc(g) * 60); return false;
  }
  const etat = mates(c, true);
  if (etat === 3) { g.ret[i] = 1; drop(g, i, p, 30); return false; }
  if (etat !== 0 && (g.hold[i] += dt) < ARRIVENT && !g.calme) return true;
  if ((g.t[i] -= dt) <= 0 || g.calme) repart(g, peds, i);
  return true;
}
/** Le but de i est lâché de force (coup, chute, câlin, file) : il devra rentrer en contournant le public. */
export function interrompu(g: Goals, peds: Ped[], i: number): void { if (leader(peds[i], i) || peds[i].grp < 0) g.ret[i] = 1; }

export const CONCERT: But = { kind: K_CONCERT, quand: u => u > 0.35, groupe: { p: 1, actif: g => !!g.public }, debut, marche, attente, garde: () => false };
