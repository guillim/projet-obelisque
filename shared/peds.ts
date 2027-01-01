// Piétons d'ambiance : promeneurs qui flânent sur le terre-plein et les trottoirs, et s'écartent des joueurs.
import * as det from './maths';
import { bornerCorps } from './zones';
import type { CarState } from './car';
import type { Glisse } from './glisse';
import { collideStatics, horsVoitures, makeWalker, stepWalker, type WalkerConfig, type WalkerState } from './walker';
import { fixeContre, PED_ZONES, pushFromProps, type Prop } from './world';
import { stepStagger, type PunchCount } from './punch';
import { RISE_RATE, TAKE_IMMUNE, TAKE_RISE } from './takedown';
import { stepLunge, tickActor } from './actor';
import { coteChute, TILT_CHUTE } from './chute';
import { inTruck, TRUCK, VENDOR } from './camion';
import { AILLEURS, poser, POSTES, RANGS } from './comportements/caracteres/postes';
import { barreLaNuit, flane, quitteChaussee, suitMeneur } from './comportements/groupe';
import { capRetour, oublie, pietine, surveille, conduitGrimpe, enHauteur, tenteGrimpe, type Grimpeurs } from './comportements/grimpe';
import { occupe } from './escalade';
import { bousculeNeuf, pasBouscule, razBouscule, type Bouscule } from './bousculade';
import { COURSE_PNJ, freinerCoureur, heurtsCoureur, surSesJambes, type Heurts, BRANCHE } from './comportements/bousculade-pnj';
import { auRepos, degage, depart } from './gisant';
import { aloft, driftFlight, endFlight, flightFloor, FLY_NONE, holding, lowBody, lowCars, makeFlight, stepAlt, type Flight } from './balloon';

// z : hauteur au-dessus du sol ; vz : vitesse verticale ; tilt : 0 debout → π/2 couché ; down : secondes restantes au sol.
// stag : secondes restantes de titubement après un coup de poing ; pc : coups reçus récemment (voir punch.ts).
// pcd, tcd, kcd : délais restants avant le prochain coup de poing, plaquage ou coup de pied ; lock : blocage après un plaquage ; lg : pas vers la cible (voir actor.ts).
// lead : rang du meneur pour qui marche en petit groupe (-1 sinon), slot : décalage latéral dans le groupe (m) ; grp : groupe (rang du meneur, -1 seul).
// lull : secondes de léthargie restantes après un câlin reçu (il reste sur place).
// roue : une voiture l'a touché au sol (contacts.ts), jusqu'à ce qu'il soit debout.
// fly : vol au ballon cœur (balloon.ts), la hauteur s'ajoute à z au rendu.
// sur : hauteur du dessus (scène, toit, bloc) où il tient, hors geste d'escalade (tenue par escalade.ts) ; 0 : au sol, en plein geste ou au ballon.
// duo : 1 auteur, 2 personne tenue d'un plaquage au sol à deux (duo.ts), conduit par le jeu, 0 sinon ;
// tk : 1 pendant un plaquage (jusqu'au relevé) ; safe : secondes d'immunité restantes après un plaquage (voir takedown.ts).
export interface Ped { st: WalkerState; tx: number; ty: number; zone: number; speed: number; wait: number; phase: number; amp: number; z: number; vz: number; tilt: number; down: number; spin: number; stag: number; pc: PunchCount; tk: number; duo: number; safe: number; lull: number; lead: number; slot: number; grp: number; pcd: number; tcd: number; kcd: number; lock: number; lg: Lunge; fly: Flight; roue: boolean; av: number; sur: number; /** T1318 : ce que coûtent les heurts à qui court (bousculade.ts) */ bo: Bouscule; /** T1318 : son élan (m/s) tant qu'il court, 0 sinon */ cvx: number; cvy: number; /** T482 : un enfant (comportements/enfants.ts) */ enf?: boolean; /** T856c : place de personnage que personne ne tient (`absenter`) */ absent?: boolean; /** B770 : en trottinette ou sur un engin ; `lock` n'y refuse que mes gestes, pas ceux qu'on me porte */ enSelle?: boolean }
// Pas vers la cible : de (x0, y0) à (x1, y1) en dur s (t : écoulé) ; v : vitesse affichée
export interface Lunge { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; v: number }
const actorInit = () => ({ duo: 0, pcd: 0, tcd: 0, kcd: 0, lock: 0, lg: { x0: 0, y0: 0, x1: 0, y1: 0, t: 0, dur: 0, v: 0 }, fly: makeFlight(), roue: false, av: 0, sur: 0 });

