// Le campement de la Playa et sa tempête de poussière (shared/tempete.ts, decor/camp.ts, decor/poussiere.ts) : emplacement, passages
// à pied, déroulé (le vent avant la poussière, très localisée, jamais plus de 0,35 par seconde), la voix une fois par visite, le
// brouillard, les toiles bornées, et aucune allocation par image.
import { describe, expect, it } from 'vitest';
import { CAMP, CERCLES_CAMP, TEMPETE, brouillardPoussiere, campX, campY, cerclesCamp, horsCamp, nouvelleTempete, poserCamp, sousCamp, stepTempete, type Tempete } from '@shared/tempete';
import { cerclesFestival, PIECES_FESTIVAL } from '@shared/festival';
import { STATICS } from '@shared/world';
import { WALKER_R } from '@shared/walker';
import { hypot } from '@shared/maths';
import * as THREE from 'three';
import { camp } from '../src/decor/camp';
import { ECART_TOILES, POUSSIERE, animerToiles, construirePoussiere, poserPoussiere, preparerToiles } from '../src/decor/poussiere';
import { objets } from './jauge-alloc';

const dans = (x: number, y: number, r = WALKER_R) => cerclesCamp().some(c => hypot(x - c.x, y - c.y) < c.r + r);
const NUIT = { pres: 40, loin: 620 };

describe('le campement : emplacement', () => {
  it('hors des pièces du festival (la foule de jour ne change pas) et loin de tout solide du décor', () => {
    expect(PIECES_FESTIVAL.some(p => hypot(p.x - CAMP.cx, p.y - CAMP.cy) < 20)).toBe(false);
    expect(cerclesFestival().some(c => hypot(c.x - CAMP.cx, c.y - CAMP.cy) < 20)).toBe(false);
    poserCamp(false);
    // aucun solide rond du décor dans l'emprise (le plus proche, un candélabre, est à 8,8 m des pièces)
    for (const s of STATICS) if (s.kind === 'circle') for (const c of cerclesCamp()) expect(hypot(s.x - c.x, s.y - c.y), `${s.tag} ${s.x} ${s.y}`).toBeGreaterThan(c.r + s.r + 2);
  });
  it('la foule d\'ambiance de nuit n\'est pas tirée dans le camp ; la cabine du passage en est loin', () => {
    expect(sousCamp(CAMP.cx, CAMP.cy)).toBe(true); expect(sousCamp(CAMP.ox, CAMP.oy)).toBe(false);
    expect(hypot(78.06 - CAMP.cx, -95.68 - CAMP.cy)).toBeGreaterThan(TEMPETE.loin + 5);
  });
  it('solides posés et retirés avec la nuit, sans doublon', () => {
    const n = STATICS.length; poserCamp(true); poserCamp(true); expect(STATICS.length).toBe(n + CERCLES_CAMP.length);
    poserCamp(false); expect(STATICS.length).toBe(n);
  });
});

describe('le campement : à pied', () => {
  it('de l\'entrée aux vélos par le couloir, sans toucher un solide ; le couloir fait 2 m de large au moins', () => {
    for (let b = 0; b <= 10.8; b += 0.1) { const a = 0.45 * b / 10.8; expect(dans(campX(a, b), campY(a, b)), `b ${b}`).toBe(false); }
    for (let b = 1; b <= 9; b += 0.5) {
      let gauche = 0.2; while (gauche > -3 && !dans(campX(gauche - 0.05, b), campY(gauche - 0.05, b), 0)) gauche -= 0.05;
      let droite = 0.2; while (droite < 3 && !dans(campX(droite + 0.05, b), campY(droite + 0.05, b), 0)) droite += 0.05;
      expect(droite - gauche, `b ${b}`).toBeGreaterThan(2);
    }
  });
  it('aucun recoin où l\'on reste coincé : de tout point de l\'emprise, la sortie est hors de tous les cercles', () => {
    const o = { x: 0, y: 0 };
    for (let a = -6; a <= 5; a += 0.25) for (let b = 4; b <= 18; b += 0.25) {
      const x = campX(a, b), y = campY(a, b);
      if (horsCamp(x, y, WALKER_R, o)) { expect(dans(o.x, o.y), `${a} ${b}`).toBe(false); expect(hypot(o.x - x, o.y - y)).toBeLessThan(4); }
    }
  });
});

