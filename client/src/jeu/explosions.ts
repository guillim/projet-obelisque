// Chocs entre voitures (règles : shared/explosion.ts ; particules : ../explosion.ts ; débris : ../debris.ts).
// Un choc est dosé par sa vitesse de rapprochement (léger, moyen) ; la boule de feu, le souffle, la suie et le grand bruit
// n'arrivent que lorsqu'une voiture devient une épave (T67).
// Indices de voiture : ceux de la flotte, les mêmes sur tous les téléphones (partagées, puis automatiques, puis garées).
import { enGp } from './gp-etat';
import { enMatch } from './match-etat';
import { hypot } from '@shared/maths';
import { FOULE_REDUITE } from '../finesse';
import { ai, AI_N, boomFx, cars, carSrc, crowdShown, debris, DT, fleet, fleetColors, fleetModels, meBody, parked, PED_N, peds, pedSt, shown, TOUCH_MS, walker } from './monde';
import { bruitReactions } from './reactions';
import { aloft, BAL_REACH_Z } from '@shared/balloon';
import { MEME_H } from '@shared/punch';
import { APLAT_XY, batte, BRAISE, bride, casseDe, heurte, MOBILIER, OBST_CD, ROULE, rouePerdue, union, visible, VOITURE } from '@shared/dommages';
import { BOOM_CAR_V, BOOM_HOLD, BOOM_HS_V, blastAt, BOOM_CD, boomDoublon, boomLibre, boomPair, CHOC, CHOC_HOLD, type Contact, contact, type Cote, cote, type Degats, EPAVE, estHS, gravite, HS_S, IMPACTS_HS, lacet, SECOUSSE_S, type Secousse, secousse, stepVrille, suitDegats, TONNEAU } from '@shared/explosion';
import { CAR_OFF, ecartV, enHauteur, rayonV, type CarConfig, type CarState, DEFAULT_CAR, makeCar } from '@shared/car';
import { CAR_SLOTS, MOTO_SLOT } from '@shared/proto';
import { replaceDelay, retireAi } from '@shared/traffic';
import { PARKED_OFF, PARKED_R } from '@shared/world';
import { boom as sonBoom, cogne, eclate, honk, thud, tole, verre } from '../audio';
import { net, sendBoom, sendObstacle, sendRelease } from '../net';
import { K_ME } from './coups';
import { degats as chocsVus } from './caracteres';
import { knockKey } from './plaquage';
import { driving, mode, poserACote } from './voiture';
import { remotes, simulated } from './reseau';
import { nowMs, setShake, shake } from './etat';
import { carOf } from '../tuning';
import { CAR_MODELS } from '../cars';

