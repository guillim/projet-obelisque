// Vie des zones (T270, docs/domaines/zones.md) : passants d'une zone et voitures garées, tirés de ce que son paquet porte déjà
// (aire, trottoirs ou allées, solides, lignes `vie`). Les passants sont des places de réserve à la fin de la foule d'ambiance : mêmes
// règles qu'elle (poussés, visés, renversés, sortis le temps d'un geste), marche de shared/ambiance.ts. Déterministe, sans rendu.
import * as det from '../maths';
import { A_IDLE, A_TALK, A_WALK, stepAmbient, type AmbCrowd, type Grille } from '../ambiance';
import { halfX, halfY, LANES, PARKED_OFF, PARKED_R, type SolidShape } from '../world';
import { ZONES, type ZoneSim } from '../zones';
import { DR_LONG, DR_R } from '../deux-roues';
import { noterRepos } from '../foule-humeur';
import { GENS, LOIN, VITRINES } from './enfants';
import { installerAssis, oublierFlane, retirerAssis, retours, ASSIS_JARDIN, type Assis } from './assis';

/** Passants d'une zone, sur toute son aire (T281) ; seuls les plus proches sont animés et dessinés (jeu/vie-zones.ts). */
export const ZGENS_N = 150;
const GRP_ZONE = 500;                    // numéros des groupes d'une zone : au-delà de ceux de la place
/** Places de dessin des voitures garées dans la flotte, par modèle (0 SUV, 1 citadine) : une zone en a plus, les plus proches les prennent. */
export const ZGAREES_PAR = 22;
/** Longueur (m) d'une tranche de la zone, depuis sa porte : chacune reçoit sa part des passants qui ne sont pas à un étal ou une terrasse. */
const TRANCHE = 100;
const MAILLE = 0.5;

export interface Porte { x: number; y: number; nx: number; ny: number; /** T996 : solides des lieux voisins, que les passants contournent */ solidesVoisins?: readonly { x: number; y: number; hw: number; hh: number; z: number; ca?: number; sa?: number }[] }
export interface Garee { x: number; y: number; h: number; model: number; color: number; /** T702 : déjà vue de loin (`gareesVues`) */ vue?: boolean; /** T300 : de quoi la retrouver d'un chargement à l'autre, et ses ronds */ cle: string; ronds: SolidShape[] }
/** `pelouses` (T261) : polygones où les promeneurs ne marchent pas (pelouses et massifs d'un jardin) ; le joueur, lui, y passe. */
type Vie = { gens: number[][]; garees: number[][]; pelouses?: number[][][] };

function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const COULEURS = [0x1c1e22, 0xb9bdc2, 0xe8e8e6, 0x23345c, 0x6d2226, 0x55595f, 0x2f4a3c];

function dansPoly(p: [number, number][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c; }
  return c;
}
/** Jeu (m) entre un point et un solide (négatif : dedans). */
function jeu(s: SolidShape, x: number, y: number): number {
  if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) - s.r;
  const dx = x - s.x, dy = y - s.y, u = s.ca === undefined ? dx : dx * s.ca + dy * s.sa!, v = s.ca === undefined ? dy : dy * s.ca - dx * s.sa!;
  const du = Math.abs(u) - s.hw, dv = Math.abs(v) - s.hh;
  return du > 0 && dv > 0 ? det.hypot(du, dv) : Math.max(du, dv);
}
const dansAires = (sim: ZoneSim, x: number, y: number, m: number) => sim.aire.some(b => jeu(b as SolidShape, x, y) <= -m);
/** Emprise (x0, x1, y0, y1) des boîtes de l'aire d'une zone. */
function emprise(sim: ZoneSim): [number, number, number, number] {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const b of sim.aire) { const e = det.hypot(b.hw, b.hh), ex = b.ca === undefined ? b.hw : e, ey = b.ca === undefined ? b.hh : e; x0 = Math.min(x0, b.x - ex); x1 = Math.max(x1, b.x + ex); y0 = Math.min(y0, b.y - ey); y1 = Math.max(y1, b.y + ey); }
  return [x0, x1, y0, y1];
}
/** Points des files dans l'emprise d'une zone (x, y à la suite) : les seuls à regarder autour d'elle. */
function filesPres(sim: ZoneSim): number[] {
  const out: number[] = [], [x0, x1, y0, y1] = emprise(sim);
  for (const l of LANES) for (let i = 0; i < l.n; i++) if (l.x[i] > x0 - 5 && l.x[i] < x1 + 5 && l.y[i] > y0 - 5 && l.y[i] < y1 + 5) out.push(l.x[i], l.y[i]);
  return out;
}
function voie(files: number[], x: number, y: number, m: number): boolean {
  for (let i = 0; i < files.length; i += 2) { const dx = files[i] - x, dy = files[i + 1] - y; if (dx * dx + dy * dy < m * m) return true; }
  return false;
}