/** T482 : vitesses (m/s) au plus d'un enfant heurté, au sol et vers le haut. */
export const ENF_V = 4.5, ENF_VZ = 1.6;
// Projette un promeneur : vitesse horizontale héritée du choc, petit saut, chute puis quelques secondes au sol.
export function knockPed(p: Ped, vx: number, vy: number): void {
  // T482 : un enfant est repoussé moins loin et presque sans quitter le sol
  if (p.enf) { const v = det.hypot(vx, vy), k = v > ENF_V ? ENF_V / v : 1; vx *= k; vy *= k; }
  const sp = det.hypot(vx, vy);
  p.st.vx = vx * 1.05; p.st.vy = vy * 1.05; p.vz = p.enf ? ENF_VZ : Math.min(6.5, 1.5 + sp * 0.32); p.z = Math.max(p.z, 0.05); p.down = 3.2 + Math.min(2, sp * 0.1);
  // face au choc : le corps part en arrière et retombe sur le dos ; choc dans le dos (T130, chute.ts) : dos au choc, en avant, à plat ventre ; la tête toujours dans le sens de la projection
  p.spin = coteChute(p, vx, vy); p.wait = 0; p.stag = 0; p.lock = 0; p.lg.dur = 0; p.roue = false;
}
// Zones de promenade : voir PED_ZONES (terre-plein, anciens fossés, trottoirs nord et sud, demi-place est piétonne).
// Le terre-plein et la demi-place piétonne sont les plus fréquentés.
const ZONES = PED_ZONES;
const WEIGHTS = [0, 13, 1, 14, 2, 9, 3, 15, 0, 4, 10, 16, 5, 6, 17, 11, 0, 7, 8, 18, 12, 1, 3, 14];
const FIN = { x: 0, y: 0 };
const ACCEL = 7, CFG: WalkerConfig = { speed: 1, accel: ACCEL }, NO_CARS: CarState[] = [];
function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function makePeds(n: number, seed = 77): Ped[] {
  const r = rnd(seed), out: Ped[] = [];
  for (let i = 0; i < n; i++) {
    // rang 24 (T129) : sur la moitié ouest du trottoir sud, où personne ne vivait (le seul rang de la table qui y mène est pris par un groupe) ;
    // rangs 30 et 26 (T932) : sur la moitié est (son seul habitant, le 15, joue un personnage de zone) et au bord d'un passage piéton
    // (les 9 et 10 qui y vivaient en jouent deux autres)
    const zone = i === 24 ? 12 : i === 30 ? 11 : i === 26 ? 4 : WEIGHTS[i % WEIGHTS.length], z = ZONES[zone];
    const p: Ped = { st: makeWalker(z[0] + r() * (z[1] - z[0]), z[2] + r() * (z[3] - z[2]), r() * 6), tx: 0, ty: 0, zone, speed: 1.1 + r() * 0.6, wait: r() * 3, phase: r() * 6, amp: 0, bo: bousculeNeuf(), cvx: 0, cvy: 0, z: 0, vz: 0, tilt: 0, down: 0, spin: 0, stag: 0, pc: { n: 0, t: -1e9 }, tk: 0, safe: 0, lull: 0, lead: -1, slot: 0, grp: -1, ...actorInit() };
    p.tx = z[0] + r() * (z[1] - z[0]); p.ty = z[2] + r() * (z[3] - z[2]); out.push(p);
    // Petits groupes : sur neuf promeneurs, un trio (0, 1, 2) et un couple (4, 5) ; les suiveurs marchent aux côtés du meneur
    const k = i % 9, lead = k === 1 || k === 5 ? i - 1 : k === 2 ? i - 2 : -1;
    if (lead >= 0) {
      const L = out[lead]; p.lead = lead; p.grp = L.grp = lead; p.zone = L.zone; p.speed = L.speed; p.slot = k === 2 ? -0.8 : 0.8;
      p.st.x = L.st.x - det.sin(L.st.h) * p.slot; p.st.y = L.st.y + det.cos(L.st.h) * p.slot; p.st.h = L.st.h;
    }
  }
  // Le vendeur du camion à crêpes (T26) : un promeneur seul, posté derrière le comptoir (dernière zone), qui va et vient doucement
  if (n > VENDOR) {
    const v = out[VENDOR], z = ZONES[ZONES.length - 1];
    v.zone = ZONES.length - 1; v.speed = 0.7; v.st.x = v.tx = (z[0] + z[1]) / 2; v.st.y = v.ty = (z[2] + z[3]) / 2; v.st.h = Math.PI; v.wait = 4;
  }
  // Les personnages à caractère (T856) : chacun prend son rang après le tirage, qui ne bouge donc pas (un groupe d'où vient l'un d'eux
  // continue sans lui) ; ceux d'une zone sont absents tant qu'elle n'est pas ouverte (places.ts)
  POSTES.forEach((q, k) => { if (n > RANGS[k]) { if (q.lieu === undefined) poser(out[RANGS[k]], q); else absenter(out[RANGS[k]]); } });
  return out;
}