interface Touchee { t0: number; v: number; lx: number; ly: number; genre: number; alea: number; pose: Secousse; de: Secousse | null; fum: number }   // de : pose quittée, si elle bougeait encore ; fum : prochaine bouffée du moteur (ms)
// Débris (T117) : ils s'arrêtent aussi devant les voitures à l'arrêt (les garées sont déjà du décor) et les personnes debout.
const R_PERSONNE = 0.36, V_ARRET = 2;                            // m, m/s
function arretee(ajoute: (x: number, y: number, r: number) => void, s: CarState): void {
  if (hypot(s.vx, s.vy) > V_ARRET) return;
  const c = Math.cos(s.h), n = Math.sin(s.h), r = rayonV(s), e = ecartV(s);
  ajoute(s.x + c * e, s.y + n * e, r); ajoute(s.x, s.y, r); ajoute(s.x - c * e, s.y - n * e, r);
}
debris.obstacles(ajoute => {
  for (const c of cars) if (!c.remote || hypot(c.rvx, c.rvy) <= V_ARRET) arretee(ajoute, c.s);
  for (const a of ai) if (a.gone <= 0) arretee(ajoute, a.st);
  for (let i = 0; i < PED_N; i++) if (shown(i) && peds[i].down === 0 && !aloft(peds[i].fly)) ajoute(pedSt[i].x, pedSt[i].y, R_PERSONNE);
  if (mode === 'foot' && meBody.down === 0 && !aloft(meBody.fly)) ajoute(walker.x, walker.y, R_PERSONNE);
  for (const r of remotes) if (r.m === 0 && r.tilt <= 0.3 && r.fy <= BAL_REACH_Z) ajoute(r.x, r.y, R_PERSONNE);
});
// Débris posés (B141) : ce qui marche ou roule dessus les écarte. Moi, les voitures, les autres joueurs, les promeneurs : tous pareil.
const BOUGE_V = 0.4, R_PIED = 0.45;                              // m/s : immobile, on ne pousse rien ; m
// lacet (rad/s) : une voiture qui pivote sur place balaie avec ses bouts
function pousseVoiture(s: CarState, vx: number, vy: number, lacet: number): void {
  if (!enHauteur(s) && vx * vx + vy * vy + (lacet * ecartV(s)) ** 2 > BOUGE_V * BOUGE_V) debris.pousse(s.x, s.y, s.h, ecartV(s), rayonV(s), vx, vy, nowMs);
}
// alt : ses pieds ; debout sur la scène, un bloc ou un toit, il ne touche pas ce qui est au sol
function poussePied(x: number, y: number, vx: number, vy: number, alt: number): void {
  if (alt <= MEME_H && vx * vx + vy * vy > BOUGE_V * BOUGE_V) debris.pousse(x, y, 0, 0, R_PIED, vx, vy, nowMs);
}
function ecarterDebris(): void {
  if (!debris.nouveauPas(nowMs)) return;
  if (mode === 'foot') poussePied(walker.x, walker.y, walker.vx, walker.vy, meBody.fly.alt);
  for (let i = 0; i < cars.length; i++) { const c = cars[i]; pousseVoiture(c.s, c.remote ? c.rvx : c.s.vx, c.remote ? c.rvy : c.s.vy, c.yawRate); }
  for (let i = 0; i < AI_N; i++) if (ai[i].gone <= 0) pousseVoiture(ai[i].st, ai[i].st.vx, ai[i].st.vy, 0);
  for (let i = 0; i < remotes.length; i++) { const r = remotes[i]; if (r.m === 0) poussePied(r.x, r.y, r.vx ?? 0, r.vy ?? 0, r.fy); }
  for (let i = 0; i < PED_N; i++) if (shown(i)) poussePied(pedSt[i].x, pedSt[i].y, pedSt[i].vx, pedSt[i].vy, peds[i].fly.alt);
}
const FUME_DE = 0.3, FUME_A = 1.3, FUME_PAS = 85;                // s, s, ms : après un choc moyen, le moteur fume de 0,3 à 1,3 s, une bouffée toutes les 85 ms
const REPRISE = 0.25;                                         // s : fondu de la pose quittée quand un nouveau choc arrive en plein mouvement
const until = new Map<number, number>();                      // fin du délai de chaque voiture (s)
const touchees = new Map<number, Touchee>();                  // voitures heurtées, encore en mouvement : instant (ms), vitesse, côté touché
const vrilles = new Map<number, { w: number }>();             // lacet en cours des voitures que ce téléphone simule (rad/s)
const eclatees = new Map<number, number>();                   // épaves dont l'explosion a été montrée : instant (ms)
let nBoum = 0;                                                // explosions montrées (tests)
const pos = (i: number): { x: number; y: number; h: number } | undefined => i < cars.length ? cars[i]?.s : i < cars.length + AI_N ? ai[i - cars.length]?.st : garee(i - cars.length - AI_N);
// T300 : une voiture garée sortie n'est plus à sa place
const garee = (k: number) => parked[k]?.vide ? undefined : parked[k];
const OFF_CAR = [CAR_OFF, -CAR_OFF], OFF_MOTO = [ecartV({ fin: true }), -ecartV({ fin: true })], OFF_GAREE = [PARKED_OFF, 0, -PARKED_OFF];
const offs = (i: number) => (i === MOTO_SLOT ? OFF_MOTO : i < cars.length + AI_N ? OFF_CAR : OFF_GAREE);
const vit = (i: number) => (i < cars.length ? cars[i].s : i < cars.length + AI_N ? ai[i - cars.length].st : null);
const ct: Contact = { x: 0, y: 0, nx: 1, ny: 0 }, cc: Cote = { lx: 1, ly: 0, bras: 0 };

/** Choc entre les voitures a et b à la vitesse de rapprochement v (m/s) : dosé à partir de CHOC_V, annoncé aux autres joueurs.
 *  part : ce que ma voiture apporte à cette vitesse quand l'autre est tenue par un joueur (-1 sinon). */