/** Triangle de la peinture d'un passage piéton : ax, ay, bx, by, cx, cy (repère de la simulation). */
export type Passage = readonly number[];
/** Les passages piétons peints d'un paquet : les grands triangles (plus de 3 m²) de ses maillages `z-peinture` ; les tirets des files
 *  n'en ont pas. Des nombres seulement : rien du rendu. */
export function passagesPeints(mailles: readonly { mat: string; att: Record<string, { a: ArrayLike<number> }>; idx: ArrayLike<number> }[]): Passage[] {
  const out: Passage[] = [];
  for (const m of mailles) {
    if (!m.mat.startsWith('z-peinture')) continue;
    const a = m.att.position.a;
    for (let i = 0; i < m.idx.length; i += 3) {
      const t = [0, 1, 2].flatMap(k => [a[m.idx[i + k] * 3], -a[m.idx[i + k] * 3 + 2]]);
      if (Math.abs((t[2] - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (t[3] - t[1])) > 6) out.push(t);
    }
  }
  return out;
}
/** Un rond de rayon `r` touche-t-il le triangle ? */
function surTriangle(t: Passage, x: number, y: number, r: number): boolean {
  let gauche = 0, droite = 0, pres = false;
  for (let i = 0; i < 6; i += 2) {
    const ax = t[i], ay = t[i + 1], ex = t[(i + 2) % 6] - ax, ey = t[(i + 3) % 6] - ay, c = ex * (y - ay) - ey * (x - ax);
    if (c > 0) gauche++; else if (c < 0) droite++;
    const k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
    pres ||= det.hypot(x - ax - ex * k, y - ay - ey * k) < r;
  }
  return pres || !gauche || !droite;
}

/** Voitures garées d'une zone : les lignes `vie.garees` du paquet s'il en porte, sinon le long des bords de trottoir parallèles à la
 *  rue, côté chaussée, hors des files. Leurs ronds solides (les mêmes que `PARKED`) sont AJOUTÉS à `sim.solides`, avant `ouvrirZone`.
 *  Décor seulement : hors des rangs de `boom`, `batte` et `coup` (rien ne les enfonce ni ne les fait sauter). Aucune dans un jardin. */
export function garer(sim: ZoneSim, vie: Vie, porte: Porte, passages: readonly Passage[] = []): Garee[] {
  if (sim.pietons) return [];
  const r = rnd(4242), out: Garee[] = [], files = filesPres(sim);
  const ronds = (g: { x: number; y: number; h: number }) => [-PARKED_OFF, 0, PARKED_OFF].map(o => ({ x: g.x + det.cos(g.h) * o, y: g.y + det.sin(g.h) * o }));
  const poser = (x: number, y: number, h: number, model: number, color: number): void => {
    const r2 = ronds({ x, y, h }).map((c): SolidShape => ({ kind: 'circle', x: c.x, y: c.y, r: PARKED_R, tag: 'garee', z: 1.5 }));
    out.push({ x, y, h, model, color, cle: `${sim.nom}:${out.length}`, ronds: r2 });
    sim.solides.push(...r2);
  };
  // `dalle` : le long d'une grille, on se gare sur le dallage
  const libre = (x: number, y: number, h: number, dalle = false) => ronds({ x, y, h }).every(c => dansAires(sim, c.x, c.y, PARKED_R) && !voie(files, c.x, c.y, 2.1)
    && (dalle || !sim.trottoirs.some(p => dansPoly(p, c.x, c.y))) && sim.solides.every(s => jeu(s, c.x, c.y) > PARKED_R + 0.3));
  const places: { loin: number; x: number; y: number; h: number; model: number; color: number; dalle?: boolean }[] = [];
  if (vie.garees.length) { for (const [x, y, h, m, c] of vie.garees) poser(x, y, h, m & 1, c ?? COULEURS[0]); return out; }
  for (const p of sim.trottoirs) for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], L = det.hypot(bx - ax, by - ay);
    if (L < 20) continue;
    let ux = (bx - ax) / L, uy = (by - ay) / L;
    if (Math.abs(ux * porte.nx + uy * porte.ny) < 0.98) continue;
    // normale sortante du trottoir
    let px = -uy, py = ux; if (dansPoly(p, (ax + bx) / 2 + px * 0.3, (ay + by) / 2 + py * 0.3)) { px = -px; py = -py; }
    // côté chaussée seulement : la voiture est plus près de l'axe de la rue que le bord du trottoir
    const lat = (x: number, y: number) => Math.abs((x - porte.x) * porte.ny - (y - porte.y) * porte.nx);
    if (lat((ax + bx) / 2 + px, (ay + by) / 2 + py) >= lat((ax + bx) / 2, (ay + by) / 2)) continue;
    // on roule à droite : chaque côté est garé dans son sens
    const s = (ax - porte.x) * porte.ny - (ay - porte.y) * porte.nx > 0 ? 1 : -1;
    if ((ux * porte.nx + uy * porte.ny) * s < 0) { ux = -ux; uy = -uy; }
    // T680 : depuis le bout du bord au plus petit x, vers son autre bout ; y descend sur un bord « en travers » (rues en diagonale),
    // où partir du plus petit y rangeait les voitures sur l'autre diagonale, en pleine chaussée. Les autres bords : au bit près comme avant.
    const h = det.atan2(uy, ux), tombe = (bx - ax) * (by - ay) < 0 ? -1 : 1;
    const x0 = Math.min(ax, bx), y0 = tombe < 0 ? Math.max(ay, by) : Math.min(ay, by), sx = Math.abs(bx - ax) / L, sy = tombe * Math.abs(by - ay) / L;
    for (let d = 4 + r() * 6; d < L - 3; d += 6.2 + (r() < 0.35 ? 6 + r() * 12 : r())) {
      const x = x0 + sx * d + px * 1.05, y = y0 + sy * d + py * 1.05;
      const loin = (x - porte.x) * porte.nx + (y - porte.y) * porte.ny, model = r() < 0.5 ? 0 : 1, color = COULEURS[Math.floor(r() * COULEURS.length)];
      // T680 : pas sur un passage piéton (bords « en travers » seulement : ailleurs, les voitures ne bougent pas)
      if (loin > 30 && libre(x, y, h) && (tombe > 0 || !ronds({ x, y, h }).some(c => passages.some(t => surTriangle(t, c.x, c.y, PARKED_R))))) places.push({ loin, x, y, h, model, color });
    }
  }
  // T281 : le long d'une grille (un solide long et fin parallèle à la rue), côté extérieur, comme sur les photos de la Madeleine
  for (const g of sim.solides) {
    if (g.kind !== 'box' || g.tag !== 'zone-grille' || g.hw > 0.5 || g.hh < 20 || Math.abs(porte.ny) < 0.98) continue;
    const s = Math.sign(g.x - porte.x), h = det.atan2(s * porte.ny, 0), x = g.x + s * (g.hw + 3.6);
    for (let y = g.y - g.hh + 4 + r() * 6; y < g.y + g.hh - 3; y += 6.2 + (r() < 0.35 ? 6 + r() * 12 : r())) {
      const model = r() < 0.5 ? 0 : 1, color = COULEURS[Math.floor(r() * COULEURS.length)];
      if (libre(x, y, h, true)) places.push({ loin: (y - porte.y) * porte.ny, x, y, h, model, color, dalle: true });
    }
  }
  // les plus proches de la porte d'abord, des deux côtés de la rue ; la place est revérifiée contre les voitures déjà posées
  for (const v of places.sort((a, b) => a.loin - b.loin)) if (libre(v.x, v.y, v.h, v.dalle)) poser(v.x, v.y, v.h, v.model, v.color);
  return out;
}

