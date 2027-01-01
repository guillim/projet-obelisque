// Modes à pied / en voiture : entrer, sortir, prendre une voiture de la circulation.
import { estPente, hauteurPente } from '@shared/pentes';
import { hypot } from '@shared/maths';
import { ai, aiColor, aiModel, AI_N, body, cars, carSrc, fade, fleetColors, fleetModels, meBody, minds, PED_N, pedSt, TEST, TOUCH_MS, walker, world, wPrev } from './monde';
import { dansAire } from '@shared/zones';
import { makeCar, type CarState } from '@shared/car';
import { pickSpare } from '@shared/proto';
import { WALKER_R } from '@shared/walker';
import { aiTakeable, replaceDelay, retireAi } from '@shared/traffic';
import { flying, holding } from '@shared/balloon';
import { boxU, boxV, STATICS } from '@shared/world';
import { indiceConduite, releaseAll } from '../input';
import { claim, claimAi, net, sendProp, sendRelease, sendState } from '../net';
import { lulled } from './calins';
import { K_ME } from './coups';
import { busy } from './plaquage';
import { horsService, prendDegats } from './explosions';
import { nearCar, setCamH, nowMs, setFootYaw } from './etat';
import { remotes } from './reseau';
import { adopter, placeDe, reservePour } from './garees';
import { sortie } from './sorties';

export let mode: 'foot' | 'car' = 'foot';
export let driving = -1;
let entering = false;   // vrai de l'appui jusqu'au volant : demande au serveur et fondu compris
/** Une voiture est en train d'être prise : aucune séquence (passage secret) ne peut commencer. */
export const enEntree = () => entering;
function setMode(m: 'foot' | 'car'): void { mode = m; body.classList.toggle('foot', m === 'foot'); body.classList.toggle('car', m === 'car'); indiceConduite(m === 'car'); releaseAll(); }
function withFade(fn: () => void): void {
  if (TEST) { fn(); return; }
  fade.classList.add('on'); setTimeout(() => { fn(); fade.classList.remove('on'); }, 130);
}
function blocked(x: number, y: number): boolean {
  if (!dansAire(x, y, 1)) return true;
  for (const sh of STATICS) {
    if (estPente(sh.tag)) continue;
    if (sh.kind === 'circle' ? hypot(x - sh.x, y - sh.y) < sh.r + WALKER_R : Math.abs(boxU(sh, x, y)) < sh.hw + WALKER_R && Math.abs(boxV(sh, x, y)) < sh.hh + WALKER_R) return true;
  }
  return cars.some((c, i) => i !== driving && hypot(x - c.s.x, y - c.s.y) < 2.6);
}
export const carFree = (i: number) => !net.online || net.carOwner[i] === -1;
export const myState = () => mode === 'car'
  ? { m: 1, x: cars[driving].s.x, y: cars[driving].s.y, h: cars[driving].s.h, steer: cars[driving].s.steer, vx: +cars[driving].s.vx.toFixed(1), vy: +cars[driving].s.vy.toFixed(1), ...(cars[driving].tour || cars[driving].pose.z > 0 ? { cz: +cars[driving].pose.z.toFixed(2), cp: +cars[driving].pose.p.toFixed(2) } : cars[driving].cabre.a ? { cz: 0, cp: +cars[driving].cabre.a.toFixed(2) } : {}) }
  : { m: 0, x: walker.x, y: walker.y, h: walker.h, steer: 0, tl: +meBody.tilt.toFixed(2), z: +meBody.z.toFixed(2), fy: +meBody.fly.alt.toFixed(2), bh: holding(meBody.fly) ? 1 : 0, ...friendPos() };
// Mes amis (T22) et leur position, envoyés avec mes états : le serveur vérifie d'après elle les coups de leur défense (guard)
function friendPos(): { fp?: number[][] } {
  const l: number[][] = [];
  for (let i = 0; i < PED_N && l.length < 3; i++) if (minds[i].fr > 0 && minds[i].fl === K_ME) l.push([i, +pedSt[i].x.toFixed(2), +pedSt[i].y.toFixed(2)]);
  return l.length ? { fp: l } : {};
}

