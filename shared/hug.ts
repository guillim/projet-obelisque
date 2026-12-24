// Câlin à la vraie distance, face à face (T33b, repris de T16/B20 de la branche du 17 déc. et réécrit pour tous les corps).
// Une seule règle pour tout le monde (joueur, autre joueur, promeneur, ami), qu'il câline ou qu'il soit câliné : au départ du geste,
// chaque corps que CE téléphone déplace fixe son but (hugGoal) d'après les deux positions, marche vers lui pendant HUG_STEP_S (hugStep) et se
// tourne vers l'autre en HUG_TURN_S au plus (hugTurn). Les deux se rejoignent à HUG_DIST entre les centres ; celui qui câline fait la plus
// grande part du chemin. Le but est figé : chaque téléphone voit l'autre avec ~130 ms de retard, un partage recalculé à chaque pas ferait
// avancer les deux de trop. Un obstacle (décor, voiture, bord de la carte) arrête le corps : il ne traverse rien, le couple reste plus loin.
import * as det from './maths';
// Étreinte (T76) : le dernier pas du rapprochement les serre, corps droits : HUG_NEAR entre les centres le long de l'axe, et chacun d'un demi
// HUG_SIDE vers sa gauche (un pied de chacun entre ceux de l'autre, les têtes côte à côte), sur le même but figé, d'une loi douce (hugNear)
// qui finit HUG_NEAR_S1 après le début : l'arrivée ralentit au lieu de s'arrêter net. Seulement pendant le geste, et seulement si le corps
// a pu rejoindre sa place.
// Le cap suit : chacun reste face à l'axe, pas au centre de l'autre (hugSkew). À la fin du geste rien ne recule d'un coup : la séparation
// ordinaire des corps reprend, à une vitesse qui part de zéro (hugApart).
import type { CarState } from './car';
import { HUG_MS } from './proto';
import { stepWalker, type WalkerConfig, type WalkerState } from './walker';
/** Ce qui déplace le corps : stepWalker au sol ; sur un dessus (B247), la marche de là-haut (escalade.ts, marcherLaHaut). */
type Pas = typeof stepWalker;

export const HUG_DIST = 0.45;          // m : distance entre les centres à la fin du rapprochement
export const HUG_NEAR = 0.33;          // m : distance entre les centres pendant l'étreinte, le long de l'axe (poitrines qui se touchent)
export const HUG_SIDE = 0.1;           // m : décalage de côté entre les deux pendant l'étreinte (chacun la moitié, vers sa gauche)
export const HUG_STEP_S = 0.3;         // s : durée du rapprochement
export const HUG_NEAR_S0 = 0.05, HUG_NEAR_S1 = 0.36;   // s : début et fin du resserrement (il se fond dans le rapprochement)
export const HUG_NEAR_MAX = 0.25;      // m : au-delà de cet écart à sa place, le corps (arrêté par un obstacle, ou poussé) ne se resserre pas
export const HUG_APART_V = 1.2;        // m/s : vitesse à laquelle les deux se séparent après le geste
export const HUG_APART_S = 0.25;       // s : temps mis à atteindre cette vitesse
export const HUG_PART = 0.55;          // m : écart où deux promeneurs relâchés cessent de s'écarter (ils ne tolèrent pas moins de 0,5 m entre eux)
export const HUG_PART_S = 0.45;        // s : temps que cela prend au plus ; le promeneur qui a câliné attend d'autant avant de repartir
export const HUG_TURN_S = 0.25;        // s : un demi-tour complet au plus
export const HUG_LEAD_SHARE = 0.7;     // part du chemin faite par celui qui câline (l'autre fait le reste)
export const HUG_STEP_V = 5;           // m/s : vitesse plafonnée (petite foulée)
// s : durée du geste (bras, stick du joueur gelé). 0,9 s avant T76 : le pas d'arrivée se pose vers 0,8 s (le pied avancé revient sous le
// corps), il ne restait donc aucun temps d'étreinte debout ; 1,5 s en laisse 0,6.
export const HUG_GESTURE_S = 1.5;
const HUG_CFG: WalkerConfig = { speed: 5, accel: 1e4 };   // la vitesse est posée d'un coup, stepWalker garde décor, voitures et bords

// Câliné, quel que soit le corps : engourdi HUG_MS sur place.
export function lullBody(b: { lull: number; st: { vx: number; vy: number } }): void { b.lull = HUG_MS / 1000; b.st.vx = b.st.vy = 0; }
const doux = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
/** Part du resserrement à l'âge du geste (s) : 0 jusqu'à HUG_NEAR_S0, 1 à partir de HUG_NEAR_S1. */
export const hugNear = (age: number): number => doux((age - HUG_NEAR_S0) / (HUG_NEAR_S1 - HUG_NEAR_S0));
/** Vitesse (m/s) à laquelle l'écart peut grandir, `since` secondes après la fin du geste. */
export const hugApart = (since: number): number => HUG_APART_V * doux(since / HUG_APART_S);
/** Angle (rad) à ajouter à la direction de l'autre, à `d` m, pour rester face à l'axe du couple quand les deux sont décalés de côté. */
export const hugSkew = (d: number, age: number): number => det.asin(Math.min(0.9, HUG_SIDE * hugNear(age) / Math.max(d, 1e-3)));
// But figé : la place à HUG_DIST (x, y), l'axe vers l'autre (ux, uy) et ce qu'il reste à avancer pour l'étreinte (a)
export interface HugGoal { x: number; y: number; ux: number; uy: number; a: number }

