// Témoins d'un coup (T316) : qui a vu quelqu'un en frapper un autre garde ses distances avec l'auteur pendant une minute, plus loin
// quand l'auteur a fait plusieurs victimes. Chacun s'écarte par ses propres pas, après son propre temps de réaction, plus lentement
// qu'un coureur : promeneurs (consigne de marche), foule debout (écart à sa place), marcheurs d'ambiance (contournement plus large).
// Déterministe, sans rendu, sans tirage ; rien n'est calculé tant que personne n'a frappé. Local à chaque téléphone.
// Personnes désignées par un entier : promeneur, moi ou autre joueur par sa clé de corps ; personne de la foule par FOULE + son rang.
import * as det from '../maths';
import { SPEC_N, SPEC_R, specX, specY, type Crowd } from '../concert';
import type { AmbCrowd } from '../ambiance';
import { type Ped, type PedGo, zoneAt } from '../peds';
import { mobilierPres, PED_ZONES, propNearest, staticGap, STATICS, staticZ, surfaceAt, type Prop } from '../world';
import { crosses } from '../walker';
import { inTruck } from '../camion';
import { margeAire } from '../zones';
import { FLY_NONE } from '../balloon';

export const VUE = 10;                   // m : au-delà, on n'a rien vu
export const YEUX = 1.6;                 // m : un objet fixe plus bas ne cache rien
export const DUREE = 60;                 // s : distance gardée après avoir vu
export const VICTIMES_S = 120;           // s : une victime compte ce temps dans le rayon
export const R_UNE = 3, R_PLUS = 1.5, R_MAX = 6;   // m : une victime, chaque victime différente de plus, plafond
export const PAS = 1.5;                  // m/s : pas d'un promeneur qui s'écarte (le joueur court à 6,2)
export const CONCERT_ECART = 0.7, CONCERT_R = 2;   // m : au concert, faute de place
export const MARCHEUR_R = 1.7;           // m : un marcheur passe au large sans sortir de son couloir (ambiance.ts, DV_MAX 1,8)
export const FOULE = 1000;
const MARGE = 1;                         // m : hystérésis avant de revenir

export interface Point { x: number; y: number }
interface Auteur { victimes: Map<number, number>; temoins: Map<number, number> }   // personne -> heure de fin
/** mode : 0 temps de réaction, 1 il s'écarte, 2 il regarde. a : auteur dont il s'écarte ; ang : biais de la direction tenue. */
interface Etat { mode: number; a: number; t: number; ang: number; deja: boolean; go: PedGo }
export interface Temoins { h: number; /** pas de foule comptés (tranches) */ pas: number; auteurs: Map<number, Auteur>; peds: Map<number, Etat>; foule: Map<number, Etat> }
export const makeTemoins = (): Temoins => ({ h: 0, pas: 0, auteurs: new Map(), peds: new Map(), foule: new Map() });

/** Un objet fixe d'au moins YEUX cache-t-il le second point du premier ? (aussi T401 : ce que je vois) */
export const hauts = (x0: number, y0: number, x1: number, y1: number): boolean => {
  for (let i = 0; i < STATICS.length; i++) if (staticZ(STATICS[i]) >= YEUX && crosses(STATICS[i], x0, y0, x1, y1)) return true;
  return false;
};

/** Un coup (ou une prise) porte : `auteur` sur `victime`, l'auteur étant en (x, y). chacun donne les personnes debout alentour.
 *  Rendre un coup n'est pas une agression : la victime avait frappé l'auteur, ou un de ses alliés. Vrai si c'en est une. */
