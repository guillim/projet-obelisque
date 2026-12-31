// File du camion à crêpes (T26) : une file de 3 à 6 promeneurs qui viennent, attendent 20 à 60 s, puis repartent une crêpe à la main.
// Le joueur peut faire la queue aussi. Déterministe, sans rendu (client/src/crepes.ts dessine). Emprise du camion : camion.ts.
import * as det from '../maths';
import type { Ped, PedGo } from '../peds';
import { sightBlocked } from '../walker';
import { type Prop } from '../world';
import { barreLaNuit, suitMeneur } from './groupe';
import { marcheLibre } from './voie';
import { place, placeSuiveur, Q_RECUL, regard, trait } from './file-places';
import { COUNTER, inTruck, sortieCamion, TRUCK as T, VENDOR, VENDOR_AREA } from '../camion';
import { epingle } from './caracteres/postes';

export const Q_MAX = 4, Q_MIN = 3, Q_WALK = 4;         // la file : au plus quatre qui attendent (coût d’image, revue T26), quatre en chemin ; on en attire tant
                                                       // qu'on n'en attend pas au moins quatre (arrivés et en chemin)
export const STAY_MIN = 20, STAY_MAX = 60;             // s d'attente dans la file, de l'arrivée au départ avec la crêpe
export const SERVE_GAP = 6;                            // s au moins entre deux crêpes servies
export const PRENDRE = 0.5;                            // s : le client reste au comptoir pendant que la crêpe passe dans sa main (B313)
export const HOLD_T = 30;                              // s avec la crêpe à la main (il la mange en marchant)
export const REJOIN_CD = 90;                           // s avant de revenir faire la queue après l'avoir quittée
// s avant qu'un servi revienne (T932 : 21 promeneurs ordinaires au lieu de 29, la file se vidait) ; jamais avant d'avoir fini la sienne (T980)
export const APRES_CREPE_CD = HOLD_T;
// s qu'un promeneur en tête, à son heure, reste hors de portée du guichet avant de renoncer
const BLOQUE_TETE = 8;
export const ATTRACT_R = 80;                           // m : distance d'où un promeneur peut être attiré
export const ATTRACT_DT = 2;                           // s entre deux tentatives d'attirer quelqu'un
export const GENS_MAX = 8;                             // personnes à la file, avec les suiveurs de leurs meneurs (coût d'image, T242) : au-delà, on n'appelle plus de groupe
export const P_ATTRACT = 0.3;                          // chance d'attirer quelqu'un quand trois personnes attendent déjà au comptoir
// en chemin vers la file sans se rapprocher du comptoir de GAIN m depuis BUTE s (pris contre une voiture, une enceinte, une barrière) : il renonce (T202)
export const BUTE = 8;
const GAIN = 0.5, COTE_T = 1.5, COTE_MAX = 3;           // s arrêté avant un pas de côté ; s de pas de côté en tout sur le trajet : une encoignure ne s'en contourne pas
// DROP, ME_LEAVE : plus larges que deux places d'un coup (T410) ; ARRET, REPART : arrêté à sa place, on ne repart pas pour quelques centimètres
const ARRIVE = 0.6, DROP = 5, ME_LEAVE = 3.2, ME_JOIN = 1.0, ME_AWAY_T = 1.5, ARRET = 0.08, REPART = 0.2;
// s avant d'avancer quand la place devant se libère (T410) : REAGIT, plus REAGIT_RANG par rang de distance, plus un peu de chacun
const REAGIT = 0.5, REAGIT_RANG = 0.55, REAGIT_JEU = 0.3;
// Vendeur absent (renversé, titubant, engourdi, occupé ou sorti du camion) : personne n'est servi, la file attend ; chacun a sa
// patience (PAT_MIN à PAT_MAX s d'attente sans service) avant de renoncer. Sorti : il revient à pied par la porte arrière ;
// téléporté à son poste seulement en dernier recours, après V_LOST s dehors.
export const PAT_MIN = 12, PAT_MAX = 40, V_LOST = 40;
// Au comptoir : moins de SERVI du passe-plat. Moi, ME_SERVI, qui couvre la deuxième place qu'on m'a donnée (1,5 m au plus) et un demi-mètre
// à côté : je peux ne pas avancer. Plus loin, quand mon tour vient, on m'attend SERT_ATTENTE s (le temps que la crêpe reste tendue) puis
// on me passe devant ; je peux refaire la queue ME_PASSE s après.
export const SERVI = 1.3, ME_SERVI = 2.1, ME_PASSE = 8;
const porteeDe = (q: Crepes, k: number) => (k === q.n ? ME_SERVI : SERVI);


