// Batte de baseball : à pied près d'une voiture, on la frappe (règles : shared/dommages.ts ; effets : explosions.ts ; geste : personnages/batte.ts).
// Elle ne touche que les voitures. Entre joueurs, le serveur vérifie, compte les dégâts et relaie le geste.
import { hypot } from '@shared/maths';
import * as THREE from 'three';
import { free } from '@shared/actor';
import { flying } from '@shared/balloon';
import { BATTE_CD, BATTE_IMPACT, BATTE_LOCK, BATTE_R, CAISSE_l, carrosserie } from '@shared/dommages';
import { whoosh } from '../audio';
import { net, sendBatte, sendCoup } from '../net';
import type { Pose } from '../people';
import { axeBatte } from '../personnages/batte';
import { ai, AI_N, battes, cars, meBody, parked, people, SLOT_ME, walker } from './monde';
import { remoteVisuals, RK } from './calins';
import { K_ME, vise } from './coups';
import { coupDeBatte, horsService, marqueBatte } from './explosions';
import { canAct } from './plaquage';
import { mode } from './voiture';
import { nowMs } from './etat';

const GARDE_MS = 5000;                                        // ms : la batte reste en main après le dernier coup
const MOI = -1;
const tenues = new Map<number, { t0: number; v: number }>();   // qui tient une batte : moi, ou un autre joueur par identifiant ; dernier coup
let pret = 0, attente: { i: number; at: number } | null = null, cible = -1;
const pt = { x: 0, y: 0 };
// La batte n'est jamais en main pendant une action avec une personne, portée ou reçue, dès qu'une attaque part vers son porteur (vise) ;
// pour le reste, règle générale lue sur la pose à dessiner : seuls les champs ci-dessous (se tenir debout, marcher) la laissent en main ; tout geste, coup reçu ou tenue, présent ou à venir, la fait lâcher.
const LIBRE = new Set<string>(['x', 'y', 'h', 'phase', 'speed', 'lift', 'floor', 'near', 'sobre', 'cle', 'heure', 'avec', 'gPhase', 'gPousse', 'vrille', 'assisRoulis']);
function prise(p: Pose): boolean {
  // le geste 0 compte : act est jugé sur sa présence, les autres champs sur leur valeur
  if (p.act !== undefined) return true;
  for (const k in p) if (k !== 'act' && p[k as keyof Pose] && !LIBRE.has(k)) return true;
  return false;
}
let occupe = false;                                          // mon personnage est pris par un geste : la batte ne sort pas
/** Pose et vitesse de la voiture i de la flotte. */
const voiture = (i: number): { x: number; y: number; h: number; v: number } | null => {
  const c = cars[i], a = ai[i - cars.length], g = parked[i - cars.length - AI_N]?.vide ? undefined : parked[i - cars.length - AI_N];
  return c ? { x: c.s.x, y: c.s.y, h: c.s.h, v: hypot(c.remote ? c.rvx : c.s.vx, c.remote ? c.rvy : c.s.vy) } : a ? (a.gone === 0 ? { x: a.st.x, y: a.st.y, h: a.st.h, v: a.v } : null) : g ? { x: g.x, y: g.y, h: g.h, v: 0 } : null;
};
/** Voiture à portée de batte : la plus proche qui ne roule pas et n'est pas déjà une épave ; −1 si aucune. */
function aPortee(): number {
  let best = BATTE_R, b = -1;
  for (let i = 0; i < cars.length + AI_N + parked.length; i++) {
    const p = i < cars.length ? cars[i].s : i < cars.length + AI_N ? ai[i - cars.length].st : parked[i - cars.length - AI_N];
    if (Math.abs(p.x - walker.x) > 4.5 || Math.abs(p.y - walker.y) > 4.5 || horsService(i) || (i >= cars.length + AI_N && parked[i - cars.length - AI_N].vide)) continue;
    const q = voiture(i); if (!q || q.v > 2) continue;
    const d = carrosserie(q, walker.x, walker.y, pt); if (d < best) { best = d; b = i; }
  }
  return b;
}
export const batteCible = () => cible;
/** La batte est dans ma main (caracteres-pas.ts). */
export const batteEnMain = (): boolean => tenues.has(MOI);
export const battePrete = () => nowMs >= pret && !occupe && !vise(K_ME) && canAct() && free(meBody) && meBody.sur <= 0 && !flying(meBody.fly);
export function frapper(): void {
  if (!battePrete()) return;
  const i = aPortee(); if (i < 0) return;
  const q = voiture(i)!; carrosserie(q, walker.x, walker.y, pt);
  const c = Math.cos(q.h), s = Math.sin(q.h);
  walker.h = Math.atan2(q.y + pt.x * s + pt.y * c - walker.y, q.x + pt.x * c - pt.y * s - walker.x); walker.vx = walker.vy = 0;
  meBody.lock = BATTE_LOCK; pret = nowMs + BATTE_CD * 1000;
  const v = Math.abs(pt.y) >= CAISSE_l - 0.01 ? 0 : 1; tenues.set(MOI, { t0: nowMs, v }); attente = { i, at: nowMs + BATTE_IMPACT * 1000 };
  sendBatte(i, v === 1); visee.x = Math.round(pt.x * 100) / 100; visee.y = Math.round(pt.y * 100) / 100;
}
const visee = { x: 0, y: 0 };
export function stepBatte(): void {
  cible = mode === 'foot' && meBody.sur <= 0 && (canAct() || nowMs < pret) && meBody.down <= 0 ? aPortee() : -1;   // le bouton reste affiché pendant l'élan
  if (!attente || nowMs < attente.at) return;
  const { i } = attente; attente = null;
  // renversé pendant l'élan, ou voiture partie : coup dans le vide
  const q = mode === 'foot' && meBody.down <= 0 ? voiture(i) : null;
  if (!q || carrosserie(q, walker.x, walker.y, pt) > BATTE_R + 0.8) { whoosh(0.8); return; }
  whoosh(0.4); if (!horsService(i)) sendCoup(i, visee.x, visee.y); coupDeBatte(i, visee.x, visee.y);
}
net.onBatte = (id, i, haut) => { tenues.set(id, { t0: nowMs, v: haut ? 1 : 0 }); marqueBatte(i); };
/** Ajoute la batte à la pose définitive de qui en tient une (id : identifiant d'un joueur, −1 : moi) ; à appeler après toutes les autres couches. */
export function poseBatte(id: number, p: Pose): Pose {
  const pris = prise(p) || vise(id === MOI ? K_ME : RK(id)); if (id === MOI) occupe = pris;
  const e = tenues.get(id); if (!e) return p;
  const t = (nowMs - e.t0) / 1000;
  if (pris || t < 0 || t > GARDE_MS / 1000) {
    // lâchée pour de bon ; un coup encore en l'air est abandonné
    tenues.delete(id); if (id === MOI) attente = null; return p;
  }
  p.batte = true; p.batteT = t; p.batteV = e.v; p.maintien = 0; return p;   // appui simple (T73) : ni bras croisés ni mains sur les hanches avec la batte
}
const main = new THREE.Vector3(), axe = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** À chaque image, une fois les personnes posées : la batte dans la main droite de qui la tient. */
export function renderBattes(): void {
  battes.debut();
  for (const [id, e] of tenues) {
    const slot = id === MOI ? (mode === 'foot' ? SLOT_ME : -1) : remoteVisuals.get(id)?.slot ?? -1;
    if (slot < 0 || !people.hand(slot, main)) continue;
    const t = (nowMs - e.t0) / 1000, a = axeBatte(t < 0.68 ? t : undefined, e.v, axe);
    // au cap du corps dessiné, qui suit celui de la simulation avec un court retard (T99) : la batte reste dans la main
    battes.pose(main, a.applyAxisAngle(Y, people.cap(slot)));
  }
  battes.fin();
}
export const lacheBatte = () => { tenues.delete(MOI); attente = null; pret = 0; };