export interface Passant { x: number; y: number; /** marcheur : départ (x, y) du segment et abscisse de départ */ s: number; h: number; loop: number; kind: number; ux: number; uy: number; len: number; v: number; face: number; /** bavards d'un même groupe : un même numéro (mémoire, T345) */ grp?: number }
export interface Peuple { liste: Passant[]; grille: Grille; boite: [number, number, number, number]; /** gens assis de la zone (assis.ts) */ assis?: readonly Assis[] }

/** T1034 : la boîte de chaque vélo et scooter garé des lieux, le long de son cap. Ceux de tous les lieux : un voisin les dresse aussi sur
 *  le trottoir. Un engin pris laisse sa place évitée : les passants ne dépendent que du catalogue, les mêmes sur chaque téléphone. */
const deuxRoues = (): SolidShape[] => ZONES.flatMap(z => [...z.velos ?? [], ...z.scooters ?? []])
  .map(([x, y, h]): SolidShape => ({ kind: 'box', x, y, hw: DR_LONG + DR_R, hh: DR_R, ca: det.cos(h), sa: det.sin(h), tag: 'monture', z: 1.1 }));

/** Passants d'une zone : marcheurs sur des segments libres des trottoirs (allées d'un jardin : toute l'aire s'il n'en porte pas),
 *  groupes qui discutent, gens devant une vitrine. `sim.solides` doit déjà porter les voitures garées. */
