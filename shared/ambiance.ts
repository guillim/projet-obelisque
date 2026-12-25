// Foule d'ambiance (T39) : quelques centaines de personnes sur les trottoirs, la demi-place et autour des monuments, ajoutées à la
// foule du concert (même structure Crowd, mêmes règles : poussées par tous les corps, sorties de la foule le temps d'un geste).
// Aucune décision par personne : des groupes qui discutent, des gens seuls qui regardent un monument, et des marcheurs qui vont
// et viennent sur un segment vérifié à la création (jamais sur la chaussée, à travers un objet fixe ou une autre personne).
// Placement déterministe (même graine : mêmes personnes aux mêmes places de départ sur tous les téléphones), mais la foule reste
// locale à chaque téléphone, comme le concert : chaque téléphone a sa propre horloge et ses propres corps autour des marcheurs,
// si bien que deux joueurs ne voient pas un marcheur au même endroit de son segment au même instant.
// Les marcheurs regardent devant eux (T39, revue du 20 déc.) : ils contournent tôt un corps arrêté sur leur ligne, avancent
// toujours à la vitesse de leur cycle de marche, et s'arrêtent (boucle d'attente) plutôt que de marcher sur place.
import * as det from './maths';
import { LOOP, LOOP_DEMI } from './looping';
import { CAR_SLOTS, CAR_SPAWNS, COINS, spawnPoint } from './proto';
import { COUNTER, TRUCK } from './camion';
import { SPEC_R, STAGE, type Crowd } from './concert';
import { cerclesFestival } from './festival';
import { BALLOON_SPOTS, CHANTIERS, inWorld, LANES, START_LINE, halfX, halfY, staticGap, STATICS, surfaceAt, TRENCH, WORLD, type BoxShape } from './world';

export const AMB_N = 200;
export const A_IDLE = 3, A_TALK = 4, A_WALK = 5;      // boucles de la foule après les trois du concert (client : people.ts)
export const AMB_V = 1.15, AMB_TURN = 0.9;            // m/s d'un marcheur ; s pour faire demi-tour au bout de son segment
export const AMB_LANE = 3;                            // m : aucune personne d'ambiance à moins de 3 m de l'axe d'une file
export const STRIDE = 2 * Math.PI / 4.4;                     // m par cycle de marche (même cadence que shared/peds.ts)
const IDLE_T = [6.5, 5.2];                            // s : durée jouée des boucles d'attente et de discussion
const CELL = 4;                                       // m : maille de la grille de présence (nearCrowd)

export interface Ambient {
  n0: number;                                         // premier indice d'ambiance dans la foule (les précédents : concert)
  kind: Uint8Array;                                   // 0 debout, 1 marcheur
  ax: Float32Array; ay: Float32Array; ux: Float32Array; uy: Float32Array; len: Float32Array; lat: Float32Array;   // segment du marcheur, écart latéral
  ct: Float32Array;                                   // personnes debout : décalage de leur boucle (s)
  // marcheurs : abscisse sur le segment (m), sens (±1), écart latéral d'évitement (m), état (0 marche, 1 demi-tour, 2 arrêté
  // devant un obstacle), minuterie de l'état (s), temps passé à être repoussé (s). Figés tant que la personne est sortie de la foule.
  s: Float32Array; dir: Int8Array; dv: Float32Array; st: Uint8Array; tm: Float32Array; stall: Float32Array;
  ko: Uint8Array; kw: number; kh: number;             // grille d'exclusion de 1 m (bit 1 files, 2 décor fixe et mobilier)
  clock: number;
  // T270 — zones (shared/vie-zones.ts) : fin des personnes d'ambiance de la place (au-delà : places de réserve d'une zone), allure
  // propre (m/s ; 0 : AMB_V), cap tenu pendant une halte (état 3, `tm` = temps qui reste) et grille d'exclusion de la zone posée.
  fin: number; v: Float32Array; face: Float32Array; zone?: Grille;
}
/** Grille d'exclusion d'une zone : case non nulle = on n'y marche pas. */
export interface Grille { ko: Uint8Array; kw: number; kh: number; x0: number; y0: number; cell: number }
export type AmbCrowd = Crowd & { amb: Ambient; n0: number };