// clock part de 1000 s (arr ≥ 0 veut dire arrivé, même pour la file de départ).
// line : clés dans l'ordre de la file (promeneurs 0..n-1, moi = n) ; ceux arrivés d'abord, par ordre d'arrivée, puis ceux qui
// viennent. arr : instant d'arrivée (-1 en chemin) ; leave : instant prévu du départ ; stay : durée de la dernière attente servie.
export interface Crepes {
  n: number; clock: number; line: number[]; arr: Float64Array; leave: Float64Array; stay: Float64Array; cd: Float32Array; hold: Float32Array;
  away: number; lastLeave: number; attract: number; r: number; served: number; vout: number; gos: PedGo[];
  // pat : patience de chacun (s sans service) ; idle : attente sans service déjà subie ; open : le vendeur sert (sinon la file attend) ; quit : abandons
  pat: Float32Array; idle: Float32Array; open: boolean; quit: number;
  // graine : des écarts de chacun dans la file (file-places.ts) ; react : temps qu'il lui reste avant d'avancer
  graine: number; react: Float32Array; recul: number;
  // pres : le plus près du comptoir qu'il soit venu en chemin ; bute : temps passé depuis
  pres: Float32Array; bute: Float32Array;
  // serre : qui veut sortir du camion et que je gêne, d'où il n'avance plus, depuis quand ; pousse : il me pousse (sinon −1), vers (px, py)
  serre: { i: number; x: number; y: number; t: number }; pousse: number; px: number; py: number;
  // passe : qui m'a poussé et se fraie un passage, jusqu'à ce qu'il soit dehors ou `passeT` s (sinon −1) : c'est moi qui m'écarte de lui (calins.ts)
  passe: number; passeT: number;
  // loin : depuis quand c'est mon tour sans que je sois au comptoir (s de service ouvert)
  loin: number;
}
export function makeCrepes(n: number, seed = 1337): Crepes {
  return { n, clock: 1000, line: [], arr: new Float64Array(n + 1).fill(-1), leave: new Float64Array(n + 1), stay: new Float64Array(n + 1).fill(-1), cd: new Float32Array(n + 1), hold: new Float32Array(n + 1),
    away: 0, lastLeave: -1e9, attract: 0, r: seed >>> 0 || 1, served: 0, vout: 0, gos: Array.from({ length: n }, () => ({ dx: 0, dy: 0, speed: 0, sep: true })),
    pat: new Float32Array(n + 1), idle: new Float32Array(n + 1), open: true, quit: 0, pres: new Float32Array(n + 1), bute: new Float32Array(n + 1),
    graine: seed >>> 0, react: new Float32Array(n + 1), recul: 0,
    serre: { i: -1, x: 0, y: 0, t: 0 }, pousse: -1, px: 0, py: 0, passe: -1, passeT: 0, loin: 0 };
}
const rnd = (q: Crepes) => (q.r = (q.r * 1664525 + 1013904223) >>> 0) / 4294967296;
const S = { x: 0, y: 0 };
const arrivedCount = (q: Crepes) => { let k = 0; while (k < q.line.length && q.arr[q.line[k]] >= 0) k++; return k; };
// Départ prévu du dernier arrivé (ou de la dernière crêpe servie)
const tailLeave = (q: Crepes) => { const a = arrivedCount(q); return a > 0 ? q.leave[q.line[a - 1]] : q.lastLeave; };
function drop(q: Crepes, k: number, cd: number): void {
  const j = q.line.indexOf(k);
  if (j >= 0) {
    q.line.splice(j, 1);
    // ceux de derrière n'avancent pas d'un bloc : chacun après celui qui le précède
    for (let i = j; i < q.line.length; i++) { const o = q.line[i]; if (q.arr[o] >= 0) q.react[o] = REAGIT + REAGIT_RANG * (i - j) + REAGIT_JEU * trait(q.graine, o, 5); }
  }
  q.arr[k] = -1; q.cd[k] = cd; q.react[k] = 0; if (k === q.n) q.away = q.loin = 0;
}
// Arrivée dans la file : départ = max(arrivée + tirage, départ du précédent + SERVE_GAP). Au-delà de STAY_MAX, il renonce.
function arrive(q: Crepes, k: number, idx: number): boolean {
  const lv = Math.max(q.clock + STAY_MIN + rnd(q) * (STAY_MAX - STAY_MIN), tailLeave(q) + SERVE_GAP);
  if (lv - q.clock > STAY_MAX || arrivedCount(q) >= Q_MAX) { drop(q, k, k === q.n ? 5 : REJOIN_CD / 3); return false; }
  q.line.splice(idx, 1); q.line.splice(arrivedCount(q), 0, k); q.arr[k] = q.clock; q.leave[k] = lv;
  q.idle[k] = 0; q.pat[k] = PAT_MIN + rnd(q) * (PAT_MAX - PAT_MIN); return true;
}
/** Combien marchent avec le promeneur k (0 pour quelqu'un de seul, ou moi). */
function suiveurs(peds: readonly Ped[], k: number): number { let n = 0; for (let j = k + 1; j < peds.length && j <= k + 2; j++) if (peds[j].lead === k) n++; return n; }
const CROISE = 6;                                      // s où l'un peut encore attendre quand l'autre arrive
/** k, dans la file, aura-t-il sa crêpe avant que le promeneur i, appelé maintenant, n'arrive au comptoir, à CROISE s près ? (au plus tôt : tout droit) */
export function serviAvant(q: Crepes, peds: readonly Ped[], k: number, i: number): boolean {
  const p = peds[i]; return q.open && q.arr[k] >= 0 && q.leave[k] < q.clock + det.hypot(p.st.x - COUNTER.x, p.st.y - COUNTER.y) / p.speed + CROISE;
}
/** i et ses suiveurs, chacun d'où il est, arrivent-ils à la place w ? (un suiveur pris derrière une balustrade y restait REJOIN_CD s sans son meneur) */
function arriventTous(peds: readonly Ped[], i: number, w: { x: number; y: number }, props?: Prop[]): boolean {
  for (let j = i; j <= i + 2 && j < peds.length; j++) if ((j === i || peds[j].lead === i) && !marcheLibre(peds[j].st.x, peds[j].st.y, w.x, w.y, props, null, detour)) return false;
  return true;
}
// Contourner le camion : les promeneurs marchent droit vers leur but ; si le trajet traverse le camion (marge 0,7 m), ils passent
// d'abord par le coin du bon côté, à l'extrémité la plus courte. Renvoie true et le point de passage dans `out`.
// Parti de l'intérieur (T186, B319) : la porte arrière d'abord ; le point d'un flanc le tenait contre la paroi pour de bon.
const BX0 = T.x0 - 0.7, BX1 = T.x1 + 0.7, BY0 = T.y0 - 0.7, BY1 = T.y1 + 0.7;
export function detour(sx: number, sy: number, tx: number, ty: number, out: { x: number; y: number }, attend = false): boolean {
  if (sortieCamion(sx, sy, out, attend)) return true;
  // tout droit du même côté du camion : rien à contourner (une destination dans la marge l'arrêtait au coin, où il dansait, T186)
  if ((sx < T.x0 && tx < T.x0) || (sx > T.x1 && tx > T.x1) || (sy < T.y0 && ty < T.y0) || (sy > T.y1 && ty > T.y1)) return false;
  const dx = tx - sx, dy = ty - sy; let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[sx, dx, BX0, BX1], [sy, dy, BY0, BY1]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
  }
  const south = Math.abs(sy - BY0) + Math.abs(ty - BY0) < Math.abs(sy - BY1) + Math.abs(ty - BY1);
  const west = sx < T.x, westT = tx < T.x, sideS = west ? Math.min(sx, BX0 - 0.3) : Math.max(sx, BX1 + 0.3), sideT = westT ? BX0 - 0.3 : BX1 + 0.3;
  // contre une extrémité (dans la marge) : vers le coin du côté du but ; envoyé au coin du sien, il en revenait et y dansait sans fin (T186)
  if (sx > BX0 && sx < BX1 && (sy > T.y1 || sy < T.y0)) { out.x = sideT; out.y = sy > T.y ? BY1 + 0.3 : BY0 - 0.3; }
  else if (sy > BY0 && sy < BY1) { out.x = sideS; out.y = south ? BY0 - 0.3 : BY1 + 0.3; }  // le long d'un flanc : jusqu'au coin de l'extrémité la plus courte
  else if ((sx > BX0 && sx < BX1) || west !== westT) { out.x = sideT; out.y = sy; }   // devant une extrémité : la longer vers le côté du but
  else { out.x = sx; out.y = ty > T.y ? BY1 + 0.3 : BY0 - 0.3; }                      // au coin, du côté du but : longer le flanc
  return true;
}
const W2 = { x: 0, y: 0 };
// Vers un point de passage
function vers(g: PedGo, s: { x: number; y: number }, w: { x: number; y: number }, speed: number): void {
  const ex = w.x - s.x, ey = w.y - s.y, e = det.hypot(ex, ey) || 1; g.dx = ex / e; g.dy = ey / e; g.speed = speed;
}
// Chemin du vendeur sorti vers son poste : contourner le camion jusqu'au marchepied, puis entrer droit par la porte arrière.
const DOOR_X = (T.door0 + T.door1) / 2;
// Où un suiveur attend son meneur entré dans le camion : à l'est de la porte, hors du chemin de qui sort (T.y1 + 0,7, dans l'axe)
// (le second suiveur d'un groupe de trois, un pas plus loin)
const COTE_X = T.x1 + 0.35, COTE_Y = T.y1 + 0.95, COTE = { x: COTE_X, y: COTE_Y };
const devantPorte = (x: number, y: number) => x > T.door0 - 0.8 && x < COTE_X + 1.5 && y >= T.y1 && y < T.y1 + 2;
const CEDE = 4;                                        // m de la porte : le vendeur qui revient passe avant qui sort (T202)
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
    const p = peds[i]; if (i === VENDOR || epingle(i) || p.lead >= 0 || p.grp >= 0 || !calmPed(p)) continue;
    const j = q.line.length; place(q, j, S, i); p.st.x = S.x; p.st.y = S.y; p.st.vx = p.st.vy = 0; p.st.h = j ? regard(q.graine, i) : 0; p.wait = 0;
    q.line.push(i); q.leave[i] = Math.max(q.clock + 8 + rnd(q) * 20, tailLeave(q) + SERVE_GAP);
    q.arr[i] = q.leave[i] - STAY_MIN - rnd(q) * 10;                                // déjà là depuis un moment
    q.idle[i] = 0; q.pat[i] = PAT_MIN + rnd(q) * (PAT_MAX - PAT_MIN);
  }
}