export function crash(a: number, b: number, v: number, part = -1): void {
  // au dixième, comme dans l'annonce : la même vitesse dose le choc sur ce téléphone, sur le serveur et sur les autres
  v = Math.round(v * 10) / 10;
  if (!gravite(v) || !boomLibre(until, a, b, nowMs / 1000)) return;
  // Deux joueurs dans le même choc : un seul l'annonce, pour qu'une seule vitesse le dose partout. C'est celui qui fonce sur l'autre
  // (il voit le contact le premier : chez lui les effets partent sans retard) ; à parts voisines (choc frontal), le conducteur de la
  // voiture de plus petit rang. L'autre attend son annonce et, sans nouvelles, finit par annoncer lui-même.
  const o = !net.online ? -1 : autrui(a) ? a : autrui(b) ? b : -1;
  if (o >= 0) {
    const moi = Math.max(0, part), autre = Math.max(0, v - moi);
    const jAnnonce = mode === 'car' && (a === driving || b === driving) && (moi > autre * PART_K || (moi * PART_K >= autre && driving < o));
    if (!jAnnonce) { if (!attente.has(a * 64 + b)) attente.set(a * 64 + b, { a, b, v, t: nowMs }); return; }
  }
  annonce(a, b, v);
}
const PART_K = 1.15;                                          // parts « voisines » : à 15 % près (les deux téléphones ne mesurent pas tout à fait pareil)
const ATTENTE_MS = 500;                                       // patience de celui qui n'annonce pas (relais du serveur, retard d'interpolation)
const attente = new Map<number, { a: number; b: number; v: number; t: number }>();
const autrui = (i: number) => i < cars.length && cars[i].remote;
function annonce(a: number, b: number, v: number): void {
  const t = nowMs / 1000; if (!boomPair(until, a, b, t)) return;
  const c = contact(pos(a)!, offs(a), pos(b)!, offs(b), ct);
  // Épaves (bit 0 : a, bit 1 : b) : je compte le choc comme hors ligne, tout de suite (un second choc avant la réponse du serveur
  // ne refait pas une épave) ; en ligne le serveur fait foi : il confirme ou corrige ce compte (net.onDegats), même s'il refuse l'annonce
  const { x, y, nx, ny } = c, cotes: number[] = []; v = Math.round(v * 10) / 10;   // arrondis d'envoi : le serveur refait exactement ce calcul
  const e = [a, b].reduce((m, i, k) => { const q = cote(pos(i)!, x, y, k ? -nx : nx, k ? -ny : ny, cc), lx = Math.round(q.lx * 100) / 100, ly = Math.round(q.ly * 100) / 100; cotes.push(lx, ly); return m | (heurte(degats, i, lx, ly, v, VOITURE, t) ? 1 << k : 0); }, 0);
  sendBoom(a, b, x, y, v, cotes); choc(a, b, x, y, nx, ny, v, e); montreCasse(a, false, gravite(v) === 1); montreCasse(b, false, gravite(v) === 1);
}
net.onBoom = (a, b, x, y, v, e) => {
  attente.delete(a * 64 + b); attente.delete(b * 64 + a);
  // Relais du serveur : toujours montré, sauf si je viens de montrer ce même choc (je l'ai annoncé de mon côté, l'autre a gagné)
  const p = pos(a), q = pos(b), t = nowMs / 1000; if (!p || !q || !gravite(v) || boomDoublon(until, a, b, t)) return;
  until.set(a, t + BOOM_CD); until.set(b, t + BOOM_CD);
  const c = contact(p, offs(a), q, offs(b), ct); choc(a, b, x, y, c.nx, c.ny, v, e);
};
/** À chaque pas d'une voiture que je simule, avant stepCar : le lacet que lui a donné un choc. */
export function vrille(i: number, s: CarState): void { const w = vrilles.get(i); if (w && !stepVrille(w, s, DT)) vrilles.delete(i); }
export const enVrille = (i: number) => vrilles.has(i);

// Dégâts et épaves : trois chocs, ou un seul à très haute vitesse. Hors ligne je compte moi-même ; en ligne, le serveur fait foi.
const degats: Degats = new Map();
export const horsService = (i: number) => estHS(degats, i);
// T128 : ce que la règle du conducteur visible lit d'une voiture (cars-conducteur.ts, `auVolant`) : son compte de chocs, et si elle a
// reçu un coup de batte depuis qu'elle est neuve (le mien, ou celui d'un autre joueur annoncé par le relais)
const battues = new Set<number>();
export const chocsDe = (i: number) => degats.get(i)?.n ?? 0;
chocsVus.de = chocsDe;
export const battue = (i: number) => battues.has(i);
export function marqueBatte(i: number): void { battues.add(i); }
export function prendDegats(de: number, vers: number): void { suitDegats(degats, de, vers); montre.set(vers, montre.get(de) ?? 0); montre.delete(de); parties.delete(de); parties.delete(vers); battues.delete(de); battues.delete(vers); fleet.degats(de, 0); }

// Ce qui casse (shared/dommages.ts), quelle qu'en soit la cause et quel que soit le téléphone qui l'a vu : on compare ce qui est cassé à
// ce qui a déjà été montré, et chaque élément nouveau joue son effet une seule fois, à sa place sur la voiture.
const montre = new Map<number, number>();
/** Vitesse d'une voiture dans le monde, celle d'un autre joueur comprise. */
const elan = (i: number, o: { x: number; y: number }) => { const c = cars[i], a = ai[i - cars.length]; o.x = c ? (c.remote ? c.rvx : c.s.vx) : a ? a.st.vx : 0; o.y = c ? (c.remote ? c.rvy : c.s.vy) : a ? a.st.vy : 0; return o; };
const el = { x: 0, y: 0 };
/** bruit : jouer aussi le choc sur la tôle (dégâts venus d'un autre téléphone, dont rien d'autre n'a montré le coup) ; leger : petit choc entre
 *  voitures, dont le jet de débris suffit : pas d'écailles de peinture en plus. */