export function peupler(sim: ZoneSim, vie: Vie, porte: Porte, n = ZGENS_N, seed = 2701): Peuple {
  const g = peuplerPas(sim, vie, porte, n, seed); for (;;) { const r = g.next(); if (r.done) return r.value; }
}
/** Le même calcul en tranches : le chantier d'une zone le déroule entre deux images (100 à 200 ms d'un coup sinon). */
export function* peuplerPas(sim: ZoneSim, vie: Vie, porte: Porte, n = ZGENS_N, seed = 2701): Generator<void, Peuple, void> {
  const [x0, x1, y0, y1] = emprise(sim);
  const kw = Math.ceil((x1 - x0) / MAILLE), kh = Math.ceil((y1 - y0) / MAILLE), ko = new Uint8Array(kw * kh).fill(1);
  const cases = (ax: number, ay: number, bx: number, by: number, f: (k: number, x: number, y: number) => void) => {
    for (let j = Math.max(0, Math.floor((ay - y0) / MAILLE)); j < Math.min(kh, Math.ceil((by - y0) / MAILLE)); j++)
      for (let i = Math.max(0, Math.floor((ax - x0) / MAILLE)); i < Math.min(kw, Math.ceil((bx - x0) / MAILLE)); i++) f(j * kw + i, x0 + (i + 0.5) * MAILLE, y0 + (j + 0.5) * MAILLE);
  };
  // une grande forme se remplit par bandes de 16 rangées, une tranche chacune. T550 : rangée par rangée, seulement entre les abscisses où
  // elle est (`rangee` les écrit dans `R`) : une longue boîte tournée faisait lire tout son carré, 1,4 s place Saint-Augustin
  const R = [0, 0];
  function* bandes(ay: number, by: number, rangee: (y: number) => void, f: (k: number, x: number, y: number) => void): Generator<void, void, void> {
    const j1 = Math.min(kh, Math.ceil((by - y0) / MAILLE)); let n = 0;
    for (let j = Math.max(0, Math.floor((ay - y0) / MAILLE)); j < j1; j++) {
      const y = y0 + (j + 0.5) * MAILLE; rangee(y);
      const i1 = Math.min(kw, Math.ceil((R[1] - x0) / MAILLE) + 1);
      for (let i = Math.max(0, Math.floor((R[0] - x0) / MAILLE) - 1); i < i1; i++) f(j * kw + i, x0 + (i + 0.5) * MAILLE, y);
      if (++n % 16 === 0) yield;
    }
    yield;
  }
  /** Rangées d'une boîte agrandie de m (tournée ou non) ou d'un rond. */
  const forme = (s: SolidShape, m: number) => {
    if (s.kind === 'circle') { const e = s.r + m; return { bas: s.y - e, haut: s.y + e, rangee: () => { R[0] = s.x - e; R[1] = s.x + e; } }; }
    const A = s.hw + m, B = s.hh + m, ca = s.ca ?? 1, sa = s.sa ?? 0, ey = A * Math.abs(sa) + B * Math.abs(ca);
    return { bas: s.y - ey, haut: s.y + ey, rangee: (y: number) => {
      const dy = y - s.y; let u = -1e9, v = 1e9;
      // |dx ca + dy sa| ≤ A et |dy ca − dx sa| ≤ B
      if (Math.abs(ca) > 1e-6) { const p = (-A - dy * sa) / ca, q = (A - dy * sa) / ca; u = Math.max(u, Math.min(p, q)); v = Math.min(v, Math.max(p, q)); }
      if (Math.abs(sa) > 1e-6) { const p = (dy * ca - B) / sa, q = (dy * ca + B) / sa; u = Math.max(u, Math.min(p, q)); v = Math.min(v, Math.max(p, q)); }
      R[0] = s.x + u; R[1] = s.x + v;
    } };
  };
  /** Les cases dont le centre est dans un polygone : ses traversées de la rangée sont calculées une fois, celles à droite du point se
   *  comptent (la règle de `dansPoly`, aux mêmes opérations). `f` : cases du dedans. */
  function* dansContour(p: [number, number][], f: (k: number, x: number, y: number) => void): Generator<void, void, void> {
    const t: number[] = []; let c = 0, bas = Infinity, haut = -Infinity; for (const q of p) { bas = Math.min(bas, q[1]); haut = Math.max(haut, q[1]); }
    yield* bandes(bas, haut, y => {
      t.length = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y)) t.push(xi + (y - yi) * (xj - xi) / (yj - yi)); }
      t.sort((a, b) => a - b); c = 0; R[0] = t.length ? t[0] : x0 - 10; R[1] = t.length ? t[t.length - 1] : x0 - 10;
    }, (k, x, y) => { while (c < t.length && t[c] <= x) c++; if ((t.length - c) & 1) f(k, x, y); });
  }
  // trottoirs (ou, sans aucun, l'aire), à 0,4 m de ses bords
  // l'aire d'abord, notée d'un bit que la lecture des places efface : la chercher à chaque case d'un trottoir relisait toutes ses boîtes
  const pave = sim.trottoirs.length > 0;
  for (const b of sim.aire) {
    if (!pave && b.ca === undefined) { cases(b.x - b.hw + 0.4, b.y - b.hh + 0.4, b.x + b.hw - 0.4, b.y + b.hh - 0.4, k => { ko[k] = 0; }); yield; continue; }
    const z = forme(b as SolidShape, 0); yield* bandes(z.bas, z.haut, z.rangee, (k, x, y) => { if (ko[k] === 1 && jeu(b as SolidShape, x, y) <= -0.4) ko[k] = pave ? 9 : 0; });
  }
  for (const p of sim.trottoirs) yield* dansContour(p, k => { if (ko[k] === 9) ko[k] = 0; });
  yield;
  // (0,55 m des solides : un point est à 0,36 m au plus du centre de sa case)
  // T280 : les promeneurs d'un jardin restent en deçà de sa grille (un segment ne repart pas vers la place, à travers les bornes)
  if (sim.pietons) cases(x0, y0, x1, y1, (k, x, y) => { if ((x - porte.x) * porte.nx + (y - porte.y) * porte.ny < 1) ko[k] |= 1; });
  const genants: SolidShape[] = [...sim.solides, ...(porte.solidesVoisins ?? []).map((v): SolidShape => ({ ...v, kind: 'box', tag: 'zone-voisin' }))];
  for (const s of genants) { const z = forme(s, 0.6); yield* bandes(z.bas, z.haut, z.rangee, (k, x, y) => { if (!(ko[k] & 2) && jeu(s, x, y) < 0.55) ko[k] |= 2; }); }
  // T1034 : les deux-roues de toute la carte, sans tranche : quelques cases chacun, aucune hors de la grille (une tranche par deux-roues
  // retardait l'ouverture des lieux)
  for (const s of deuxRoues()) cases(s.x - 2, s.y - 2, s.x + 2, s.y + 2, (k, x, y) => { if (jeu(s, x, y) < 0.55) ko[k] |= 2; });
  // T482 : on contourne ceux qui regardent une vitrine
  for (const p of GENS) if (VITRINES[p.v].zone === sim.nom) cases(p.x - 1, p.y - 1, p.x + 1, p.y + 1, (k, x, y) => { if (det.hypot(x - p.x, y - p.y) < 0.95) ko[k] |= 2; });
  for (const p of vie.pelouses ?? []) yield* dansContour(p as [number, number][], k => { ko[k] |= 2; });
  for (const l of LANES) for (let i = 0; i < l.n; i++) {
    if (i % 200 === 199) yield;
    const lx = l.x[i], ly = l.y[i]; if (lx < x0 - 3 || lx > x1 + 3 || ly < y0 - 3 || ly > y1 + 3) continue;
    cases(lx - 3, ly - 3, lx + 3, ly + 3, (k, x, y) => { if ((lx - x) ** 2 + (ly - y) ** 2 < 9) ko[k] |= 1; });
  }
  yield;
  const grille: Grille = { ko, kw, kh, x0, y0, cell: MAILLE };
  const libre = (x: number, y: number) => { const i = Math.floor((x - x0) / MAILLE), j = Math.floor((y - y0) / MAILLE); return i >= 0 && j >= 0 && i < kw && j < kh && !ko[j * kw + i]; };
  // places prises, rangées en cases de 2 m (aucune distance demandée ne les dépasse) : sans elles, chaque essai relisait tout
  const pris = new Map<number, number[]>(), cle = (i: number, j: number) => i * 4096 + j;
  const prendre = (x: number, y: number) => { const k = cle(Math.floor(x / 2), Math.floor(y / 2)), l = pris.get(k); if (l) l.push(x, y); else pris.set(k, [x, y]); };
  const seul = (x: number, y: number, d: number) => {
    const ci = Math.floor(x / 2), cj = Math.floor(y / 2);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const l = pris.get(cle(i, j)); if (l) for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - y) ** 2 < d * d) return false;
    }
    return true;
  };
  const places = new Int32Array(ko.length); let np = 0;
  for (let k = 0; k < ko.length; k++) { ko[k] &= 3; if (!ko[k]) places[np++] = k; if (k % 40000 === 39999) yield; }
  const r = rnd(seed), liste: Passant[] = [];
  // côté de la rue : vers la façade, à l'opposé de l'axe qui part de la porte
  const facade = (x: number, y: number) => { const s = (x - porte.x) * porte.ny - (y - porte.y) * porte.nx > 0 ? 1 : -1; return det.atan2(-porte.nx * s, porte.ny * s); };
  const debout = (x: number, y: number, h: number, loop: number, g?: number) => { prendre(x, y); liste.push({ x, y, s: 0, h, loop, kind: 0, ux: 0, uy: 0, len: 0, v: 0, face: h, grp: g }); };
  let groupes = GRP_ZONE;
  for (const [x, y, h] of vie.gens) if (liste.length < n && libre(x, y)) debout(x, y, h, A_IDLE);
  const axe = det.atan2(porte.ny, porte.nx);
  // T281 : du monde aux terrasses, aux étals, aux bancs et au pied des marches, tourné vers eux (tirage à part)
  const q = rnd(seed + 1);
  for (const o of sim.pietons ? [] : sim.solides) {
    if (o.kind !== 'box') continue;
    const veut = o.tag === 'zone-marches' ? 9 : o.tag === 'zone-terrasse' ? 4 : o.tag === 'zone-kiosque' ? 3 : o.tag === 'zone-banc' ? 1 : 0;
    for (let essai = 0, mis = 0; essai < veut * 8 && mis < veut && liste.length < n; essai++) {
      // à une terrasse ou un étal : devant, du côté de la rue (là où on les voit et où ils servent)
      const devant = o.tag === 'zone-terrasse' || o.tag === 'zone-kiosque', face = devant ? ((o.x - porte.x) * porte.ny - (o.y - porte.y) * porte.nx > 0 ? 0 : 1) : Math.floor(q() * 4), t = q() * 2 - 1, d = 0.6 + q() * (o.tag === 'zone-marches' ? 3 : 0.9);
      const x = o.x + (face < 2 ? (face ? 1 : -1) * (o.hw + d) : t * o.hw), y = o.y + (face < 2 ? t * o.hh : (face === 3 ? 1 : -1) * (o.hh + d));
      if (!libre(x, y) || !seul(x, y, 0.9)) continue;
      debout(x, y, det.atan2(face < 2 ? 0 : o.y - y, face < 2 ? o.x - x : 0) + (q() - 0.5) * 0.5, q() < 0.5 ? A_TALK : A_IDLE); mis++;
    }
  }
  // le reste se partage les tranches de la zone
  const tranche = (x: number, y: number) => Math.max(0, Math.floor(((x - porte.x) * porte.nx + (y - porte.y) * porte.ny) / TRANCHE));
  let nt = 1; for (const b of sim.aire) nt = Math.max(nt, 1 + (b.ca === undefined ? tranche(b.x + b.hw * porte.nx, b.y + b.hh * porte.ny) : tranche(b.x + halfX(b) * porte.nx, b.y + halfY(b) * porte.ny)));
  const part = Math.ceil(n / nt), mis = new Int32Array(nt + 1);
  for (const p of liste) mis[Math.min(nt, tranche(p.x, p.y))]++;
  // près de deux sur trois marchent, tant qu'il reste des segments à trouver
  let marchent = 0; const quota = Math.round(n * 0.62);
  for (let essai = 0; essai < 16000 && liste.length < n && np; essai++) {
    if (essai % 8 === 7) yield;
    const k = places[Math.floor(r() * np)], x = x0 + (k % kw + 0.5) * MAILLE, y = y0 + (Math.floor(k / kw) + 0.5) * MAILLE;
    const d = det.hypot(x - porte.x, y - porte.y), u = essai < 11000 && marchent < quota && r() < 0.9 ? 0 : 0.66 + 0.34 * r();
    const t = Math.min(nt, tranche(x, y)), avant = liste.length;
    // passé 12 000 essais, les tranches étroites étant pleines, les autres prennent le reste
    if (d < 6 || (essai < 12000 && mis[t] >= part) || !seul(x, y, 1.6)) continue;
    if (u < 0.66) {
      // marcheur : le plus long segment libre et à lui, d'abord dans l'axe de la rue et en travers
      let best = 0, ba = 0;
      for (let q = 0; q < 8; q++) {
        const a = axe + q * Math.PI / 4, ux = det.cos(a), uy = det.sin(a);
        let L = 0; while (L < 45 && libre(x + ux * (L + 0.5), y + uy * (L + 0.5)) && seul(x + ux * (L + 0.5), y + uy * (L + 0.5), 1.1)) L += 0.5;
        if (L > best) { best = L; ba = a; }
      }
      // dans un jardin, entre les arbres et les chaises, les segments sont plus courts
      if (best < (sim.pietons ? 6 : 9)) continue;
      const ux = det.cos(ba), uy = det.sin(ba), s = r() * best;
      for (let q = 0; q <= best; q += 0.5) prendre(x + ux * q, y + uy * q);
      liste.push({ x, y, s, h: ba, loop: A_WALK, kind: 1, ux, uy, len: best, v: 0.75 + r() * 0.65, face: sim.pietons ? r() * 2 * Math.PI : facade(x, y) });
      marchent++;
    } else if (u < 0.82 && !sim.pietons) {
      // devant une vitrine : au bord du trottoir côté façade
      const h = facade(x, y), cx = det.cos(h), cy = det.sin(h);
      let e = 0; while (e < 6 && libre(x + cx * (e + 0.5), y + cy * (e + 0.5))) e += 0.5;
      const px = x + cx * e, py = y + cy * e;
      if (e < 6 && seul(px, py, 1.4)) debout(px, py, h + (r() - 0.5) * 0.3, A_IDLE);
    } else {
      const m = Math.min(n - liste.length, r() < 0.7 ? 2 : 3), R = 0.36 + 0.13 * m, a0 = r() * 2 * Math.PI, grp: [number, number, number][] = [];
      for (let q = 0; q < m; q++) { const a = a0 + q * 2 * Math.PI / m; grp.push([x + det.cos(a) * R, y + det.sin(a) * R, a + Math.PI]); }
      if (grp.every(([px, py]) => libre(px, py) && seul(px, py, 1.1))) { for (const [px, py, h] of grp) debout(px, py, h, r() < 0.7 ? A_TALK : A_IDLE, groupes); groupes++; }
    }
    mis[t] += liste.length - avant;
  }
  const bx = liste.map(p => p.x), by = liste.map(p => p.y);
  // emprise des passants, segments entiers compris : sans elle la foule ne les cherche pas au-delà de la place
  for (const p of liste) if (p.kind) { bx.push(p.x + p.ux * p.len); by.push(p.y + p.uy * p.len); }
  return { liste, grille, boite: [Math.min(...bx) - 3, Math.max(...bx) + 3, Math.min(...by) - 3, Math.max(...by) + 3] };
}