// Un pas. go : consignes déjà décidées (npc.ts) ; une consigne présente veut dire que le promeneur agit : il quitte la file.
// La fonction remplit go pour ceux de la file. shown : promeneurs affichés (les autres ne font pas la queue).
// me : moi à pied et debout (null sinon). taken(i) : promeneur pris ailleurs (ami qui suit quelqu'un, T22) : ni attiré, ni gardé
// dans la file. Renvoie true quand on vient de me servir une crêpe.
export function stepCrepes(q: Crepes, peds: Ped[], shown: number, go: (PedGo | null)[], me: { x: number; y: number; vx: number; vy: number } | null, dt: number, taken?: (i: number) => boolean, props?: Prop[]): boolean {
  q.clock += dt; const ME = q.n; let mine = false;
  for (let k = 0; k <= q.n; k++) { if (q.cd[k] > 0) q.cd[k] = Math.max(0, q.cd[k] - dt); if (q.hold[k] > 0) q.hold[k] = Math.max(0, q.hold[k] - dt); }
  for (let i = 0; i < q.n; i++) if (peds[i].down > 0) q.hold[i] = 0;              // renversé : la crêpe tombe
  if (!me) { q.hold[ME] = 0; }
  // Le vendeur sert s'il est à son poste, debout et libre (mêmes états que pour quitter la file : renversé, titubant, engourdi,
  // occupé ailleurs ou sorti, il ne sert pas). Face au comptoir quand il ne bouge pas ; sorti du camion, il y revient à pied par la porte arrière.
  q.open = false;
  let attend = false;                                                              // le vendeur arrive à la porte : on l'attend dedans
  if (VENDOR < shown) {
    const v = peds[VENDOR], s = v.st, A = VENDOR_AREA, inside = inTruck(s.x, s.y);
    q.open = calmPed(v) && !go[VENDOR] && inside;
    q.vout = inside ? 0 : q.vout + dt;
    if (calmPed(v) && !go[VENDOR]) {
      // Service (T125, revue) : SERT_PRET s avant de tendre la crêpe et tant qu'il la tend, il ne flâne plus et se tourne vers le client au
      // comptoir (un service sur quatre le trouvait à plus de 0,6 rad, le bras le long du camion) ; sinon, face au comptoir quand il ne bouge pas.
      if (inside && etatService(q, SERT_PRET)) {
        v.tx = s.x; v.ty = s.y; v.wait = Math.max(v.wait, 0.5);
        let d = det.atan2(COUNTER.y - s.y, COUNTER.x - s.x) - s.h; d = det.atan2(det.sin(d), det.cos(d)); s.h += d * Math.min(1, 8 * dt);
      } else if (inside && det.hypot(s.vx, s.vy) < 0.3) { let d = Math.PI - s.h; d = det.atan2(det.sin(d), det.cos(d)); s.h += d * Math.min(1, 4 * dt); }
      const atPost = s.x >= A[0] - 0.05 && s.x <= A[1] + 0.05 && s.y >= A[2] - 0.05 && s.y <= A[3] + 0.05;
      if (!inside && q.vout > V_LOST) { s.x = (A[0] + A[1]) / 2; s.y = (A[2] + A[3]) / 2; s.vx = s.vy = 0; v.tx = s.x; v.ty = s.y; q.vout = 0; }   // dernier recours
      else if (!atPost) {                                                          // dehors, ou rentré mais pas encore au comptoir : il y va à pied
        attend = inside || det.hypot(s.x - DOOR_X, s.y - T.y1) < CEDE;
        if (inside) { W2.x = Math.max(A[0], Math.min(A[1], s.x)); W2.y = Math.max(A[2], Math.min(A[3], s.y)); } else vendorHome(s.x, s.y, W2);
        const g = q.gos[VENDOR], ex = W2.x - s.x, ey = W2.y - s.y, e = det.hypot(ex, ey) || 1; g.dx = ex / e; g.dy = ey / e; g.speed = inside ? Math.min(1, 0.3 + e) : 1.2; go[VENDOR] = g;
        v.tx = W2.x; v.ty = W2.y; v.wait = 0;
      }
    }
  }
  // Qui quitte la file : promeneur caché, renversé, titubant, qui agit (consigne npc), ou écarté de sa place ; moi : parti ou en voiture.
  for (let j = q.line.length - 1; j >= 0; j--) {
    const k = q.line[j];
    if (k === ME) {
      if (!me) { drop(q, ME, 0); continue; }
      place(q, j, S); q.away = det.hypot(me.x - S.x, me.y - S.y) > ME_LEAVE ? q.away + dt : 0;
      if (q.away > ME_AWAY_T) drop(q, ME, 0);
      continue;
    }
    const p = peds[k];
    if (k >= shown || p.down > 0 || p.stag > 0 || aloft(p) || go[k] || taken?.(k)) { drop(q, k, REJOIN_CD / 2); continue; }
    if (q.arr[k] >= 0) { if (det.hypot(p.st.x - place(q, j, S).x, p.st.y - S.y) > DROP) drop(q, k, REJOIN_CD / 2); continue; }
    const d = det.hypot(p.st.x - COUNTER.x, p.st.y - COUNTER.y);
    if (d < q.pres[k] - GAIN) { q.pres[k] = d; q.bute[k] = 0; } else if ((q.bute[k] += dt) >= BUTE) drop(q, k, REJOIN_CD);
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
    const du = q.arr[k] >= 0 && q.clock >= q.leave[k], pres = !!b && det.hypot(b.x - COUNTER.x, b.y - COUNTER.y) < porteeDe(q, k);
    if (k === ME && du && !pres && (q.loin += dt) >= SERT_ATTENTE) drop(q, ME, ME_PASSE);
    // T932 : en tête à son heure mais tenu hors de portée (je me tiens devant le guichet) : il renonce, sinon il y restait sans fin
    else if (k !== ME && du && !pres && (q.idle[k] += dt) >= BLOQUE_TETE) { drop(q, k, REJOIN_CD / 2); q.quit++; const p = peds[k]; p.tx = p.st.x; p.ty = p.st.y; p.wait = 0.4; }
    else if (du && b && pres) {
      q.stay[k] = q.clock - q.arr[k]; q.lastLeave = q.clock; q.served++; drop(q, k, APRES_CREPE_CD); q.hold[k] = HOLD_T;
      // un petit groupe fait la queue avec son meneur (peds.ts : ils se tiennent à côté de lui) et repart avec lui, chacun sa crêpe
      if (k !== ME) for (let j = 0; j < Math.min(shown, q.n); j++) if (peds[j].lead === k && peds[j].down <= 0 && det.hypot(peds[j].st.x - b.x, peds[j].st.y - b.y) < 3) q.hold[j] = HOLD_T;
      if (k === ME) mine = true;
      else { const p = peds[k]; p.tx = COUNTER.x - 1.2; p.ty = COUNTER.y + 4.5; p.wait = PRENDRE; }   // le temps de prendre la crêpe, puis il repart vers le nord et dégage le comptoir
    }
  }
  // Arrivées, et consignes de marche vers sa place
  const moi = q.line.indexOf(ME);
  q.recul = me && moi >= 0 ? Math.max(0, Math.min(Q_RECUL, place(q, moi, S).x - me.x)) : 0;
  for (let j = 0; j < q.line.length; j++) {
    const k = q.line[j]; if (k === ME) continue;
    const p = peds[k], s = p.st; place(q, j, S);
    const dx = S.x - s.x, dy = S.y - s.y, d = det.hypot(dx, dy);
    if (q.arr[k] < 0 && d < ARRIVE) { if (!arrive(q, k, j)) { j--; continue; } }
    const g = q.gos[k];
    if (q.react[k] > 0) q.react[k] = Math.max(0, q.react[k] - dt);
    const tient = q.arr[k] >= 0 && (q.react[k] > 0 || d <= (det.hypot(s.vx, s.vy) < 0.05 ? REPART : ARRET));
    if (q.arr[k] < 0 && detour(s.x, s.y, S.x, S.y, W2, attend)) vers(g, s, W2, p.speed);
    else if (!tient && d > ARRET) { g.dx = dx / d; g.dy = dy / d; g.speed = q.arr[k] >= 0 ? Math.min(0.9, 0.4 + d) : p.speed; }
    else { g.dx = g.dy = 0; g.speed = 0; }
    // en chemin et arrêté net (un mât abordé pile en face, dont le détour du camion change de côté) : un pas de côté, toujours le même (T242)
    if (q.arr[k] < 0) pasDeCote(q, k, g, dt);
    // B780 : deux voisins arrivés de la file se contournent d'un bloc
    const devant = j ? q.line[j - 1] : ME; g.lien = q.arr[k] >= 0 && devant !== ME && q.arr[devant] >= 0 ? devant : undefined;
    go[k] = g;
    if (q.arr[k] >= 0 && d < ARRIVE && det.hypot(s.vx, s.vy) < 0.4) {               // à sa place : tourné vers le camion
      let a = det.atan2(COUNTER.y - s.y, T.x - s.x) + (j ? regard(q.graine, k) : 0) - s.h; a = det.atan2(det.sin(a), det.cos(a)); s.h += a * Math.min(1, 5 * dt);
    }
  }
  accompagne(q, peds, Math.min(shown, q.n), go, dt);
  // Les autres promeneurs proches contournent le camion ; un suiveur s'y trouvant en sort aussi, même avec un reste de pause : rien ne la
  // décompte chez un suiveur, il restait dans le passage de son meneur pour de bon (B493)
  for (let i = 0; i < Math.min(shown, q.n); i++) {
    const p = peds[i], s = p.st;
    if (p.lead >= 0 && !go[i] && calmPed(p) && inTruck(peds[p.lead].st.x, peds[p.lead].st.y) && devantPorte(s.x, s.y)) {
      // B458 : son meneur est dedans et sort par là ; il lui laisse la porte et l'attend à côté, tourné vers elle
      COTE.x = p.slot > 0 ? COTE_X : COTE_X + 0.8;
      const g = q.gos[i], ex = COTE.x - s.x, ey = COTE_Y - s.y, e = det.hypot(ex, ey);
      if (e > 0.25) vers(g, s, COTE, p.speed);
      else { g.dx = g.dy = g.speed = 0; let a = det.atan2(T.y1 - s.y, DOOR_X - s.x) - s.h; a = det.atan2(det.sin(a), det.cos(a)); s.h += a * Math.min(1, 5 * dt); }
      go[i] = g; continue;
    }
    if (i === VENDOR || epingle(i) || go[i] || Math.abs(s.x - T.x) > 12 || Math.abs(s.y - T.y) > 12 || !calmPed(p) || (p.wait > 0 && p.lead < 0)) continue;
    // un suiveur que le camion sépare de son meneur en fait le tour aussi (T242)
    const L = p.lead >= 0 && !inTruck(s.x, s.y) ? peds[p.lead].st : null;
    if (L && det.hypot(L.x - s.x, L.y - s.y) < 1.5) continue;
    if (!detour(s.x, s.y, L ? L.x : p.tx, L ? L.y : p.ty, W2, attend)) continue;
    vers(q.gos[i], s, W2, p.speed); go[i] = q.gos[i]; if (!attend) laissePasser(peds, Math.min(shown, q.n), i, q.gos[i]);
  }
  jeGene(q, peds, shown, go, me, attend, dt);
  contourneMoi(q, peds, Math.min(shown, q.n), go, me, taken);
  // Moi : je rejoins la file en me plaçant à la suite du dernier arrivé (place libre, attente possible)
  if (me && q.line.indexOf(ME) < 0 && arrivedCount(q) < Q_MAX && q.cd[ME] <= 0) {
    const a = arrivedCount(q); place(q, a, S, ME);
    if (det.hypot(me.x - S.x, me.y - S.y) < ME_JOIN && det.hypot(me.vx, me.vy) < 1.5) { q.line.splice(a, 0, ME); arrive(q, ME, a); }
  }
  // Attirer un promeneur : seul ou meneur d'un petit groupe (les autres suivent), qui se promène (ni arrêté, ni occupé), assez près, pas collé à moi, et qui sera servi à temps
  q.attract -= dt;
  if (q.attract <= 0) {
    q.attract = ATTRACT_DT;
    const n = q.line.length, a = arrivedCount(q);
    if (a < Q_MAX && n - a < Q_WALK && (n <= Q_MIN + 1 || rnd(q) < P_ATTRACT)) {
      let best = -1, bd = ATTRACT_R;
      let gens = 0; for (let j = 0; j < n; j++) gens += 1 + suiveurs(peds, q.line[j]);
      const off = rnd(q) * 12;                                                       // un peu de hasard dans le choix
      for (let i = 0; i < Math.min(shown, q.n); i++) {
        const p = peds[i], s = p.st;
        if (i === VENDOR || epingle(i) || p.lead >= 0 || go[i] || taken?.(i) || q.cd[i] > 0 || q.line.indexOf(i) >= 0 || !calmPed(p) || p.wait > 0 || p.amp < 0.4) continue;
        if (p.grp === i && gens + 1 + suiveurs(peds, i) > GENS_MAX) continue;
        if (me && det.hypot(me.x - s.x, me.y - s.y) < 4) continue;
        const d = det.hypot(s.x - COUNTER.x, s.y - COUNTER.y), score = d + ((i * 7 + off * 13) % 12);
        // la nuit, personne dont le chemin est barré par le cube ou une pièce du festival (T202) ; ni qui resterait contre une balustrade (T242)
        if (d < ATTRACT_R && score < bd && !barreLaNuit(s.x, s.y, COUNTER.x, COUNTER.y) && arriventTous(peds, i, place(q, n, S, i), props)) { bd = score; best = i; }
      }
      if (best >= 0) {
        const p = peds[best], d = det.hypot(p.st.x - COUNTER.x, p.st.y - COUNTER.y), eta = q.clock + d / p.speed + 2;
        const walkers = q.line.length - arrivedCount(q), lv = Math.max(eta + STAY_MIN, tailLeave(q) + SERVE_GAP * (walkers + 1));
        if (lv - eta <= STAY_MAX - 8) { q.line.push(best); q.arr[best] = -1; q.pres[best] = Infinity; q.bute[best] = q.idle[best] = 0; }
      }
    }
  }
  return mine;
}