function montreCasse(i: number, bruit: boolean, leger = false): void {
  const e = degats.get(i), p = pos(i); if (!e || !p) return;
  const vu = montre.get(i) ?? 0, neufs = casseDe(vu, e.m); if (!neufs.length) return;
  montre.set(i, union(vu, e.m));
  const me = mode === 'car' ? cars[driving].s : walker, d = hypot(p.x - me.x, p.y - me.y), att = 1 / (1 + (d / 18) ** 2), c = Math.cos(p.h), s = Math.sin(p.h), v = elan(i, el), f1 = fleetModels[i] >= 2;
  let glace = 0, coup = 0;
  for (const n of neufs) {
    const x = p.x + n.x * c - n.y * s, y = p.y + n.x * s + n.y * c, nx = n.nx * c - n.ny * s, ny = n.nx * s + n.ny * c;
    if (n.quoi === 'vitre') { if (f1) continue; debris.verre(x, y, n.z, nx, ny, n.l, v.x, v.y, n.fort ? 100 : 16, nowMs); boomFx.gerbe(x, y, n.z, nx, ny, 0, n.fort ? 2 : 1, nowMs); glace = Math.max(glace, n.fort ? 1 : 0.45); }
    else if (n.quoi === 'retro') { debris.retro(x, y, n.z, nx, ny, v.x, v.y, fleetColors[i], nowMs); debris.verre(x, y, n.z, nx, ny, 0.15, v.x, v.y, 10, nowMs); coup = 1; glace = Math.max(glace, 0.4); }
    else if (n.quoi === 'pneu') { debris.pneu(x, y, nx, ny, v.x, v.y, nowMs); boomFx.creve(x, y, nowMs); eclate(att); }
    else { if (!leger) debris.ecailles(x, y, n.z, nx, ny, v.x, v.y, fleetColors[i], n.fort ? 14 : 8, nowMs); if (bruit) boomFx.gerbe(x, y, n.z, nx, ny, 10, 2, nowMs); coup = 1; }
  }
  if (glace) verre(att * glace);
  if (coup && bruit) cogne(att);
}

// --- Obstacles : tout ce que ma voiture (ou une libre que je pousse) heurte et qui n'est pas une voiture ---
const obstFin = new Map<number, number>();                    // fin du délai de chaque voiture (s)
/** La voiture i vient de heurter un obstacle en (x, y) à la vitesse v ; (nx, ny) : de l'obstacle vers la voiture ; genre : FIXE ou MOBILIER. */
export function obstacle(i: number, x: number, y: number, nx: number, ny: number, v: number, genre: number): void {
  // T734 : en course, les barrières arrêtent sans rien abîmer
  if (enGp() || enMatch()) return;
  v = Math.round(v * 10) / 10; const t = nowMs / 1000, p = pos(i);
  if (!gravite(v) || !p || horsService(i) || t < (obstFin.get(i) ?? -Infinity)) return;
  obstFin.set(i, t + OBST_CD);
  const c = cote(p, x, y, nx, ny, cc), lx = Math.round(c.lx * 100) / 100, ly = Math.round(c.ly * 100) / 100, bras = c.bras, hs = heurte(degats, i, lx, ly, v, genre, t);
  sendObstacle(i, genre, lx, ly, v);
  const me = mode === 'car' ? cars[driving].s : walker, d = hypot(x - me.x, y - me.y), att = 1 / (1 + (d / 25) ** 2), fort = gravite(v) === 2, mob = genre === MOBILIER, e = elan(i, el);
  if (mob) { boomFx.gerbe(x, y, 0.45, nx, ny, 16, 3, nowMs); debris.jet(x, y, nx, ny, e.x, e.y, Math.min(v, 7), 1, [fleetColors[i], fleetColors[i]], nowMs); }
  else { boomFx.contact(x, y, nowMs, fort ? 2 : 1, nx, ny); debris.jet(x, y, nx, ny, 0, 0, v, hs ? 3 : fort ? 2 : 1, [fleetColors[i], fleetColors[i]], nowMs); }
  tole(att * (fort ? 0.9 : 0.4)); if (!mob) thud(att * (fort ? 1 : 0.5));
  setShake(Math.max(shake, (fort ? 0.3 + Math.min(0.3, v / 80) : 0.2) * Math.max(0, 1 - d / 30)));
  montreCasse(i, false);
  if (hs) eclatees.set(i, nowMs);
  bouge(i, mob ? Math.min(v, 7.9) : v, lx, ly, hs ? EPAVE : CHOC);
  if (!mob) vrilles.set(i, { w: lacet(v, bras, hs) * (hs ? 1 : 0.7) });
  if (hs) explosion(p.x, p.y, i);
}
// --- Tonneau : le virage était trop serré, frein à main tenu (règles : shared/drift.ts) ---
/** La voiture i, que je simule, part en tonneau : comptée comme un choc, montrée partout. Le pilote de la moto, lui, est jeté à terre et se relève. */
export function tonneau(i: number): void {
  const c = cars[i], v = Math.max(8, Math.round(hypot(c.s.vx, c.s.vy) * 10) / 10), sg = c.drift.sg, t = nowMs / 1000; if (horsService(i)) return;
  obstFin.set(i, t + OBST_CD);
  const hs = heurte(degats, i, 0, sg, v, ROULE, t); sendObstacle(i, ROULE, 0, sg, v);
  montreCasse(i, false); roule(i, sg, v); setShake(Math.max(shake, 0.6));
  if (hs) { eclatees.set(i, nowMs); explosion(c.s.x, c.s.y, i); }
  else if (i === MOTO_SLOT && i === driving) descendJete(4);
}
function roule(i: number, sg: 1 | -1, v: number): void {
  const p = pos(i)!, me = mode === 'car' ? cars[driving].s : walker, att = 1 / (1 + (hypot(p.x - me.x, p.y - me.y) / 25) ** 2), nx = Math.sin(p.h) * sg, ny = -Math.cos(p.h) * sg, e = elan(i, el);   // (nx, ny) : vers le côté qui racle
  bouge(i, v, 0, sg, TONNEAU); tole(att * 0.8); cogne(att);
  boomFx.gerbe(p.x + nx, p.y + ny, 0.3, nx, ny, 20, 6, nowMs); debris.jet(p.x + nx, p.y + ny, nx, ny, e.x * 0.6, e.y * 0.6, Math.min(v, 9), 1, [fleetColors[i], fleetColors[i]], nowMs);
}
net.onRoule = (i, sg, v) => { if (cars[i] && gravite(v)) roule(i, sg, v); };
/** Le conducteur quitte sa voiture malgré lui : il tombe à côté (à v m/s), puis se relève. */
function descendJete(v: number): void {
  const i = driving, c = cars[i], [dx, dy] = poserACote(c.s), d = hypot(dx, dy) || 1;
  // je rends la voiture au serveur, comme en sortant : s'il a compté l'épave il l'a déjà reprise (message ignoré), et s'il a refusé
  // mon annonce je ne reste pas son conducteur fantôme, incapable de reprendre une voiture
  if (net.online) sendRelease(i, c.s.x, c.s.y, c.s.h);
  c.touched = nowMs + TOUCH_MS; knockKey(K_ME, dx / d * v, dy / d * v);
}
/** Met la caisse de la voiture i en mouvement après un choc reçu du côté (lx, ly). Un tonneau en cours va à son terme ; sinon le nouveau mouvement part de la pose où le choc la trouve. */
function bouge(i: number, v: number, lx: number, ly: number, genre: number): void {
  const av = touchees.get(i); if (av && av.pose.tonneau) return;
  touchees.set(i, { t0: nowMs, v, lx, ly, genre, alea: Math.random(), pose: { z: 0, rx: 0, rz: 0, cx: 0, cz: 0, tonneau: false }, de: av ? { ...av.pose } : null, fum: nowMs + FUME_DE * 1000 });
}

