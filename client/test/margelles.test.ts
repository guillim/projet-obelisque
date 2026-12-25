// T312 : gens assis sur les margelles des fontaines, et places offertes au joueur.
import { describe, expect, it } from 'vitest';
import { A_IDLE, addAmbient, stepAmbient } from '@shared/ambiance';
import { asseoirPlace, assisMargelles, GENS_MARGELLES, MARGELLE_R } from '@shared/comportements/margelles';
import { lever, retirerAssis, touches } from '@shared/comportements/assis';
import { cerclesFestival } from '@shared/festival';
import { cerclesNoel } from '@shared/noel';
import { humeur, stepHumeur } from '@shared/foule-humeur';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { enfonce } from '@shared/gisant';
import { pickKickTarget } from '@shared/kick';
import { pickPunchTarget } from '@shared/punch';
import { BODY_R, knockPed, makePeds, stepPeds } from '@shared/peds';
import { leveeAssise, placesDe, SIEGES_PLACE } from '@shared/siege';
import { takeAnchor } from '@shared/duo';
import { pickTakeTarget } from '@shared/takedown';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { STATICS, type SolidShape } from '@shared/world';
import { OSM_FOUNTAINS } from '@shared/map-data';

const l = assisMargelles();
/** Jeu (m) entre un point et le bassin de la fontaine la plus proche (négatif : dans la pierre ou l'eau). */
const horsBassin = (x: number, y: number) => Math.min(...OSM_FOUNTAINS.map(([fx, fy, r]) => Math.hypot(x - fx, y - fy) - r - 0.1));
const libre = (x: number, y: number, m: number) => (STATICS as SolidShape[]).every(o => o.kind !== 'circle' || Math.hypot(x - o.x, y - o.y) - o.r >= m)
  && [...cerclesFestival(), ...cerclesNoel()].every(o => Math.hypot(x - o.x, y - o.y) - o.r >= m);
const monter = () => { const base = addAmbient(makeCrowd(), []), c = asseoirPlace(base); return { base, c, n0: base.n }; };