/** Arrêté en chemin depuis COTE_T s, il part de côté (70° à gauche), COTE_MAX s en tout (`idle` ne compte l'attente qu'une fois arrivé). */
function pasDeCote(q: Crepes, k: number, g: PedGo, dt: number): void {
  if (q.bute[k] <= COTE_T || q.idle[k] > COTE_MAX) return;
  q.idle[k] += dt; const x = g.dx; g.dx = 0.34 * x - 0.94 * g.dy; g.dy = 0.34 * g.dy + 0.94 * x;
}
// B457 (T242) : le meneur d'un petit groupe appelé à la file y emmène les siens. Avant, la zone de promenade les retenait et ils l'attendaient
// au bord, une minute ou deux. Ils marchent à leur place à côté de lui, puis se tiennent là, tournés vers le comptoir ; quand il s'en va, leur
// promenade ordinaire les ramène avec lui. Resté en arrière sans s'en rapprocher depuis BUTE s, l'un d'eux n'accompagne plus de REJOIN_CD s.
function accompagne(q: Crepes, peds: Ped[], n: number, go: (PedGo | null)[], dt: number): void {
  for (let i = 0; i < n; i++) {
    const p = peds[i]; if (p.lead < 0) continue;
    const L = peds[p.lead], j = q.line.indexOf(p.lead);
    if (j < 0 || go[i] || q.cd[i] > 0 || !calmPed(p) || inTruck(p.st.x, p.st.y)) { q.pres[i] = Infinity; q.bute[i] = q.idle[i] = 0; continue; }
    const s = p.st, d = det.hypot(L.st.x - s.x, L.st.y - s.y);
    if (d < 2 || d < q.pres[i] - GAIN) { q.pres[i] = d; q.bute[i] = 0; } else if ((q.bute[i] += dt) >= BUTE) { q.cd[i] = REJOIN_CD; continue; }
    const f = suitMeneur(peds, p, p.speed), g = q.gos[i], attendu = q.arr[p.lead] >= 0;
    g.dx = f.dx; g.dy = f.dy; g.speed = f.dx || f.dy ? f.speed : 0;
    if (attendu) {
      // son meneur est à sa place : il prend la sienne, à côté, et la suit quand la file avance (T410)
      place(q, j, S);
      // à deux, il prend le côté où il se trouve déjà : passer de l'autre côté le plantait contre son meneur
      if (suiveurs(peds, p.lead) === 1 && (s.y - S.y) * p.slot < 0 && Math.abs(s.y - S.y) > 0.15) p.slot = -p.slot;
      placeSuiveur(q.graine, i, p.slot, S, W2);
      const e = det.hypot(W2.x - s.x, W2.y - s.y);
      if (q.react[p.lead] > 0 || e <= (det.hypot(s.vx, s.vy) < 0.05 ? REPART : ARRET)) g.dx = g.dy = g.speed = 0; else vers(g, s, W2, Math.min(p.speed, 0.4 + e));
    }
    if (d > 1.5 && detour(s.x, s.y, L.st.x, L.st.y, W2)) vers(g, s, W2, Math.max(p.speed, g.speed));   // le camion entre eux
    pasDeCote(q, i, g, dt);
    if (attendu && g.speed === 0) { let a = det.atan2(COUNTER.y - s.y, T.x - s.x) + regard(q.graine, i) - s.h; a = det.atan2(det.sin(a), det.cos(a)); s.h += a * Math.min(1, 5 * dt); }
    go[i] = g;
  }
}