// Fait avancer un corps renversé : vol balistique, glissade, temps au sol. Renvoie false quand il peut se relever.
// sol faux (B247) : couché sur un dessus, dont escalade.ts tient les bords ; le décor au sol ne le repousse pas.
export function stepKnocked(p: Ped, dt: number, sol = true): boolean {
  const s = p.st;
  if (auRepos(p)) { p.amp = 0; p.down -= dt; }                                    // immobile tant que rien ne le touche (gisant.ts)
  else {
    depart(p);
    const x0 = s.x, y0 = s.y;
    p.vz -= 16 * dt; p.z += p.vz * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (p.z <= 0) { p.z = 0; if (p.vz < -3) p.vz = -p.vz * 0.25; else p.vz = 0; const f = Math.max(0, 1 - 6 * dt); s.vx *= f; s.vy *= f; }
    if (sol) { collideStatics(s, x0, y0); bornerCorps(s, 1); }                              // glisse au sol sans traverser le décor
    s.h = p.spin; p.tilt = Math.min(Math.PI / 2, p.tilt + TILT_CHUTE * dt); p.amp = 0;
    if (p.z === 0 && (p.tk || p.roue || det.hypot(s.vx, s.vy) < 0.3)) p.down -= dt;   // plaqué, ou emporté par une voiture : le temps court même en glissant
  }
  if (p.down <= 0) { p.down = 0; s.vx = s.vy = 0; if (p.tk) { p.tk = 0; p.safe = TAKE_RISE + TAKE_IMMUNE; } return false; }
  return true;
}
// Vol au ballon, commun à tous les corps : un coup reçu (titube, renversé, plaqué ; seulement possible près du sol) fait
// lâcher le ballon, et la hauteur restante devient la hauteur du corps, qui retombe (stepKnocked, stepStagger) : personne
// ne titube en flottant. Sinon la hauteur avance, sans descendre à travers un objet survolé.
// Renvoie true si le corps est conduit par le vol (il tient le ballon).
// Debout sans ballon mais encore un peu en l'air (prise refusée par le serveur juste après l'envol) : retombe sur ses pieds.
export function stepFlightBody(p: Ped, dt: number): boolean {
  if (p.fly.ph === FLY_NONE) {
    if (p.z > 0 && p.down <= 0 && p.stag <= 0) { p.vz -= 16 * dt; p.z = Math.max(0, p.z + p.vz * dt); if (p.z === 0) p.vz = 0; }
    return false;
  }
  if (p.down > 0 || p.stag > 0 || p.tk > 0) { p.z = Math.max(p.z, endFlight(p.fly)); return false; }
  stepAlt(p.fly, dt, flightFloor(p.st.x, p.st.y, p.fly.alt));
  return holding(p.fly);
}
export function makeBody(st: WalkerState): Ped { return { st, tx: 0, ty: 0, zone: 0, speed: 0, wait: 0, phase: 0, amp: 0, z: 0, vz: 0, tilt: 0, down: 0, spin: 0, stag: 0, pc: { n: 0, t: -1e9 }, tk: 0, safe: 0, lull: 0, lead: -1, slot: 0, grp: -1, bo: bousculeNeuf(), cvx: 0, cvy: 0, ...actorInit() }; }

/** Personne ne tient ce rang en ce moment (T856c) : un corps neuf, rangé loin de tout, ni simulé ni dessiné, jusqu'à ce que `poser` (postes.ts) le reprenne. */
export function absenter(p: Ped): void {
  Object.assign(p, makeBody(p.st), { zone: p.zone, speed: p.speed, wait: Infinity, absent: true });
  p.st.x = p.st.y = p.tx = p.ty = AILLEURS; p.st.vx = p.st.vy = 0;
}

