// T594 : côté jeu des surfaces en pente (règles : shared/pentes.ts). Moi à pied ou sur un engin, les voitures que ce téléphone
// simule, ce qu'on voit de celles et de ceux des autres, et les effets d'une retombée. La hauteur des autres ne voyage pas : chaque
// téléphone la lit sous leur position (une voiture envoie la sienne en vol, dans les champs du looping).
import { cos, hypot, sin } from '@shared/maths';
import { AUTOUR, planer, reliefAuto } from '@shared/car';
import { appui, assiette, DEMI_AUTO, gradientPente, hauteurPente, lacher, pasRelief, presPente, razRelief, relief, tangageVol, tenueK, type Assiette, type Gradient, type Relief } from '@shared/pentes';
import { thud } from '../audio';
import { cars, DT, fx, meBody, walker } from './monde';
import { carOf } from '../tuning';
import { setShake, shake, nowMs } from './etat';

/** Part du pas à pied qui avance à plat sur une pente. */
const PENTE_PIED = 0.65;
/** Arrivée sur la surface (m/s) à partir de laquelle on l'entend et la voit. */
const CHOC_RETOMBEE = 3;
const pied = relief();
let porte = false;
/** Le relief de l'engin que je monte, donné par pas.ts : lire trottinette.ts d'ici ferait une boucle d'imports. */
let engin: Relief | null = null;

/** Suis-je en l'air au-dessus d'une pente ou d'un envol ? */
export const enVol = (): boolean => pied.air || !!engin?.air;
/** Ma hauteur sur une pente ou au-dessus (m). */
export const maPente = (): number => walker.z ?? 0;

function retombee(x: number, y: number, z: number, choc: number): void {
  if (choc < CHOC_RETOMBEE) return;
  thud(Math.min(1, choc / 12)); setShake(Math.max(shake, Math.min(0.8, choc / 18)));
  for (let k = 0; k < 4; k++) fx.puff(x + cos(k * 1.6) * 0.9, y + sin(k * 1.6) * 0.9, nowMs, z);
}

const gPied: Gradient = { gx: 0, gy: 0 };
/** Après mon pas, parti de (x0, y0). `sous` : le relief de l'engin que je monte, qui a déjà fait son pas vertical (null : à pied). */
export function pasPied(x0: number, y0: number, sous: Relief | null): void {
  engin = sous;
  if (meBody.fly.ph !== 0) { walker.z = 0; walker.vol = false; razRelief(pied); porte = false; return; }
  if (sous) {
    walker.z = sous.z; razRelief(pied); pied.z = sous.z;
    retombee(walker.x, walker.y, sous.z, sous.choc); sous.choc = 0;
  } else {
    if (walker.z !== pied.z) { razRelief(pied); pied.z = walker.z ?? 0; }
    if (!pied.air && hauteurPente(x0, y0) > 0) {
      gradientPente(x0, y0, gPied);
      if (gPied.gx || gPied.gy) { walker.x = x0 + (walker.x - x0) * PENTE_PIED; walker.y = y0 + (walker.y - y0) * PENTE_PIED; }
    }
    if (pied.z > 0 || hauteurPente(walker.x, walker.y) > 0) { pasRelief(pied, walker, x0, y0, false, DT); retombee(walker.x, walker.y, pied.z, pied.choc); }
    walker.z = pied.z;
  }
  walker.vol = sous ? sous.air : pied.air;
  // tout ce qui lit la hauteur d'un corps debout sur un dessus (niveaux des gestes, caméra, dessin, noms) lit celle-là
  const z = walker.z ?? 0;
  if (z > 0.02) { meBody.fly.alt = meBody.sur = z; porte = true; }
  else if (porte) { meBody.fly.alt = meBody.sur = 0; porte = false; }
}

type Auto = (typeof cars)[number];
const reliefs = new WeakMap<Auto, Relief>();
/** La hauteur de la voiture `c` sur une pente ou en l'air. */
export function reliefDe(c: Auto): Relief { let r = reliefs.get(c); if (!r) reliefs.set(c, r = relief()); return r; }
/** Avant stepCar : en l'air, elle plane et rien d'autre ne la mène. Vrai dans ce cas. */
export function pasEnVol(c: Auto, i: number): boolean {
  if (!reliefs.get(c)?.air) return false;
  planer(c.s, carOf(i), DT);
  return true;
}
/** Après le pas d'une voiture simulée ici : sa hauteur, la pente qui la retient, l'envol et la retombée ; `gaz` : j'accélère ou je freine. */
export function suivreRelief(c: Auto, menee: boolean, gaz = false): void {
  const s = c.s, r = reliefDe(c);
  if (r.z === 0 && !r.air && !(gaz && presPente(s.x, s.y, AUTOUR)) && appui(s.x, s.y, s.h, DEMI_AUTO) === 0) { lacher(r); if (c.pose.r) poser(c, r, 0, 0); return; }
  if (reliefAuto(s, r, c.px, c.py, menee, DT, gaz)) {
    retombee(s.x, s.y, r.z, r.choc);
    // la caisse plonge sur ses ressorts, puis se relève
    if (r.choc >= CHOC_RETOMBEE) c.pitch = -Math.min(0.12, r.choc * 0.008);
  }
  if (r.air) poser(c, r, tangageVol(r, hypot(s.vx, s.vy), s.h), 0);
  else { assiette(s.x, s.y, s.h, !!s.fin, vu, DEMI_AUTO); poser(c, r, vu.p, vu.r); }
}
const vu: Assiette = { p: 0, r: 0 };
// la pose rejoint la surface en un dixième de seconde : aucun saut d'une face à l'autre
function poser(c: Auto, r: Relief, p: number, roulis: number): void {
  const o = c.pose, k = Math.min(1, tenueK(r) * DT), z = r.air ? r.z : Math.max(r.z, appui(c.s.x, c.s.y, c.s.h, DEMI_AUTO));
  if (z === 0 && !o.p && !o.r && !o.z) return;
  o.z0 = o.z; o.p0 = o.p; o.z = z;
  o.p += (p - o.p) * k; o.r = (o.r ?? 0) + (roulis - (o.r ?? 0)) * k;
  if (z === 0 && Math.abs(o.p) < 0.002 && Math.abs(o.r) < 0.002) o.p = o.r = 0;
}
/** La voiture d'un autre joueur : posée sur la pente, ou en vol à la hauteur `cz` qu'il envoie (le serveur la borne à 17 m). */
export function poseDistante(c: Auto, cz: number, cp: number): void {
  const r = reliefs.get(c); if (r) razRelief(r);
  const h = appui(c.s.x, c.s.y, c.s.h, DEMI_AUTO); if (h === 0 && cz === 0) return;
  const sol = cz <= h + 0.1 || h > 16.9 && cz > 16.9;
  c.pose.z = c.pose.z0 = sol ? h : cz;
  if (!sol) { c.pose.p = c.pose.p0 = cp; c.pose.r = 0; return; }
  assiette(c.s.x, c.s.y, c.s.h, !!c.s.fin, vu, DEMI_AUTO);
  c.pose.p = c.pose.p0 = vu.p; c.pose.r = vu.r;
}
/** Hauteur, sous ses pieds, d'un autre joueur à pied ou sur un engin. */
export const solDe = (r: { m: number; x: number; y: number }): number => r.m === 0 ? hauteurPente(r.x, r.y) : 0;