// B493 : je me tiens dans le passage de qui veut sortir du camion. Il patiente POUSSE_T s contre moi, puis me pousse vers la sortie
// (le vendeur, vers l'intérieur, quand c'est lui que j'empêche de rentrer ; on l'attend alors)
// (`q.pousse`, joué par jeu/pnj.ts : `seFraie`) et passe : PASSE_T s au plus, notre contact ne déplace que moi, même si je pousse contre lui.
export const POUSSE_T = 3, PASSE_T = 6;
const GENE_R = 1.3, AVANCE = 0.3, SEUIL = 0.9, RECUL_V = 1;
/** Dans la caisse, ou devant la porte ouverte dans son axe : ailleurs, une paroi nous sépare. */
const auPassage = (x: number, y: number) => inTruck(x, y) || (x > T.door0 && x < T.door1 && y >= T.y1 && y < T.y1 + SEUIL);
/** Moi au coin du fond, lui déjà du côté de la porte. */
const auCoin = (me: { x: number; y: number }, s: { x: number; y: number }) => me.y >= T.y1 - 1 && me.x > T.door1 - 0.1 && s.x < me.x - 0.2 && s.y > T.y1 - 1.6;
/** Il me pousse : le compte repart, et il passe. */
export function seFraie(q: Crepes): void { q.serre.t = 0; q.passe = q.pousse; q.passeT = PASSE_T; }
function jeGene(q: Crepes, peds: readonly Ped[], shown: number, go: (PedGo | null)[], me: { x: number; y: number } | null, attend: boolean, dt: number): void {
  const e = q.serre; q.pousse = -1;
  if (q.passe >= 0) { const p = peds[q.passe]; if (!me || (q.passeT -= dt) <= 0 || q.passe >= shown || !calmPed(p) || !auPassage(p.st.x, p.st.y) || (q.passe === VENDOR) !== attend) q.passe = -1; }
  // il se fraie un passage et je suis au coin : droit vers la porte, sans passer par le coin
  if (q.passe >= 0 && !attend && me && go[q.passe] && auCoin(me, peds[q.passe].st)) { W2.x = DOOR_X; W2.y = T.y1 + 0.7; vers(go[q.passe]!, peds[q.passe].st, W2, go[q.passe]!.speed); }
  // le vendeur, que ma présence tenait au nord de son poste, devant la porte, rend la place au sud
  const v = peds[VENDOR];
  if (q.passe >= 0 && !attend && !go[VENDOR] && calmPed(v) && v.st.y > VENDOR_AREA[3] - RECUL_V) { W2.x = VENDOR_AREA[1]; W2.y = VENDOR_AREA[3] - RECUL_V - 0.3; vers(q.gos[VENDOR], v.st, W2, 1); go[VENDOR] = q.gos[VENDOR]; }
  let qui = -1, pres = GENE_R;
  if (me && auPassage(me.x, me.y)) for (let i = 0; i < Math.min(shown, q.n); i++) {
    const s = peds[i].st; if ((i === VENDOR) !== attend || !go[i] || go[i]!.speed <= 0 || !(attend ? auPassage(s.x, s.y) : inTruck(s.x, s.y))) continue;
    const d = det.hypot(s.x - me.x, s.y - me.y); if (d < pres && !sightBlocked(s.x, s.y, me.x, me.y)) { pres = d; qui = i; }
  }
  if (qui < 0 || !me) { e.i = -1; e.t = 0; return; }
  const s = peds[qui].st;
  if (e.i !== qui || det.hypot(s.x - e.x, s.y - e.y) > AVANCE) { e.i = qui; e.x = s.x; e.y = s.y; e.t = 0; return; }
  if ((e.t += dt) < POUSSE_T) return;
  if (attend || auCoin(me, s)) { W2.x = 2 * me.x - s.x; W2.y = 2 * me.y - s.y; }              // il est entre la porte et moi, ou c'est le vendeur qui rentre : il m'écarte de lui
  // vers la sortie, moi aussi ; contre la paroi du fond, le long d'elle jusqu'à la porte
  else if (!sortieCamion(me.x, me.y, W2)) { W2.x = me.x; W2.y = me.y + 1; } else if (me.y >= T.y1 - 1 && me.x > T.door1 - 0.4) W2.y = me.y;
  const dx = W2.x - me.x, dy = W2.y - me.y, d = det.hypot(dx, dy) || 1;
  q.pousse = qui; q.px = dx / d; q.py = dy / d;
}
// Je fais la queue, arrêté : qui marche droit sur moi me contourne (T856d). Sans cela il me poussait devant lui sur plus de deux mètres, loin
// de la place qu'on m'avait donnée, et la file me passait devant. Ni ceux qui agissent (consigne d'un autre : câlin, coup, fuite), ni la file,
// ni qui sort du camion (jeGene).
const EVITE_R = 1.2, ECART_R = 0.8, PAS_MOI = { x: 0, y: 0 };
function contourneMoi(q: Crepes, peds: Ped[], n: number, go: (PedGo | null)[], me: { x: number; y: number; vx: number; vy: number } | null, taken?: (i: number) => boolean): void {
  if (!me || q.arr[q.n] < 0 || det.hypot(me.vx, me.vy) >= 1.5) return;
  // seulement là où l'on me sert ou à ma place : resté en retrait ailleurs, rien à protéger
  place(q, q.line.indexOf(q.n), PAS_MOI);
  if (det.hypot(me.x - PAS_MOI.x, me.y - PAS_MOI.y) > ME_JOIN && det.hypot(me.x - COUNTER.x, me.y - COUNTER.y) >= ME_SERVI) return;
  for (let i = 0; i < n; i++) {
    const p = peds[i], s = p.st, nx = me.x - s.x, ny = me.y - s.y, d = det.hypot(nx, ny);
    if (d >= EVITE_R || d < 1e-6 || i === VENDOR || epingle(i) || taken?.(i) || !calmPed(p) || inTruck(s.x, s.y) || q.line.indexOf(i) >= 0 || (p.lead >= 0 && q.line.indexOf(p.lead) >= 0)) continue;
    const g = go[i]; if (g && g !== q.gos[i]) continue;
    let dx: number, dy: number, v: number;
    if (g) { dx = g.dx; dy = g.dy; v = g.speed; }
    else if (p.lead >= 0) { const f = suitMeneur(peds, p, p.speed); dx = f.dx; dy = f.dy; v = f.speed; }
    else { if (p.wait > 0) continue; PAS_MOI.x = p.tx - s.x; PAS_MOI.y = p.ty - s.y; const e = det.hypot(PAS_MOI.x, PAS_MOI.y) || 1; dx = PAS_MOI.x / e; dy = PAS_MOI.y / e; v = p.speed; }
    const ux = nx / d, uy = ny / d; if (v <= 0 || dx * ux + dy * uy <= 0) continue;
    // du côté où il penche déjà ; tout près, il s'écarte aussi
    const cote = dy * ux - dx * uy >= 0 ? 1 : -1, loin = d < ECART_R ? 0.5 : 0, ax = -uy * cote - ux * loin, ay = ux * cote - uy * loin, a = det.hypot(ax, ay);
    const o = q.gos[i]; o.dx = ax / a; o.dy = ay / a; o.speed = v; go[i] = o;
  }
}
// Deux personnes au coin de la caisse, l'une vers la porte, l'autre vers le coin : elles se calaient l'une l'autre. Celle qui est le plus loin de la
// sortie laisse passer : elle recule contre la paroi du fond, ou attend sur place.
const PLACE_Y = T.y1 - 2, SERRE_R = 1, RECULE_R = 0.8;
function laissePasser(peds: readonly Ped[], n: number, i: number, g: PedGo): void {
  const s = peds[i].st; if (!inTruck(s.x, s.y) || s.y >= T.y1 - 1) return;
  let d = SERRE_R;
  for (let j = 0; j < n; j++) { const o = peds[j].st; if (j !== i && j !== VENDOR && inTruck(o.x, o.y) && o.y >= T.y1 - 1 && calmPed(peds[j])) d = Math.min(d, det.hypot(o.x - s.x, o.y - s.y)); }
  if (d >= SERRE_R) return;
  if (d < RECULE_R && s.y > PLACE_Y) { W2.x = T.x1 - T.wall - 0.42; W2.y = PLACE_Y - 0.2; vers(g, s, W2, 0.9); } else g.dx = g.dy = g.speed = 0;
}

