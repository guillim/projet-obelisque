// Camion à crêpes (T26) : un petit camion garé sur la demi-place est piétonne, un vendeur à l'intérieur, une file de 3 à 6
// promeneurs qui viennent, attendent 20 à 60 s, puis repartent une crêpe à la main. Le joueur peut faire la queue aussi.
// Déterministe, sans rendu (client/src/crepes.ts dessine). Ce fichier n'importe rien de world.ts : world.ts en reprend
// l'emprise (STATICS) et la zone du vendeur (PED_ZONES).
import type { Ped, PedGo } from './peds';

// Emprise : camion garé le long de y, cabine au sud, passe-plat (comptoir) côté ouest, face au terre-plein. Entre la bande de
// promenade qui longe le terre-plein (x ≤ 48) et l'ancien fossé (x ≥ 56) ; loin du tour (y = 0), des pièces, des voitures
// garées, du mannequin et des emprises de chantier (D-6). Laisse libres les grands espaces nord-est et sud-est (concert, T24).
// floor : plancher de la caisse (m au-dessus du sol) ; door0..door1 : porte arrière (fond nord), côté comptoir.
export const TRUCK = { x: 52.5, y: -40, x0: 51.35, x1: 53.65, y0: -43.0, y1: -37.0, cab: -41.2, wall: 0.4, counter: 0.25, floor: 0.45, door0: 51.6, door1: 52.6 };
// Boîtes de collision (alignées sur les axes) : cabine pleine, paroi arrière, paroi du comptoir, fond nord percé d'une porte.
// L'intérieur reste creux : le vendeur s'y tient, tout le monde peut l'atteindre par-dessus le comptoir (mêmes gestes pour tous) ;
// la porte arrière (1 m) laisse revenir à pied un vendeur sorti (ou y entrer quiconque, comme dans un vrai camion).
// [x, y, demi-largeur, demi-hauteur]
const T = TRUCK, W = T.wall / 2;
export const TRUCK_BOXES: [number, number, number, number][] = [
  [T.x, (T.y0 + T.cab) / 2, (T.x1 - T.x0) / 2, (T.cab - T.y0) / 2],
  [T.x1 - W, (T.cab + T.y1) / 2, W, (T.y1 - T.cab) / 2],
  [T.x0 + T.counter / 2, (T.cab + T.y1) / 2, T.counter / 2, (T.y1 - T.cab) / 2],
  [(T.door1 + T.x1) / 2, T.y1 - W, (T.x1 - T.door1) / 2, W],
];
// Dans la caisse (entre les parois, derrière la cabine)
export const inTruck = (x: number, y: number) => x > T.x0 + T.counter && x < T.x1 - T.wall && y > T.cab && y < T.y1;
// Hauteur du plancher sous (x, y), pour le rendu de quiconque y monte (vendeur, joueur, promeneur poussé) : le plancher dans la
// caisse, un marchepied en pente douce devant la porte arrière, le sol ailleurs.
const STEP_L = 0.6;
export function truckFloor(x: number, y: number): number {
  if (x > T.x0 && x < T.x1 && y > T.cab && y < T.y1) return T.floor;
  if (x > T.door0 - 0.1 && x < T.door1 + 0.1 && y >= T.y1 && y < T.y1 + STEP_L) return T.floor * (1 - (y - T.y1) / STEP_L);
  return 0;
}
// Où le vendeur se tient et va et vient (zone de promenade à part, voir PED_ZONES) : contre le comptoir, à portée de coup de poing
// (1,4 m) de quelqu'un qui s'y accoude (paroi du comptoir de 25 cm, corps de 42 cm de rayon : de 1,12 à 1,37 m).
export const VENDOR_AREA: [number, number, number, number] = [T.x0 + T.counter + 0.45, T.x0 + T.counter + 0.7, T.cab + 0.5, T.y1 - T.wall - 0.5];
// Promeneur qui tient le camion : un promeneur seul (ni meneur ni suiveur, voir makePeds), parmi les douze toujours affichés.
export const VENDOR = 8;
export const COUNTER = { x: T.x0 - 0.75, y: -39.3 };   // devant le passe-plat : première place de la file
export const Q_MAX = 6, Q_MIN = 3, Q_WALK = 4;         // la file : au plus six qui attendent, et trois en chemin ; on en attire tant
                                                       // qu'on n'en attend pas au moins quatre (arrivés et en chemin)