export function agression(T: Temoins, auteur: number, victime: number, x: number, y: number,
  chacun: (voit: (id: number, x: number, y: number) => void) => void, allie?: (a: number, b: number) => boolean): boolean {
  if (auteur === victime) return false;
  const v = T.auteurs.get(victime);
  if (v) for (const [w, fin] of v.victimes) if (fin > T.h && (w === auteur || allie?.(auteur, w))) return false;
  let a = T.auteurs.get(auteur); if (!a) T.auteurs.set(auteur, a = { victimes: new Map(), temoins: new Map() });
  a.victimes.set(victime, T.h + VICTIMES_S);
  chacun((id, px, py) => { if (id !== auteur && id !== victime && det.hypot(px - x, py - y) <= VUE && !hauts(px, py, x, y)) a.temoins.set(id, T.h + DUREE); });
  return true;
}
/** Distance que gardent les témoins de `auteur` (m), 0 s'il n'a frappé personne. */
export function rayon(T: Temoins, auteur: number): number {
  const a = T.auteurs.get(auteur);
  return a && a.victimes.size ? Math.min(R_MAX, R_UNE + R_PLUS * (a.victimes.size - 1)) : 0;
}
/** Le temps passe : on oublie. À appeler une fois par pas, avant pasPromeneurs et pasFoule. */
export function oublier(T: Temoins, dt: number): void {
  if (!T.auteurs.size) return;
  T.h += dt;
  for (const [k, a] of T.auteurs) {
    for (const [id, fin] of a.victimes) if (fin <= T.h) a.victimes.delete(id);
    for (const [id, fin] of a.temoins) if (fin <= T.h) a.temoins.delete(id);
    if (!a.victimes.size && !a.temoins.size) T.auteurs.delete(k);
  }
}

export interface Contexte {
  /** Position du corps d'un auteur ; null : il n'est plus à pied ici. */
  ou: (auteur: number) => Point | null;
  props: Prop[];
  /** Ne s'écarte pas de cet auteur (son ami, un bagarreur qui le poursuit…). */
  reste?: (id: number, auteur: number) => boolean;
}
// a : clé de l'auteur, négative pour moi et les autres joueurs
const vu = { a: 0, x: 0, y: 0, r: 0, d: 0 };
/** L'auteur le plus proche dont `id` a vu un coup (dans `vu`) ; false s'il n'y en a pas. La victime, elle, a sa propre réaction. */
function craint(C: Contexte, id: number, x: number, y: number): boolean {
  let oui = false;
  for (let n = 0; n < nActifs; n++) {
    const q = actifs[n];
    if (!q.a.temoins.has(id) || q.a.victimes.has(id)) continue;
    const d = det.hypot(x - q.x, y - q.y);
    // `reste` est le plus cher : seulement pour un auteur qui compterait
    if ((oui && d - q.r >= vu.d - vu.r) || C.reste?.(id, q.k)) continue;
    oui = true; vu.a = q.k; vu.x = q.x; vu.y = q.y; vu.r = q.r; vu.d = d;
  }
  return oui;
}
// La part de chaque auteur (position, rayon), calculée une fois par pas et non une fois par témoin
const actifs: { k: number; a: Auteur; x: number; y: number; r: number }[] = [];
let nActifs = 0;
function relever(T: Temoins, C: Contexte): void {
  nActifs = 0;
  for (const [k, a] of T.auteurs) {
    const r = rayon(T, k), p = r ? C.ou(k) : null; if (!p) continue;
    const q = actifs[nActifs] ??= { k, a, x: 0, y: 0, r };
    q.k = k; q.a = a; q.x = p.x; q.y = p.y; q.r = r; nActifs++;
  }
}

const pres: Prop[] = [], q = { x: 0, y: 0 }, fixes: typeof STATICS = [];
/** Peut-on aller tout droit de (x0, y0) à (x1, y1) ? Ni décor, ni mobilier ou barrière, ni camion, ni chaussée, ni hors de l'aire. */
export function libre(x0: number, y0: number, x1: number, y1: number, r: number, props: Prop[]): boolean {
  const L = det.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 0.2));
  // le décor fixe autour du trajet, trié une fois et non à chaque point
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, large = 60 + L / 2;
  fixes.length = 0;
  for (let i = 0; i < STATICS.length; i++) { const s = STATICS[i]; if (Math.abs(s.x - mx) < large && Math.abs(s.y - my) < large) fixes.push(s); }
  for (let k = 1; k <= n; k++) {
    const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
    if (margeAire(x, y) < r || inTruck(x, y) || surfaceAt(x, y) === 'road') return false;
    for (let i = 0; i < fixes.length; i++) { const s = fixes[i]; if (Math.abs(s.x - x) < 60 && Math.abs(s.y - y) < 60 && staticGap(s, x, y) < r) return false; }
    for (let i = 0, m = mobilierPres(props, x, y, 2.5, pres); i < m; i++) { propNearest(pres[i], x, y, q); if (det.hypot(q.x - x, q.y - y) < pres[i].r + r) return false; }
  }
  return true;
}
const BIAIS = [0, 0.8, -0.8, 1.6, -1.6];
const retard = (id: number) => { const u = id * 0.6180339; return 0.2 + 0.6 * (u - Math.floor(u)); };
const etat = (a: number, id: number): Etat => ({ mode: 0, a, t: retard(id), ang: 0, deja: false, go: { dx: 0, dy: 0, speed: 0, sep: true, keep: true } });
const debout = (p: Ped) => p.down <= 0 && p.stag <= 0 && p.tk === 0 && p.lull <= 0 && p.tilt === 0 && p.duo === 0 && p.lg.dur === 0 && p.lock <= 0 && p.sur <= 0 && p.fly.ph === FLY_NONE;