export function hugGoal(s: { x: number; y: number }, tx: number, ty: number, lead: boolean): HugGoal {
  const dx = tx - s.x, dy = ty - s.y, d = det.hypot(dx, dy); if (d < 1e-3) return { x: s.x, y: s.y, ux: 0, uy: 0, a: 0 };
  const part = lead ? HUG_LEAD_SHARE : 1 - HUG_LEAD_SHARE, k = Math.max(0, d - HUG_DIST) * part / d;
  return { x: s.x + dx * k, y: s.y + dy * k, ux: dx / d, uy: dy / d, a: Math.max(0, Math.min(d, HUG_DIST) - HUG_NEAR) * part };
}

/** Câlin entre deux joueurs : le serveur joint au message la position qu'il connaît des deux (x, y : qui câline ; x2, y2 : l'autre), la même sur
 *  tous les téléphones. Chacun en tire le but de son joueur : une seule place et un seul axe, quels que soient les retards et la vitesse. */
export const hugGoalNet = (m: { x: number; y: number; x2: number; y2: number }, lead: boolean): HugGoal =>
  lead ? hugGoal(m, m.x2, m.y2, true) : hugGoal({ x: m.x2, y: m.y2 }, m.x, m.y, false);

/** Place du corps dans l'étreinte (ce que les autres téléphones montrent d'un promeneur qui câline, là où il s'arrêtera). */
export const hugPlace = (g: HugGoal): HugGoal => ({ ...g, x: g.x + g.ux * g.a - g.uy * HUG_SIDE / 2, y: g.y + g.uy * g.a + g.ux * HUG_SIDE / 2 });

// Un pas de simulation : pendant les HUG_STEP_S premières secondes (age : secondes depuis le début du geste), marche vers sa place dans
// l'étreinte (but avancé de `a` le long de l'axe et d'un demi HUG_SIDE vers la gauche, pesés par hugNear) ; ensuite il la suit, puis reste immobile.
// Retourne la vitesse (m/s), pour l'allure du personnage (les pieds avancent au lieu de glisser).
export function hugStep(s: WalkerState, g: HugGoal, age: number, dt: number, cars: readonly CarState[], pas: Pas = stepWalker): number {
  const w = hugNear(age), k = g.a * w, l = HUG_SIDE / 2 * w;
  const dx = g.x + g.ux * k - g.uy * l - s.x, dy = g.y + g.uy * k + g.ux * l - s.y, d = det.hypot(dx, dy);
  let v = 0;
  if (d > 1e-4 && (age < HUG_STEP_S || d < HUG_NEAR_MAX)) v = Math.min(HUG_STEP_V, d / Math.max(dt, HUG_STEP_S - age));
  if (v <= 0) { s.vx = s.vy = 0; return 0; }
  HUG_CFG.speed = v; const h = s.h;
  pas(s, dx / d, dy / d, HUG_CFG, cars, dt); s.h = h;
  return det.hypot(s.vx, s.vy);
}

// Relâché : un pas d'écartement, loin de (ox, oy), à la moitié de hugApart (l'autre corps fait l'autre moitié) ; décor, voitures et bords gardés.
export function hugPart(s: WalkerState, ox: number, oy: number, since: number, dt: number, cars: readonly CarState[], pas: Pas = stepWalker): void {
  const dx = s.x - ox, dy = s.y - oy, d = det.hypot(dx, dy), v = hugApart(since) / 2;
  if (d < 1e-3 || v <= 0) return;
  HUG_CFG.speed = v; const h = s.h;
  pas(s, dx / d, dy / d, HUG_CFG, cars, dt); s.h = h; s.vx = s.vy = 0;
}

// Tourne le cap vers (tx, ty), au plus un demi-tour en HUG_TURN_S ; `age` (s, depuis le début du geste) : face à l'axe du couple pendant l'étreinte.
export function hugTurn(s: { x: number; y: number; h: number }, tx: number, ty: number, dt: number, age = 0): void {
  const r = det.hypot(tx - s.x, ty - s.y); if (r < 0.05) return;
  const a = det.atan2(ty - s.y, tx - s.x) + hugSkew(r, age), d = det.atan2(det.sin(a - s.h), det.cos(a - s.h)), m = Math.PI / HUG_TURN_S * dt;
  s.h += Math.max(-m, Math.min(m, d));
}