function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const SHIRTS = [0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a, 0x2f6f8f, 0xd9d4c8, 0x394049, 0xe0b44a];

/** Carte d'exclusion au mètre : bit 1 près d'une file, 2 près d'un objet solide (fixe ou renversable), 4 zone réservée, 8 quelqu'un. */
function keepOut(props: readonly { x: number; y: number; r: number; l?: number }[], seats: Crowd) {
  const W = Math.ceil(2 * WORLD.halfW), H = Math.ceil(2 * WORLD.halfH), g = new Uint8Array(W * H);
  const disc = (x: number, y: number, r: number, bit: number) => {
    const x0 = Math.max(0, Math.floor(x + WORLD.halfW - r)), x1 = Math.min(W - 1, Math.floor(x + WORLD.halfW + r)), y0 = Math.max(0, Math.floor(y + WORLD.halfH - r)), y1 = Math.min(H - 1, Math.floor(y + WORLD.halfH + r));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = Math.max(i - (x + WORLD.halfW), 0, x + WORLD.halfW - i - 1), dy = Math.max(j - (y + WORLD.halfH), 0, y + WORLD.halfH - j - 1); if (dx * dx + dy * dy <= r * r) g[j * W + i] |= bit; }
  };
  const rect = (x0: number, x1: number, y0: number, y1: number, bit: number) => {
    for (let j = Math.max(0, Math.floor(y0 + WORLD.halfH)); j <= Math.min(H - 1, Math.floor(y1 + WORLD.halfH)); j++) for (let i = Math.max(0, Math.floor(x0 + WORLD.halfW)); i <= Math.min(W - 1, Math.floor(x1 + WORLD.halfW)); i++) g[j * W + i] |= bit;
  };
  // boîte tournée : les cases (1 m) dont le centre est à moins de 0,75 m, plus une demi-diagonale
  const turned = (b: BoxShape) => {
    const ex = halfX(b) + 1.5, ey = halfY(b) + 1.5;
    for (let j = Math.max(0, Math.floor(b.y - ey + WORLD.halfH)); j <= Math.min(H - 1, Math.floor(b.y + ey + WORLD.halfH)); j++) for (let i = Math.max(0, Math.floor(b.x - ex + WORLD.halfW)); i <= Math.min(W - 1, Math.floor(b.x + ex + WORLD.halfW)); i++)
      if (staticGap(b, i + 0.5 - WORLD.halfW, j + 0.5 - WORLD.halfH) <= 1.45) g[j * W + i] |= 2;
  };
  for (const l of LANES) for (let i = 0; i < l.n; i++) disc(l.x[i], l.y[i], AMB_LANE + 0.6, 1);
  for (const s of STATICS) { if (s.kind === 'circle') disc(s.x, s.y, s.r + 0.75, 2); else if (s.ca !== undefined) turned(s); else rect(s.x - s.hw - 0.75, s.x + s.hw + 0.75, s.y - s.hh - 0.75, s.y + s.hh + 0.75, 2); }
  for (const q of props) disc(q.x, q.y, Math.max(q.r, q.l ?? 0) + 0.7, 2);
  // pièces du festival (B232) : réservées de jour comme de nuit, les places ne changent pas à l'arrivée de la nuit. Celles posées
  // après le tirage (`tard`, T64c) n'entrent pas dans la grille : la foule de jour reste la même, `horsPieces` écourte les trajets
  for (const q of cerclesFestival()) if (!q.tard) disc(q.x, q.y, q.r + 0.75, 2);
  for (const c of [...CAR_SPAWNS, ...CAR_SLOTS]) disc(c[0], c[1], 4.5, 4);
  for (let id = 0; id < 18; id++) { const c = spawnPoint(id); disc(c[0], c[1], 2.5, 4); }
  for (const c of COINS) disc(c[0], c[1], 1.6, 4);
  for (const c of BALLOON_SPOTS) disc(c[0], c[1], 2.6, 4);
  rect(seats.box[0] - 9, seats.box[1] + 9, STAGE.y - STAGE.hh - 4, seats.box[3] + 9, 4);   // concert : scène, foule et ses abords
  rect(TRUCK.x0 - 9, TRUCK.x1 + 3, Math.min(TRUCK.y0, COUNTER.y) - 4, TRUCK.y1 + 4, 4);   // camion à crêpes et sa file
  for (const [x0, x1, y0, y1] of CHANTIERS) rect(x0 - 1, x1 + 1, y0 - 1, y1 + 1, 4);
  if (TRENCH) rect(TRENCH.x0 - 1.5, TRENCH.x1 + 1.5, TRENCH.y0 - 1.5, TRENCH.y1 + 1.5, 4);
  rect(LOOP.x - 4.8, LOOP.x + 4.8, LOOP.y - LOOP_DEMI - 4, LOOP.y + LOOP_DEMI + 4, 4);   // looping et ses deux approches
  rect(START_LINE.x0 - 1, START_LINE.x1 + 1, START_LINE.y - 1.6, START_LINE.y + 1.6, 4);
  return { g, W, H, disc };
}