/** Les n premiers promeneurs : une consigne pour qui s'écarte ou regarde, là où go est libre. Un sorti de la foule garde la sienne. */
export function pasPromeneurs(T: Temoins, C: Contexte, peds: readonly Ped[], n: number, go: (PedGo | null)[], dt: number): void {
  if (!T.auteurs.size && !T.peds.size) return;
  relever(T, C);
  for (let i = 0; i < n; i++) {
    const p = peds[i], s = p.st;
    const z = PED_ZONES[zoneAt(s.x, s.y)];
    if (go[i] || !debout(p) || !z || !craint(C, i, s.x, s.y)) { T.peds.delete(i); continue; }
    let e = T.peds.get(i);
    if (!e) { if (vu.d >= vu.r) continue; T.peds.set(i, e = etat(vu.a, i)); }
    const g = e.go;
    if (e.mode === 0) {
      if (vu.d >= vu.r && !e.deja) { T.peds.delete(i); continue; }
      e.t -= dt; if (e.t <= 0) e.mode = 1;
    }
    if (e.mode === 2 && vu.d < vu.r - 0.3) { e.mode = 0; e.t = retard(i); }
    if (e.mode === 1) {
      if (vu.d >= vu.r + 0.3) e.mode = 2;
      else {
        const cap = det.atan2(s.y - vu.y, s.x - vu.x), cote = i & 1 ? 1 : -1;
        let ok = false;
        for (let k = -1; k < BIAIS.length && !ok; k++) {
          const b = k < 0 ? e.ang : BIAIS[k] * cote, dx = det.cos(cap + b), dy = det.sin(cap + b);
          const px = s.x + dx * 0.7, py = s.y + dy * 0.7;
          // il reste dans sa zone piétonne (stepPeds l'y tient) : un pas vers le bord ne mènerait nulle part
          if (px >= z[0] && px <= z[1] && py >= z[2] && py <= z[3] && libre(s.x, s.y, px, py, 0.3, C.props)) { ok = true; e.ang = b; e.deja = true; g.dx = dx; g.dy = dy; g.speed = PAS; g.fh = undefined; }
        }
        if (ok) { go[i] = g; continue; }
        e.mode = 2; e.deja = true;
      }
    }
    if (e.mode === 2 && vu.d >= vu.r + MARGE) { T.peds.delete(i); continue; }
    if (e.mode === 0 && !e.deja) continue;
    g.dx = g.dy = g.speed = 0; g.fh = det.atan2(vu.y - s.y, vu.x - s.x); go[i] = g;
  }
}

/** La place (x, y) est-elle prise, ou promise à un autre qui s'écarte ? */
function prise(c: Crowd, i: number, x: number, y: number): boolean {
  const m = 2 * SPEC_R;
  for (let j = 0; j < c.n; j++) {
    if (j === i || c.out[j]) continue;
    if (Math.abs(specX(c, j) - x) < m && Math.abs(specY(c, j) - y) < m && det.hypot(specX(c, j) - x, specY(c, j) - y) < m) return true;
    const px = c.hx[j] + c.ecart!.x[j], py = c.hy[j] + c.ecart!.y[j];
    if (Math.abs(px - x) < m && Math.abs(py - y) < m && det.hypot(px - x, py - y) < m) return true;
  }
  return false;
}
/** Choisit où la personne i de la foule va se mettre (écart à sa place), à l'opposé de l'auteur en (ax, ay) ; false : faute de place. */
function choisir(c: Crowd, i: number, ax: number, ay: number, r: number, cap: number, props: Prop[]): boolean {
  const x = specX(c, i), y = specY(c, i), hx = c.hx[i], hy = c.hy[i], d0 = det.hypot(x - ax, y - ay), a0 = det.atan2(y - ay, x - ax), cote = i & 1 ? 1 : -1;
  for (const part of [1, 0.6, 0.35]) for (const b of BIAIS) {
    let ox = ax + det.cos(a0 + b * cote) * (r + 0.3) - hx, oy = ay + det.sin(a0 + b * cote) * (r + 0.3) - hy;
    const l = det.hypot(ox, oy), max = cap * part; if (l > max) { ox *= max / l; oy *= max / l; }
    const tx = hx + ox, ty = hy + oy;
    if (det.hypot(tx - ax, ty - ay) < d0 + 0.2 || prise(c, i, tx, ty) || !libre(x, y, tx, ty, SPEC_R, props)) continue;
    c.ecart!.x[i] = ox; c.ecart!.y[i] = oy; c.act[i] = 1; return true;
  }
  return false;
}