describe('margelles des fontaines', () => {
  const places = placesDe(SIEGES_PLACE, STATICS as SolidShape[]);
  it('toutes les places ont de quoi se tenir debout devant, dans les trois mondes, et ne se recouvrent pas', () => {
    expect(places.length).toBe(72);
    for (const [k, p] of places.entries()) {
      expect(horsBassin(p.x, p.y)).toBeLessThan(0);
      expect(libre(p.dx, p.dy, WALKER_R), `${p.dx},${p.dy}`).toBe(true);
      for (const o of places.slice(0, k)) expect(Math.hypot(o.x - p.x, o.y - p.y)).toBeGreaterThan(0.6);
    }
  });
  it('le dessin monte sur la margelle, pas sur une chaise', () => {
    expect(leveeAssise(places[0].z, 1)).toBeCloseTo(0.59, 2);
    expect(leveeAssise(places[0].z, 0.5)).toBeGreaterThan(0.4);
    expect([leveeAssise(0.44, 1), leveeAssise(places[0].z, 0)]).toEqual([0, 0]);
  });
  it('une fois écarté, chacun peut être plaqué au sol, les deux corps hors du bassin', () => {
    for (const [k, s] of l.entries()) {
      let prises = 0;
      for (let q = 0; q < 8; q++) {
        const a = s.h + q * Math.PI / 4, an = takeAnchor(s.lx + Math.cos(a), s.ly + Math.sin(a), s.lx, s.ly, s.h, [], []);
        if (!an) continue;
        prises++; expect(Math.min(horsBassin(an.ox, an.oy), horsBassin(an.sx, an.sy)), `${k} ${q}`).toBeGreaterThan(0);
      }
      expect(prises, `${k}`).toBeGreaterThan(0);
    }
  });
  it('les gens sont sur des places de la table, dos à l\'eau, et se lèvent sur un sol libre', () => {
    expect(l.length).toBe(GENS_MARGELLES.length);
    for (const s of l) {
      expect(places.some(p => Math.hypot(p.x - s.x, p.y - s.y) < 1e-6)).toBe(true);
      for (const [x, y] of [[s.sx, s.sy], [s.lx, s.ly]]) { expect(horsBassin(x, y)).toBeGreaterThan(BODY_R); expect(libre(x, y, 0.52), `${x},${y}`).toBe(true); }
    }
  });
  it('la foule d\'ambiance n\'est pas changée : les gens assis viennent à la suite', () => {
    const { base, c, n0 } = monter();
    expect([c.n, c.amb.fin]).toEqual([n0 + l.length, n0 + l.length]);
    for (const k of ['hx', 'hy', 'h', 'loop', 'pf', 'ph', 'out'] as const) expect(c[k].slice(0, n0)).toEqual(base[k]);
    retirerAssis(c);   // une zone qui se ferme ne les lève pas
    expect(c.assis!.filter(Boolean).length).toBe(l.length);
  });
  it('ils restent à leur place tant qu\'on ne les touche pas, et sont visés par coup de poing, pied et prise', () => {
    const { c, n0 } = monter(); humeur(c);
    for (let k = 0; k < 600; k++) { stepAmbient(c, 1 / 60); stepCrowd(c, [], 1 / 60); stepHumeur(c, [], [], 1 / 60); }
    const pos = Array.from({ length: c.n }, (_, j) => ({ x: specX(c, j), y: specY(c, j) }));
    l.forEach((s, k) => {
      const i = n0 + k;
      expect([c.out[i], c.loop[i], specX(c, i), specY(c, i), c.h[i]]).toEqual([0, A_IDLE, Math.fround(s.x), Math.fround(s.y), Math.fround(s.h)]);
      const x = s.x + Math.cos(s.h) * 1.1, y = s.y + Math.sin(s.h) * 1.1;
      for (const pick of [pickPunchTarget, pickKickTarget, pickTakeTarget]) expect(pick(x, y, s.h + Math.PI, pos, j => j !== i)).toBe(i);
    });
  });
  it('le joueur qui marche jusqu\'à la margelle devant quelqu\'un le touche ; à 1,3 m devant il passe', () => {
    const { c, n0 } = monter();
    l.forEach((s, k) => {
      const w = makeWalker(s.x + Math.cos(s.h) * 3, s.y + Math.sin(s.h) * 3, 0);
      for (let t = 0; t < 300; t++) stepWalker(w, -Math.cos(s.h), -Math.sin(s.h), DEFAULT_WALKER, [], 1 / 60);
      expect(horsBassin(w.x, w.y)).toBeGreaterThan(WALKER_R - 0.02);
      expect(touches(c, [{ x: w.x, y: w.y, r: WALKER_R }])).toContain(n0 + k);
      expect(touches(c, [{ x: s.x + Math.cos(s.h) * 1.3, y: s.y + Math.sin(s.h) * 1.3, r: WALKER_R }])).not.toContain(n0 + k);
      // écarté de ce monde, il n'est plus là pour être touché
      c.out[n0 + k] = 1; expect(touches(c, [{ x: w.x, y: w.y, r: WALKER_R }])).not.toContain(n0 + k); c.out[n0 + k] = 0;
    });
  });
  it('levé puis projeté vers le bassin ou le long du bord, on finit au sol hors de la pierre et de l\'eau (témoin : depuis la place assise, dedans)', () => {
    const { c, n0 } = monter();
    const tomber = (x: number, y: number, h: number, ang: number) => {
      const p = makePeds(1)[0]; Object.assign(p.st, { x, y, h, vx: 0, vy: 0 });
      knockPed(p, Math.cos(ang) * 9, Math.sin(ang) * 9);
      let pire = Infinity;
      for (let t = 0; t < 180; t++) { stepPeds([p], [], 1 / 60, [{ dx: 0, dy: 0, speed: 0 }], []); pire = Math.min(pire, horsBassin(p.st.x, p.st.y)); }
      return { pire, enfonce: enfonce(p, []) };
    };
    l.forEach((s, k) => {
      lever(c, n0 + k);
      for (const d of [Math.PI, 3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI / 2, -Math.PI / 2]) {
        const r = tomber(s.sx, s.sy, s.h, s.h + d);
        expect(r.pire, `${k} ${d}`).toBeGreaterThan(BODY_R - 0.03);
        expect(r.enfonce, `${k} ${d}`).toBeLessThan(0.05);
      }
    });
    expect(horsBassin(l[0].x, l[0].y)).toBeLessThan(0);
    expect(c.assis!.every(s => !s)).toBe(true);
    expect(MARGELLE_R).toBeGreaterThan(7);
  });
});
