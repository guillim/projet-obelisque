// Circulation automatique : voitures sur rails, sur les chaussées réelles de la moitié ouest (voir LANES). Elles ralentissent
// dans les virages, derrière un obstacle (autre voiture automatique, voiture de joueur, piéton) et repartent ensuite.
// T121 : elles partent au loin par la rue Royale, le pont et les Champs-Élysées et en reviennent (voir LANES).
// T21 : elles freinent pour toute personne debout sur leur trajectoire (joueur, promeneur : mêmes règles), restent
// arrêtées tant que quelqu'un se tient contre la carrosserie, et une voiture arrêtée peut être prise : son conducteur s'efface
// (retireAi) et une remplaçante revient plus tard par la rue Royale, hors de vue (respawn dans stepTraffic).
import * as det from './maths';
import { makeCar, type CarState } from './car';
import { VOIES } from './proto';
import { dansTour, voieTournee } from './demi-tour';
import { abscisseApres, abscisseAvant, laneLength, lanePoint, GATES, LANES, LANES_AVANT, type Lane } from './world';

// gone : secondes avant le retour d'une remplaçante (0 : en circulation ; Infinity : c'est le serveur qui décidera) ; gen : remplaçantes déjà venues (teinte)
// hold : secondes d'attente restantes après une personne sur la trajectoire ; wait : secondes retenue avant le coin, la sortie prise (T420) ; tour : elle fait demi-tour sur le pont (T788)
export interface AiCar { lane: number; s: number; v: number; cruise: number; st: CarState; blocked: number; gone: number; gen: number; hold: number; wait: number; tour: boolean }
export interface Obstacle { x: number; y: number }

// T194 : les voies sur lesquelles roule la circulation, et ses règles. Celles d'aujourd'hui, sauf sur un téléphone joint à un serveur
// d'avant (le serveur, lui, ne change jamais) : `niveau` est le `vo` de son `welcome`. Sous 2 : les voies d'avant T194 ; sous 3 : les
// règles d'avant T420 (couloir d'une personne, saut du coin sans garde), pour prévoir ce que ce serveur fera.
export let voies: Lane[] = LANES;
export let niveau = VOIES;
// T788 : `c.tour` ne change jamais dans le demi-tour, pour qu'aucune voiture n'y change de place quand le lieu s'ouvre ou se ferme.
const TOUR_MARGE = 20;
/** La file que suit la voiture : celle du demi-tour du pont, ou celle qui saute. */
export const voieDe = (c: AiCar): Lane => (c.tour ? voieTournee(voies[c.lane], c.lane) : voies[c.lane]);
/** Change de voies : chaque voiture garde sa place sur la partie commune (au-delà, le début de la file ; le serveur la replace). */
export function choisirVoies(cars: AiCar[], vo: number): void {
  niveau = vo;
  const v = vo >= 2 ? LANES : LANES_AVANT;
  if (v === voies) return;
  voies = v;
  for (const c of cars) c.s = vo >= 2 ? abscisseApres(c.lane, c.s) : Math.max(0, abscisseAvant(c.lane, c.s));
}