// --- Batte (geste : jeu/batte.ts) ---
/** Un coup de batte porte sur la voiture i, au point (x, y) de sa carrosserie (son repère) : compté ici, le serveur fait le même calcul. */
export function coupDeBatte(i: number, x: number, y: number): void {
  const p = pos(i); if (!p || horsService(i)) return;
  battues.add(i);
  const avant = degats.get(i)?.m ?? 0, hs = batte(degats, i, x, y, nowMs / 1000), c = Math.cos(p.h), s = Math.sin(p.h), flanc = Math.abs(y) > 0.9, lx = flanc ? 0 : Math.sign(x), ly = flanc ? Math.sign(y) : 0;
  const fx = i === MOTO_SLOT ? x * 0.45 : x, fy = i === MOTO_SLOT ? y * 0.3 : y;   // la moto est plus petite que la carrosserie des règles
  const wx = p.x + fx * c - fy * s, wy = p.y + fx * s + fy * c, nx = lx * c - ly * s, ny = lx * s + ly * c;
  boomFx.gerbe(wx, wy, 0.95, nx, ny, 14, 1, nowMs); cogne(1); setShake(Math.max(shake, 0.42));
  if (degats.get(i)!.m === avant) debris.ecailles(wx, wy, 0.8, nx, ny, 0, 0, fleetColors[i], 5, nowMs);   // rien de neuf ne cède : la peinture saute quand même
  montreCasse(i, false); bouge(i, 4.5, lx || x / 2.2, ly, hs ? EPAVE : CHOC);
  const a = ai[i - cars.length]; if (a && a.gone === 0) { a.v = 0; a.hold = Math.max(a.hold, 1.5); if (!hs) honk(0.8, 0.9 + (i % 5) * 0.06); }   // il y a quelqu'un au volant, et il proteste
  if (hs) { eclatees.set(i, nowMs); explosion(p.x, p.y, i); }
}

