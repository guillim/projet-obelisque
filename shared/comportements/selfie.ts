// But « selfie » (T43) : seul ou en petit groupe, on va devant un monument, on lui tourne le dos, téléphone levé à bout de bras (les autres
// se serrent contre qui le tient), une pose de quelques secondes, parfois une seconde photo, puis on repart. Bousculé, frappé, câliné ou à
// terre : la pose cesse. Seul, il se tente à la place d'un regard possible (regarder.ts) ; un meneur de groupe le tente de temps en temps.
import * as det from '../maths';
import { STAGE, STAGE_FRONT } from '../concert';
import { collideStatics, makeWalker } from '../walker';
import { PED_ZONES, type Prop, ROSTRAL, STATICS } from '../world';
import { type Ped, type PedGo, zoneAt } from '../peds';
import { type But, type Goals, leader, type Pas, P_WAIT, P_WALK, rnd, steady } from './etat';
import { K_LOOK, QUAI, SIGHTS } from './regarder';
import { drop } from './trottoir';
import { marcheLibre } from './voie';

export const K_SELFIE = 4;
/** Lieux d'un selfie : les monuments regardés, les colonnes rostrales, la scène du concert, le camion à crêpes (centre, rayon de recul). */
const SELFIE_AT = [...SIGHTS, ...ROSTRAL.map(([x, y]) => ({ x, y, r: 2.2 })), { x: STAGE.x, y: STAGE_FRONT, r: 6 },
  ...STATICS.filter(s => s.tag === 'truck').slice(0, 1).map(s => ({ x: s.x, y: s.y, r: 4.5 }))];
/** Avec le côté du fleuve (T129, B120, regarder.ts) : le promeneur pose sur le trottoir sud, dos à la Seine, à 2 à 5,5 m de la limite
 *  jouable, soit 12 à 15,6 m du parapet dessiné (decor/sud.ts), au-delà de la promenade du quai où l'on ne va pas. */
