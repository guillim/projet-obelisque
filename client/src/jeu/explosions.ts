// Chocs entre voitures (règles : shared/explosion.ts ; particules : ../explosion.ts ; débris : ../debris.ts).
// Un choc est dosé par sa vitesse de rapprochement (léger, moyen) ; la boule de feu, le souffle, la suie et le grand bruit
// n'arrivent que lorsqu'une voiture devient une épave (T67).
// Indices de voiture : ceux de la flotte, les mêmes sur tous les téléphones (partagées, puis automatiques, puis garées).
import { ai, AI_N, boomFx, cars, carSrc, crowdShown, debris, DT, fleet, fleetColors, fleetModels, meBody, parked, PED_N, peds, pedSt, shown, TOUCH_MS, walker } from './monde';
import { aloft } from '@shared/balloon';
import { abime, BOOM_CAR_V, BOOM_HOLD, BOOM_HS_V, blastAt, BOOM_CD, boomDoublon, boomLibre, boomPair, CHOC, CHOC_HOLD, type Contact, contact, type Cote, cote, type Degats, EPAVE, estHS, gravite, HS_S, IMPACTS_HS, lacet, SECOUSSE_S, type Secousse, secousse, stepVrille, suitDegats, TONNEAU } from '@shared/explosion';
import { CAR_OFF, CAR_R, type CarState, makeCar } from '@shared/car';
import { CAR_SLOTS } from '@shared/proto';
import { replaceDelay, retireAi } from '@shared/traffic';
import { PARKED_OFF, PARKED_R } from '@shared/world';
import { boom as sonBoom, thud, tole } from '../audio';
import { net, sendBoom, sendRelease } from '../net';
import { K_ME } from './coups';
import { knockKey } from './plaquage';
import { driving, mode, poserACote } from './voiture';
import { simulated } from './reseau';
import { nowMs, setShake, shake } from './etat';

interface Touchee { t0: number; v: number; lx: number; ly: number; genre: number; alea: number; pose: Secousse; de: Secousse | null; fum: number }   // de : pose quittée, si elle bougeait encore ; fum : prochaine bouffée du moteur (ms)
const FUME_DE = 0.3, FUME_A = 1.3, FUME_PAS = 85;                // s, s, ms : après un choc moyen, le moteur fume de 0,3 à 1,3 s, une bouffée toutes les 85 ms
const REPRISE = 0.25;                                         // s : fondu de la pose quittée quand un nouveau choc arrive en plein mouvement
const until = new Map<number, number>();                      // fin du délai de chaque voiture (s)
const touchees = new Map<number, Touchee>();                  // voitures heurtées, encore en mouvement : instant (ms), vitesse, côté touché
const vrilles = new Map<number, { w: number }>();             // lacet en cours des voitures que ce téléphone simule (rad/s)
const eclatees = new Map<number, number>();                   // épaves dont l'explosion a été montrée : instant (ms)
let nBoum = 0;                                                // explosions montrées (tests)
const pos = (i: number): { x: number; y: number; h: number } | undefined => i < cars.length ? cars[i]?.s : i < cars.length + AI_N ? ai[i - cars.length]?.st : parked[i - cars.length - AI_N];
const OFF_CAR = [CAR_OFF, -CAR_OFF], OFF_GAREE = [PARKED_OFF, 0, -PARKED_OFF];
const offs = (i: number) => (i < cars.length + AI_N ? OFF_CAR : OFF_GAREE);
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
  const e = [a, b].reduce((m, i, k) => m | (abime(degats, i, v, t) ? 1 << k : 0), 0);
  sendBoom(a, b, c.x, c.y, v); choc(a, b, c.x, c.y, c.nx, c.ny, v, e);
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
export const prendDegats = (de: number, vers: number) => suitDegats(degats, de, vers);
function neuve(i: number): void {
  if (estHS(degats, i)) { const p = pos(i); if (p) for (let n = 0; n < 6; n++) boomFx.smoke(p.x, p.y, nowMs); }
  degats.delete(i); boomFx.oublie(i); touchees.delete(i); vrilles.delete(i); eclatees.delete(i); fleet.boum(i, null, 0);
}
net.onDegats = (l, tout) => {
  if (tout) for (const i of [...degats.keys()]) neuve(i);
  for (const [i, n] of l) {
    if (n <= 0) { neuve(i); continue; }
    const hs = n >= IMPACTS_HS && !estHS(degats, i), p = pos(i);
    degats.set(i, { n, fin: n >= IMPACTS_HS ? nowMs / 1000 + HS_S : Infinity });
    if (hs && !tout && p && nowMs - (eclatees.get(i) ?? -1e9) > 1500) { eclatees.set(i, nowMs); explosion(p.x, p.y); }   // épave que je n'avais pas prévue
  }
};
/** À chaque pas : le conducteur d'une épave est éjecté (il tombe, puis se relève) ; hors ligne, l'épave est remplacée après son délai. */
export function stepEpaves(): void {
  for (const [k, w] of attente) if (nowMs - w.t > ATTENTE_MS) { attente.delete(k); annonce(w.a, w.b, w.v); }
  if (mode === 'car' && horsService(driving)) {
    const i = driving, c = cars[i], [dx, dy] = poserACote(c.s), d = Math.hypot(dx, dy) || 1;
    // je rends la voiture au serveur, comme en sortant : s'il a compté l'épave il l'a déjà reprise (message ignoré), et s'il a refusé
    // mon annonce je ne reste pas son conducteur fantôme, incapable de reprendre une voiture
    if (net.online) sendRelease(i, c.s.x, c.s.y, c.s.h);
    c.touched = nowMs + TOUCH_MS; knockKey(K_ME, dx / d * 5, dy / d * 5);
  }
  for (const [i, e] of degats) {
    if (!estHS(degats, i)) continue;
    const k = i - cars.length, a = ai[k];
    if (a && a.gone === 0) a.hold = Math.max(a.hold, 1);
    if (net.online || nowMs / 1000 < e.fin) continue;
    if (k < 0) {
      const [x, y, h] = CAR_SLOTS[i], c = cars[i];
      if (cars.some((o, j) => j !== i && Math.hypot(o.s.x - x, o.s.y - y) < 5) || (mode === 'foot' && Math.hypot(walker.x - x, walker.y - y) < 4)) continue;   // sa place est occupée : plus tard
      neuve(i); Object.assign(c.s, makeCar(x, y, h)); c.px = x; c.py = y; c.ph = h; c.roll = c.pitch = c.yawRate = c.accel = 0; c.touched = 0; carSrc[i] = -1;
    } else { neuve(i); if (a && a.gone === 0) retireAi(ai, k, replaceDelay(k, a.gen)); }
  }
}

