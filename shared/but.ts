// Promeneurs qui ont un but (T51) : traverser au passage piéton quand aucune voiture n'approche (attendre au bord du trottoir,
// puis presser le pas), ou aller regarder un monument ou le concert et y rester un moment, face à lui. Les décisions sont
// peu coûteuses et déterministes (graine, horloge de la simulation) ; elles passent par les consignes PedGo des promeneurs, comme
// la file du camion à crêpes (crepes.ts) : qui agit, tombe, titube, est câliné ou masqué abandonne son but sur-le-champ.
// Seuls les promeneurs seuls y prennent part (les groupes marchent ensemble et bavardent à leurs pauses, peds.ts), sauf le selfie (T43) :
// seul ou en petit groupe, on va devant un monument, on lui tourne le dos, téléphone levé à bout de bras (les autres se serrent contre
// qui le tient), une pose de quelques secondes, parfois une seconde photo, puis on repart. Bousculé, frappé, câliné ou à terre : la pose cesse.
import { PARIS_CROSSINGS } from './marks-data';
import { STAGE, STAGE_FRONT } from './concert';
import { VENDOR } from './crepes';
import { collideStatics, makeWalker } from './walker';
import { PED_ZONES, ROSTRAL, STATICS, surfaceAt } from './world';
import { FLY_NONE } from './balloon';
import { type Ped, type PedGo, zoneAt } from './peds';

/** Un passage piéton : points d'attente A et B sur les deux trottoirs (zones piétonnes za et zb). */
export interface Cross { ax: number; ay: number; bx: number; by: number; cx: number; cy: number; len: number; za: number; zb: number }

const V_STROLL = 1.15, V_HURRY = 1.9;      // m/s : en promenade vers son but ; en traversant la chaussée
const CLEAR_T = 1.2;                       // s : la voie doit rester libre aussi longtemps avant de s'engager
const WAIT_MAX = 45;                       // s : après quoi il renonce à traverser
const SEE = 8, SEE_V = 0.8, ON_ROAD = 3;   // m : une voiture à moins de SEE + SEE_V × sa vitesse du passage arrête ; sur la ligne même (ON_ROAD)
const GAP = 3.2;                           // m : en traversant, il s'arrête devant une voiture plus proche que cela
const HOLD_MAX = 6;                        // s arrêté en pleine traversée devant une voiture : il renonce et regagne le trottoir le plus proche
const STUCK_T = 6;                         // s sans avancer : il abandonne
const MEET = 0.7;                          // m : arrivé

/** Passages dont les deux extrémités touchent une zone piétonne et dont le tracé ne rencontre aucun objet fixe. */
export const PEDX: Cross[] = (() => {
  const out: Cross[] = [], w = makeWalker(0, 0, 0);
  for (const poly of PARIS_CROSSINGS) {
    let best = 1e9, ang = 0, um = 0, vm = 0, du = 0, dv = 0;
    for (let k = 0; k < 60; k++) {
      const a = k * Math.PI / 60, c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const [x, y] of poly) { const u = x * c + y * s, v = -x * s + y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      if ((u1 - u0) * (v1 - v0) < best) { best = (u1 - u0) * (v1 - v0); ang = a; um = (u0 + u1) / 2; vm = (v0 + v1) / 2; du = u1 - u0; dv = v1 - v0; }
    }
    const a = du >= dv ? ang : ang + Math.PI / 2, len = Math.max(du, dv), c = Math.cos(ang), s = Math.sin(ang);
    const cx = c * um - s * vm, cy = s * um + c * vm, ux = Math.cos(a), uy = Math.sin(a);
    const end = (sg: number) => { for (let e = 0.6; e < 14; e += 0.4) { const x = cx + sg * ux * (len / 2 + e), y = cy + sg * uy * (len / 2 + e); if (zoneAt(x, y) >= 0 && surfaceAt(x, y) !== 'road') return [x, y, zoneAt(x, y)]; } return null; };
    const A = end(-1), B = end(1); if (!A || !B || A[2] === B[2]) continue;
    let free = true;
    for (let t = 0; t <= 1 && free; t += 0.04) { w.x = A[0] + (B[0] - A[0]) * t; w.y = A[1] + (B[1] - A[1]) * t; const x = w.x, y = w.y; collideStatics(w); if (Math.hypot(w.x - x, w.y - y) > 0.02) free = false; }
    let road = 0; for (let t = 0.1; t < 1; t += 0.2) if (surfaceAt(cx + ux * len * (t - 0.5), cy + uy * len * (t - 0.5)) === 'road') road++;
    if (free && road >= 3) out.push({ ax: A[0], ay: A[1], bx: B[0], by: B[1], cx, cy, len: Math.hypot(B[0] - A[0], B[1] - A[1]), za: A[2], zb: B[2] });
  }
  return out;
})();