const TRANCHES = 4;                      // la foule est revue par quarts : une décision tous les 4 pas, le déplacement à chaque pas
const CHOIX_PAS = 3;                     // places cherchées par pas au plus (la recherche est le plus cher) ; les autres au tour suivant

/** La foule : qui est debout s'écarte par ses pas (stepCrowd l'y mène, puis le ramène) ; les marcheurs passent plus au large. */
export function pasFoule(T: Temoins, C: Contexte, c: AmbCrowd | Crowd, dt: number): void {
  const amb = (c as AmbCrowd).amb;
  if (!T.auteurs.size && !T.foule.size) { if (c.ecart) { c.ecart = undefined; if (amb) amb.large = undefined; } return; }
  const e0 = c.ecart ??= { x: new Float32Array(c.n), y: new Float32Array(c.n) };
  if (amb && !amb.large) amb.large = (i, x, y) => {
    for (const [k, a] of T.auteurs) {
      const p = a.temoins.has(FOULE + i) && !a.victimes.has(FOULE + i) && !C.reste?.(FOULE + i, k) ? C.ou(k) : null;
      if (p && Math.abs(p.x - x) < 0.6 && Math.abs(p.y - y) < 0.6) return Math.min(MARCHEUR_R, rayon(T, k));
    }
    return 0;
  };
  relever(T, C);
  const tour = T.pas++ % TRANCHES; let choix = CHOIX_PAS;
  // les témoins debout qui n'ont pas encore réagi, puis ceux qui sont en train
  for (const a of T.auteurs.values()) for (const id of a.temoins.keys()) {
    const i = id - FOULE;
    // les places de réserve d'une zone changent de personne : elles n'ont pas de souvenir ici (T315)
    if (i < 0 || (i + tour) % TRANCHES || i >= (amb?.fin ?? c.n) || T.foule.has(i) || amb?.kind[i] || c.assis?.[i] || c.out[i]) continue;
    if (craint(C, id, specX(c, i), specY(c, i)) && vu.d < (i < (c.n0 ?? SPEC_N) ? Math.min(vu.r, CONCERT_R) : vu.r)) T.foule.set(i, etat(vu.a, id));
  }
  for (const [i, e] of T.foule) {
    const concert = i < (c.n0 ?? SPEC_N);
    const fin = () => { e0.x[i] = e0.y[i] = 0; c.act[i] = 1; T.foule.delete(i); };
    if (c.out[i] || !nActifs) { fin(); continue; }
    if ((i + tour) % TRANCHES) continue;
    if (!craint(C, FOULE + i, specX(c, i), specY(c, i))) { fin(); continue; }
    const r = concert ? Math.min(vu.r, CONCERT_R) : vu.r;
    if (e.mode === 0) {
      // l'auteur est passé avant la fin du temps de réaction : personne ne bouge
      if (vu.d >= r && !e.deja) { fin(); continue; }
      e.t -= dt * TRANCHES; if (e.t > 0 || !choix) continue;
      choix--;
      if (choisir(c, i, vu.x, vu.y, r, concert ? CONCERT_ECART : r + 0.5, C.props)) { e.mode = 1; e.deja = true; e.t = 1; } else if (e.deja) { e.mode = 1; e.t = 1; } else fin();
      continue;
    }
    if (det.hypot(c.hx[i] - vu.x, c.hy[i] - vu.y) > r + MARGE) { fin(); continue; }
    // l'auteur est revenu sur lui : il se déplace encore, après un nouveau temps de réaction
    e.t = Math.max(0, e.t - dt * TRANCHES);
    if (e.t === 0 && vu.d < r - 1) { e.mode = 0; e.t = retard(FOULE + i); }
  }
}