/** Pose à l'écart, l'une contre l'autre (des tenues différentes entre voisines, aucun téléphone) : une place vide. */
const ecart = (k: number): [number, number] => [3000 + (k % 8) * 1.5, 3000 + Math.floor(k / 8) * 1.5];

/** La foule `c` agrandie de n places de réserve après les personnes d'ambiance : absentes (`out`) tant qu'aucune zone ne les pose. */
export function reserver(c: AmbCrowd, libres = ZGENS_N + ASSIS_JARDIN, vitrines = GENS.length): AmbCrowd {
  // T482 : puis les places des gens des vitrines, à la fin
  const n = libres + vitrines, m = c.n + n, f32 = (a: Float32Array) => { const o = new Float32Array(m); o.set(a); return o; }, u8 = (a: Uint8Array) => { const o = new Uint8Array(m); o.set(a); return o; };
  const a = c.amb, shirt = new Uint32Array(m); shirt.set(c.shirt);
  const dir = new Int8Array(m).fill(1); dir.set(a.dir);
  const grp = new Int16Array(m).fill(-1); grp.set(a.grp);
  const out: AmbCrowd = { ...c, n: m, vitr: vitrines ? c.n + libres : undefined, hx: f32(c.hx), hy: f32(c.hy), h: f32(c.h), ox: f32(c.ox), oy: f32(c.oy), act: u8(c.act), out: u8(c.out), pf: u8(c.pf), shirt, loop: u8(c.loop), ph: f32(c.ph),
    amb: { ...a, fin: c.n, grp, kind: u8(a.kind), ax: f32(a.ax), ay: f32(a.ay), ux: f32(a.ux), uy: f32(a.uy), len: f32(a.len), lat: f32(a.lat), ct: f32(a.ct), s: f32(a.s), dir, dv: f32(a.dv), st: u8(a.st), tm: f32(a.tm), stall: f32(a.stall), v: f32(a.v), face: f32(a.face) } };
  for (let k = 0; k < n; k++) {
    const i = c.n + k; [out.hx[i], out.hy[i]] = k < libres ? ecart(k) : [LOIN, LOIN]; out.out[i] = 1; out.loop[i] = A_WALK; out.pf[i] = k % 4; out.shirt[i] = c.shirt[(k * 7) % c.n]; out.ph[i] = (k * 0.618) % 1;
  }
  return out;
}

