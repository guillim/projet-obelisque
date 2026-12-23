// T64d — l'escalier du cube abordé de travers, au pouce : 300 essais tirés d'une graine, dans l'ordre du pas du jeu (tickActor,
// stepEscalade, stepPied), avec la caméra à pied du jeu (elle se replace derrière la marche, `autoTurn` de tuning.ts : le stick
// est lu dans son repère, si bien qu'un pouce de travers fait tourner). Revue du 23 déc. : avec un escalier d'une cellule de
// large, 10° de travers suffisaient à ne jamais monter.
import { afterEach, describe, expect, it } from 'vitest';
import { AUCUN, makeGrimpe, stepEscalade, stepPied, type Entour, type Pied } from '../../shared/escalade';
import { makeBody } from '../../shared/peds';
import { tickActor } from '../../shared/actor';
import { DEFAULT_WALKER, makeWalker, WALKER_R } from '../../shared/walker';
import type { Prop } from '../../shared/world';
import { boitesCube, CUBE, CUBE_DEMI, CUBE_H, ESC_DEMI, hauteurCube, poserCube } from '../../shared/cube';
import { foot } from '../src/tuning';

const DT = 1 / 60, RAD = Math.PI / 180;
const jeu: Pied = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
// générateur à graine (mulberry32)
const graine = (n: number) => () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export interface Abord { haut: boolean; t: number; dedans: number; u: number; d: number; biais: number; camera: number }
/** Un essai : départ à (u, d) devant l'escalier (u : écart au milieu, d : distance à la face sud), caméra tournée de `camera` par
 *  rapport à l'axe de l'escalier, stick poussé vers le haut de l'écran avec un biais fixe et un pouce qui erre (±20° en tout). */
function aborder(h: () => number, boites = boitesCube(), bord = WALKER_R): Abord {
  const u = (h() * 2 - 1) * (ESC_DEMI - bord), d = 0.45 + h() * 4.55, camera = (h() * 2 - 1) * 25 * RAD, fixe = (h() * 2 - 1) * 12 * RAD, erre = h() * 8 * RAD, f = 0.3 + h() * 0.9, ph = h() * 6.283, force = 0.72 + h() * 0.28;
  const e: Entour = { voitures: [], cars: [], props: [], gens: [] }, g = makeGrimpe(), p = makeBody(makeWalker(CUBE.x + u, CUBE.y - CUBE_DEMI - d, Math.PI / 2));
  let lacet = Math.PI / 2 + camera, dedans = 0, t = 0;
  for (; t < 15; t += DT) {
    const a = lacet + fixe + erre * Math.sin(6.283 * f * t + ph), mx = Math.cos(a) * force, my = Math.sin(a) * force;
    tickActor(p, DT);
    const grimpe = stepEscalade(g, p, mx, my, DEFAULT_WALKER, e, false, DT);
    stepPied(p, grimpe, mx, my, DEFAULT_WALKER, e.cars, e.props as Prop[], jeu, DT);
    // la caméra du jeu (jeu/rendu.ts) : au-dessus de 1,5 m/s elle revient derrière la marche
    if (Math.hypot(p.st.vx, p.st.vy) > 1.5) { let k = p.st.h - lacet; k = Math.atan2(Math.sin(k), Math.cos(k)); if (Math.abs(k) < 2.4) lacet += k * Math.min(1, DT * foot.autoTurn); }
    if (g.mv === AUCUN) dedans = Math.max(dedans, hauteurCube(p.st.x, p.st.y, 0, boites) - Math.max(p.fly.alt, p.z));
    if (g.mv === AUCUN && Math.abs(p.fly.alt - CUBE_H) < 1e-6) return { haut: true, t, dedans, u, d, biais: (fixe + erre) / RAD, camera: camera / RAD };
  }
  return { haut: false, t, dedans, u, d, biais: (fixe + erre) / RAD, camera: camera / RAD };
}
afterEach(() => poserCube(false));

describe('cube : l\'escalier abordé de travers, au pouce', () => {
  it('300 essais (départ dans les 5 m devant l\'escalier, pouce jusqu\'à 20° de travers, caméra jusqu\'à 25°) : 95 % au sommet en 15 s, aucun dans une cellule', () => {
    poserCube(true);
    const h = graine(20261223), r: Abord[] = [];
    for (let i = 0; i < 300; i++) r.push(aborder(h));
    const haut = r.filter(a => a.haut), rate = r.filter(a => !a.haut);
    // les mêmes tirages, le centre du corps pouvant partir jusqu'à l'aplomb du coin (une moitié du corps à côté de l'escalier)
    const h2 = graine(20261223); let auCoin = 0;
    for (let i = 0; i < 300; i++) if (aborder(h2, boitesCube(), 0).haut) auCoin++;
    console.log(`cube, abord de travers : ${haut.length}/300 au sommet (${auCoin}/300 en partant jusqu'à l'aplomb des coins), temps moyen ${(haut.reduce((s, a) => s + a.t, 0) / haut.length).toFixed(2)} s, le plus long ${Math.max(...haut.map(a => a.t)).toFixed(2)} s ; ratés (ils passent à côté du cube) : ${rate.map(a => `u ${a.u.toFixed(1)} d ${a.d.toFixed(1)} pouce ${a.biais.toFixed(0)}° caméra ${a.camera.toFixed(0)}°`).join(' | ')}`);
    expect(auCoin).toBeGreaterThanOrEqual(270);
    expect(Math.max(...r.map(a => a.dedans))).toBeLessThanOrEqual(0.01);
    expect(haut.length).toBeGreaterThanOrEqual(285);
  });
  it('témoin : sans les marches, aucun des mêmes essais n\'arrive en haut', () => {
    const plein = boitesCube(false); poserCube(true, plein);
    const h = graine(20261223); let n = 0;
    for (let i = 0; i < 60; i++) if (aborder(h, plein).haut) n++;
    poserCube(false, plein);
    expect(n).toBe(0);
  });
});