/** Lieux regardés : monuments (point de repère et rayon de recul) ; le concert est traité à part. */
const SIGHTS = STATICS.filter(s => s.tag === 'obelisk' || s.tag === 'fountain' || s.tag === 'pavilion').map(s => ({ x: s.x, y: s.y, r: (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + 2.2 }));

export const K_NONE = 0, K_CROSS = 1, K_LOOK = 2, K_RETREAT = 3, K_SELFIE = 4;
export const P_WALK = 0, P_WAIT = 1, P_GO = 2;
export interface Goals {
  n: number; rt: Uint8Array; hold: Float32Array; kind: Uint8Array; ph: Uint8Array; t: Float32Array; cd: Float32Array; stuck: Float32Array; clear: Float32Array;
  x: Float32Array; y: Float32Array; fx: Float32Array; fy: Float32Array; cr: Int16Array; ex: Float32Array; ey: Float32Array; ez: Int16Array;
  gos: PedGo[]; r: number; crossed: number; looked: number;
  /** Selfie (T43) : étape lue par le rendu (0 rien, 1 téléphone en main, 2 bras levé) ; hd : serré contre qui le tient (1 il est à sa droite, -1 à sa gauche) ; hs : côté choisi par un voisin (1 à gauche du meneur) ;
   *  sn : photos prévues (1 ou 2), sa : durée d'une pose (s) ; selfies : selfies menés jusqu'au bout. */
  sf: Uint8Array; hd: Int8Array; hs: Int8Array; sn: Uint8Array; sa: Float32Array; selfies: number;
  /** false : pas de selfie (tests qui isolent les autres buts). */
  selfie: boolean;
}
export function makeGoals(n: number, seed = 5151): Goals {
  const f = () => new Float32Array(n);
  return { n, rt: new Uint8Array(n), hold: f(), kind: new Uint8Array(n), ph: new Uint8Array(n), t: f(), cd: new Float32Array(n).map((_, i) => 4 + (i * 7 % 11)), stuck: f(), clear: f(), x: f(), y: f(), fx: f(), fy: f(), cr: new Int16Array(n), ex: f(), ey: f(), ez: new Int16Array(n),
    gos: Array.from({ length: n }, () => ({ dx: 0, dy: 0, speed: 0, sep: true, keep: true })), r: seed >>> 0 || 1, crossed: 0, looked: 0,
    sf: new Uint8Array(n), hd: new Int8Array(n), hs: new Int8Array(n), sn: new Uint8Array(n), sa: f(), selfies: 0, selfie: true };
}
const rnd = (g: Goals) => (g.r = (g.r * 1664525 + 1013904223) >>> 0) / 4294967296;
/** Corps qui compte pour qui traverse : position et vitesse (m/s). */
export interface Mover { x: number; y: number; v: number; h?: number }

/** Un but peut commencer pour ce promeneur : debout et sans consigne (calm : et seul ; un meneur de groupe ne prend que le selfie). */
const leader = (p: Ped, i: number) => p.grp === i && p.lead < 0;
const calm = (p: Ped, i: number) => p.grp < 0 && p.lead < 0 && steady(p, i);
const steady = (p: Ped, i: number) => i !== VENDOR && p.down <= 0 && p.stag <= 0 && p.tk === 0 && p.lull <= 0 && p.tilt === 0 && p.lg.dur === 0 && p.lock <= 0 && !p.duo && p.fly.ph === FLY_NONE && p.z === 0;

const onRoad = (x: number, y: number) => zoneAt(x, y) < 0 && surfaceAt(x, y) === 'road';
/** Gagne un trottoir : cible = le k-ième point de zone piétonne le plus proche (0 : le plus proche), à 0,5 m du bord de la zone. */
function kerb(g: Goals, i: number, p: Ped, k: number): void {
  let used = 0;
  for (let r = 0; r <= k; r++) {
    let best = 1e9, bi = -1;
    for (let z = 0; z < PED_ZONES.length - 1; z++) {                                  // (la dernière zone est celle du vendeur)
      if (used & (1 << z)) continue; const q = PED_ZONES[z], d = Math.hypot(Math.max(q[0] + 0.5, Math.min(q[1] - 0.5, p.st.x)) - p.st.x, Math.max(q[2] + 0.5, Math.min(q[3] - 0.5, p.st.y)) - p.st.y);
      if (d < best) { best = d; bi = z; }
    }
    used |= 1 << bi;
    if (r === k) { const q = PED_ZONES[bi]; g.x[i] = Math.max(q[0] + 0.5, Math.min(q[1] - 0.5, p.st.x)); g.y[i] = Math.max(q[2] + 0.5, Math.min(q[3] - 0.5, p.st.y)); }
  }
}
function retreat(g: Goals, i: number, p: Ped): void {
  g.kind[i] = K_RETREAT; g.rt[i] = 0; g.stuck[i] = 0; g.hold[i] = 0; kerb(g, i, p, 0);
}
function drop(g: Goals, i: number, p: Ped, cd: number): void {
  // Lâché sur la chaussée (traversée interrompue, coup, câlin) : il regagne un trottoir, par un chemin libre (retreat)
  p.wait = 0.4; g.cd[i] = cd;
  if (onRoad(p.st.x, p.st.y)) { retreat(g, i, p); return; }
  p.tx = p.st.x; p.ty = p.st.y; g.kind[i] = K_NONE;
}
/** La voie est libre pour traverser : aucune voiture sur la ligne du passage, aucune en approche. */
function voieLibre(e: Cross, movers: Mover[]): boolean {
  for (let k = 0; k < movers.length; k++) {
    const m = movers[k], d = Math.hypot(m.x - e.cx, m.y - e.cy);
    if (d < e.len / 2 + ON_ROAD || (m.v > 0.8 && d < e.len / 2 + SEE + SEE_V * m.v)) return false;
  }
  return true;
}

/** Lieux d'un selfie : les monuments regardés, les colonnes rostrales, la scène du concert et le camion à crêpes (centre, rayon de recul). */
const SELFIE_AT = [...SIGHTS, ...ROSTRAL.map(([x, y]) => ({ x, y, r: 2.2 })), { x: STAGE.x, y: STAGE_FRONT, r: 6 },
  ...STATICS.filter(s => s.tag === 'truck').slice(0, 1).map(s => ({ x: s.x, y: s.y, r: 4.5 }))];
const SEL_UP = 0.9, SEL_DOWN = 0.8, SEL_END = 1.3;   // s : sortir le téléphone en se tournant ; le baisser entre deux photos ; regarder la photo avant de repartir
const HUDDLE = 0.62, PUSHED = 0.4;                  // m : écart latéral d'un voisin serré (épaule contre épaule : deux corps ne s'approchent pas plus) ; bousculé de plus que cela, la pose cesse
const clear = (x: number, y: number) => { const w = makeWalker(x, y, 0); collideStatics(w); return Math.hypot(w.x - x, w.y - y) < 0.02; };
/** Place d'un voisin serré contre qui tient le téléphone (dos au monument, cap fh) : à côté, un peu en retrait. */
const huddleAt = (x: number, y: number, fh: number, side: number) => [x - Math.sin(fh) * HUDDLE * side - Math.cos(fh) * 0.08, y + Math.cos(fh) * HUDDLE * side - Math.sin(fh) * 0.08];
/** Étape du selfie à l'instant t de la pose (s) : 1 téléphone en main, 2 bras levé ; 0 fini. */
function selfieStage(g: Goals, i: number, t: number): number {
  const a = g.sa[i]; if (t < SEL_UP) return 1; t -= SEL_UP;
  if (t < a) return 2; t -= a;
  if (g.sn[i] > 1) { if (t < SEL_DOWN) return 1; t -= SEL_DOWN; if (t < a * 0.8) return 2; t -= a * 0.8; }
  return t < SEL_END ? 1 : 0;
}
/** Selfie : un point devant un lieu proche (moins de 40 m), dans la zone du promeneur, libre pour lui et pour les voisins de son groupe. */
function beginSelfie(g: Goals, peds: Ped[], i: number): boolean {
  if (!g.selfie) return false;
  const p = peds[i], s = p.st, z = PED_ZONES[p.zone], pts: number[][] = [], mates = leader(p, i) ? peds.filter(q => q.lead === i).length : 0;
  for (const m of SELFIE_AT) {
    const dx = s.x - m.x, dy = s.y - m.y, d = Math.hypot(dx, dy) || 1; if (d > 40) continue;
    const a = 0.7 * (rnd(g) - 0.5), ca = Math.cos(a), sa = Math.sin(a), q = m.r + 1.2 + rnd(g) * 3.5;
    const x = m.x + (dx * ca - dy * sa) / d * q, y = m.y + (dx * sa + dy * ca) / d * q, fh = Math.atan2(y - m.y, x - m.x);
    if (x < z[0] || x > z[1] || y < z[2] || y > z[3] || !clear(x, y)) continue;
    if (mates && ![1, -1].every(sd => { const [hx, hy] = huddleAt(x, y, fh, sd); return clear(hx, hy) && zoneAt(hx, hy) === p.zone; })) continue;
    pts.push([x, y, fh]);
  }
  if (!pts.length) return false;
  const c = pts[Math.floor(rnd(g) * pts.length)];
  for (let j = 0; j < peds.length; j++) if (peds[j].lead === i) g.hs[j] = 0;           // les voisins choisiront leur côté à l'arrivée
  g.kind[i] = K_SELFIE; g.ph[i] = P_WALK; g.x[i] = c[0]; g.y[i] = c[1]; g.fx[i] = c[2]; g.t[i] = 0; g.stuck[i] = 0;
  g.sn[i] = rnd(g) < 0.4 ? 2 : 1; g.sa[i] = 2.6 + rnd(g) * 1.6;
  return true;
}

function begin(g: Goals, peds: Ped[], i: number): void {
  const p = peds[i], s = p.st;
  if (leader(p, i) && p.wait > 0) { g.cd[i] = p.wait; return; }                   // un groupe : jamais de selfie en pleine causette
  const u = rnd(g);
  if (leader(p, i)) { if (rnd(g) > 0.35 || !beginSelfie(g, peds, i)) g.cd[i] = 10 + rnd(g) * 15; return; }   // un groupe : selfie de temps en temps
  if (u < 0.4) {
    let b = -1, bd = 1e9;
    for (let k = 0; k < PEDX.length; k++) { const e = PEDX[k]; if (e.za !== p.zone && e.zb !== p.zone) continue; const d = Math.hypot((e.za === p.zone ? e.ax : e.bx) - s.x, (e.za === p.zone ? e.ay : e.by) - s.y) + rnd(g) * 25; if (d < bd) { bd = d; b = k; } }
    if (b >= 0) {
      const e = PEDX[b], fromA = e.za === p.zone;
      g.kind[i] = K_CROSS; g.ph[i] = P_WALK; g.cr[i] = b; g.t[i] = 0; g.stuck[i] = 0; g.clear[i] = 0;
      g.x[i] = fromA ? e.ax : e.bx; g.y[i] = fromA ? e.ay : e.by; g.ex[i] = fromA ? e.bx : e.ax; g.ey[i] = fromA ? e.by : e.ay; g.ez[i] = fromA ? e.zb : e.za;
      return;
    }
  }
  // Regarder : le concert (depuis la zone qui le borde) ou un monument à moins de 40 m, en gardant ses distances
  const z = PED_ZONES[p.zone], pts: { x: number; y: number; fx: number; fy: number; dwell: number }[] = [];
  if (u < 0.7) {
    const x = Math.max(z[0], Math.min(z[1], STAGE.x - 12 + rnd(g) * 24)), y = Math.max(z[2], Math.min(z[3], STAGE_FRONT + 13 + rnd(g) * 2));
    if (Math.hypot(x - STAGE.x, y - STAGE_FRONT) < 24) pts.push({ x, y, fx: STAGE.x, fy: STAGE_FRONT, dwell: 20 + rnd(g) * 30 });
  }
  for (const m of SIGHTS) {
    const dx = s.x - m.x, dy = s.y - m.y, d = Math.hypot(dx, dy) || 1; if (d > 40) continue;
    const q = d < m.r + 1 ? m.r + 1.5 : d, a = 0.5 * (rnd(g) - 0.5), ca = Math.cos(a), sa = Math.sin(a);
    const x = m.x + (dx * ca - dy * sa) / d * Math.max(m.r + 0.8 + rnd(g) * 3, Math.min(q, m.r + 6)), y = m.y + (dx * sa + dy * ca) / d * Math.max(m.r + 0.8, Math.min(q, m.r + 6));
    if (x >= z[0] && x <= z[1] && y >= z[2] && y <= z[3]) pts.push({ x, y, fx: m.x, fy: m.y, dwell: 8 + rnd(g) * 17 });
  }
  if (!pts.length) { g.cd[i] = 5 + rnd(g) * 10; return; }
  if (u < 0.6 && beginSelfie(g, peds, i)) return;                                // selfie (T43) : seulement à la place d'un regard possible (sinon il
                                                                                  // remplacerait l'échec suivi d'un nouveau tirage, qui mène souvent à une traversée)
  const c = pts[Math.floor(rnd(g) * pts.length)], w = makeWalker(c.x, c.y, 0); collideStatics(w);
  if (Math.hypot(w.x - c.x, w.y - c.y) > 0.02) { g.cd[i] = 3; return; }
  g.kind[i] = K_LOOK; g.ph[i] = P_WALK; g.x[i] = c.x; g.y[i] = c.y; g.fx[i] = c.fx; g.fy[i] = c.fy; g.t[i] = c.dwell; g.stuck[i] = 0;
}

/** Retraite vers un trottoir : tout arrêt de plus de 1,5 s (voiture devant, objet) fait viser le trottoir suivant ; jamais d'attente sur la chaussée. */
function stepRetreat(g: Goals, i: number, p: Ped, go: (PedGo | null)[], movers: Mover[], dt: number): void {
  const s = p.st, o = g.gos[i];
  if (!onRoad(s.x, s.y) && zoneAt(s.x, s.y) >= 0) { p.zone = zoneAt(s.x, s.y); p.tx = s.x; p.ty = s.y; p.wait = 0.5; g.kind[i] = K_NONE; g.cd[i] = 8; return; }
  const dx = g.x[i] - s.x, dy = g.y[i] - s.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  let hold = false;
  for (let k = 0; k < movers.length && !hold; k++) { const m = movers[k], rx = m.x - s.x, ry = m.y - s.y, ah = rx * ux + ry * uy; if (ah > -1 && Math.hypot(rx, ry) < GAP + (ah > 0 ? 1.2 : 0)) hold = true; }
  if (hold || Math.hypot(s.vx, s.vy) < 0.25) g.stuck[i] += dt; else g.stuck[i] = Math.max(0, g.stuck[i] - dt);
  if (g.stuck[i] > 1.5) { g.stuck[i] = 0; g.rt[i] = (g.rt[i] + 1) % 3; kerb(g, i, p, g.rt[i]); }
  o.dx = ux; o.dy = uy; o.speed = hold ? 0 : V_HURRY; o.keep = false; o.fh = hold ? Math.atan2(uy, ux) : undefined; go[i] = o;
}
/** Un pas. À appeler après la pensée des promeneurs (go déjà rempli pour qui agit) et après la file des crêpes (elle a la priorité). busy(i) : pris ailleurs
 *  (ami qui suit, file du camion). movers : voitures (toutes : joueur, autres joueurs, circulation). Les promeneurs masqués (i ≥ shown) n'ont pas de but. */
export function stepGoals(g: Goals, peds: Ped[], shown: number, go: (PedGo | null)[], movers: Mover[], dt: number, busy?: (i: number) => boolean): void {
  g.sf.fill(0); g.hd.fill(0);
  for (let i = 0; i < g.n; i++) {
    const p = peds[i], s = p.st;
    if (g.cd[i] > 0) g.cd[i] = Math.max(0, g.cd[i] - dt);
    const libre = i < shown && !go[i] && !busy?.(i) && (calm(p, i) || g.selfie && leader(p, i) && steady(p, i));
    if (g.kind[i] === K_NONE) {
      if (libre && calm(p, i) && onRoad(s.x, s.y)) retreat(g, i, p);                            // seul, sur la chaussée sans but (lâché, projeté) : il gagne un trottoir (un groupe suit son meneur)
      else { if (!libre || g.cd[i] > 0) continue; begin(g, peds, i); if (g.kind[i] === K_NONE) continue; }
    } else if (!libre) { if (g.kind[i] !== K_RETREAT) drop(g, i, p, 8 + rnd(g) * 8); continue; }   // interrompu : il agit, tombe, titube, est câliné, pris ailleurs ou masqué
    if (g.kind[i] === K_RETREAT) { stepRetreat(g, i, p, go, movers, dt); continue; }               // interrompu : il agit, tombe, titube, est câliné, pris ailleurs ou masqué
    const o = g.gos[i], e = g.kind[i] === K_CROSS ? PEDX[g.cr[i]] : null, ph = g.ph[i];
    const tx = ph === P_GO ? g.ex[i] : g.x[i], ty = ph === P_GO ? g.ey[i] : g.y[i], dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    let v = ph === P_GO ? V_HURRY : V_STROLL, hold = false;
    if (ph === P_WALK && d < MEET) { g.ph[i] = P_WAIT; g.stuck[i] = 0; if (e) g.t[i] = 0; if (g.kind[i] === K_SELFIE) { g.x[i] = s.x; g.y[i] = s.y; } }   // selfie : il pose là où il s'arrête
    if (g.ph[i] === P_WAIT) {
      v = 0;
      if (e) {                                                                      // au bord : il attend que la voie soit libre
        g.t[i] += dt; g.clear[i] = voieLibre(e, movers) ? g.clear[i] + dt : 0;
        if (g.clear[i] >= CLEAR_T && g.t[i] > 1.5) { g.ph[i] = P_GO; g.stuck[i] = 0; g.hold[i] = 0; }
        else if (g.t[i] > WAIT_MAX) { drop(g, i, p, 15); continue; }
      } else if (g.kind[i] === K_SELFIE) {                                         // selfie : dos au lieu, téléphone sorti, levé, une ou deux photos
        const st = selfieStage(g, i, g.t[i] += dt);
        if (Math.hypot(s.x - g.x[i], s.y - g.y[i]) > PUSHED) { drop(g, i, p, 8 + rnd(g) * 8); continue; }   // bousculé : la pose cesse
        if (!st) { g.selfies++; drop(g, i, p, 15 + rnd(g) * 25); continue; }
        g.sf[i] = st; huddle(g, peds, i, shown, go, busy);
      } else if ((g.t[i] -= dt) <= 0) { g.looked++; drop(g, i, p, 10 + rnd(g) * 20); continue; }   // regarde : la durée de la pause s'écoule
    } else if (ph === P_GO) {
      if (d < MEET) { p.zone = g.ez[i]; p.tx = tx; p.ty = ty; p.wait = 0.5 + rnd(g) * 2; g.kind[i] = K_NONE; g.cd[i] = 10 + rnd(g) * 20; g.crossed++; continue; }
      const ux = dx / d, uy = dy / d;                                               // jamais à travers une voiture : il s'arrête devant elle
      for (let k = 0; k < movers.length && !hold; k++) { const m = movers[k], rx = m.x - s.x, ry = m.y - s.y, ah = rx * ux + ry * uy; if (ah > -1 && Math.hypot(rx, ry) < GAP + (ah > 0 ? 1.2 : 0)) hold = true; }
      if (hold) { v = 0; if ((g.hold[i] += dt) > HOLD_MAX) { drop(g, i, p, 12); continue; } } else g.hold[i] = 0;
    }
    if (v > 0) { if (Math.hypot(s.vx, s.vy) < 0.25) g.stuck[i] += dt; else g.stuck[i] = Math.max(0, g.stuck[i] - dt); } else if (!hold) g.stuck[i] = 0;
    if (g.stuck[i] > STUCK_T) { drop(g, i, p, 12); continue; }
    o.dx = d > 0.01 ? dx / d : 0; o.dy = d > 0.01 ? dy / d : 0; o.speed = v; o.keep = !(e && g.ph[i] === P_GO);
    o.fh = v > 0 ? undefined : e ? Math.atan2(g.ey[i] - s.y, g.ex[i] - s.x) : g.kind[i] === K_SELFIE ? g.fx[i] : Math.atan2(g.fy[i] - s.y, g.fx[i] - s.x);
    o.sep = g.kind[i] !== K_SELFIE || g.ph[i] !== P_WAIT;                       // en pose : les voisins qui se serrent ne le repoussent pas (sinon il se croirait bousculé)
    go[i] = o;
    if (hold) p.wait = 0;
  }
}
/** Selfie de groupe : chaque voisin du meneur i, debout, libre et à moins de 4 m, vient se serrer à côté de lui, tourné comme lui. */
function huddle(g: Goals, peds: Ped[], i: number, shown: number, go: (PedGo | null)[], busy?: (i: number) => boolean): void {
  let taken = 0;
  for (let j = 0; j < shown; j++) {
    const q = peds[j]; if (q.lead !== i || go[j] || busy?.(j) || !steady(q, j)) continue;
    if (Math.hypot(q.st.x - peds[i].st.x, q.st.y - peds[i].st.y) > 4) continue;
    // Côté (1 : à gauche du meneur tourné vers fh) : choisi une fois, celui où le voisin se trouve déjà ; l'autre voisin prend l'autre côté
    if (!g.hs[j]) { const lat = (q.st.y - g.y[i]) * Math.cos(g.fx[i]) - (q.st.x - g.x[i]) * Math.sin(g.fx[i]); g.hs[j] = taken === 0 ? (lat >= 0 ? 1 : -1) : -taken; }
    const sd = g.hs[j]; taken = sd;
    const [hx, hy] = huddleAt(g.x[i], g.y[i], g.fx[i], sd), dx = hx - q.st.x, dy = hy - q.st.y, d = Math.hypot(dx, dy);
    const o = g.gos[j]; o.dx = d > 0.01 ? dx / d : 0; o.dy = d > 0.01 ? dy / d : 0; o.speed = d > 0.12 ? Math.min(1.2, 0.3 + d * 1.5) : 0; o.fh = g.fx[i]; o.keep = true; o.sep = true; go[j] = o;   // sep : il contourne le meneur et ne le traverse pas
    if (d < 0.3) g.hd[j] = sd;                                                     // serré : il penche vers le meneur (à sa droite s'il est à gauche du meneur)
  }
}