/** Le choc, montré de la même façon par tous les téléphones : effets selon la gravité, mouvement des deux voitures, lacet de
 *  celles que je simule ; e : voitures qui deviennent des épaves (bit 0 : a, bit 1 : b), d'où une seule explosion. */
function choc(a: number, b: number, x: number, y: number, nx: number, ny: number, v: number, e: number): void {
  const me = mode === 'car' ? cars[driving].s : walker, d = Math.hypot(x - me.x, y - me.y), fort = gravite(v) === 2, att = 1 / (1 + (d / 25) ** 2);
  const va = vit(a), vb = vit(b), k = va && vb ? 0.5 : 0;     // une voiture fixe renvoie l'autre : rien n'emporte les débris
  boomFx.contact(x, y, nowMs, fort ? 2 : 1, nx, ny);
  debris.jet(x, y, nx, ny, k * ((va?.vx ?? 0) + (vb?.vx ?? 0)), k * ((va?.vy ?? 0) + (vb?.vy ?? 0)), v, e ? 3 : fort ? 2 : 1, [fleetColors[a], fleetColors[b]], nowMs);
  thud(att * (fort ? 1 : 0.5)); tole(att * (fort ? 1 : 0.45));
  setShake(Math.max(shake, (fort ? 0.3 + Math.min(0.3, v / 80) : 0.2) * Math.max(0, 1 - d / 30)));
  [a, b].forEach((i, n) => {
    const hs = (e >> n & 1) === 1, sg = n ? -1 : 1, c = cote(pos(i)!, x, y, nx * sg, ny * sg, cc), q = i - cars.length;
    // seule une voiture partagée se déplace vraiment sous le choc : elle seule peut partir en tonneau, heurtée de côté à très haute vitesse
    const genre = !hs ? CHOC : q < 0 && v >= BOOM_HS_V && Math.abs(c.ly) >= 0.5 ? TONNEAU : EPAVE;
    // un tonneau en cours va à son terme ; sinon le nouveau mouvement part de la pose où le choc trouve la voiture
    const av = touchees.get(i);
    if (!(av && av.pose.tonneau)) touchees.set(i, { t0: nowMs, v, lx: c.lx, ly: c.ly, genre, alea: Math.random(), pose: { z: 0, rx: 0, rz: 0, cx: 0, cz: 0, tonneau: false }, de: av ? { ...av.pose } : null, fum: nowMs + FUME_DE * 1000 });
    if (hs) eclatees.set(i, nowMs);
    if (q >= 0) { if (q < AI_N && ai[q].gone === 0) { if (fort) ai[q].v = 0; ai[q].hold = Math.max(ai[q].hold, fort ? BOOM_HOLD : CHOC_HOLD); } return; }   // garée : fixe
    if (!simulated(i)) return;                                // conduite ou poussée par un autre : c'est son téléphone qui la fait pivoter
    vrilles.set(i, { w: lacet(v, c.bras, hs) });
    if (hs) { const s = cars[i].s, dx = s.x - x, dy = s.y - y, l = Math.hypot(dx, dy) || 1; s.vx += dx / l * BOOM_CAR_V; s.vy += dy / l * BOOM_CAR_V; }
    if (net.online && i !== driving) cars[i].touched = nowMs + TOUCH_MS;
  });
  if (e) explosion(x, y);
}
/** Explosion d'une épave : boule de feu, grand bruit, secousse, souffle sur les personnes à pied. */
function explosion(x: number, y: number): void {
  const me = mode === 'car' ? cars[driving].s : walker, d = Math.hypot(x - me.x, y - me.y);
  nBoum++; boomFx.boom(x, y, nowMs); sonBoom(1 / (1 + (d / 25) ** 2)); setShake(Math.max(shake, 1 - d / 40));
  // Souffle : même règle pour tous à pied (moi, promeneurs ; un autre joueur se l'applique sur son téléphone)
  if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { const v = blastAt(x, y, walker.x, walker.y); if (v) knockKey(K_ME, v[0], v[1]); }
  for (let i = 0; i < PED_N; i++) {
    if (!shown(i) || peds[i].down > 0 || aloft(peds[i].fly)) continue;
    const v = blastAt(x, y, pedSt[i].x, pedSt[i].y); if (v) knockKey(i, v[0], v[1]);
  }
}

