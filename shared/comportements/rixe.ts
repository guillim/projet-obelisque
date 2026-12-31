// T401 : de rares bagarres entre deux passants, sans provocation (propriétaire, 25 déc. : « une bonne idée, mais assez rare dans le jeu »).
// Jamais un joueur (règle du 17 déc.). Ici seulement la règle : quand, qui, le déroulé ; les gestes et leurs effets sont ceux de tous
// (punch.ts, kick.ts), exécutés par client/src/jeu/rixe.ts. Le déroulé vient d'une graine : un autre téléphone qui la reçoit joue la même.
// Déterministe, sans rendu ; tirage à part, rien d'autre de la simulation n'est touché.
import * as det from '../maths';
import { rand } from './esprit';
import { PUNCH_REACH } from '../punch';
import { KICK_REACH } from '../kick';
import type { PedGo } from '../peds';

// s : après le début du jeu, et après la fin d'une bagarre, MIN plus un tirage jusqu'à ETALE ; puis on attend une paire bien placée
export const RIXE_MIN = 120, RIXE_ETALE = 100;
export const RIXE_VU_MIN = 8, RIXE_VU_MAX = 45;   // m : du joueur au milieu de la paire
export const RIXE_CONE = 1.4;                     // rad de part et d'autre de son cap : devant lui
export const RIXE_ENTRE = 7;                      // m au plus entre les deux au départ
export const RIXE_PUBLIC = 12;                    // m au moins du public du concert (un témoin voit à 10 m : temoins.ts VUE)
export const RIXE_T = 25;                         // s au plus, quoi qu'il arrive
export const RIXE_FIGE = 2.5;                    // s à marcher l'un vers l'autre sans se rapprocher : abandon
const GENE = 0.6, BOUT = 0.25, GAGNE = 0.1;      // m : un corps à moins de GENE de leur ligne, à plus de BOUT de chacun, les gêne
const FACE = 1.1, FACE_T = 0.8, ENTRE_COUPS = 1.2, APRES = 1.2, PART_T = 3, PAS = 1.4;   // m, s, s, s, s, m/s
const APPROCHE = 0, FACE_A_FACE = 1, COUPS = 2, DEPART = 3;

export interface Coup { par: 0 | 1; pied: boolean; c: number; k: 1 | 2 }
/** Un à trois coups, chacun son tour ; c : variante (shared/coups.ts) ; k 2 : le dernier met parfois à terre. */
export function scenario(graine: number): Coup[] {
  const g = { r: graine >>> 0 || 1 }, u = rand(g), n = u < 0.3 ? 1 : u < 0.75 ? 2 : 3;
  return Array.from({ length: n }, (_, i) => { const pied = rand(g) < 0.25; return { par: (i & 1) as 0 | 1, pied, c: Math.floor(rand(g) * (pied ? 3 : 5)), k: i === n - 1 && rand(g) < 0.3 ? 2 : 1 }; });
}

export interface Rixe { r: number; attente: number; a: number; b: number; ph: number; t: number; age: number; mieux: number; fige: number; n: number; coups: Coup[]; ordres: [PedGo, PedGo] }
const delai = (g: { r: number }) => RIXE_MIN + RIXE_ETALE * rand(g);
export function makeRixe(graine: number): Rixe {
  const g = { r: graine >>> 0 || 1 }; rand(g);
  const attente = delai(g);
  return { r: g.r, attente, a: -1, b: -1, ph: APPROCHE, t: 0, age: 0, mieux: Infinity, fige: 0, n: 0, coups: [], ordres: [{ dx: 0, dy: 0, speed: 0 }, { dx: 0, dy: 0, speed: 0 }] };
}
export function lancer(x: Rixe, a: number, b: number, graine: number): void { x.a = a; x.b = b; x.ph = APPROCHE; x.t = x.age = x.fige = x.n = 0; x.mieux = Infinity; x.coups = scenario(graine); x.ordres[0].lien = b; }
export function finir(x: Rixe): void { x.a = x.b = -1; x.attente = delai(x); }

/** Un corps en (px, py) est-il entre les deux ? Ceux qui se bagarrent sont aux bouts, hors du compte. */
export function gene(ax: number, ay: number, bx: number, by: number, px: number, py: number): boolean {
  const dx = bx - ax, dy = by - ay, d = det.hypot(dx, dy) || 1, le = ((px - ax) * dx + (py - ay) * dy) / d;
  return le > BOUT && le < d - BOUT && Math.abs((px - ax) * dy - (py - ay) * dx) / d < GENE;
}
/** Où l'on regarde (moi). */
export interface Vue { x: number; y: number; h: number }
/** Une paire au hasard, proche, devant le joueur à bonne distance. seul(i) : libre pour cela ;
 *  voie : on peut marcher de l'un à l'autre ; voit : rien entre mes yeux et eux. */