// --- Conduite d'une voiture abîmée ---
const bridee: CarConfig = { ...DEFAULT_CAR }; let brideDe = -1, brideM = 0, brideN = 0, tire = 0;
/** Réglages de conduite de la voiture i selon ses dégâts. */
export function reglages(i: number): CarConfig {
  const e = degats.get(i); if (!e || (!e.m && e.n < 2)) return carOf(i);
  if (brideDe !== i || brideM !== e.m || brideN !== e.n) { brideDe = i; brideM = e.m; brideN = e.n; tire = bride(carOf(i), e.m, e.n, bridee); }
  return bridee;
}
/** Écart de volant que la voiture i impose à son conducteur (pneu à plat, direction faussée), plein à partir de 6 m/s ; à lire après `reglages(i)`. */
export const derive = (i: number, vf: number) => (degats.get(i) && brideDe === i ? tire * Math.max(-1, Math.min(1, vf / 6)) : 0);
// B140 : la roue que chaque épave a perdue (ordre de APLAT_XY ; −1 : aucune, la réserve de débris était pleine), choisie quand elle
// devient une épave et gardée tant qu'elle le reste
const parties = new Map<number, number>();
export function neuve(i: number): void {
  if (estHS(degats, i)) { const p = pos(i); if (p) for (let n = 0; n < 6; n++) boomFx.smoke(p.x, p.y, nowMs); }
  degats.delete(i); boomFx.oublie(i); touchees.delete(i); vrilles.delete(i); eclatees.delete(i); montre.delete(i); obstFin.delete(i); parties.delete(i); battues.delete(i); fleet.boum(i, null, 0); fleet.degats(i, 0);
  if (brideDe === i) brideDe = -1;
}
net.onDegats = (l, tout) => {
  if (tout) for (const i of [...degats.keys()]) neuve(i);
  // voiture prise à la circulation : ses dégâts changent de rang dans le même message, ce qui a déjà été montré les suit
  let suivi = 0;
  for (const [i, n, m] of l) {
    if (n <= 0) { if (l.length === 2 && i >= cars.length) suivi = montre.get(i) ?? 0; neuve(i); continue; }
    const hs = n >= IMPACTS_HS && !estHS(degats, i), p = pos(i);
    degats.set(i, { n, m: m | 0, fin: n >= IMPACTS_HS ? nowMs / 1000 + HS_S : Infinity });
    // épave déjà là quand j'arrive : elle a perdu sa roue depuis longtemps, rien ne roule
    if (tout && n >= IMPACTS_HS && fleetModels[i] < 2) parties.set(i, rouePerdue(m | 0));
    if (hs && !tout && p && nowMs - (eclatees.get(i) ?? -1e9) > 1500) { eclatees.set(i, nowMs); explosion(p.x, p.y, i); }   // épave que je n'avais pas prévue
    if (tout) montre.set(i, m | 0); else { if (suivi && i < cars.length) montre.set(i, suivi); montreCasse(i, true); }
  }
};
/** À chaque pas : le conducteur d'une épave est éjecté (il tombe, puis se relève) ; hors ligne, l'épave est remplacée après son délai. */
/** Vrai si la place de départ de la voiture partagée i est libre (aucune autre voiture à 5 m, pas mon joueur à pied à 4 m). */
export function placeLibre(i: number): boolean {
  const [x, y] = CAR_SLOTS[i];
  return !cars.some((o, j) => j !== i && hypot(o.s.x - x, o.s.y - y) < 5) && !(mode === 'foot' && hypot(walker.x - x, walker.y - y) < 4);
}
/** Repose la voiture partagée i à sa place de départ, à l'arrêt (épave remplacée ; voiture rappelée d'une zone, jeu/zones-mobiles.ts). */
export function aSaPlace(i: number): void {
  const [x, y, h] = CAR_SLOTS[i], c = cars[i];
  Object.assign(c.s, makeCar(x, y, h, i === MOTO_SLOT)); c.tour = null; c.patine.on = false; c.patine.k = c.patine.w = c.drift.q = c.drift.t = c.cabre.a = c.cabre.w = 0; c.pose.z = c.pose.p = c.pose.l = 0; c.px = x; c.py = y; c.ph = h; c.roll = c.pitch = c.yawRate = c.accel = 0; c.touched = 0; carSrc[i] = -1;
}
export function stepEpaves(): void {
  ecarterDebris();
  for (const [k, w] of attente) if (nowMs - w.t > ATTENTE_MS) { attente.delete(k); annonce(w.a, w.b, w.v); }
  if (mode === 'car' && horsService(driving)) descendJete(5);
  for (const [i, e] of degats) {
    if (!estHS(degats, i)) continue;
    const k = i - cars.length, a = ai[k];
    if (a && a.gone === 0) a.hold = Math.max(a.hold, 1);
    if (net.online || nowMs / 1000 < e.fin) continue;
    if (k < 0) {
      // sa place est occupée : plus tard
      if (!placeLibre(i)) continue;
      neuve(i); aSaPlace(i);
    } else { neuve(i); if (a && a.gone === 0) retireAi(ai, k, replaceDelay(k, a.gen)); }
  }
}

/** Le choc, montré de la même façon par tous les téléphones : effets selon la gravité, mouvement des deux voitures, lacet de
 *  celles que je simule ; e : voitures qui deviennent des épaves (bit 0 : a, bit 1 : b), d'où une seule explosion. */