// T420 : le saut du coin Saint-Honoré (d'une rue transversale à l'autre). La voiture y rapetisse puis regrandit sur BOUT_COIN m
// (`cars-bouts.ts`) : aucune ne doit s'arrêter là, ni apparaître sur quelqu'un. Elle ne s'y engage que si la sortie est libre.
export const BOUT_COIN = 4;
/** Le saut du point i de la file est-il celui du coin ? */
export const sautCoin = (l: Lane, i: number): boolean => l.y[i] > 300 && Math.abs(l.x[i]) > 10;
// Longueur de sortie à garder libre : une voiture arrêtée devant une personne (PERSON_STOP) ou derrière une autre (8 m) au-delà est
// entière. PERSONNE, CAISSE : distance à l'axe sous laquelle une personne ou le centre d'une voiture occupe la sortie.
const SORTIE = 8, SORTIE_AUTO = 13, PERSONNE = 2.4, CAISSE = 3;
/** Secondes retenue par quelqu'un dans la sortie avant de renoncer : elle part par le coin sans revenir par là. */
export const COIN_MAX_S = 15;
const coins = new Map<Lane, number[]>();
function coin(l: Lane): number[] {
  let o = coins.get(l);
  if (!o) { o = []; for (let i = 0; i < l.n; i++) if (l.saut[i] && sautCoin(l, i)) o.push((i + 0.5) * l.L / l.n); coins.set(l, o); }
  return o;
}
const sortie = { x: 0, y: 0, h: 0 };
function sortieLibre(l: Lane, J: number, obstacles: readonly Obstacle[], people: readonly Obstacle[]): boolean {
  for (let d = 0.5; d <= SORTIE_AUTO; d += 0.5) {
    lanePoint(l, J + d, sortie);
    for (let k = 0; k < people.length && d <= SORTIE; k++) if (Math.abs(people[k].x - sortie.x) < PERSONNE && det.hypot(people[k].x - sortie.x, people[k].y - sortie.y) < PERSONNE) return false;
    for (let k = 0; k < obstacles.length; k++) if (Math.abs(obstacles[k].x - sortie.x) < CAISSE && det.hypot(obstacles[k].x - sortie.x, obstacles[k].y - sortie.y) < CAISSE) return false;
  }
  return true;
}

export function makeTraffic(n: number): AiCar[] {
  // Voitures réparties au prorata de la longueur des boucles, à intervalles réguliers sur chacune
  const out: AiCar[] = [], p = { x: 0, y: 0, h: 0, v: 0 }, total = LANES.reduce((a, l) => a + laneLength(l), 0);
  const per = LANES.map(l => Math.floor(n * laneLength(l) / total));
  for (let k = 0; per.reduce((a, b) => a + b, 0) < n; k++) per[k % per.length]++;
  let i = 0;
  per.forEach((m, lane) => {
    const L = laneLength(LANES[lane]);
    for (let k = 0; k < m; k++, i++) {
      const s = (k + 0.5 * lane) / m * L;
      lanePoint(LANES[lane], s, p);
      out.push({ lane, s, v: Math.min(9, p.v), cruise: 9.5 + ((i * 37) % 10) * 0.35, st: makeCar(p.x, p.y, p.h), blocked: 0, gone: 0, gen: 0, hold: 0, wait: 0, tour: false });
    }
  });
  return out;
}