/** Joue la tempête le long d'un trajet : d(t) la distance au centre ; rend l'historique. */
function jouer(d: (t: number) => number, s: number, e: Tempete = nouvelleTempete(), dt = 1 / 60) {
  const h: { t: number; d: number; w: number; k: number; crie: boolean }[] = [];
  for (let i = 0; i < Math.round(s / dt); i++) { const t = i * dt, di = d(t); stepTempete(e, di, dt); h.push({ t, d: di, w: e.w, k: e.k, crie: e.crie }); }
  return { h, e };
}
describe('la tempête : déroulé', () => {
  it('à pied depuis la cabine (36 m) : rien avant l\'entrée ; le vent atteint 0,8 avant que la poussière n\'atteigne 0,3', () => {
    const { h } = jouer(t => Math.max(2, 36 - 1.4 * t), 60);
    const entree = h.findIndex(p => p.d < TEMPETE.entree);
    expect(h.slice(0, entree).every(p => p.k === 0)).toBe(true);
    const w8 = h.findIndex(p => p.w >= 0.8), k3 = h.findIndex(p => p.k >= 0.3);
    expect(w8).toBeGreaterThan(entree); expect(k3).toBeGreaterThan(w8);
    expect(h[h.length - 1].k).toBeGreaterThan(0.85);
  });
  it('très localisée : nulle au-delà de 27 m, 3 s après y être arrivé, même en sortant en voiture', () => {
    for (const v of [1.4, 15]) {
      const { h } = jouer(t => (t < 30 ? 3 : 3 + v * (t - 30)), 50);
      const loin = h.findIndex(p => p.t > 30 && p.d >= TEMPETE.loin);
      expect(h.filter(p => p.t >= h[loin].t + 3).every(p => p.k === 0), `v ${v}`).toBe(true);
    }
  });
  it('jamais plus de 0,35 par seconde, à pied, en voiture, après une téléportation', () => {
    const trajets = [(t: number) => Math.abs(30 - 1.4 * t), (t: number) => Math.abs(40 - 15 * t), (t: number) => (Math.floor(t / 7) % 2 ? 2 : 60)];
    for (const d of trajets) { const { h } = jouer(d, 90); for (let i = 1; i < h.length; i++) expect(Math.abs(h[i].k - h[i - 1].k)).toBeLessThanOrEqual(0.35 / 60 + 1e-9); }
  });
  it('la voix : une fois par visite, pas en longeant le camp à 11 m, de nouveau après 20 s au loin', () => {
    expect(jouer(() => 11, 60).h.some(p => p.crie)).toBe(false);
    const e = nouvelleTempete();
    expect(jouer(() => 3, 30, e).h.filter(p => p.crie).length).toBe(1);
    expect(jouer(t => (t < 10 ? 30 : 3), 30, e).h.some(p => p.crie)).toBe(false);   // 10 s au loin : pas réarmée
    expect(jouer(t => (t < 21 ? 30 : 3), 30, e).h.filter(p => p.crie).length).toBe(1);   // 21 s : réarmée
  });
});

describe('la tempête : brouillard', () => {
  const f = { pres: 0, loin: 0, ocre: 0 };
  it('début toujours positif ; à k = 0, la brume de la nuit à l\'identique ; à 4,7 m, moins de 12 % de voile', () => {
    for (let k = 0; k <= 1.0001; k += 0.01) {
      brouillardPoussiere(k, NUIT.pres, NUIT.loin, f); expect(f.pres).toBeGreaterThan(0);
      const voile = Math.min(1, Math.max(0, (4.7 - f.pres) / (f.loin - f.pres))); expect(voile, `k ${k}`).toBeLessThan(0.12);
    }
    expect(brouillardPoussiere(0, NUIT.pres, NUIT.loin, f)).toEqual({ pres: 40, loin: 620, ocre: 0 });
    brouillardPoussiere(1, NUIT.pres, NUIT.loin, f); expect(f.loin).toBeCloseTo(14, 5);
  });
});

describe('les toiles au vent', () => {
  const { toiles } = camp(), m = new THREE.Mesh(toiles); preparerToiles(m);
  const repos = (toiles.attributes.position.array as Float32Array).slice(), poids = toiles.userData.poids as Float32Array, sorte = toiles.userData.sorte as Uint8Array;
  it('sommets cousus immobiles, rien sous le sol, rien à plus de 0,40 m de sa place, sur 120 s de rafales', () => {
    const cam = new THREE.Vector3(campX(0, 3), 1.7, -campY(0, 3)), p = toiles.attributes.position.array as Float32Array;
    let ecart = 0, bas = Infinity;
    for (let i = 0; i < 120 * 30; i++) {
      POUSSIERE.t = i / 30; POUSSIERE.w = 1; POUSSIERE.amp = 0.7 + 0.5 * (0.5 + 0.5 * Math.sin(i / 30));
      animerToiles(m, cam);
      if (i % 10) continue;
      for (let v = 0; v < poids.length; v++) {
        if (sorte[v] === 6) continue;   // le moulinet tourne
        const d = Math.hypot(p[v * 3] - repos[v * 3], p[v * 3 + 1] - repos[v * 3 + 1], p[v * 3 + 2] - repos[v * 3 + 2]);
        if (poids[v] === 0) expect(d).toBe(0);
        ecart = Math.max(ecart, d); bas = Math.min(bas, p[v * 3 + 1]);
      }
    }
    expect(ecart).toBeLessThanOrEqual(ECART_TOILES + 1e-6); expect(ecart).toBeGreaterThan(0.1); expect(bas).toBeGreaterThan(-0.001);
    POUSSIERE.w = 0;
  });
  it('aucune allocation par image (B234) : toiles et poussière', () => {
    const cam = new THREE.Vector3(campX(0, 3), 1.7, -campY(0, 3)), pm = construirePoussiere(), fog = new THREE.Fog(0x1f1830, 5, 20);
    POUSSIERE.k = 0.95; POUSSIERE.w = 1; POUSSIERE.jx = campX(0, 6); POUSSIERE.jz = -campY(0, 6); let t = 0;
    const o = objets(() => { t += 1 / 60; POUSSIERE.t = t; animerToiles(m, cam); poserPoussiere(pm, cam, fog); });
    console.log(`tempête : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(1);
    POUSSIERE.k = POUSSIERE.w = 0;
  });
});