function choc(a: number, b: number, x: number, y: number, nx: number, ny: number, v: number, e: number): void {
  const me = mode === 'car' ? cars[driving].s : walker, d = hypot(x - me.x, y - me.y), fort = gravite(v) === 2, att = 1 / (1 + (d / 25) ** 2);
  const va = vit(a), vb = vit(b), k = va && vb ? 0.5 : 0;     // une voiture fixe renvoie l'autre : rien n'emporte les débris
  boomFx.contact(x, y, nowMs, fort ? 2 : 1, nx, ny);
  debris.jet(x, y, nx, ny, k * ((va?.vx ?? 0) + (vb?.vx ?? 0)), k * ((va?.vy ?? 0) + (vb?.vy ?? 0)), v, e ? 3 : fort ? 2 : 1, [fleetColors[a], fleetColors[b]], nowMs);
  thud(att * (fort ? 1 : 0.5)); tole(att * (fort ? 1 : 0.45));
  setShake(Math.max(shake, (fort ? 0.3 + Math.min(0.3, v / 80) : 0.2) * Math.max(0, 1 - d / 30)));
  [a, b].forEach((i, n) => {
    const hs = (e >> n & 1) === 1, sg = n ? -1 : 1, c = cote(pos(i)!, x, y, nx * sg, ny * sg, cc), q = i - cars.length;
    // seule une voiture partagée se déplace vraiment sous le choc : elle seule peut partir en tonneau, heurtée de côté à très haute vitesse
    const genre = !hs ? CHOC : q < 0 && v >= BOOM_HS_V && Math.abs(c.ly) >= 0.5 ? TONNEAU : EPAVE;
    bouge(i, v, c.lx, c.ly, genre);
    if (hs) eclatees.set(i, nowMs);
    if (q >= 0) { if (q < AI_N && ai[q].gone === 0) { if (fort) ai[q].v = 0; ai[q].hold = Math.max(ai[q].hold, fort ? BOOM_HOLD : CHOC_HOLD); } return; }   // garée : fixe
    if (!simulated(i)) return;                                // conduite ou poussée par un autre : c'est son téléphone qui la fait pivoter
    vrilles.set(i, { w: lacet(v, c.bras, hs) });
    if (hs) { const s = cars[i].s, dx = s.x - x, dy = s.y - y, l = hypot(dx, dy) || 1; s.vx += dx / l * BOOM_CAR_V; s.vy += dy / l * BOOM_CAR_V; }
    if (net.online && i !== driving) cars[i].touched = nowMs + TOUCH_MS;
  });
  if (e) explosion(x, y, e === 2 ? b : a);
}
/** Explosion d'une épave : boule de feu, grand bruit, secousse, souffle sur les personnes à pied. */
function explosion(x: number, y: number, i: number): void {
  // T1225 : le feu part de l'épave, pas du point de contact, et la suit
  const p = pos(i), u = vit(i);
  const me = mode === 'car' ? cars[driving].s : walker, d = hypot(x - me.x, y - me.y);
  nBoum++; bruitReactions(p?.x ?? x, p?.y ?? y); boomFx.boom(p?.x ?? x, p?.y ?? y, nowMs, u?.vx ?? 0, u?.vy ?? 0); sonBoom(1 / (1 + (d / 25) ** 2)); setShake(Math.max(shake, 1 - d / 40));
  // Souffle : même règle pour tous à pied (moi, promeneurs ; un autre joueur se l'applique sur son téléphone)
  if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { const v = blastAt(x, y, walker.x, walker.y); if (v) knockKey(K_ME, v[0], v[1]); }
  for (let i = 0; i < PED_N; i++) {
    if (!shown(i) || peds[i].down > 0 || aloft(peds[i].fly)) continue;
    const v = blastAt(x, y, pedSt[i].x, pedSt[i].y); if (v) knockKey(i, v[0], v[1]);
  }
}

/** Voiture garée que s vient de heurter (contact de leurs cercles) : son indice de flotte, -1 si aucune. */
export function parkedHit(s: CarState): number {
  const r = rayonV(s) + PARKED_R + 0.1, O = ecartV(s);
  for (let i = 0; i < parked.length; i++) {
    const p = parked[i]; if (p.vide || Math.abs(p.x - s.x) > 6 || Math.abs(p.y - s.y) > 6) continue;
    for (const o of [O, -O]) for (const q of [PARKED_OFF, 0, -PARKED_OFF])
      if (hypot(s.x + Math.cos(s.h) * o - p.x - Math.cos(p.h) * q, s.y + Math.sin(s.h) * o - p.y - Math.sin(p.h) * q) < r) return cars.length + AI_N + i;
  }
  return -1;
}