/** Repousse s à SOLID m du corps en (x, y) ; rend l'allure (m/s) à laquelle ce corps venait sur lui, 0 sans contact. */
function solidFrom(s: WalkerState, x: number, y: number, vx: number, vy: number): number {
  const ax = s.x - x, ay = s.y - y; if (Math.abs(ax) >= SOLID || Math.abs(ay) >= SOLID) return 0;   // presque tous : sans racine
  const d = det.hypot(ax, ay); if (d >= SOLID || d <= 0.01) return 0;
  s.x = x + ax / d * SOLID; s.y = y + ay / d * SOLID; return Math.max(0, (vx * ax + vy * ay) / d);
}
// m par pas, en plus de son allure et de celle à laquelle on vient sur lui (sinon un coureur le traverse) : qui se trouve dans un autre corps en
// ressort peu à peu, sans bond (T245, B511 ; DOUX de jeu/calins.ts)
const ECART = 0.05;
// Zone piétonne qui contient (x, y) (marge de 0,3 m), -1 sur la chaussée
export function zoneAt(x: number, y: number): number {
  for (let k = 0; k < ZONES.length; k++) { const z = ZONES[k]; if (x >= z[0] - 0.3 && x <= z[1] + 0.3 && y >= z[2] - 0.3 && y <= z[3] + 0.3) return k; }
  return -1;
}
// Se tourne sur place vers le cap h (au plus `max` rad/s), sans dépasser
function turnTo(s: WalkerState, h: number, dt: number, max = 5): void {
  if (det.hypot(s.vx, s.vy) > 0.4) return;                                     // encore en marche : le cap suit la vitesse
  const d = det.atan2(det.sin(h - s.h), det.cos(h - s.h)), m = max * dt; s.h += Math.max(-m, Math.min(m, d));
}
const FREIN = 6;                         // m/s² : freinage avant le bord d'une zone, un peu sous l'accélération d'un corps (CFG.accel)
/** Part de l'allure (d, de -1 à 1, sur un axe) qui laisse s'arrêter au bord lo ou hi de la zone, au freinage FREIN (T202). */
function versBord(d: number, speed: number, a: number, lo: number, hi: number, dt: number): number {
  const e = Math.max(0, d > 0 ? hi - a : a - lo), h = FREIN * dt / 2, v = Math.min(e / dt, Math.sqrt(h * h + 2 * FREIN * e) - h) / speed;
  return d > v ? v : d < -v ? -v : d;
}
const RENTRE = 1.2;                      // m/s : allure de qui, une consigne finie, se trouve dans la marge de sa zone et y rentre
/** Position tenue dans la zone lo..hi sur un axe, a0 au pas d'avant : le bord arrête ; qui était déjà au-delà le regagne à pied, sans bond (T242). */
function auBord(a: number, a0: number, lo: number, hi: number, dt: number): number {
  return a < lo ? (a0 < lo ? Math.min(lo, Math.max(a, a0 + RENTRE * dt)) : lo) : a > hi ? (a0 > hi ? Math.max(hi, Math.min(a, a0 - RENTRE * dt)) : hi) : a;
}
// Consigne d'un personnage qui agit (voir npc.ts) : direction (dx, dy) et allure, ou rester sur place (speed 0) ; null : promenade normale.
// fh : sur place, cap vers lequel il se tourne (un ami regarde la personne qu'il suit, T22) ; pivot : sa vitesse de rotation (rad/s, 5 sinon).
// sep (ami, T22) : il s'écarte des autres corps (promeneurs, joueurs) même en courant, et ne les traverse pas ;
// keep : il reste dans sa zone piétonne (ne descend pas sur la chaussée).
/** lien (B780, B771) : avec peds[lien] je forme un bloc (file, bagarre) que les promeneurs contournent au lieu de le traverser. */
export interface PedGo { dx: number; dy: number; speed: number; fh?: number; pivot?: number; sep?: boolean; keep?: boolean; grimpe?: boolean; attend?: boolean; glisse?: Glisse; vrille?: number; lien?: number; face?: boolean }   // glisse, vrille : patineur de Noël (noel.ts), lames et pirouette (rad/s)
// face (T1227) : marche sans quitter fh des yeux (pas en arrière ou de côté)
// grimpe (T56b) : fuit, poursuit ou suit, il franchit ce qui l'arrête ; attend : ami posé là-haut à côté de qui il suit
const SEPARE = 3;                        // m : au-delà, un suiveur doit se rapprocher de son meneur
const AU_LARGE = 1.4;                    // m : à cette distance d'un personnage, un promeneur commence à s'en écarter
const BLOC = 3;                          // m : au-delà, les deux d'un lien (`PedGo.lien`) ne forment plus un bloc
const SEP = 0.75, SOLID = 0.5;           // m : un ami s'écarte des corps plus proches que SEP, et n'approche jamais à moins de SOLID
// props : mobilier debout (bornes, potelets, feux…) ; chaque corps le contourne ou bute contre lui dans tous ses états (marche, titube, tombe, au sol, se fend).
// shown : seuls les shown premiers promeneurs sont affichés (foule réduite) ; un ami ne s'écarte que d'eux.
/** Une personne (ou une voiture) dont les promeneurs s'écartent ; gisant : couchée ou en l'air, un corps en vol bas l'ignore ;
 *  vx, vy : sa vitesse (m/s), pour que celui sur qui elle court cède assez vite (T245) ; absente : à l'arrêt. */