export const Q_STEP = 1.0;                             // m entre deux personnes de la file (un pas d'écart : les jambes ne se mêlent pas)
export const STAY_MIN = 20, STAY_MAX = 60;             // s d'attente dans la file, de l'arrivée au départ avec la crêpe
export const SERVE_GAP = 6;                            // s au moins entre deux crêpes servies
export const HOLD_T = 90;                              // s avec la crêpe à la main (il la mange en marchant)
export const REJOIN_CD = 90;                           // s avant de revenir faire la queue
export const ATTRACT_R = 80;                           // m : distance d'où un promeneur peut être attiré
export const ATTRACT_DT = 2;                           // s entre deux tentatives d'attirer quelqu'un
export const P_ATTRACT = 0.3;                          // chance d'attirer quelqu'un quand trois personnes attendent déjà au comptoir
const ARRIVE = 0.6, DROP = 3, ME_LEAVE = 2.5, ME_JOIN = 1.0, ME_AWAY_T = 1.5;
// Vendeur absent (renversé, titubant, engourdi, occupé ou sorti du camion) : personne n'est servi, la file attend ; chacun a sa
// patience (PAT_MIN à PAT_MAX s d'attente sans service) avant de renoncer. Sorti : il revient à pied par la porte arrière ;
// téléporté à son poste seulement en dernier recours, après V_LOST s dehors.
export const PAT_MIN = 12, PAT_MAX = 40, V_LOST = 40;
// Séparation : deux personnes debout près du camion ne se tiennent pas à moins de SEP m (centres) ; en chemin vers la file,
// on s'écarte de qui est déjà là (AVOID m).
export const SEP = 0.7, AVOID = 1.1, NEAR_TRUCK = 12;

// Place k de la file : en partant du comptoir vers l'ouest, avec une légère courbe.
export function slot(k: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = COUNTER.x - k * Q_STEP; out.y = COUNTER.y - 0.06 * k * k; return out;
}

