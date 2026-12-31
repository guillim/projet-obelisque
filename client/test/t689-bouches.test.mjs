// T689 : les bouches de rue du Rond-Point et l'horizon de la porte x -600 finissent sur du bâti ; le mur nord de la porte x -1000 se longe sans arrêt.
import { describe, expect, it } from 'vitest';
import { lieu as R } from '@shared/lieux/rondpoint';
import { lieu as E } from '@shared/lieux/elysees';
import { boiteAire, versAire } from '@shared/zones';
import { charger } from './lieu/index.mjs';

/** Les triangles (repère de la simulation) des murs dont le nom passe `re`. */
const murs = async (nom, re) => (await charger(nom)).paquet.mailles.filter(m => re.test(m.nom)).flatMap(m => {
  const p = m.att.position.a, r = [], s = j => [p[3 * j], -p[3 * j + 2], p[3 * j + 1]];
  for (let k = 0; k < m.idx.length; k += 3) r.push([s(m.idx[k]), s(m.idx[k + 1]), s(m.idx[k + 2])]);
  return r;
});
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Vrai si le rayon parti de `o` rencontre un de ces triangles. */
const touche = (T, o, d) => T.some(([a, b, c]) => {
  const e1 = moins(b, a), e2 = moins(c, a), h = croix(d, e2), det = pt(e1, h); if (Math.abs(det) < 1e-9) return false;
  const s = moins(o, a), u = pt(s, h) / det, q = croix(s, e1), v = pt(d, q) / det; return u >= 0 && v >= 0 && u + v <= 1 && pt(e2, q) / det > 1;
});
/** Les caps (degrés) de c0 à c1 où rien n'est bâti, à 3 m du sol et à 7 pour mille de pente. */
const vides = (T, x, y, c0, c1, pas) => { const r = []; for (let c = c0; c <= c1; c += pas) { const a = c * Math.PI / 180; if (!touche(T, [x, y, 3], [Math.cos(a), Math.sin(a), 0.007])) r.push(c); } return r; };

describe('T689', () => {
  it('bouche du nord et bouche du sud-ouest : du bâti dans tous les caps, aucun solide de plus hors du cadre', async () => {
    const T = await murs('rondpoint', /^rondpoint-murs/);
    expect(vides(T, -800, 128, 5, 175, 2)).toEqual([]);
    expect(vides(T, -938, -26, 200, 245, 1)).toEqual([]);
    expect((await charger('rondpoint')).paquet.sim.solides.filter(s => s.y > 132 || s.x < -1002)).toEqual([]);
  });
  // au sud, un seul cap reste ouvert : le débouché de la rue du sud-ouest, 8 m vus à 450 m
  it('porte x -600 fermée, vue des Champs : du bâti de part et d\'autre de l\'avenue', async () => {
    const T = await murs('champs', /^loin-rondpoint-mur/);
    expect(vides(T, -535, -3, 168, 174, 1)).toEqual([]); expect(vides(T, -535, -3, 186, 196, 1).length).toBeLessThanOrEqual(1);
  });
  it('mur nord de la porte x -1000 : on le longe dans les deux sens sans arrêt, à pied et en voiture ; témoin, l\'ancienne boîte arrête', () => {
    const aires = [...R.zone.aire, ...E.zone.aire].map(boiteAire);
    const longer = (B, r, sens) => {
      const o = { x: 0, y: 0 }; let x = sens < 0 ? -970 : -1020, y = 32.5 - r, arrets = 0;
      for (let k = 0; k < 2400 && Math.abs(x + 995) < 26; k++) {
        const x0 = x; x += sens * 1.6 / 60; y += 0.6 / 60;
        if (versAire(x, y, r, o, B)) { x = o.x; y = o.y; }
        if ((x - x0) * sens < 0.02) arrets++;
      }
      return arrets;
    };
    for (const r of [0.35, 1]) for (const sens of [-1, 1]) expect([r, sens, longer(aires, r, sens)]).toEqual([r, sens, 0]);
    const avant = [...R.zone.aire, [-983.875, 29.25, 9.875, 4], ...E.zone.aire].map(boiteAire);
    expect(longer(avant, 0.35, -1)).toBeGreaterThan(100);
  });
});