// Abscisse ramenée dans [0, L[ : une correction du serveur peut la laisser juste sous 0 ou au-delà de L
export const wrapS = (s: number, L: number) => { const w = ((s % L) + L) % L; return w < L ? w : 0; };
// En ligne : correction douce vers l'abscisse s du serveur, franche si l'écart est grand
export function followAi(c: AiCar, s: number): void {
  const L = laneLength(voies[c.lane]); let d = (s - c.s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
  c.s = wrapS(c.s + (Math.abs(d) > 30 ? d : d * 0.06), L);
}

const tmp = { x: 0, y: 0, h: 0, v: 0 }, look = { x: 0, y: 0, h: 0, v: 0 };
// Abscisse le long de la voie, devant la voiture (de c.s à c.s + LOOK), où la personne (x, y) est à moins de PERSON_CLEAR m
// de l'axe ; Infinity si elle n'y est pas. Projection sur les segments déjà échantillonnés (un par mètre) : pas de lanePoint.
function personAlong(lane: Lane, s: number, x: number, y: number, max: number): number {
  const ds = lane.L / lane.n, i0 = Math.floor(s / ds), m = Math.ceil(Math.min(max, LOOK) / ds) + 1, r = niveau >= 3 ? PERSON_CLEAR : PERSON_CLEAR_AVANT, r2 = r * r;
  // premier passage à portée, puis on garde le pied de la perpendiculaire le plus proche tant qu'on y reste (sinon l'arrêt
  // se calerait sur le bord du disque, ~1 m trop tôt)
  let best = r2, d = Infinity;
  for (let k = 0; k <= m + 2; k++) {
    const i = (i0 + k) % lane.n, j = (i + 1) % lane.n, ax = lane.x[i], ay = lane.y[i], bx = lane.x[j] - ax, by = lane.y[j] - ay, bb = bx * bx + by * by;
    if (lane.saut[i]) continue;
    const t = bb > 0 ? Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / bb)) : 0, ex = x - ax - bx * t, ey = y - ay - by * t, e2 = ex * ex + ey * ey;
    if (e2 < best) { const a = (i0 + k + t) * ds - s; if (a > 0) { best = e2; d = a; } }
    else if (d < Infinity) break;
    else if (k > m) break;
  }
  return d < max ? d : Infinity;
}
// Personne sur la trajectoire : à moins de PERSON_CLEAR m de l'axe de la voie, mesuré le long de la voie (virages compris)
// sur LOOK m devant ; à l'arrêt, quiconque se tient à moins de STAY_R m du centre de la voiture la retient (à la portière, devant).
export const PERSON_CLEAR = 1.8, PERSON_CLEAR_AVANT = 1.4, STAY_R = 3.4, AI_TAKE_R = 3.2, AI_TAKE_V = 0.4;
// Arrêt devant une personne : centre de la voiture à PERSON_STOP m d'elle le long de la voie (pare-chocs à ~2,5 m),
// freinage régulier à PERSON_DECEL m/s² (v = √(2·a·reste)), sans approche au pas.
export const PERSON_STOP = 4.8;
const PERSON_DECEL = 4, LOOK = 26, HOLD_S = 1.2;
// Point de retour des remplaçantes : l'abscisse la plus au nord de chaque boucle (fond de la rue Royale, hors de vue)
// T420 : la voiture qui a renoncé au coin, la rue Royale prise, revient au début d’un autre morceau, au loin (file 0 : pont, Champs-Élysées)
const fonds = (l: Lane): number[] => {
  let best = 0; for (let i = 0; i < l.n; i++) if (l.y[i] > l.y[best]) best = i;
  const out = [best * l.L / l.n];
  for (let i = 0; i < l.n; i++) if (l.saut[i] && !sautCoin(l, i)) { const j = (i + 1) % l.n; if (l.y[j] < 0 || Math.abs(l.x[j]) > 150) out.push(j * l.L / l.n); }
  return out;
};
const SPAWN = new Map([LANES, LANES_AVANT].map(v => [v, v.map(fonds)]));
// Garée hors du monde (ni rendue, ni heurtée) tant qu'elle est partie
const hide = (c: AiCar, i: number) => { c.st.x = 0; c.st.y = -9000 - i * 20; c.st.vx = c.st.vy = c.st.vf = 0; };

// Délai déterministe avant la remplaçante : 30 à 60 s
export const replaceDelay = (i: number, gen: number) => 30 + ((i * 7919 + gen * 104729) % 31);
// T788 : au-delà de la barrière du pont, à pied seulement : personne n'y prend le volant (le relais ramènerait la voiture sur la place).
export const surPont = (c: AiCar): boolean => c.st.y < GATES[1].y;
// Une voiture automatique est prenable par quelqu'un en (x, y) : en circulation, arrêtée, et à portée de portière.
export const aiTakeable = (c: AiCar, x: number, y: number) => c.gone === 0 && c.v < AI_TAKE_V && det.hypot(c.st.x - x, c.st.y - y) < AI_TAKE_R && !surPont(c);
// Le conducteur s'efface : la voiture quitte la circulation ; delay (s) avant qu'une remplaçante ne revienne.
export function retireAi(cars: AiCar[], i: number, delay: number): void {
  const c = cars[i]; c.gone = delay; c.v = 0; c.blocked = 0; c.hold = 0; c.wait = 0; hide(c, i);
}
// Remet la voiture i en circulation à l'abscisse s (par défaut le fond de la rue Royale) ; gen : nouvelle teinte.
export function restoreAi(cars: AiCar[], i: number, s = SPAWN.get(voies)![cars[i].lane][0], gen = cars[i].gen + 1): void {
  const c = cars[i]; c.gone = 0; c.gen = gen; c.s = wrapS(s, voies[c.lane].L); c.hold = 0; c.blocked = 0; c.wait = 0;
  lanePoint(voieDe(c), s, tmp); c.v = Math.min(6, tmp.v); c.st.x = tmp.x; c.st.y = tmp.y; c.st.h = tmp.h;
}