// clock part de 1000 s (arr ≥ 0 veut dire arrivé, même pour la file de départ).
// line : clés dans l'ordre de la file (promeneurs 0..n-1, moi = n) ; ceux arrivés d'abord, par ordre d'arrivée, puis ceux qui
// viennent. arr : instant d'arrivée (-1 en chemin) ; leave : instant prévu du départ ; stay : durée de la dernière attente servie.
export interface Crepes {
  n: number; clock: number; line: number[]; arr: Float64Array; leave: Float64Array; stay: Float64Array; cd: Float32Array; hold: Float32Array;
  away: number; lastLeave: number; attract: number; r: number; served: number; vout: number; gos: PedGo[];
  // pat : patience de chacun (s sans service) ; idle : attente sans service déjà subie ; open : le vendeur sert (sinon la file attend) ; quit : abandons
  pat: Float32Array; idle: Float32Array; open: boolean; quit: number;
}
export function makeCrepes(n: number, seed = 1337): Crepes {
  return { n, clock: 1000, line: [], arr: new Float64Array(n + 1).fill(-1), leave: new Float64Array(n + 1), stay: new Float64Array(n + 1).fill(-1), cd: new Float32Array(n + 1), hold: new Float32Array(n + 1),
    away: 0, lastLeave: -1e9, attract: 0, r: seed >>> 0 || 1, served: 0, vout: 0, gos: Array.from({ length: n }, () => ({ dx: 0, dy: 0, speed: 0 })),
    pat: new Float32Array(n + 1), idle: new Float32Array(n + 1), open: true, quit: 0 };
}
const rnd = (q: Crepes) => (q.r = (q.r * 1664525 + 1013904223) >>> 0) / 4294967296;
const S = { x: 0, y: 0 };
const arrivedCount = (q: Crepes) => { let k = 0; while (k < q.line.length && q.arr[q.line[k]] >= 0) k++; return k; };
// Départ prévu du dernier arrivé (ou de la dernière crêpe servie)
const tailLeave = (q: Crepes) => { const a = arrivedCount(q); return a > 0 ? q.leave[q.line[a - 1]] : q.lastLeave; };
function drop(q: Crepes, k: number, cd: number): void { const j = q.line.indexOf(k); if (j >= 0) q.line.splice(j, 1); q.arr[k] = -1; q.cd[k] = cd; if (k === q.n) q.away = 0; }
// Arrivée dans la file : départ = max(arrivée + tirage, départ du précédent + SERVE_GAP). Au-delà de STAY_MAX, il renonce.
function arrive(q: Crepes, k: number, idx: number): boolean {
  const lv = Math.max(q.clock + STAY_MIN + rnd(q) * (STAY_MAX - STAY_MIN), tailLeave(q) + SERVE_GAP);
  if (lv - q.clock > STAY_MAX || arrivedCount(q) >= Q_MAX) { drop(q, k, k === q.n ? 5 : REJOIN_CD / 3); return false; }
  q.line.splice(idx, 1); q.line.splice(arrivedCount(q), 0, k); q.arr[k] = q.clock; q.leave[k] = lv;
  q.idle[k] = 0; q.pat[k] = PAT_MIN + rnd(q) * (PAT_MAX - PAT_MIN); return true;
}
// Contourner le camion : les promeneurs marchent droit vers leur but ; si le trajet traverse le camion (marge 0,7 m), ils passent
// d'abord par le coin du bon côté, à l'extrémité la plus courte. Renvoie true et le point de passage dans `out`.
const BX0 = T.x0 - 0.7, BX1 = T.x1 + 0.7, BY0 = T.y0 - 0.7, BY1 = T.y1 + 0.7;
export function detour(sx: number, sy: number, tx: number, ty: number, out: { x: number; y: number }): boolean {
  const dx = tx - sx, dy = ty - sy; let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[sx, dx, BX0, BX1], [sy, dy, BY0, BY1]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
  }
  const south = Math.abs(sy - BY0) + Math.abs(ty - BY0) < Math.abs(sy - BY1) + Math.abs(ty - BY1);
  const west = sx < T.x, westT = tx < T.x, sideS = west ? Math.min(sx, BX0 - 0.3) : Math.max(sx, BX1 + 0.3), sideT = westT ? BX0 - 0.3 : BX1 + 0.3;
  if (sy > BY0 && sy < BY1) { out.x = sideS; out.y = south ? BY0 - 0.3 : BY1 + 0.3; }  // le long d'un flanc : jusqu'au coin de l'extrémité la plus courte
  else if ((sx > BX0 && sx < BX1) || west !== westT) { out.x = sideT; out.y = sy; }   // devant une extrémité : la longer vers le côté du but
  else { out.x = sx; out.y = ty > T.y ? BY1 + 0.3 : BY0 - 0.3; }                      // au coin, du côté du but : longer le flanc
  return true;
}
const W2 = { x: 0, y: 0 };
// Chemin du vendeur sorti vers son poste : contourner le camion jusqu'au marchepied, puis entrer droit par la porte arrière.
const DOOR_X = (T.door0 + T.door1) / 2;
function vendorHome(x: number, y: number, out: { x: number; y: number }): void {
  const front = y > T.y1 - 0.5 && y < T.y1 + 1.6 && x > T.door0 && x < T.door1;  // devant la porte ou dans l'embrasure
  if (front) { out.x = DOOR_X; out.y = T.y1 - 1.0; return; }
  if (!detour(x, y, DOOR_X, T.y1 + 1.0, out)) { out.x = DOOR_X; out.y = T.y1 + 1.0; }
}
// au ballon (T25) : fly.ph ≠ 0 (FLY_NONE de balloon.ts, non importé : balloon.ts importe world.ts, qui importe ce fichier)
const aloft = (p: Ped) => p.fly.ph !== 0;
const calmPed = (p: Ped) => p.down <= 0 && p.stag <= 0 && p.lull <= 0 && p.tilt <= 0 && p.lg.dur <= 0 && !aloft(p);

// Mise en place, à la création du jeu (avant la première image) : trois promeneurs seuls sont déjà dans la file.
export function seedCrepes(q: Crepes, peds: Ped[], shown = peds.length): void {
  for (let i = 0; i < Math.min(shown, q.n) && q.line.length < Q_MIN; i++) {
    const p = peds[i]; if (i === VENDOR || p.lead >= 0 || p.grp >= 0 || !calmPed(p)) continue;
    slot(q.line.length, S); p.st.x = S.x; p.st.y = S.y; p.st.vx = p.st.vy = 0; p.st.h = 0; p.wait = 0;
    q.line.push(i); q.leave[i] = Math.max(q.clock + 8 + rnd(q) * 20, tailLeave(q) + SERVE_GAP);
    q.arr[i] = q.leave[i] - STAY_MIN - rnd(q) * 10;                                // déjà là depuis un moment
    q.idle[i] = 0; q.pat[i] = PAT_MIN + rnd(q) * (PAT_MAX - PAT_MIN);
  }
}