/** À chaque image, après fleet.set : mouvement des voitures heurtées, épaves qui fument et brûlent, débris. */
export function renderExplosions(): void {
  for (const [i, e] of touchees) {
    const t = (nowMs - e.t0) / 1000;
    if (t < 0 || t >= SECOUSSE_S || !pos(i)) { fleet.boum(i, null, horsService(i) ? 2 : 0); touchees.delete(i); continue; }
    const p = secousse(t, e.v, e.lx, e.ly, e.genre, e.alea, e.pose), d = e.de;
    if (d && t < REPRISE) { const k = 1 - t / REPRISE, f = k * k * (3 - 2 * k); p.z += d.z * f; p.rx += d.rx * f; p.rz += d.rz * f; p.cx += d.cx * f; p.cz += d.cz * f; }
    fleet.boum(i, p, horsService(i) ? 2 : 0);
    // choc moyen : le moteur fume un instant du côté touché ; la voiture qui glisse laisse la fumée derrière elle
    if (e.genre === CHOC && gravite(e.v) === 2 && t >= FUME_DE && t < FUME_A && nowMs >= e.fum) {
      const q = pos(i)!, c = Math.cos(q.h), s = Math.sin(q.h), ax = e.lx * 1.5, ay = e.ly * 0.75;
      e.fum = nowMs + FUME_PAS; boomFx.moteur(q.x + c * ax - s * ay, q.y + s * ax + c * ay, nowMs);
    }
  }
  // Épave : noire, en feu (moteur et, plus petit, vitres avant : les foyers de son modèle), fumée jusqu'à son remplacement ; à un choc de l'épave, un filet de
  // fumée prévient. La garde de fluidité, à son dernier cran, réduit de moitié les particules des épaves.
  const me = mode === 'car' ? cars[driving].s : walker;
  boomFx.sobre(crowdShown <= FOULE_REDUITE);
  for (const [i, e] of degats) {
    const hs = e.n >= IMPACTS_HS, p = pos(i); if (!p) continue;
    if (!hs) parties.delete(i);   // le serveur a corrigé le compte : ses quatre roues, et la prochaine épave en perdra une
    else if (fleetModels[i] < 2 && !parties.has(i)) {
      // la roue part avec l'explosion, vers le dehors et emportée par l'élan ; une épave déjà vieille l'a simplement perdue, et si la
      // réserve de débris n'a plus de place la roue reste sur la voiture
      const k = rouePerdue(e.m), [lx, ly] = APLAT_XY[k], c = Math.cos(p.h), s = Math.sin(p.h), g = Math.sign(ly), v = elan(i, el);
      parties.set(i, nowMs / 1000 >= e.fin - HS_S + 0.5 || debris.roue(p.x + lx * c - ly * s * 1.2, p.y + lx * s + ly * c * 1.2, -s * g, c * g, v.x, v.y, CAR_MODELS[fleetModels[i]].wr, nowMs) ? k : -1);
    }
    fleet.degats(i, visible(e.m, hs), hs ? parties.get(i) ?? -1 : -1); if (!hs) roules(i, e.m, p);
    if (e.n < IMPACTS_HS - 1) continue;
    if (hs && !touchees.has(i)) fleet.boum(i, null, 2);
    boomFx.epave(i, p.x, p.y, p.h, fleetModels[i], hs, hypot(p.x - me.x, p.y - me.y), nowMs, e.n > BRAISE);
  }
  boomFx.update(nowMs); debris.update(nowMs);
}
/** Une voiture qui roule sur un pneu à plat racle le sol de sa jante : étincelles, au rythme de sa vitesse. */
let jante = 0;
function roules(i: number, m: number, p: { x: number; y: number; h: number }): void {
  if (!(m >> 22 & 15)) return;
  const v = elan(i, el), vit = hypot(v.x, v.y); if (vit < 4 || nowMs < jante) return;
  jante = nowMs + 45; const c = Math.cos(p.h), s = Math.sin(p.h);
  for (let k = 0; k < 4; k++) if (m >> (22 + k) & 1) { const [x, y] = APLAT_XY[k]; for (let n = vit > 14 ? 3 : 2; n > 0; n--) boomFx.jante(p.x + x * c - y * s, p.y + x * s + y * c, v.x, v.y, nowMs); }
}
/** Pour les tests : particules, voitures heurtées (âge en s, genre, pose courante), dégâts, lacets en cours, débris. */
export const boomEtat = () => ({ ...boomFx.stats(nowMs), voitures: [...touchees].map(([i, e]) => ({ i, t: (nowMs - e.t0) / 1000, genre: e.genre, v: e.v, ...e.pose })), degats: [...degats].map(([i, e]) => [i, e.n]), casse: [...degats].map(([i, e]) => [i, e.m]),
  vrilles: [...vrilles].map(([i, e]) => [i, e.w]), explosions: nBoum, debris: debris.stats(nowMs) });
/** Pour les tests et la mesure du temps d'image : les effets d'un choc en (x, y), sans voiture ; niveau 4 : une épave qui y brûle
 *  depuis 6 s (foyers, braises, fumée), sans rien d'autre. */
export const chocFx = (x: number, y: number, v: number, niveau: number) => {
  if (niveau === 4) { for (let t = nowMs - 6000; t <= nowMs; t += 1000 / 60) boomFx.epave(-1, x, y, 0, 0, true, 0, t); boomFx.oublie(-1); return; }
  boomFx.contact(x, y, nowMs, Math.min(2, niveau), 1, 0); debris.jet(x, y, 1, 0, 0, 0, v, niveau, [fleetColors[0], fleetColors[1]], nowMs); if (niveau === 3) boomFx.boom(x, y, nowMs); };
/** Pour les tests : toutes les voitures redeviennent neuves, sur place. */
export const boomRaz = () => { for (const i of [...degats.keys(), ...touchees.keys()]) neuve(i); until.clear(); attente.clear(); obstFin.clear(); };
/** Pour les tests et les planches : pose des dégâts sur la voiture i (n chocs, m : éléments cassés), sans effet. */
export const poseDegats = (i: number, n: number, m: number) => { degats.set(i, { n, m, fin: n >= IMPACTS_HS ? nowMs / 1000 + HS_S : Infinity }); montre.set(i, m); };