export function choisir(x: Rixe, pos: readonly { x: number; y: number }[], n: number, vue: Vue, seul: (i: number) => boolean, voie: (ax: number, ay: number, bx: number, by: number) => boolean,
  voit: (ax: number, ay: number, bx: number, by: number) => boolean, ensemble: (i: number, j: number) => boolean = () => true): [number, number] | null {
  const libres: number[] = [], paires: [number, number][] = [];
  for (let i = 0; i < n; i++) if (det.hypot(pos[i].x - vue.x, pos[i].y - vue.y) < RIXE_VU_MAX + RIXE_ENTRE && seul(i)) libres.push(i);
  for (let u = 0; u < libres.length; u++) for (let v = u + 1; v < libres.length; v++) {
    const i = libres[u], j = libres[v], a = pos[i], b = pos[j];
    if (det.hypot(a.x - b.x, a.y - b.y) > RIXE_ENTRE || !ensemble(i, j)) continue;
    const mx = (a.x + b.x) / 2 - vue.x, my = (a.y + b.y) / 2 - vue.y, d = det.hypot(mx, my);
    if (d < RIXE_VU_MIN || d > RIXE_VU_MAX || (mx * det.cos(vue.h) + my * det.sin(vue.h)) / d < det.cos(RIXE_CONE)) continue;
    if (voit(vue.x, vue.y, vue.x + mx, vue.y + my) && voie(a.x, a.y, b.x, b.y)) paires.push([i, j]);
  }
  return paires.length ? paires[Math.floor(rand(x) * paires.length)] : null;
}

export interface Corps { x: number; y: number; libre: boolean }
export const RIEN = -1, FINI = -2;
function aller(o: PedGo, de: Corps, vers: Corps, sens: number, v: number): void {
  const dx = vers.x - de.x, dy = vers.y - de.y, d = det.hypot(dx, dy) || 1;
  o.dx = sens * dx / d; o.dy = sens * dy / d; o.speed = de.libre ? v : 0; o.sep = true; o.keep = false;   // les deux peuvent venir de deux zones de promenade ; ils y rentrent ensuite à pied
  o.fh = o.speed > 0 ? undefined : det.atan2(dy, dx);
}
/** On marche pour se rejoindre : quelque chose retient-il depuis trop longtemps ? */
function fige(x: Rixe, d: number, dt: number): boolean {
  if (d < x.mieux - GAGNE) { x.mieux = d; x.fige = 0; } else x.fige += dt;
  return x.fige > RIXE_FIGE;
}
/** Un pas de la bagarre en cours : remplit les consignes de a et de b. Rend le rang du coup à lancer maintenant (puis porte()), FINI ou RIEN. */
export function pas(x: Rixe, a: Corps, b: Corps, dt: number): number {
  x.t += dt; x.age += dt;
  if (x.age > RIXE_T) return FINI;
  const d = det.hypot(b.x - a.x, b.y - a.y), [oa, ob] = x.ordres;
  if (x.ph === DEPART) { aller(oa, a, b, -1, PAS); aller(ob, b, a, -1, PAS); return x.t >= PART_T ? FINI : RIEN; }
  aller(oa, a, b, 1, 0); aller(ob, b, a, 1, 0);                  // face à face, à l'arrêt
  if (x.ph === APPROCHE) {
    if (d <= FACE) { x.ph = FACE_A_FACE; x.t = x.fige = 0; x.mieux = Infinity; } else { aller(oa, a, b, 1, PAS); aller(ob, b, a, 1, PAS); if (fige(x, d, dt)) return FINI; }
  } else if (x.ph === FACE_A_FACE) { if (x.t >= FACE_T) { x.ph = COUPS; x.t = ENTRE_COUPS; } }
  else if (x.n >= x.coups.length) { if (x.t >= APRES && a.libre && b.libre) { x.ph = DEPART; x.t = 0; } }
  else if (x.t >= ENTRE_COUPS && a.libre && b.libre) {
    const c = x.coups[x.n];
    if (d <= (c.pied ? KICK_REACH : PUNCH_REACH) * 0.85) return x.n;
    if (c.par) aller(ob, b, a, 1, PAS); else aller(oa, a, b, 1, PAS);
    if (fige(x, d, dt)) return FINI;
  }
  return RIEN;
}
/** Le coup demandé est parti. */
export function porte(x: Rixe): void { x.n++; x.t = x.fige = 0; x.mieux = Infinity; }