/** T441 : qui tient chaque place de réserve. Deux rues d'une chaîne sont ouvertes à la fois : leurs passants se partagent les ZGENS_N
 *  places (jeu/vie-zones.ts les donne aux plus proches), leurs gens assis les ASSIS_JARDIN places. `de` et `qui` : par rang au-delà de
 *  `fin`, la rue et le numéro du passant dans sa liste. */
export interface Tenue { rues: [Peuple | undefined, Peuple | undefined]; de: (Peuple | undefined)[]; qui: Int16Array }
const tenues = new WeakMap<AmbCrowd, Tenue>();
export function tenue(c: AmbCrowd): Tenue {
  let t = tenues.get(c);
  if (!t) tenues.set(c, t = { rues: [undefined, undefined], de: new Array(c.n - c.amb.fin).fill(undefined), qui: new Int16Array(c.n - c.amb.fin) });
  return t;
}
/** Écart entre les numéros de groupe de deux rues ouvertes à la fois. */
const GRP_RUE = 200;
export function accorder(c: AmbCrowd, t: Tenue): void {
  const [u, v] = t.rues, a = c.amb; a.zone = (u ?? v)?.grille; a.zone2 = u && v ? v.grille : undefined;
  // l'emprise couvre aussi les gens assis, sinon aucun corps ne les trouverait à l'écart des passants
  let b: [number, number, number, number] | undefined;
  for (const p of t.rues) if (p) {
    b = b ? [Math.min(b[0], p.boite[0]), Math.max(b[1], p.boite[1]), Math.min(b[2], p.boite[2]), Math.max(b[3], p.boite[3])] : [...p.boite];
    for (const q of p.assis ?? []) { b[0] = Math.min(b[0], q.x - 3); b[1] = Math.max(b[1], q.x + 3); b[2] = Math.min(b[2], q.y - 3); b[3] = Math.max(b[3], q.y + 3); }
  }
  if (c.vitr !== undefined) for (let i = c.vitr; i < c.n; i++) if (c.hx[i] < LOIN) { const x = c.hx[i], y = c.hy[i]; b = b ? [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], y), Math.max(b[3], y)] : [x, x, y, y]; }
  c.loin = b;
}
/** Donne le rang `i` au passant `k` de la rue `p`, à son départ. Il reste absent (`out`) : c'est l'appelant qui le fait paraître. */
export function placer(c: AmbCrowd, i: number, p: Peuple, k: number): void {
  const a = c.amb, t = tenue(c), q = p.liste[k];
  oublierFlane(c, i); t.de[i - a.fin] = p; t.qui[i - a.fin] = k; (a.grilles ??= [])[i] = p.grille;
  a.kind[i] = q.kind; a.ax[i] = q.x; a.ay[i] = q.y; a.ux[i] = q.ux; a.uy[i] = q.uy; a.len[i] = q.len; a.lat[i] = 0;
  a.s[i] = q.s; a.dir[i] = k & 1 ? 1 : -1; a.dv[i] = 0; a.st[i] = 0; a.tm[i] = 0; a.stall[i] = 0; a.v[i] = q.v; a.face[i] = q.face; a.grp[i] = q.grp === undefined ? -1 : q.grp + (t.rues[1] === p ? GRP_RUE : 0); a.ct[i] = (k * 7.3) % 60;
  c.hx[i] = q.x + q.ux * q.s; c.hy[i] = q.y + q.uy * q.s; c.h[i] = q.h; c.loop[i] = q.loop; c.ox[i] = c.oy[i] = 0; c.act[i] = 0; c.out[i] = 1;
  stepAmbient(c, 0, [], false, i);
  // sans cela l'humeur ramenait qui attend debout au cap et à la boucle de la place vide (tourné vers l'est, à marcher sur place)
  noterRepos(c, i);
}
/** Pose les passants d'une rue sur les places de réserve libres (les autres attendent qu'il s'en libère), et ses gens assis. Rend les rangs pris. */
export function installer(c: AmbCrowd, p: Peuple): number[] {
  const a = c.amb, t = tenue(c), rangs: number[] = [];
  if (t.rues.includes(p)) return rangs;
  t.rues[t.rues[0] ? 1 : 0] = p; accorder(c, t);
  let i = a.fin; const assis = Math.min(c.n, a.fin + ZGENS_N);
  for (let k = 0; k < p.liste.length; k++) { while (i < assis && t.de[i - a.fin]) i++; if (i >= assis) break; placer(c, i, p, k); rangs.push(i); }
  i = a.fin + ZGENS_N; const fin = c.vitr ?? c.n;
  for (const s of p.assis ?? []) { while (i < fin && t.de[i - a.fin]) i++; if (i >= fin) break; oublierFlane(c, i); t.de[i - a.fin] = p; (a.grilles ??= [])[i] = p.grille; installerAssis(c, i, [s]); stepAmbient(c, 0, [], false, i); noterRepos(c, i); rangs.push(i); }
  return rangs;
}
/** Les rangs que la rue `p` rend en se fermant : les siens, et qui s'est assis ou va s'asseoir sur un de ses sièges. */
export function rangsDe(c: AmbCrowd, p: Peuple): number[] {
  const t = tenue(c), l: number[] = [], sien = (s: Assis | undefined) => !!s && !!p.assis?.includes(s);
  for (let i = c.amb.fin; i < c.n; i++) { const r = retours(c).get(i); if (t.de[i - c.amb.fin] === p || sien(c.assis?.[i]) || sien(r?.propre) || sien(r?.siege)) l.push(i); }
  return l;
}
/** Une rue se ferme : ses places sont rendues, celles de l'autre rue ne bougent pas. */
export function fermer(c: AmbCrowd, p: Peuple): number[] {
  const a = c.amb, t = tenue(c), rangs = rangsDe(c, p);
  retirerAssis(c, p.assis ?? []);
  for (const i of rangs) {
    retours(c).delete(i); oublierFlane(c, i); if (c.assis) c.assis[i] = undefined;
    t.de[i - a.fin] = undefined; if (a.grilles) a.grilles[i] = undefined;
    [c.hx[i], c.hy[i]] = ecart(i - a.fin); c.out[i] = 1; c.act[i] = 0; c.ox[i] = c.oy[i] = 0; a.kind[i] = 0; a.grp[i] = -1; c.loop[i] = A_WALK;
  }
  if (t.rues[0] === p) t.rues[0] = undefined; if (t.rues[1] === p) t.rues[1] = undefined;
  accorder(c, t);
  return rangs;
}
/** Rend toutes les places de réserve. */
export function retirer(c: AmbCrowd): void { for (const p of [...tenue(c).rues]) if (p) fermer(c, p); }
/** Haltes des promeneurs devant les vitrines (dans un jardin : un regard autour) : une toutes les 12 à 40 s de marche, 2 à 7 s.
 *  Lit et écrit seulement l'état de la foule : même suite pour les mêmes pas. */
export function haltes(c: AmbCrowd, dt: number): void {
  const a = c.amb; if (!a.zone) return;
  for (let i = a.fin; i < c.n; i++) {
    if (!a.kind[i] || c.out[i] || a.st[i] !== 0) continue;
    const u = ((i * 0.6180339887) % 1), T = 12 + 28 * u, t = a.clock + u * T;
    if (Math.floor(t / T) !== Math.floor((t - dt) / T)) { a.st[i] = 3; a.tm[i] = 2 + 5 * ((u * 7) % 1); }
  }
}
