import { hypot } from '@shared/maths';
import { enGp } from './gp-etat';
import { poseDistante, reliefDe } from './relief';
import { CABRE_AR } from '@shared/cabre';
// Synchro réseau du pas : autres joueurs échantillonnés, voitures tenues par d'autres, ce que je simule moi-même.
import { CAR_SPAWNS } from '@shared/proto';
import { net, sampleRemotes, type Remote } from '../net';
import { cars, carSrc } from './monde';
import { driving } from './voiture';
import { nowMs } from './etat';

export let remotes: Remote[] = [];

// T433 : au premier relevé reçu, les voitures libres vont d'un coup là où le serveur les a (un serveur plus ancien les gare ailleurs)
let rejoint = false;
export function syncNet(now: number): void {
  // T733 : en course, les autres joueurs et leurs voitures n'existent pas sur mon circuit
  if (enGp()) { remotes = []; for (const c of cars) c.remote = false; return; }
  remotes = net.online ? sampleRemotes(now) : [];
  for (let i = 0; i < cars.length; i++) { const c = cars[i]; c.remote = net.online && net.carOwner[i] !== -1 && net.carOwner[i] !== net.id && i !== driving; c.rvx = c.rvy = 0; if (!c.tour && (c.remote || !reliefDe(c).z && !c.pose.r)) c.pose.z = c.pose.p = c.pose.l = c.pose.r = 0; if (net.online && i !== driving && !c.remote) c.cabre.a = c.cabre.w = 0; }
  for (const r of remotes) {
    if (r.m === 1 && r.car >= 0 && r.car < cars.length && r.car !== driving) {
      const c = cars[r.car], s = c.s; c.remote = true;
      s.x = c.px = r.x; s.y = c.py = r.y; s.h = c.ph = r.h; s.steer = r.steer; s.vx = s.vy = s.vf = s.slip = 0;
      // sa vraie vitesse, à part : elle dose les chocs (pas.ts), la simulation de ce téléphone continue de la voir immobile
      c.rvx = r.cvx ?? 0; c.rvy = r.cvy ?? 0;
      c.tour = null; c.pose.z = c.pose.z0 = r.cz ?? 0; c.pose.p = c.pose.p0 = r.cp ?? 0; c.pose.l = 0;
      poseDistante(c, r.cz ?? 0, r.cp ?? 0);
      // moto sur une roue : même champ que le cabré du looping, mais au sol (shared/cabre.ts)
      if (s.fin) { const roue = !c.pose.z && Math.abs(c.pose.p) <= CABRE_AR; c.cabre.a = roue ? c.pose.p : 0; c.cabre.w = 0; if (roue) c.pose.p = c.pose.p0 = 0; }
    }
  }
  if (!net.online) { rejoint = false; return; }
  for (let i = CAR_SPAWNS.length; i < cars.length; i++) carSrc[i] = net.carSrc[i];   // places de réserve : teinte d'origine (T21)
  // Voitures libres que je ne suis pas en train de pousser : elles suivent la position du serveur.
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], p = net.carPos[i];
    if (!p || i === driving || c.remote || net.carOwner[i] !== -1 || c.touched > now) continue;
    const s = c.s, d = hypot(p[0] - s.x, p[1] - s.y), k = d > 15 || !rejoint ? 1 : 0.25;
    s.x += (p[0] - s.x) * k; s.y += (p[1] - s.y) * k; s.h += Math.atan2(Math.sin(p[2] - s.h), Math.cos(p[2] - s.h)) * k;
    s.vx = s.vy = s.vf = s.slip = 0; c.px = s.x; c.py = s.y; c.ph = s.h;
  }
  rejoint = !!net.carPos[0];
}

export const simulated = (i: number) => i === driving || !net.online || (!cars[i].remote && net.carOwner[i] === -1 && cars[i].touched > nowMs);