// Un pas. go : consignes déjà décidées (npc.ts) ; une consigne présente veut dire que le promeneur agit : il quitte la file.
// La fonction remplit go pour ceux de la file. shown : promeneurs affichés (les autres ne font pas la queue).
// me : moi à pied et debout (null sinon). taken(i) : promeneur pris ailleurs (ami qui suit quelqu'un, T22) : ni attiré, ni gardé
// dans la file. Renvoie true quand on vient de me servir une crêpe.
export function stepCrepes(q: Crepes, peds: Ped[], shown: number, go: (PedGo | null)[], me: { x: number; y: number; vx: number; vy: number } | null, dt: number, taken?: (i: number) => boolean): boolean {
  q.clock += dt; const ME = q.n; let mine = false;
  for (let k = 0; k <= q.n; k++) { if (q.cd[k] > 0) q.cd[k] = Math.max(0, q.cd[k] - dt); if (q.hold[k] > 0) q.hold[k] = Math.max(0, q.hold[k] - dt); }
  for (let i = 0; i < q.n; i++) if (peds[i].down > 0) q.hold[i] = 0;              // renversé : la crêpe tombe
  if (!me) { q.hold[ME] = 0; }
  // Le vendeur sert s'il est à son poste, debout et libre (mêmes états que pour quitter la file : renversé, titubant, engourdi,
  // occupé ailleurs ou sorti, il ne sert pas). Face au comptoir quand il ne bouge pas ; sorti du camion, il y revient à pied par la porte arrière.
  q.open = false;
  if (VENDOR < shown) {
    const v = peds[VENDOR], s = v.st, A = VENDOR_AREA, inside = inTruck(s.x, s.y);
    q.open = calmPed(v) && !go[VENDOR] && inside;
    q.vout = inside ? 0 : q.vout + dt;
    if (calmPed(v) && !go[VENDOR]) {
      if (inside && Math.hypot(s.vx, s.vy) < 0.3) { let d = Math.PI - s.h; d = Math.atan2(Math.sin(d), Math.cos(d)); s.h += d * Math.min(1, 4 * dt); }
      const atPost = s.x >= A[0] - 0.05 && s.x <= A[1] + 0.05 && s.y >= A[2] - 0.05 && s.y <= A[3] + 0.05;
      if (!inside && q.vout > V_LOST) { s.x = (A[0] + A[1]) / 2; s.y = (A[2] + A[3]) / 2; s.vx = s.vy = 0; v.tx = s.x; v.ty = s.y; q.vout = 0; }   // dernier recours
      else if (!atPost) {                                                          // dehors, ou rentré mais pas encore au comptoir : il y va à pied
        if (inside) { W2.x = Math.max(A[0], Math.min(A[1], s.x)); W2.y = Math.max(A[2], Math.min(A[3], s.y)); } else vendorHome(s.x, s.y, W2);
        const g = q.gos[VENDOR], ex = W2.x - s.x, ey = W2.y - s.y, e = Math.hypot(ex, ey) || 1; g.dx = ex / e; g.dy = ey / e; g.speed = inside ? Math.min(1, 0.3 + e) : 1.2; go[VENDOR] = g;
        v.tx = W2.x; v.ty = W2.y; v.wait = 0;
      }
    }
  }
  // Qui quitte la file : promeneur caché, renversé, titubant, qui agit (consigne npc), ou écarté de sa place ; moi : parti ou en voiture.
  for (let j = q.line.length - 1; j >= 0; j--) {
    const k = q.line[j];
    if (k === ME) {
      if (!me) { drop(q, ME, 0); continue; }
      slot(j, S); q.away = Math.hypot(me.x - S.x, me.y - S.y) > ME_LEAVE ? q.away + dt : 0;
      if (q.away > ME_AWAY_T) drop(q, ME, 0);
      continue;
    }
    const p = peds[k];
    if (k >= shown || p.down > 0 || p.stag > 0 || aloft(p) || go[k] || taken?.(k)) { drop(q, k, REJOIN_CD / 2); continue; }
    if (q.arr[k] >= 0 && Math.hypot(p.st.x - slot(j, S).x, p.st.y - S.y) > DROP) drop(q, k, REJOIN_CD / 2);
  }
  // Pas de vendeur : le temps d'attente ne compte plus (chacun garde son tour) ; qui a épuisé sa patience renonce et s'en va.
  if (!q.open) for (let j = q.line.length - 1; j >= 0; j--) {
    const k = q.line[j]; if (q.arr[k] < 0) continue;
    q.leave[k] += dt; q.idle[k] += dt;
    if (k !== ME && q.idle[k] > q.pat[k]) { drop(q, k, REJOIN_CD / 2); q.quit++; const p = peds[k]; p.tx = p.st.x; p.ty = p.st.y; p.wait = 0.4; }
  }
  if (!q.open) q.lastLeave += dt;
  // Servi : le premier, arrivé, à l'heure prévue et au comptoir, repart avec sa crêpe (si le vendeur est là).
  if (q.line.length && q.open) {
    const k = q.line[0], b = k === ME ? me : peds[k].st;
    if (q.arr[k] >= 0 && q.clock >= q.leave[k] && b && Math.hypot(b.x - COUNTER.x, b.y - COUNTER.y) < 1.3) {
      q.stay[k] = q.clock - q.arr[k]; q.lastLeave = q.clock; q.served++; drop(q, k, REJOIN_CD); q.hold[k] = HOLD_T;
      // un petit groupe fait la queue avec son meneur (peds.ts : ils se tiennent à côté de lui) et repart avec lui, chacun sa crêpe
      if (k !== ME) for (let j = 0; j < Math.min(shown, q.n); j++) if (peds[j].lead === k && peds[j].down <= 0 && Math.hypot(peds[j].st.x - b.x, peds[j].st.y - b.y) < 3) q.hold[j] = HOLD_T;
      if (k === ME) mine = true;
      else { const p = peds[k]; p.tx = p.st.x; p.ty = p.st.y; p.wait = 0.6; }       // il repart : nouvelle destination dans sa zone (peds.ts)
    }
  }
  // Arrivées, et consignes de marche vers sa place
  for (let j = 0; j < q.line.length; j++) {
    const k = q.line[j]; if (k === ME) continue;
    const p = peds[k], s = p.st; slot(j, S);
    const dx = S.x - s.x, dy = S.y - s.y, d = Math.hypot(dx, dy);
    if (q.arr[k] < 0 && d < ARRIVE) { if (!arrive(q, k, j)) { j--; continue; } }
    const g = q.gos[k];
    if (q.arr[k] < 0 && detour(s.x, s.y, S.x, S.y, W2)) { const ex = W2.x - s.x, ey = W2.y - s.y, e = Math.hypot(ex, ey) || 1; g.dx = ex / e; g.dy = ey / e; g.speed = p.speed; }
    else if (d > 0.2) { g.dx = dx / d; g.dy = dy / d; g.speed = q.arr[k] >= 0 ? Math.min(0.9, 0.4 + d) : p.speed; }
    else { g.dx = g.dy = 0; g.speed = 0; }
    // en chemin, ou en remontant la file : s'écarter de qui se tient déjà là (sans passer au travers de la file)
    if (g.speed > 0) {
      let ax = 0, ay = 0;
      for (const o of q.line) { if (o === k) continue; const b = o === ME ? me : peds[o].st; if (!b) continue;
        const ox = s.x - b.x, oy = s.y - b.y, od = Math.hypot(ox, oy); if (od < AVOID && od > 1e-3) { const w = (1 - od / AVOID) * 1.4; ax += ox / od * w; ay += oy / od * w; } }
      if (ax || ay) { const nx = g.dx + ax, ny = g.dy + ay, nm = Math.hypot(nx, ny) || 1; g.dx = nx / nm; g.dy = ny / nm; }
    }
    go[k] = g;
    if (q.arr[k] >= 0 && d < ARRIVE && Math.hypot(s.vx, s.vy) < 0.4) {               // à sa place : tourné vers le camion
      let a = Math.atan2(COUNTER.y - s.y, T.x - s.x) - s.h; a = Math.atan2(Math.sin(a), Math.cos(a)); s.h += a * Math.min(1, 5 * dt);
    }
  }
  // Les autres promeneurs proches contournent le camion
  for (let i = 0; i < Math.min(shown, q.n); i++) {
    const p = peds[i], s = p.st;
    if (i === VENDOR || go[i] || p.lead >= 0 || !calmPed(p) || p.wait > 0 || Math.abs(s.x - T.x) > 12 || Math.abs(s.y - T.y) > 12) continue;
    if (!detour(s.x, s.y, p.tx, p.ty, W2)) continue;
    const g = q.gos[i], ex = W2.x - s.x, ey = W2.y - s.y, e = Math.hypot(ex, ey) || 1; g.dx = ex / e; g.dy = ey / e; g.speed = p.speed; go[i] = g;
  }
  // Moi : je rejoins la file en me plaçant à la suite du dernier arrivé (place libre, attente possible)
  if (me && q.line.indexOf(ME) < 0 && arrivedCount(q) < Q_MAX && q.cd[ME] <= 0) {
    const a = arrivedCount(q); slot(a, S);
    if (Math.hypot(me.x - S.x, me.y - S.y) < ME_JOIN && Math.hypot(me.vx, me.vy) < 1.5) { q.line.splice(a, 0, ME); arrive(q, ME, a); }
  }
  // Attirer un promeneur : seul ou meneur d'un petit groupe (les autres suivent), qui se promène (ni arrêté, ni occupé), assez près, pas collé à moi, et qui sera servi à temps
  q.attract -= dt;
  if (q.attract <= 0) {
    q.attract = ATTRACT_DT;
    const n = q.line.length, a = arrivedCount(q);
    if (a < Q_MAX && n - a < Q_WALK && (n <= Q_MIN + 1 || rnd(q) < P_ATTRACT)) {
      let best = -1, bd = ATTRACT_R;
      const off = rnd(q) * 12;                                                       // un peu de hasard dans le choix
      for (let i = 0; i < Math.min(shown, q.n); i++) {
        const p = peds[i], s = p.st;
        if (i === VENDOR || p.lead >= 0 || go[i] || taken?.(i) || q.cd[i] > 0 || q.line.indexOf(i) >= 0 || !calmPed(p) || p.wait > 0 || p.amp < 0.4) continue;
        if (me && Math.hypot(me.x - s.x, me.y - s.y) < 4) continue;
        const d = Math.hypot(s.x - COUNTER.x, s.y - COUNTER.y), score = d + ((i * 7 + off * 13) % 12);
        if (d < ATTRACT_R && score < bd) { bd = score; best = i; }
      }
      if (best >= 0) {
        const p = peds[best], d = Math.hypot(p.st.x - COUNTER.x, p.st.y - COUNTER.y), eta = q.clock + d / p.speed + 2;
        const walkers = q.line.length - arrivedCount(q), lv = Math.max(eta + STAY_MIN, tailLeave(q) + SERVE_GAP * (walkers + 1));
        if (lv - eta <= STAY_MAX - 8) { q.line.push(best); q.arr[best] = -1; }
      }
    }
  }
  return mine;
}