/** Ajoute la foule d'ambiance à la foule du concert c (les spectateurs gardent leurs indices). props : mobilier renversable (makeProps). */
/** Plus long tronçon [a, b] (m, pas de 0,25) du segment d'un marcheur (départ x, y ; direction ux, uy ; longueur L ; écart latéral
 *  e) qui reste à un corps (0,75 m) des cercles `tard`. Sans cercle sur le trajet : [0, L]. */
export function horsPieces(tard: readonly { x: number; y: number; r: number }[], x: number, y: number, ux: number, uy: number, L: number, e: number): [number, number] {
  let a = 0, b = 0, d = 0;
  for (let s = 0; s <= L + 0.25; s += 0.25) {
    if (s <= L && tard.every(q => (x + ux * s - q.x) ** 2 + (y + uy * s - q.y) ** 2 >= (q.r + 0.75 + e) ** 2)) continue;   // carrés : aucun appel de `det`
    if (s - 0.25 - d > b - a) { a = d; b = s - 0.25; }
    d = s + 0.25;
  }
  return [a, b];
}

export function addAmbient(c: Crowd, props: readonly { x: number; y: number; r: number; l?: number }[], count = AMB_N, seed = 3939): AmbCrowd {
  const r = rnd(seed), K = keepOut(props, c), { g, W } = K, tard = cerclesFestival().filter(q => q.tard);
  // nature du sol retenue par maille de 0,5 m (1 hors chaussée, 2 chaussée) : les segments des marcheurs la relisent souvent
  const SW = Math.ceil(4 * WORLD.halfW) + 1, SH = Math.ceil(4 * WORLD.halfH) + 1, soil = new Uint8Array(SW * SH);
  const vert = (i: number, j: number) => { const k = j * SW + i; if (!soil[k]) soil[k] = surfaceAt(i / 2 - WORLD.halfW, j / 2 - WORLD.halfH) === 'road' ? 2 : 1; return soil[k] === 1; };
  // hors chaussée aux quatre coins de la maille (les sommets sont partagés entre mailles voisines : une lecture du sol par maille en moyenne)
  const dry = (x: number, y: number) => { const i = Math.floor((x + WORLD.halfW) * 2), j = Math.floor((y + WORLD.halfH) * 2); return i >= 0 && j >= 0 && i < SW - 1 && j < SH - 1 && vert(i, j) && vert(i + 1, j) && vert(i, j + 1) && vert(i + 1, j + 1); };
  const ok = (x: number, y: number, mask = 15) => inWorld(x, y, 1.6) && !(g[Math.floor(y + WORLD.halfH) * W + Math.floor(x + WORLD.halfW)] & mask) && dry(x, y)
    && dry(x + 0.75, y) && dry(x - 0.75, y) && dry(x, y + 0.75) && dry(x, y - 0.75);
  const sights = STATICS.filter(s => s.tag === 'obelisk' || s.tag === 'fountain' || s.tag === 'pavilion');
  interface P { x: number; y: number; h: number; loop: number; kind: number; ax: number; ay: number; ux: number; uy: number; len: number; lat: number }
  const groups: P[][] = [];
  const stand = (x: number, y: number, h: number, loop: number): P => ({ x, y, h, loop, kind: 0, ax: x, ay: y, ux: 0, uy: 0, len: 0, lat: 0 });
  let total = 0;
  for (let tries = 0; tries < 20000 && total < count; tries++) {
    // (20 % autour des monuments depuis la revue du 20 déc. ; à 30 %, une quarantaine de personnes se tenaient autour d'une seule
    // fontaine et la vue f-ile de ab.mjs dépassait la règle 3b : mieux vaut la même foule mieux répartie.)
    // Point d'ancrage : 20 % autour des monuments (obélisque, fontaines, pavillons), 40 % au cœur de la place (terre-plein, demi-place
    // piétonne et ses abords : là où le joueur passe et où la caméra de jeu les voit à 10–30 m), le reste partout hors chaussée
    let x: number, y: number; const u0 = r();
    if (u0 < 0.2) { const s = sights[Math.floor(r() * sights.length)], rad = (s.kind === 'circle' ? s.r : det.hypot(s.hw, s.hh)) + 1.6 + r() * 7, a = r() * 2 * Math.PI; x = s.x + det.cos(a) * rad; y = s.y + det.sin(a) * rad; }
    else if (u0 < 0.6) { x = -20 + r() * 80; y = (r() * 2 - 1) * 85; }
    else { x = (r() * 2 - 1) * WORLD.halfW; y = (r() * 2 - 1) * WORLD.halfH; }
    if (!ok(x, y)) continue;
    const u = r(), grp: P[] = [];
    if (u < 0.36) {
      // Marcheur, seul ou à deux côte à côte : le plus long segment libre parmi six directions (12 à 45 m)
      let best = 0, ba = 0;
      for (let k = 0; k < 8; k++) { const a = r() * 2 * Math.PI, ux = det.cos(a), uy = det.sin(a); let L = 0; while (L < 45 && ok(x + ux * (L + 1), y + uy * (L + 1)) && ok(x + ux * (L + 0.5), y + uy * (L + 0.5))) L++; if (L > best) { best = L; ba = a; } }
      if (best < 12) continue;
      const ux = det.cos(ba), uy = det.sin(ba), pair = r() < 0.4, lats = pair ? [-0.33, 0.33] : [0];
      if (pair) { let free = true; for (let s = 0; s <= best && free; s += 0.5) for (const l of lats) if (!ok(x + ux * s - uy * l * 1.6, y + uy * s + ux * l * 1.6)) { free = false; break; } if (!free) continue; }
      // (T64c) le trajet s'arrête avant une pièce du festival posée après le tirage ; sans elle, a = 0 et b = best au bit près
      const [ta, tb] = horsPieces(tard, x, y, ux, uy, best, pair ? 0.33 : 0), ox = x + ux * ta, oy = y + uy * ta;
      for (const l of lats) grp.push({ x: ox - uy * l, y: oy + ux * l, h: ba, loop: A_WALK, kind: 1, ax: ox, ay: oy, ux, uy, len: tb - ta, lat: l });
      for (let s = 0; s <= best; s += 0.5) K.disc(x + ux * s, y + uy * s, 1.15, 8);
    } else {
      const k = u < 0.5 ? 1 : u < 0.78 ? 2 : u < 0.93 ? 3 : 4;
      if (k === 1) {
        // Seul : tourné vers le monument le plus proche à moins de 30 m (il le regarde), sinon au hasard
        let h = r() * 2 * Math.PI, bd = 30; for (const s of sights) { const d = det.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; h = det.atan2(s.y - y, s.x - x) + (r() - 0.5) * 0.5; } }
        grp.push(stand(x, y, h, A_IDLE));
      } else {
        const R = 0.36 + 0.13 * k, a0 = r() * 2 * Math.PI; let free = true;
        for (let m = 0; m < k && free; m++) { const a = a0 + (m + (r() - 0.5) * 0.3) * 2 * Math.PI / k, px = x + det.cos(a) * R, py = y + det.sin(a) * R; if (!ok(px, py)) free = false; else grp.push(stand(px, py, a + Math.PI + (r() - 0.5) * 0.5, r() < 0.6 ? A_TALK : A_IDLE)); }
        if (!free) continue;
      }
      for (const q of grp) K.disc(q.x, q.y, 0.95, 8);
    }
    groups.push(grp); total += grp.length;
  }
  // Ordre au hasard : la foule réduite par le garde-fou (les premiers seulement) reste répartie sur toute la place
  for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = groups[i]; groups[i] = groups[j]; groups[j] = t; }
  const list = groups.flat().slice(0, count), n0 = c.n, n = n0 + list.length;
  const f32 = (a: Float32Array) => { const o = new Float32Array(n); o.set(a); return o; }, u8 = (a: Uint8Array) => { const o = new Uint8Array(n); o.set(a); return o; };
  const shirt = new Uint32Array(n); shirt.set(c.shirt);
  const amb: Ambient = { n0, kind: new Uint8Array(n), ax: new Float32Array(n), ay: new Float32Array(n), ux: new Float32Array(n), uy: new Float32Array(n), len: new Float32Array(n), lat: new Float32Array(n), ct: new Float32Array(n), s: new Float32Array(n), dir: new Int8Array(n).fill(1), dv: new Float32Array(n), st: new Uint8Array(n), tm: new Float32Array(n), stall: new Float32Array(n), ko: g, kw: W, kh: K.H, clock: 0, fin: n, v: new Float32Array(n), face: new Float32Array(n) };
  const gw = Math.ceil(2 * WORLD.halfW / CELL), gh = Math.ceil(2 * WORLD.halfH / CELL), grid = new Uint8Array(gw * gh);
  const mark = (x: number, y: number) => { grid[Math.min(gh - 1, Math.max(0, Math.floor((y + WORLD.halfH) / CELL))) * gw + Math.min(gw - 1, Math.max(0, Math.floor((x + WORLD.halfW) / CELL)))] = 1; };
  const out: AmbCrowd = { ...c, n, hx: f32(c.hx), hy: f32(c.hy), h: f32(c.h), ox: f32(c.ox), oy: f32(c.oy), act: u8(c.act), out: u8(c.out), pf: u8(c.pf), shirt, loop: u8(c.loop), ph: f32(c.ph), amb, n0, grid: { d: grid, w: gw, h: gh, cell: CELL, x0: -WORLD.halfW, y0: -WORLD.halfH } };
  list.forEach((q, k) => {
    const i = n0 + k; out.hx[i] = q.x; out.hy[i] = q.y; out.h[i] = q.h; out.loop[i] = q.loop; out.ph[i] = r();
    out.pf[i] = Math.floor(r() * 4); out.shirt[i] = SHIRTS[Math.floor(r() * SHIRTS.length)];
    amb.kind[i] = q.kind; amb.ax[i] = q.ax; amb.ay[i] = q.ay; amb.ux[i] = q.ux; amb.uy[i] = q.uy; amb.len[i] = q.len; amb.lat[i] = q.lat;
    // les deux d'un couple partagent leur horloge (même ancrage) ; les autres partent d'un point quelconque de leur aller-retour
    const u = Math.abs(det.sin(q.ax * 12.9898 + q.ay * 78.233) * 43758.5453) % 1;
    amb.ct[i] = r() * 60; if (q.kind) { amb.s[i] = (u < 0.5 ? 2 * u : 2 - 2 * u) * q.len; amb.dir[i] = u < 0.5 ? 1 : -1; }
    if (q.kind) for (let s = 0; s <= q.len; s += 2) mark(q.ax + q.ux * s, q.ay + q.uy * s); else mark(q.x, q.y);
  });
  stepAmbient(out, 0);
  return out;
}