/** Geste du vendeur (T125, B38). Fonction pure de l'état de la file, rien n'y est écrit et rien n'est tiré : 1, il tend la crêpe,
 *  depuis SERT_AVANT s avant l'heure prévue du premier de la file arrivé (et au plus SERT_ATTENTE s après, si le client tarde à
 *  rejoindre le comptoir) ; 2, il vient de la donner et garde le bras tendu SERT_APRES s, la main vide ; 0 sinon, et toujours quand
 *  il ne sert pas (renversé, bousculé, sorti du camion). */
export const SERT_AVANT = 0.7, SERT_APRES = 0.35, SERT_ATTENTE = 4;
/** Avant de tendre la crêpe, le vendeur s'arrête et se tourne vers le client (stepCrepes) : SERT_PRET s plus tôt. */
export const SERT_PRET = 1.2;
function etatService(q: Crepes, marge: number): 0 | 1 | 2 {
  if (q.clock - q.lastLeave < SERT_APRES) return 2;
  if (!q.line.length) return 0;
  const k = q.line[0], r = q.leave[k] - q.clock;
  return q.arr[k] >= 0 && r < SERT_AVANT + marge && r > -SERT_ATTENTE ? 1 : 0;
}
export function serviceTendu(q: Crepes): 0 | 1 | 2 {
  if (!q.open) return 0;
  return etatService(q, 0);
}
/** Qui tend la main vers la crêpe que le vendeur lui offre (B313) : le premier de la file une fois au comptoir (rang dans les
 *  promeneurs, q.n pour moi) ; -1 sinon. me : moi à pied et debout (null sinon). */
export function preneur(q: Crepes, peds: readonly Ped[], me: { x: number; y: number } | null): number {
  if (serviceTendu(q) !== 1) return -1;
  const k = q.line[0], b = k === q.n ? me : peds[k].st;
  return b && det.hypot(b.x - COUNTER.x, b.y - COUNTER.y) < porteeDe(q, k) ? k : -1;
}
