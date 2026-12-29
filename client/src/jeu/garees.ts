// T300 : côté jeu des voitures garées qu'on prend (règles : shared/garees.ts ; docs/domaines/voitures.md). La voiture prise devient la
// voiture partagée d'une place de réserve ; sa place garée perd ses solides, son dessin et son ombre cuite jusqu'à son retour.
import { choisirReserve, sortir, suivre, type Place, type Reserve } from '@shared/garees';
import { sorties } from './sorties';
import { makeCar } from '@shared/car';
import { CAR_SLOTS, CAR_SPAWNS } from '@shared/proto';
import { hypot } from '@shared/maths';
import { PARKED, PARKED_OFF, poserRonds, STATICS } from '@shared/world';
import { TRAFFIC_COLORS } from '../cars';
import { ombreGaree } from '../decor/sol-garees';
import { net } from '../net';
import { gareesOuvertes } from '../zones/zones';
import { enGp } from './gp-etat';
import { AI_N, ai, cars, carSrc, DT, fleetColors, fleetModels, peds, pedSt, PED_N, shown, TOUCH_MS, walker } from './monde';
import { chocsDe, horsService, neuve, prendDegats } from './explosions';
import { enNoel } from '../decor/noel';
import { TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { caracteres } from './caracteres';
import { nowMs } from './etat';
import { remotes } from './reseau';

/** Les voitures garées de la place de la Concorde, avec leurs ronds de STATICS. */
const carre: Place[] = PARKED.map((p, i) => ({
  cle: `c${i}`, x: p.x, y: p.y, h: p.h, model: p.model, color: TRAFFIC_COLORS[p.color % TRAFFIC_COLORS.length],
  ronds: STATICS.filter(s => s.tag === 'garee' && [-PARKED_OFF, 0, PARKED_OFF].some(o => hypot(s.x - p.x - Math.cos(p.h) * o, s.y - p.y - Math.sin(p.h) * o) < 0.01)),
}));

/** Rang de la place : d'abord celles de la Concorde (celui de PARKED), puis celles de la zone ouverte. */
export function placeDe(k: number): Place | undefined { return k < carre.length ? carre[k] : gareesOuvertes()?.[k - carre.length]; }
const libre = (p: Place, k: number) => !sorties.has(p.cle) && !(k < carre.length && horsService(cars.length + AI_N + k)) && !enNoel();
/** La voiture garée la plus proche de (x, y), à moins de `best` m : son rang et sa distance ; rang -1 si aucune. */
export function placeProche(x: number, y: number, best: number): { k: number; d: number } {
  let k = -1;
  const essaie = (p: Place, i: number) => { if (Math.abs(p.x - x) > best || Math.abs(p.y - y) > best) return; const d = hypot(p.x - x, p.y - y); if (d < best && libre(p, i)) { best = d; k = i; } };
  carre.forEach(essaie);
  const z = gareesOuvertes(); if (z) for (let i = 0; i < z.length; i++) essaie(z[i], carre.length + i);
  return { k, d: best };
}
/** La place de réserve où mettre la voiture prise (-1 : aucune). driving : ma voiture, -1. */
export function reservePour(driving: number): number {
  return choisirReserve(cars.map((c, i) => ({ x: c.s.x, y: c.s.y, owner: i === driving ? 0 : net.online ? net.carOwner[i] : -1 })), [walker, ...remotes],
    j => net.online && (horsService(j) || chocsDe(j) > 0));
}
/** La voiture de la place `p` (rang k) devient la voiture partagée j, à la même pose, de même modèle et de même teinte. */
export function adopter(p: Place, k: number, j: number): void {
  const c = cars[j];
  Object.assign(c.s, makeCar(p.x, p.y, p.h)); c.px = p.x; c.py = p.y; c.ph = p.h; c.roll = c.pitch = c.yawRate = c.accel = 0;
  // en ligne, l'instantané du serveur porte encore sa cachette : je la tiens le temps qu'il suive
  c.touched = net.online ? nowMs + TOUCH_MS : 0;
  fleetModels[j] = p.model; fleetColors[j] = p.color;
  // hors ligne, les coups de batte reçus à l'arrêt la suivent ; en ligne, le serveur ne connaît que la réserve
  if (!net.online) { carSrc[j] = -1; if (k < carre.length) prendDegats(cars.length + AI_N + k, j); else neuve(j); }
  sortir(sorties, p, j, carSrc[j]);
}

// Objets réutilisés d'un pas à l'autre.
const reserves: Reserve[] = CAR_SLOTS.map(() => ({ x: 0, y: 0, h: 0, src: -1, prise: false, bouge: false }));
const voitures: { x: number; y: number }[] = [], gens: { x: number; y: number }[] = [], places: Place[] = [];
const chauffeur = { cle: `c${TAXI_GAREE}`, qui: { x: 0, y: 0 } };
/** Le taxi debout, pour la place de sa voiture ; null s'il n'est joué par personne ou s'il est à terre (son corps est long). */
function riverain(): typeof chauffeur | null {
  const p = peds[caracteres.c[TAXI].rang];
  if (!p || p.down > 0 || p.tilt > 0) return null;
  chauffeur.qui = p.st; return chauffeur;
}
function rentrer(j: number): void {
  const [x, y, h] = CAR_SLOTS[j], c = cars[j];
  Object.assign(c.s, makeCar(x, y, h)); c.px = x; c.py = y; c.ph = h; neuve(j);
}
/** Un pas de simulation. driving : ma voiture, -1. */
export function stepGarees(driving: number): void {
  const z = gareesOuvertes();
  if (sorties.size || net.online) {
    for (let j = 0; j < cars.length; j++) {
      const c = cars[j], r = reserves[j];
      r.x = c.s.x; r.y = c.s.y; r.h = c.s.h; r.src = carSrc[j]; r.prise = j === driving || c.remote; r.bouge = c.touched > nowMs || Math.abs(c.s.vx) + Math.abs(c.s.vy) > 0.3;
    }
    voitures.length = gens.length = places.length = 0;
    for (const c of cars) voitures.push(c.s);
    for (let k = 0; k < AI_N; k++) if (ai[k].gone === 0) voitures.push(ai[k].st);
    if (driving < 0) gens.push(walker);
    for (const r of remotes) gens.push(r);
    for (let i = 0; i < PED_N; i++) if (shown(i)) gens.push(pedSt[i]);
    for (const p of carre) places.push(p);
    if (z && !enGp()) for (const p of z) places.push(p);
    suivre(sorties, { dt: DT, reserves, moi: driving >= 0 ? cars[driving].s : walker, conduite: driving, voitures, gens, riverain: riverain(), enLigne: net.online, places, rentrer });
  }
  for (let i = 0; i < carre.length; i++) {
    const v = sorties.has(carre[i].cle);
    poserRonds(carre[i].ronds, !v);
    if (!!PARKED[i].vide !== v) { PARKED[i].vide = v; ombreGaree(i, PARKED.map(p => !p.vide)); }
  }
  // les solides d'une zone ne sont dans STATICS que tant qu'elle est ouverte (ce que dit gareesOuvertes)
  if (z) for (const g of z) poserRonds(g.ronds, !enGp() && !sorties.has(g.cle));
}

/** Les réserves déjà repeintes : à la sortie de la leur, elles reprennent leur allure. */
const peintes = new Set<number>();
/** À chaque image, après la teinte d'origine des réserves : le modèle et la teinte des voitures garées sorties. */
export function peindreGarees(): void {
  for (let j = CAR_SPAWNS.length; j < cars.length; j++) {
    let p: Place | undefined;
    for (const o of sorties.values()) if (o.j === j) p = o.place;
    if (p) { fleetModels[j] = p.model; fleetColors[j] = p.color; peintes.add(j); }
    else if (peintes.delete(j) && carSrc[j] < 0) { fleetModels[j] = j % 2; fleetColors[j] = CAR_SLOTS[j][3]; }
  }
}
/** Pour les tests. */
export const garees = () => [...sorties.values()].map(o => ({ cle: o.place.cle, j: o.j, x: o.x, y: o.y }));