export interface Autre { x: number; y: number; fast: boolean; gisant?: boolean; vx?: number; vy?: number }
export function stepPeds(peds: Ped[], avoid: readonly Autre[], dt: number, go?: readonly (PedGo | null)[], props?: Prop[], shown = peds.length, cars: readonly CarState[] = NO_CARS, esc?: Grimpeurs, heurts?: Heurts): void {
  stepPedsInner(peds, avoid, dt, go, shown, cars, esc, props, heurts ?? BRANCHE.heurts);
  if (props) for (let i = 0; i < peds.length; i++) if ((!esc || !enHauteur(esc, i, peds[i])) && !auRepos(peds[i])) pushFromProps(props, peds[i].st, BODY_R, peds[i].lg);
  for (let i = 0; i < peds.length; i++) if (!esc || !enHauteur(esc, i, peds[i])) degage(peds[i], props, dt);   // allongé, il ne finit dans rien (B410)
}
const CAP = { x: 0, y: 0 };
/** B780, B771 : une file ou une bagarre (`PedGo.lien`) ne se traverse pas. Le point le plus proche du segment repousse comme un corps,
 *  et qui doit passer de l'autre côté le longe vers le bout qui l'allonge le moins, sauf s'il donne sur le décor (tête au comptoir). */
function contourneBlocs(peds: readonly Ped[], go: readonly (PedGo | null)[], i: number, p: Ped, dx: number, dy: number, out: { x: number; y: number }): void {
  const s = p.st; out.x = dx; out.y = dy;
  for (let j = 0; j < peds.length; j++) {
    const l = go[j]?.lien; if (l === undefined || j === i || l === i || peds[j].absent || peds[l].absent) continue;
    const a = peds[j].st, b = peds[l].st, bx = b.x - a.x, by = b.y - a.y, bb = bx * bx + by * by;
    if (bb > BLOC * BLOC || bb <= 0.01) continue;
    const t = Math.max(0, Math.min(1, ((s.x - a.x) * bx + (s.y - a.y) * by) / bb)), ax = s.x - a.x - bx * t, ay = s.y - a.y - by * t;
    if (Math.abs(ax) >= AU_LARGE || Math.abs(ay) >= AU_LARGE) continue;
    const ad = det.hypot(ax, ay); if (ad >= AU_LARGE || ad <= 0.01) continue;
    const w = 1 - ad / AU_LARGE;
    out.x += ax / ad * w * 2.5; out.y += ay / ad * w * 2.5;
    if (((s.x - a.x) * by - (s.y - a.y) * bx) * ((p.tx - a.x) * by - (p.ty - a.y) * bx) >= 0) continue;
    // les deux bouts de la file : la tête en suivant les liens, la queue en les remontant
    let tete = l, queue = j;
    for (let n = 0, m = go[tete]?.lien; n < 8 && m !== undefined; n++, m = go[tete]?.lien) tete = m;
    for (let n = 0; n < 8; n++) { const m = go.findIndex(o => o?.lien === queue); if (m < 0) break; queue = m; }
    const d = (e: number) => det.hypot(peds[e].st.x - s.x, peds[e].st.y - s.y) + det.hypot(p.tx - peds[e].st.x, p.ty - peds[e].st.y);
    // un bout qui n'a pas 1 m de libre au-delà de lui n'est pas un passage : contre le camion, on finissait dedans par sa porte
    const barre = (e: number, v: number | undefined) => {
      if (v === undefined || v < 0) return false;
      const o = peds[e].st, m = peds[v].st, lg = det.hypot(o.x - m.x, o.y - m.y) || 1, x = o.x + (o.x - m.x) / lg, y = o.y + (o.y - m.y) / lg;
      return fixeContre(x, y, BODY_R);
    };
    const bt = barre(tete, go.findIndex(o => o?.lien === tete)), bq = barre(queue, go[queue]?.lien);
    const u = (bt !== bq ? (bq ? 1 : -1) : d(tete) < d(queue) ? 1 : -1) * Math.min(1, w * 3) * 1.5 / Math.sqrt(bb);
    out.x += bx * u; out.y += by * u;
  }
}
export const BODY_R = 0.36;              // m : rayon d'un corps contre le mobilier (le joueur : 0,42)
function stepPedsInner(peds: Ped[], avoid: readonly Autre[], dt: number, go: readonly (PedGo | null)[] | undefined, shown: number, cars: readonly CarState[], esc?: Grimpeurs, props?: Prop[], heurts?: Heurts): void {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i], s = p.st, z = ZONES[p.zone]; if (p.absent) continue;
    if (p.safe > 0) p.safe = Math.max(0, p.safe - dt);
    if (p.lull > 0) p.lull = Math.max(0, p.lull - dt);
    tickActor(p, dt);
    // T1318 : pris par autre chose (chute, vol, geste, obstacle), plus rien ne le freine
    const coureur = !!heurts && heurts.coureur(i);
    if (coureur) { p.cvx = p.cvy = 0; if (!surSesJambes(p)) razBouscule(p.bo, dt); }
    if (esc && conduitGrimpe(esc, i, p, go?.[i] ?? null, dt)) continue;               // T56b : geste en cours, ou debout sur un obstacle
    if (esc && occupe(p)) esc.g[i].pousse = 0;                                     // T147 : le compte de la poussée ne survit pas à ce qui prend le corps (comme pour le joueur)
    if (p.duo) { p.amp = 0; continue; }                                            // plaquage au sol à deux (duo.ts) : les deux corps sont conduits par le jeu
    if (p.fly.ph !== FLY_NONE || (p.z > 0 && p.down <= 0 && p.stag <= 0)) {         // au ballon (T25) : dérive vers le milieu de sa zone
      const air = stepFlightBody(p, dt);
      if (air) { const cx = (z[0] + z[1]) / 2 - s.x, cy = (z[2] + z[3]) / 2 - s.y, cd = det.hypot(cx, cy) || 1; driftFlight(p.fly, s, holding(p.fly) ? cx / cd * 0.4 : 0, holding(p.fly) ? cy / cd * 0.4 : 0, dt); p.amp = 0;
        if (!aloft(p.fly)) {                                                        // en vol bas : ni voiture ni personne ne se traverse
          lowCars(s, cars, dt);
          for (let j = 0; j < shown; j++) { const o = peds[j]; if (j !== i && o.down === 0 && !aloft(o.fly)) lowBody(s, o.st.x, o.st.y, dt); }
          for (let k = 0; k < avoid.length; k++) if (!avoid[k].fast && !avoid[k].gisant) lowBody(s, avoid[k].x, avoid[k].y, dt);
        }
        continue; }
    }
    if (p.down > 0) {
      if (!stepKnocked(p, dt)) { p.tx = Math.max(z[0], Math.min(z[1], s.x)); p.ty = Math.max(z[2], Math.min(z[3], s.y)); p.wait = TAKE_RISE; }   // immobile le temps du relevé
      continue;
    }
    if (p.stag > 0) { stepStagger(p, cars, dt); continue; }                         // titube après un coup : contre une carrosserie, il s'arrête (B494)
    const lx = s.x, ly = s.y;
    if (stepLunge(p, dt)) { collideStatics(s, lx, ly); horsVoitures(s, cars); continue; }   // son propre geste : pas vers la cible, ou bloqué après un plaquage
    if (p.tilt > 0) { depart(p); p.tilt = Math.max(0, p.tilt - RISE_RATE * dt); }                     // se relève
    const outside = s.x < z[0] - 0.5 || s.x > z[1] + 0.5 || s.y < z[2] - 0.5 || s.y > z[3] + 0.5;   // projeté sur la chaussée : il regagne sa zone
    let dx = p.tx - s.x, dy = p.ty - s.y; const d = det.hypot(dx, dy);
    let speed = p.speed; const g = go?.[i] ?? null;
    quitteChaussee(p);
    if (p.lull > 0) { dx = dy = 0; p.wait = Math.max(p.wait, 0.3); }               // câliné : reste sur place, engourdi
    else if (p.tilt > 0) { p.wait -= dt; dx = dy = 0; }                            // se relève : ni marche ni demi-tour avant d'être debout (B124)
    else if (g) { dx = g.dx; dy = g.dy; speed = g.speed; if (speed <= 0) { dx = dy = 0; if (g.fh !== undefined) turnTo(s, g.fh, dt, g.pivot); } } // agit : va vers sa cible, fuit, ou reste sur place
    else if (p.lead >= 0) { const f = suitMeneur(peds, p, speed); dx = f.dx; dy = f.dy; speed = f.speed; if (!Number.isNaN(f.fh)) turnTo(s, f.fh, dt); }   // en groupe : à sa place, à côté du meneur (comportements/groupe.ts)
    else if (p.wait > 0) { p.wait -= dt; dx = dy = 0; }
    else if (d < 0.8 || barreLaNuit(s.x, s.y, p.tx, p.ty) || (esc && !outside && pietine(esc, i, d, dt))) { if (esc) oublie(esc, i); flane(peds, i, z, props); dx = dy = 0; }                              // arrivé : petite pause, puis nouvelle destination (comportements/groupe.ts)
    else { dx /= d; dy /= d; }
    // S'écarte des joueurs ; presse le pas devant une voiture
    for (let k = 0; k < avoid.length; k++) {
      const ax = s.x - avoid[k].x, ay = s.y - avoid[k].y, ad = det.hypot(ax, ay), reach = avoid[k].fast ? 9 : 2.2;
      if (p.tilt > 0 || ((g || p.lull > 0) && !avoid[k].fast)) continue;                          // qui agit ne s'écarte pas des personnes ; câliné et engourdi (T33b), il reste contre qui le câline
      if (ad < reach && ad > 0.01) { const w = (1 - ad / reach) * (avoid[k].fast ? 3 : 1.6); dx += ax / ad * w; dy += ay / ad * w; if (avoid[k].fast) speed = 3.6; p.wait = 0; }
    }
    // T932 : un promeneur ordinaire contourne les personnages ; sans cela, deux qui marchent ensemble en poussaient un à 30 m de son poste
    if (!g && (dx || dy)) for (const r of RANGS) {
      const o = r === i ? undefined : peds[r]; if (!o || o.absent) continue;
      const ax = s.x - o.st.x, ay = s.y - o.st.y; if (Math.abs(ax) >= AU_LARGE || Math.abs(ay) >= AU_LARGE) continue;
      const ad = det.hypot(ax, ay); if (ad >= AU_LARGE || ad <= 0.01) continue;
      // écarté, et dévié du côté qui va dans son sens : de face, il ne reste pas à pousser droit dedans
      const w = (1 - ad / AU_LARGE) * 2, cote = dx * ay - dy * ax > 0 ? -1 : 1;
      dx += (ax / ad - cote * ay / ad) * w; dy += (ay / ad + cote * ax / ad) * w;
    }
    if (!g && go && (dx || dy)) contourneBlocs(peds, go, i, p, dx, dy, CAP), dx = CAP.x, dy = CAP.y;
    if (g?.sep && (dx || dy)) {                                                    // ami (T22) : s'écarte des autres corps au passage
      for (let j = 0; j < shown; j++) { if (j !== i) { const o = peds[j].st, ax = s.x - o.x, ay = s.y - o.y; if (Math.abs(ax) >= SEP || Math.abs(ay) >= SEP) continue; const ad = det.hypot(ax, ay); if (ad < SEP && ad > 0.01) { const w = (1 - ad / SEP) * 2; dx += ax / ad * w; dy += ay / ad * w; } } }
      for (let k = 0; k < avoid.length; k++) { if (avoid[k].fast) continue; const ax = s.x - avoid[k].x, ay = s.y - avoid[k].y, ad = det.hypot(ax, ay); if (ad < SEP && ad > 0.01) { const w = (1 - ad / SEP) * 2; dx += ax / ad * w; dy += ay / ad * w; } }
    }
    const m = det.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    // T56b : arrêté par un obstacle, il le franchit s'il fuit, poursuit ou suit ; calme, pour revenir : il contourne, ou passe du fin
    if (esc) {
      const L = p.lead >= 0 ? peds[p.lead] : null;
      // un suiveur se surveille aussi dans sa zone quand son meneur y est : l'obélisque peut les séparer (T186)
      const loin = outside || (!!L && det.hypot(L.st.x - s.x, L.st.y - s.y) > SEPARE && L.st.x >= z[0] && L.st.x <= z[1] && L.st.y >= z[2] && L.st.y <= z[3]);
      if (!loin) esc.passe[i] = false;
      if (g || (!loin && (L || (!dx && !dy)))) oublie(esc, i);
      else if (loin && (dx || dy)) surveille(esc, i, p, z, L, dt);
      const retour = !g && loin && esc.passe[i] && (dx !== 0 || dy !== 0);
      if (retour) [dx, dy] = capRetour(esc, i, p, Math.max(z[0], Math.min(z[1], s.x)), Math.max(z[2], Math.min(z[3], s.y)), dx, dy, dt);
      if (tenteGrimpe(esc, i, p, dx, dy, speed, !!g?.grimpe || retour, retour, dt)) continue;
    }
    // Reste dans sa zone (ne descend pas sur la chaussée) ; un ami qui suit : dans la zone où il était. Il freine avant le bord (T202)
    const k = g?.keep ? zoneAt(s.x, s.y) : -1, q = !outside && !g ? z : k >= 0 ? ZONES[k] : null;
    if (q && speed > 0) { dx = versBord(dx, speed, s.x, q[0], q[1], dt); dy = versBord(dy, speed, s.y, q[2], q[3], dt); }
    CFG.speed = speed; CFG.accel = ACCEL; CFG.glisse = g?.glisse; if (g?.vrille) s.h += g.vrille * dt;
    // T1318 : qui court paie ses heurts ; on finit aussi le geste et la reprise d'un coureur qui vient de s'arrêter
    const court = coureur && speed >= COURSE_PNJ && !g?.glisse && surSesJambes(p);
    if (court) { const v = freinerCoureur(CFG, p.bo, s.vx, s.vy, dx, dy, speed, ACCEL, dt); dx = v.x; dy = v.y; }
    else if (coureur) pasBouscule(p.bo, 0, 0, FIN, dt);
    const ox = s.x, oy = s.y, h0 = s.h;
    stepWalker(s, dx, dy, CFG, cars, dt);                                          // une voiture, arrêtée ou non, ne se traverse pas (T51)
    if (g?.face && g.fh !== undefined) { const d = det.atan2(det.sin(g.fh - h0), det.cos(g.fh - h0)), m = (g.pivot ?? 5) * dt; s.h = h0 + Math.max(-m, Math.min(m, d)); }
    // on n'entre pas à pied dans le camion à crêpes, sauf son vendeur : au seuil, on s'arrête (T186 ; projeté dedans, on en ressort : file-crepes.ts)
    if (i !== VENDOR && inTruck(s.x, s.y) && !inTruck(ox, oy)) { s.y = TRUCK.y1; s.vy = 0; }
    if (g?.sep) {                                                                  // ne traverse personne : repoussé à SOLID m de tout corps, au pas
      const px = s.x, py = s.y; let va = 0;                                        // allure de qui vient ; un corps projeté ne court pas : il ne compte pas
      for (let j = 0; j < shown; j++) { const o = peds[j].st; if (j !== i && peds[j].fly.ph === FLY_NONE) { const v = solidFrom(s, o.x, o.y, o.vx, o.vy); if (peds[j].down <= 0) va += v; } }
      for (let k = 0; k < avoid.length; k++) { const o = avoid[k]; if (!o.fast) { const v = solidFrom(s, o.x, o.y, o.vx ?? 0, o.vy ?? 0); if (!o.gisant) va += v; } }
      const ex = s.x - px, ey = s.y - py, e = det.hypot(ex, ey), m = ECART + (det.hypot(s.vx, s.vy) + va) * dt;
      if (e > m) { s.x = px + ex / e * m; s.y = py + ey / e * m; }
    }
    // Retenu au bord, il perd sa vitesse vers l'extérieur (T202) : les jambes s'arrêtent, et la règle des 6 s d'un but le voit à l'arrêt.
    // Qui rentre dans sa zone garde la sienne
    if (q) {
      const x = auBord(s.x, ox, q[0], q[1], dt), y = auBord(s.y, oy, q[2], q[3], dt);
      if (x !== s.x) { if (x < q[0] || x > q[1]) s.vx = (x - ox) / dt; else if ((s.x - x) * s.vx > 0) s.vx = 0; s.x = x; }
      if (y !== s.y) { if (y < q[2] || y > q[3]) s.vy = (y - oy) / dt; else if ((s.y - y) * s.vy > 0) s.vy = 0; s.y = y; }
      // un suiveur arrêté là, son meneur hors de la zone : il se tourne vers lui, et repart dès qu'il le peut
      if (!g && p.lead >= 0 && det.hypot(s.vx, s.vy) <= 0.4) { const L = peds[p.lead].st; if (L.x < q[0] || L.x > q[1] || L.y < q[2] || L.y > q[3]) turnTo(s, det.atan2(L.y - s.y, L.x - s.x), dt); }
    }
    const v = det.hypot(s.vx, s.vy); p.phase += v * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (v - 2.2) / 3))); p.amp = v;   // amp = vitesse (m/s), lue par l'animation
    if (court) { p.cvx = s.vx; p.cvy = s.vy; heurtsCoureur(peds, i, avoid, heurts!); }
  }
}