/** Voiture garée que s vient de heurter (contact de leurs cercles) : son indice de flotte, -1 si aucune. */
export function parkedHit(s: CarState): number {
  const r = CAR_R + PARKED_R + 0.1;
  for (let i = 0; i < parked.length; i++) {
    const p = parked[i]; if (Math.abs(p.x - s.x) > 6 || Math.abs(p.y - s.y) > 6) continue;
    for (const o of [CAR_OFF, -CAR_OFF]) for (const q of [PARKED_OFF, 0, -PARKED_OFF])
      if (Math.hypot(s.x + Math.cos(s.h) * o - p.x - Math.cos(p.h) * q, s.y + Math.sin(s.h) * o - p.y - Math.sin(p.h) * q) < r) return cars.length + AI_N + i;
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
  boomFx.sobre(crowdShown <= 12);
  for (const [i, e] of degats) {
    const hs = e.n >= IMPACTS_HS, p = pos(i); if (!p || e.n < IMPACTS_HS - 1) continue;
    if (hs && !touchees.has(i)) fleet.boum(i, null, 2);
    boomFx.epave(i, p.x, p.y, p.h, fleetModels[i], hs, Math.hypot(p.x - me.x, p.y - me.y), nowMs);
  }
  boomFx.update(nowMs); debris.update(nowMs);
}
/** Pour les tests : particules, voitures heurtées (âge en s, genre, pose courante), dégâts, lacets en cours, débris. */
export const boomEtat = () => ({ ...boomFx.stats(nowMs), voitures: [...touchees].map(([i, e]) => ({ i, t: (nowMs - e.t0) / 1000, genre: e.genre, v: e.v, ...e.pose })), degats: [...degats].map(([i, e]) => [i, e.n]),
  vrilles: [...vrilles].map(([i, e]) => [i, e.w]), explosions: nBoum, debris: debris.stats(nowMs) });
/** Pour les tests et la mesure du temps d'image : les effets d'un choc en (x, y), sans voiture ; niveau 4 : une épave qui y brûle
 *  depuis 6 s (foyers, braises, fumée), sans rien d'autre. */
export const chocFx = (x: number, y: number, v: number, niveau: number) => {
  if (niveau === 4) { for (let t = nowMs - 6000; t <= nowMs; t += 1000 / 60) boomFx.epave(-1, x, y, 0, 0, true, 0, t); boomFx.oublie(-1); return; }
  boomFx.contact(x, y, nowMs, Math.min(2, niveau), 1, 0); debris.jet(x, y, 1, 0, 0, 0, v, niveau, [fleetColors[0], fleetColors[1]], nowMs); if (niveau === 3) boomFx.boom(x, y, nowMs); };
/** Pour les tests : toutes les voitures redeviennent neuves, sur place. */
export const boomRaz = () => { for (const i of [...degats.keys(), ...touchees.keys()]) neuve(i); until.clear(); attente.clear(); };