const LOOK = 3.2;        // m : distance à laquelle un marcheur voit un corps sur sa ligne (2,8 s de marche)
const V_LAT = 0.6;       // m/s : vitesse latérale d'un contournement
export const DV_MAX = 1.8;      // m : écart latéral maximal autour de sa ligne
const WAIT_MAX = 5;      // s : arrêté devant un obstacle sans issue, il fait demi-tour au bout de ce temps
const NONE: readonly { x: number; y: number; r: number }[] = [];
const bA = new Float32Array(16), bL = new Float32Array(16), bR = new Float32Array(16);
/** Un pas de la foule d'ambiance : les boucles avancent ; les marcheurs avancent sur leur segment (demi-tour aux deux bouts) en
 *  contournant les corps de bodies (cercles : joueurs, promeneurs, voitures) vus à moins de LOOK m devant eux. Un marcheur poussé
 *  repart d'où on l'a mis (son décalage passe dans son abscisse et son écart) ; sans passage libre, il s'arrête puis fait demi-tour. */
/** `place` faux : la place n'est pas simulée (vue de nulle part), seuls les passants de la zone avancent. */
export function stepAmbient(c: AmbCrowd, dt: number, bodies: readonly { x: number; y: number; r: number }[] = NONE, place = true): void {
  const a = c.amb, z = a.zone; a.clock += dt;
  const surPlace = (x: number, y: number) => { const i = Math.floor(x + WORLD.halfW), j = Math.floor(y + WORLD.halfH); return i >= 0 && j >= 0 && i < a.kw && j < a.kh && !(a.ko[j * a.kw + i] & 3); };
  const enZone = (x: number, y: number) => { const i = Math.floor((x - z!.x0) / z!.cell), j = Math.floor((y - z!.y0) / z!.cell); return i >= 0 && j >= 0 && i < z!.kw && j < z!.kh && !z!.ko[j * z!.kw + i]; };
  for (let i = place ? a.n0 : a.fin, n = z ? c.n : a.fin; i < n; i++) {
    const libre = i < a.fin ? surPlace : enZone, V = a.v[i] || AMB_V;
    if (!a.kind[i]) { const T = IDLE_T[c.loop[i] === A_TALK ? 1 : 0], u = (a.clock + a.ct[i]) / T; c.ph[i] = u - Math.floor(u); continue; }
    const ux = a.ux[i], uy = a.uy[i], len = a.len[i], lat = a.lat[i];
    if (!c.out[i] && dt > 0) {
      const d = a.dir[i];
      // 1. Poussé hors de sa ligne : il repart d'où on l'a mis, le reste du décalage revient comme pour tout le monde (stepCrowd)
      if (c.ox[i] !== 0 || c.oy[i] !== 0) {
        const al = c.ox[i] * ux + c.oy[i] * uy, la = -c.ox[i] * uy + c.oy[i] * ux;
        const s1 = Math.min(len, Math.max(0, a.s[i] + al)), v1 = Math.min(DV_MAX + 0.7, Math.max(-DV_MAX - 0.7, a.dv[i] + la)), ds = s1 - a.s[i], dl = v1 - a.dv[i];
        a.s[i] = s1; a.dv[i] = v1; c.ox[i] -= ds * ux - dl * uy; c.oy[i] -= ds * uy + dl * ux;
        // repoussé vers l'arrière plus vite qu'il n'avance : il marcherait sur place
        if (a.st[i] === 0 && ds * d < -0.3 * AMB_V * dt) a.stall[i] += dt; else a.stall[i] = Math.max(0, a.stall[i] - dt);
      } else a.stall[i] = Math.max(0, a.stall[i] - dt);
      if (a.st[i] === 1) { a.tm[i] += dt; if (a.tm[i] >= AMB_TURN) { a.dir[i] = -d as 1 | -1; a.st[i] = 0; a.tm[i] = 0; } }
      else if (a.st[i] === 3) {   // halte : il se tourne vers ce qu'il regarde, puis repart
        a.tm[i] -= dt;
        let e = a.face[i] - c.h[i]; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI)); c.h[i] += Math.max(-3 * dt, Math.min(3 * dt, e));
        if (a.tm[i] <= 0) { a.st[i] = 0; a.tm[i] = 0; }
      } else {
        // 2. Corps devant lui : abscisse devant (ah), écart latéral sur sa ligne (L), encombrement (R)
        const px = a.ax[i] + ux * a.s[i] - uy * (lat + a.dv[i]), py = a.ay[i] + uy * a.s[i] + ux * (lat + a.dv[i]), dv = a.dv[i];
        let m = 0, near = 1e9, gene = false;
        for (let k = 0; k < bodies.length && m < 16; k++) {
          const b = bodies[k], rx = b.x - px, ry = b.y - py; if (Math.abs(rx) > LOOK + 4 || Math.abs(ry) > LOOK + 4) continue;
          const R = b.r + SPEC_R + 0.3, ah = (rx * ux + ry * uy) * d, sd = -rx * uy + ry * ux;
          if (ah < -R - 0.6 || ah > LOOK + b.r || Math.abs(sd + dv) > DV_MAX + R) continue;
          const dessus = Math.abs(sd) < R;
          // juste derrière lui, sur sa ligne (un promeneur plus rapide qui le rattrape) : il s'écarte sans s'arrêter, sinon il serait
          // poussé plus vite que son cycle ; contre lui : rien à décider, les corps s'écartent (stepCrowd)
          if (ah < 0.2 && dessus && ah > -0.1) continue;
          if (ah < -R && !dessus) continue;
          bA[m] = ah; bL[m] = sd + dv; bR[m] = R; m++;
          if (ah >= 0.2 && dessus) { gene = true; near = Math.min(near, ah - R); }
        }
        const pris = (v: number) => { for (let k = 0; k < m; k++) if (Math.abs(v - bL[k]) < bR[k]) return true; return false; };
        const ouvert = (v: number) => { if (v === 0) return true; if (Math.abs(v) > DV_MAX) return false;
          const s1 = Math.min(len, Math.max(0, a.s[i] + d * 1.5));
          return libre(a.ax[i] + ux * a.s[i] - uy * (lat + v), a.ay[i] + uy * a.s[i] + ux * (lat + v)) && libre(a.ax[i] + ux * s1 - uy * (lat + v), a.ay[i] + uy * s1 + ux * (lat + v)); };
        let cible = dv, trouve = false, cout = 1e9;
        // un passage de l'autre côté d'un corps tout proche obligerait à lui passer au travers : écarté
        // (un corps pile dans son dos n'est d'aucun côté : sans cela le seul côté libre pouvait être écarté, et il était poussé, B109)
        const travers = (v: number) => { for (let k = 0; k < m; k++) if ((bL[k] - dv) * (bL[k] - v) < 0 && bA[k] < bR[k] + 0.8 && !(bA[k] < 0 && Math.abs(bL[k] - dv) < 0.05)) return true; return false; };
        const essai = (v: number) => { if (pris(v) || !ouvert(v) || travers(v)) return; const q = Math.abs(v - dv) + 0.3 * Math.abs(v); if (q < cout) { cout = q; cible = v; trouve = true; } };
        essai(0); for (let k = 0; k < m; k++) { essai(bL[k] - bR[k] - 0.05); essai(bL[k] + bR[k] + 0.05); }
        // sans passage : un corps juste devant, ou son écart du moment qui mène dans une file ou un objet
        const impasse = !trouve && ((gene && near < 0.6) || !ouvert(dv));
        if (a.st[i] === 2) {
          a.tm[i] += dt;
          if (a.tm[i] > WAIT_MAX) { a.st[i] = 1; a.tm[i] = 0; }                            // toujours sans issue : demi-tour
          else if (a.tm[i] > 1 && !impasse) { a.st[i] = 0; a.tm[i] = 0; }                  // la voie s'est libérée
        } else if (impasse || a.stall[i] > 0.4) { a.st[i] = 2; a.tm[i] = 0; a.stall[i] = 0; }
        if (a.st[i] === 0) {
          // 3. Il avance : l'écart latéral va vers sa cible, la vitesse totale reste celle du cycle de marche
          let vl = Math.sign(cible - dv) * V_LAT;
          if (V_LAT * dt > Math.abs(cible - dv)) vl = (cible - dv) / dt;
          const vf = gene && near < 0 ? 0 : Math.sqrt(Math.max(0, V * V - vl * vl));   // contre l'obstacle : il finit son pas de côté d'abord
          let s1 = a.s[i] + d * vf * dt;
          if (s1 >= len || s1 <= 0) { s1 = Math.min(len, Math.max(0, s1)); a.st[i] = 1; a.tm[i] = 0; }
          const dist = det.hypot(s1 - a.s[i], vl * dt);
          a.s[i] = s1; a.dv[i] = dv + vl * dt;
          const v = c.ph[i] + dist / STRIDE; c.ph[i] = v - Math.floor(v);
          if (a.st[i] === 0 && dist > 1e-5) {
            // cap : celui du déplacement réel, lissé (3 rad/s)
            const want = det.atan2(uy * d * vf + ux * vl, ux * d * vf - uy * vl); let e = want - c.h[i]; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI));
            c.h[i] += Math.max(-3 * dt, Math.min(3 * dt, e));
          }
        }
      }
    }
    const h0 = det.atan2(uy * a.dir[i], ux * a.dir[i]);
    if (a.st[i] === 1) c.h[i] = h0 + Math.PI * a.tm[i] / AMB_TURN; else if (dt <= 0) c.h[i] = h0;
    c.hx[i] = a.ax[i] + ux * a.s[i] - uy * (lat + a.dv[i]); c.hy[i] = a.ay[i] + uy * a.s[i] + ux * (lat + a.dv[i]);
    c.loop[i] = a.st[i] === 0 ? A_WALK : A_IDLE;
    if (a.st[i] !== 0) { const v = a.clock / IDLE_T[0]; c.ph[i] = v - Math.floor(v); }
  }
}
/** Ceux qui se trouveraient un jour là où `gene` est vrai : spectateurs et gens debout par leur place (0,7 m de jeu, le temps d'être poussés),
 *  marcheurs par tout leur trajet, sur la largeur entière de leurs écarts (contournement et poussée, voir stepAmbient). */
export function surTrajet(c: AmbCrowd, gene: (x: number, y: number) => boolean): number[] {
  const a = c.amb, l: number[] = [];
  for (let i = 0; i < c.n; i++) {
    let oui = false;
    if (!a.kind[i]) { const x = c.hx[i], y = c.hy[i]; oui = gene(x, y) || gene(x + 0.7, y) || gene(x - 0.7, y) || gene(x, y + 0.7) || gene(x, y - 0.7); }
    else for (let s = 0; s <= a.len[i] + 0.5 && !oui; s += 0.5) for (let k = -2; k <= 2 && !oui; k++) { const v = a.lat[i] + k * (DV_MAX + 0.7) / 2; oui = gene(a.ax[i] + a.ux[i] * s - a.uy[i] * v, a.ay[i] + a.uy[i] * s + a.ux[i] * v); }
    if (oui) l.push(i);
  }
  return l;
}
/** Vitesse d'avance (m/s) de la personne d'ambiance i : celle des marcheurs en marche, 0 sinon. */
export const ambSpeed = (c: AmbCrowd, i: number) => c.amb.kind[i] && c.loop[i] === A_WALK ? c.amb.v[i] || AMB_V : 0;