const LIEUX = [SELFIE_AT, QUAI];
const SEL_UP = 0.9, SEL_DOWN = 0.8, SEL_END = 1.3;   // s : sortir le téléphone en se tournant ; le baisser entre deux photos ; regarder la photo avant de repartir
const HUDDLE = 0.62, PUSHED = 0.4;                  // m : écart latéral d'un voisin serré (épaule contre épaule : deux corps ne s'approchent pas plus) ; bousculé de plus que cela, la pose cesse
const clear = (x: number, y: number) => { const w = makeWalker(x, y, 0); collideStatics(w); return det.hypot(w.x - x, w.y - y) < 0.02; };
/** Place d'un voisin serré contre qui tient le téléphone (dos au monument, cap fh) : à côté, un peu en retrait. */
const huddleAt = (x: number, y: number, fh: number, side: number) => [x - det.sin(fh) * HUDDLE * side - det.cos(fh) * 0.08, y + det.cos(fh) * HUDDLE * side - det.sin(fh) * 0.08];
/** Étape du selfie à l'instant t de la pose (s) : 1 téléphone en main, 2 bras levé ; 0 fini. */
function selfieStage(g: Goals, i: number, t: number): number {
  const a = g.sa[i]; if (t < SEL_UP) return 1; t -= SEL_UP;
  if (t < a) return 2; t -= a;
  if (g.sn[i] > 1) { if (t < SEL_DOWN) return 1; t -= SEL_DOWN; if (t < a * 0.8) return 2; t -= a * 0.8; }
  return t < SEL_END ? 1 : 0;
}
/** Selfie : un point devant un lieu proche (moins de 40 m), dans la zone du promeneur, libre pour lui et pour les voisins de son groupe. */
function beginSelfie(g: Goals, peds: Ped[], i: number, props?: Prop[]): boolean {
  if (!g.selfie) return false;
  const p = peds[i], s = p.st, z = PED_ZONES[p.zone], pts: number[][] = [], mates = leader(p, i) ? peds.filter(q => q.lead === i).length : 0;
  for (const L of LIEUX) for (const m of L) {
    const dx = s.x - m.x, dy = s.y - m.y, d = det.hypot(dx, dy) || 1; if (d > 40) continue;
    const a = 0.7 * (rnd(g) - 0.5), ca = det.cos(a), sa = det.sin(a), q = m.r + 1.2 + rnd(g) * 3.5;
    const x = m.x + (dx * ca - dy * sa) / d * q, y = m.y + (dx * sa + dy * ca) / d * q, fh = det.atan2(y - m.y, x - m.x);
    if (x < z[0] || x > z[1] || y < z[2] || y > z[3] || !clear(x, y)) continue;
    if (mates && ![1, -1].every(sd => { const [hx, hy] = huddleAt(x, y, fh, sd); return clear(hx, hy) && zoneAt(hx, hy) === p.zone; })) continue;
    pts.push([x, y, fh]);
  }
  if (!pts.length) return false;
  const c = pts[Math.floor(rnd(g) * pts.length)];
  if (!marcheLibre(s.x, s.y, c[0], c[1], props, z)) return false;
  for (let j = 0; j < peds.length; j++) if (peds[j].lead === i) g.hs[j] = 0;           // les voisins choisiront leur côté à l'arrivée
  g.kind[i] = K_SELFIE; g.ph[i] = P_WALK; g.x[i] = c[0]; g.y[i] = c[1]; g.fx[i] = c[2]; g.t[i] = 0; g.stuck[i] = 0;
  g.sn[i] = rnd(g) < 0.4 ? 2 : 1; g.sa[i] = 2.6 + rnd(g) * 1.6;
  return true;
}
/** Selfie de groupe : chaque voisin du meneur i, debout, libre et à moins de 4 m, vient se serrer à côté de lui, tourné comme lui. */
function huddle(g: Goals, peds: Ped[], i: number, shown: number, go: (PedGo | null)[], busy?: (i: number) => boolean): void {
  let taken = 0;
  for (let j = 0; j < shown; j++) {
    const q = peds[j]; if (q.lead !== i || go[j] || busy?.(j) || !steady(q, j)) continue;
    if (det.hypot(q.st.x - peds[i].st.x, q.st.y - peds[i].st.y) > 4) continue;
    // Côté (1 : à gauche du meneur tourné vers fh) : choisi une fois, celui où le voisin se trouve déjà ; l'autre voisin prend l'autre côté
    if (!g.hs[j]) { const lat = (q.st.y - g.y[i]) * det.cos(g.fx[i]) - (q.st.x - g.x[i]) * det.sin(g.fx[i]); g.hs[j] = taken === 0 ? (lat >= 0 ? 1 : -1) : -taken; }
    const sd = g.hs[j]; taken = sd;
    const [hx, hy] = huddleAt(g.x[i], g.y[i], g.fx[i], sd), dx = hx - q.st.x, dy = hy - q.st.y, d = det.hypot(dx, dy);
    const o = g.gos[j]; o.dx = d > 0.01 ? dx / d : 0; o.dy = d > 0.01 ? dy / d : 0; o.speed = d > 0.12 ? Math.min(1.2, 0.3 + d * 1.5) : 0; o.fh = g.fx[i]; o.keep = true; o.sep = true; go[j] = o;   // sep : il contourne le meneur et ne le traverse pas
    if (d < 0.3) g.hd[j] = sd;                                                     // serré : il penche vers le meneur (à sa droite s'il est à gauche du meneur)
  }
}
/** Dos au lieu, téléphone sorti, levé, une ou deux photos. */
function attente({ g, peds, i, p, shown, go, busy, dt }: Pas): boolean {
  const s = p.st, st = selfieStage(g, i, g.t[i] += dt);
  if (det.hypot(s.x - g.x[i], s.y - g.y[i]) > PUSHED) { drop(g, i, p, 8 + rnd(g) * 8); return false; }   // bousculé : la pose cesse
  if (!st) { g.selfies++; drop(g, i, p, 15 + rnd(g) * 25); return false; }
  g.sf[i] = st; huddle(g, peds, i, shown, go, busy);
  return true;
}

export const SELFIE: But = {
  kind: K_SELFIE,
  // Seul : à la place d'un regard possible, 60 % des tirages ; en groupe : une fois sur trois environ
  aLaPlace: K_LOOK, quand: u => u < 0.6,
  groupe: { p: 0.35, actif: g => g.selfie },
  debut: c => beginSelfie(c.g, c.peds, c.i, c.props),
  // il pose là où il s'arrête
  arrive: (g, i, s) => { g.x[i] = s.x; g.y[i] = s.y; },
  attente,
  cap: (g, i) => g.fx[i],
  // en pose : les voisins qui se serrent ne le repoussent pas (sinon il se croirait bousculé)
  ecarte: (g, i) => g.ph[i] !== P_WAIT,
};