// obstacles : voitures (couloir droit devant le capot) ; people : personnes debout (couloir le long de la voie, voir PERSON_CLEAR).
// auto : la voiture partie revient d'elle-même après son délai (hors ligne et sur le serveur ; en ligne, le téléphone suit le serveur).
// tour : les voitures font demi-tour sur le pont au lieu de s'y effacer (T788 : lieu ouvert ; toujours sur le serveur).
export function stepTraffic(cars: AiCar[], obstacles: readonly Obstacle[], dt: number, people: readonly Obstacle[] = [], auto = true, tour = false): void {
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (c.tour !== tour && (c.gone > 0 || !dansTour(c.lane, c.s, TOUR_MARGE))) c.tour = tour;
    const lane = voieDe(c), L = laneLength(lane);
    if (c.gone > 0) {
      c.gone -= dt;
      if (c.gone > 0) continue;
      // retour seulement si la place est libre et que personne n'est assez près pour la voir apparaître ; sinon nouvel essai plus tard
      let s0 = -1;
      for (const s of SPAWN.get(voies)![c.lane]) {
        // T788 : pas au milieu du pont, on la verrait apparaître
        if (tour && dansTour(c.lane, s)) continue;
        lanePoint(lane, s, look); let clear = auto;
        for (let j = 0; j < cars.length && clear; j++) if (j !== i && cars[j].gone === 0 && cars[j].lane === c.lane) { const d = ((cars[j].s - s) % L + L) % L; if (Math.min(d, L - d) < 25) clear = false; }
        for (const o of [...obstacles, ...people]) if (clear && det.hypot(o.x - look.x, o.y - look.y) < 45) clear = false;
        if (clear) { s0 = s; break; }
        if (c.wait < COIN_MAX_S) break;
      }
      if (s0 < 0) { c.gone = 0.5; continue; }
      restoreAi(cars, i, s0);
    }
    c.s = wrapS(c.s, L);
    // Distance libre devant : voiture automatique qui précède sur la même voie…
    let gap = 1e9;
    for (let j = 0; j < cars.length; j++) {
      if (j === i || cars[j].lane !== c.lane || cars[j].gone > 0) continue;
      const d = ((cars[j].s - c.s) % L + L) % L; if (d < gap) gap = d;
    }
    // … ou obstacle dans le couloir devant le capot
    const fx = det.cos(c.st.h), fy = det.sin(c.st.h); let byObstacle = false, byPerson = false;
    for (let k = 0; k < obstacles.length; k++) {
      const dx = obstacles[k].x - c.st.x, dy = obstacles[k].y - c.st.y;
      const ahead = dx * fx + dy * fy, side = Math.abs(-dx * fy + dy * fx);
      if (ahead > 0.5 && ahead < 26 && side < 2.3 + ahead * 0.06 && ahead < gap) { gap = ahead; byObstacle = true; }
    }
    // … ou personne sur la trajectoire (le long de la voie), ou contre la voiture arrêtée : distance à part, on s'arrête devant elle
    let pgap = Infinity;
    for (let k = 0; k < people.length; k++) {
      const o = people[k], dx = o.x - c.st.x, dy = o.y - c.st.y;
      if (Math.abs(dx) > LOOK + 2 || Math.abs(dy) > LOOK + 2) continue;
      const d2 = dx * dx + dy * dy, fwd = dx * fx + dy * fy;
      if (c.v < 1 && d2 < STAY_R * STAY_R && fwd > -2.5) { pgap = 0; byPerson = true; continue; }
      if (fwd < 0 || d2 > (LOOK + 2) * (LOOK + 2)) continue;
      const d = personAlong(lane, c.s, o.x, o.y, Math.min(pgap, LOOK));
      if (d < pgap) { pgap = d; byPerson = true; }
    }
    if (byPerson) c.hold = HOLD_S; else if (c.hold > 0) { c.hold -= dt; pgap = 0; }
    // … ou la sortie du coin prise (T420) : on attend entière, avant de rapetisser ; `reste` : chemin jusqu'à ce point
    let reste = Infinity, pris = false, sort = Infinity;
    const J = niveau >= 3 ? coin(lane) : [];
    for (let k = 0; k < J.length; k++) {
      // chemin jusqu'au saut ; négatif : sauté depuis peu
      let q = ((J[k] - c.s) % L + L) % L; if (q > L / 2) q -= L;
      const arret = q - L / lane.n - BOUT_COIN - 0.2;
      if (q <= 0 || arret > LOOK) continue;
      let auto1 = false;
      for (let j = 0; j < cars.length && !auto1; j++) if (j !== i && cars[j].gone === 0 && cars[j].lane === c.lane && ((cars[j].s - J[k]) % L + L) % L < SORTIE_AUTO) auto1 = true;
      const gens = !sortieLibre(lane, J[k], obstacles, people);
      // trop longtemps : elle s'engage quand même, rapetisse, et quitte la circulation au lieu de sauter sur lui
      // (T424) de même si elle était déjà dans la rampe quand la sortie s'est prise ; `sort` : chemin jusqu'au saut qu'elle ne fera pas
      if (gens && arret <= -0.3) c.wait = COIN_MAX_S;
      if (gens && c.wait >= COIN_MAX_S) { sort = q; if (q < 1.5 * L / lane.n && auto) pris = true; else if (q < 1.5 * L / lane.n) reste = 0; continue; }
      if ((gens || auto1) && arret > -0.3) { reste = Math.max(0, arret); if (gens && c.v < 0.5) c.wait += dt; }
      else if (!gens) c.wait = 0;
    }
    // `wait` gardé pendant son absence : elle seule peut revenir par un autre morceau
    if (pris) { retireAi(cars, i, replaceDelay(i, c.gen)); c.wait = COIN_MAX_S; continue; }
    // qui est au-delà de ce saut ne la retient plus
    if (pgap > sort) pgap = Infinity;
    if (gap > sort) gap = 1e9;
    lanePoint(lane, c.s, tmp);
    let target = gap < 8 ? 0 : Math.min(c.cruise, tmp.v, (gap - 8) * 0.9);
    if (pgap < Infinity) target = Math.min(target, pgap <= PERSON_STOP ? 0 : Math.sqrt(2 * PERSON_DECEL * (pgap - PERSON_STOP)));
    if (reste < Infinity) target = Math.min(target, reste < 0.05 ? 0 : Math.sqrt(2 * PERSON_DECEL * reste));
    c.v += Math.max(-14 * dt, Math.min(4 * dt, target - c.v));
    if (c.v < 0) c.v = 0;
    c.blocked = (byObstacle || byPerson) && c.v < 0.5 ? c.blocked + dt : 0;   // secondes passées à l'arrêt derrière quelqu'un
    c.s = (c.s + c.v * dt) % L;
    lanePoint(lane, c.s, tmp);
    c.st.vx = det.cos(tmp.h) * c.v; c.st.vy = det.sin(tmp.h) * c.v; c.st.vf = c.v;
    c.st.x = tmp.x; c.st.y = tmp.y; c.st.h = tmp.h;
  }
}