// Séparation près du camion (après le pas des promeneurs) : deux corps debout à moins de SEP m s'écartent chacun de la moitié du
// recouvrement ; contre moi, seul le promeneur s'écarte (ma position est celle de mon téléphone). fix : recolle au décor après la poussée
// (collideStatics, passé par l'appelant : ce fichier n'importe pas walker.ts, qui importe world.ts, qui importe ce fichier).
const upright = (p: Ped) => p.down <= 0 && p.tilt <= 0.05 && !aloft(p) && p.lg.dur <= 0;
export function separate(peds: Ped[], shown: number, me: { x: number; y: number } | null, fix?: (s: Ped['st']) => void): void {
  const n = Math.min(shown, peds.length), near = (s: Ped['st']) => Math.abs(s.x - T.x) < NEAR_TRUCK && Math.abs(s.y - T.y) < NEAR_TRUCK;
  for (let i = 0; i < n; i++) {
    const a = peds[i], A = a.st; if (!upright(a) || !near(A)) continue;
    for (let j = 0; j < n; j++) {
      if (j === i) continue; const b = peds[j], B = b.st; if (!upright(b) || (j < i && near(B))) continue;   // chaque paire une fois
      const dx = A.x - B.x, dy = A.y - B.y, d = Math.hypot(dx, dy); if (d >= SEP) continue;
      const ux = d > 1e-4 ? dx / d : Math.cos(i * 2.4), uy = d > 1e-4 ? dy / d : Math.sin(i * 2.4), h = (SEP - d) / 2;
      A.x += ux * h; A.y += uy * h; B.x -= ux * h; B.y -= uy * h; fix?.(A); fix?.(B);
    }
    if (me) { const dx = A.x - me.x, dy = A.y - me.y, d = Math.hypot(dx, dy); if (d < SEP && d > 1e-4) { A.x += dx / d * (SEP - d); A.y += dy / d * (SEP - d); fix?.(A); } }
  }
}