// T64a, T64e : le bouton MONTER (et sa touche) a d'autres usages que la voiture : entrer dans la cabine du passage secret
// (jeu/passage.ts), regarder la mosaïque (jeu/mosaique.ts). Chacun s'inscrit ici ; le premier, dans l'ordre d'inscription, dont
// « prend » répond vrai consomme l'appui, et le premier « pret » donne son libellé au bouton (actions/voiture.ts).
export interface UsageMonter { pret: () => boolean; prend: () => boolean; libelle: () => string; aria: () => string; icone?: string }
const usagesMonter: UsageMonter[] = [];
export function ajouterUsageMonter(u: UsageMonter, devant = false): void { if (devant) usagesMonter.unshift(u); else usagesMonter.push(u); }
export function usageMonter(): UsageMonter | null { for (const u of usagesMonter) if (u.pret()) return u; return null; }
/** Au volant de la voiture i (après la demande et le fondu ; les tests s'en servent aussi pour forcer le mode voiture). */
export function auVolant(i: number): void { entering = false; driving = i; setCamH(cars[i].s.h); cars[i].remote = false; setMode('car'); }
export function enterCar(): void {
  if (usagesMonter.some(u => u.prend())) return;
  if (mode !== 'foot' || nearCar < 0 || entering || lulled() || meBody.down > 0 || meBody.stag > 0 || busy() || flying(meBody.fly)) return;   // pas de voiture en vol (T25)
  if (horsService(nearCar)) return;
  if (nearCar >= cars.length + AI_N) { prendreGaree(nearCar - cars.length - AI_N); return; }
  if (nearCar >= cars.length) { takeAi(nearCar - cars.length); return; }
  const i = nearCar; entering = true;
  sendState(myState());
  void claim(i).then(ok => {
    if (!ok || mode !== 'foot') { entering = false; return; }
    withFade(() => auVolant(i));
  });
}
// T300 : prendre une voiture garée. En ligne, je réclame une réserve libre comme pour reprendre la mienne après une coupure (`re` : le
// serveur la pose là où je suis, puis suit mon volant) : le serveur de `main` suffit, il ne sait rien des voitures garées.
function prendreGaree(k: number): void {
  const p = placeDe(k); if (!p || sortie(p.cle)) return;
  const j = reservePour(driving); if (j < 0) return;
  const prise = () => { adopter(p, k, j); withFade(() => auVolant(j)); };
  entering = true;
  if (!net.online) { prise(); return; }
  sendState(myState());
  void claim(j, true).then(ok => {
    if (!ok || mode !== 'foot') { entering = false; return; }
    if (sortie(p.cle)) { entering = false; sendRelease(j, cars[j].s.x, cars[j].s.y, cars[j].s.h); return; }   // un autre l'a prise entre-temps
    prise();
  });
}
// T21 : prendre une voiture de la circulation arrêtée. Pas de scène de « vol » : le conducteur s'efface, la voiture devient une
// voiture partagée sur une place de réserve, à la même pose et de même teinte ; une remplaçante reviendra plus tard par la rue Royale.
function adoptAi(j: number, k: number): void {
  const a = ai[k].st, c = cars[j];
  Object.assign(c.s, makeCar(a.x, a.y, a.h)); c.px = a.x; c.py = a.y; c.ph = a.h; c.roll = c.pitch = c.yawRate = c.accel = 0; c.touched = 0;
  carSrc[j] = k * 1000 + ai[k].gen; fleetModels[j] = aiModel(k); fleetColors[j] = aiColor(k, ai[k].gen);
  if (!net.online) prendDegats(cars.length + k, j);           // en ligne, le serveur le dit
}
function takeAi(k: number): void {
  if (!aiTakeable(ai[k], walker.x, walker.y)) return;
  const drive = (j: number) => { entering = true; withFade(() => auVolant(j)); };
  if (!net.online) {
    const j = pickSpare(cars.map((c, i) => ({ x: c.s.x, y: c.s.y, owner: i === driving ? 0 : -1 })), [walker, ...remotes]);
    if (j < 0) return;
    adoptAi(j, k); retireAi(ai, k, replaceDelay(k, ai[k].gen)); drive(j); return;
  }
  entering = true; sendState(myState());
  void claimAi(k).then(j => {
    if (j < 0 || mode !== 'foot') { entering = false; return; }
    if (ai[k].gone === 0) { adoptAi(j, k); retireAi(ai, k, Infinity); }   // en ligne, la remplaçante viendra du serveur
    drive(j);
  });
}
export function knockPropBy(s: CarState, i: number, v: number): void { world.knockProp(i, s.vx, s.vy, nowMs); sendProp(i, s.vx / v, s.vy / v); }
export function leaveCarTo(x: number, y: number, h: number): void {
  walker.x = wPrev.x = x; walker.y = wPrev.y = y; walker.h = wPrev.h = h; walker.vx = walker.vy = 0; walker.z = hauteurPente(x, y);
  setFootYaw(h); driving = -1; setMode('foot');
}
export function exitCar(): void {
  if (mode !== 'car' || Math.abs(cars[driving].s.vf) > 4 || cars[driving].tour || cars[driving].drift.t > 0) return;   // on ne descend pas la tête en bas
  const c = cars[driving].s, i = driving;
  withFade(() => {
    sendRelease(i, c.x, c.y, c.h); cars[i].touched = nowMs + TOUCH_MS;
    poserACote(c);
  });
}
/** Où se tenir à côté de la voiture que je conduis : décalage depuis elle. */
export function coteDe(c: CarState): [number, number] {
  // Côté conducteur (gauche), sinon à droite, sinon derrière.
  const spots: [number, number][] = [[-Math.sin(c.h) * 1.9, Math.cos(c.h) * 1.9], [Math.sin(c.h) * 1.9, -Math.cos(c.h) * 1.9], [-Math.cos(c.h) * 3.6, -Math.sin(c.h) * 3.6]];
  return spots.find(([dx, dy]) => !blocked(c.x + dx, c.y + dy)) ?? spots[0];
}
/** À pied à côté de la voiture que je conduis ; rend le décalage choisi. */
export function poserACote(c: CarState): [number, number] {
  const spot = coteDe(c); leaveCarTo(c.x + spot[0], c.y + spot[1], c.h); return spot;
}
