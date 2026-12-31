// B1160 : le signe « ASPIRATION » ne clignote pas, sur de vraies courses, et tombe dès que la course s'arrête.
import { describe, expect, it } from 'vitest';
import { collideCars, F1_CAR, makeCar, stepCar, type CarInput, type CarState } from '@shared/car';
import { nouveauDrs, ouvrirDrs, reglageDrs, stepDrs } from '@shared/drs';
import { BARRIERES, COULOIR, grille, nouvelleCourse, PILOTES, stepCourse } from '@shared/gp';
import { piloter } from '@shared/gp-pilote';
import { STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';
import { pasSigne, SIGNE, type Signe } from '../src/jeu/gp-aspi';

const DT = 1 / 60;

/** Une course à huit : la part d'aspiration de chacun à chaque pas. */
function parts(rangs: number[], secondes: number): number[][] {
  const c = nouvelleCourse(rangs), autos: CarState[] = c.grille.map(r => { const g = grille(r); return makeCar(g.x, g.y, g.h); });
  const inp: CarInput[] = autos.map(() => ({ steer: 0, throttle: 0, brake: 0, handbrake: false }));
  const drs = nouveauDrs(), gaz = new Float32Array(PILOTES), frein = new Float32Array(PILOTES), l: number[][] = autos.map(() => []);
  for (let i = 0; i < secondes / DT; i++) {
    autos.forEach((a, k) => { const f = reglageDrs(drs, k); stepCar(a, piloter(c, autos, k, f, DT, inp[k]), f, DT); gaz[k] = inp[k].throttle; frein[k] = inp[k].brake; });
    for (let a = 0; a < PILOTES; a++) for (let b = a + 1; b < PILOTES; b++) collideCars(autos[a], autos[b], F1_CAR);
    stepCourse(c, autos, DT); stepDrs(drs, c, autos, gaz, frein, DT); ouvrirDrs(drs, 0, gaz[0], frein[0]);
    for (let k = 0; k < PILOTES; k++) l[k].push(drs.aspi[k]);
  }
  return l;
}
/** Les durées (pas) entre deux changements, et leur nombre. */
function changements(v: boolean[]): { n: number; montre: number; cache: number } {
  let n = 0, depuis = 0, montre = Infinity, cache = Infinity;
  for (let i = 1; i < v.length; i++) {
    if (v[i] === v[i - 1]) continue;
    if (n > 0) { if (v[i - 1]) montre = Math.min(montre, i - depuis); else cache = Math.min(cache, i - depuis); }
    n++; depuis = i;
  }
  return { n, montre: montre * DT, cache: cache * DT };
}

describe('B1160 : le signe d\'aspiration', () => {
  it('ne clignote pas sur une course, là où la part brute change sans cesse', () => {
    STATICS.push(...BARRIERES); inscrire(COULOIR);
    try {
      const l = parts([7, 1, 3, 5, 6, 4, 2, 0], 200);
      let brut = 0, signe = 0, montre = Infinity, cache = Infinity, allume = 0, saut = 0;
      for (const p of l) {
        const s: Signe = { vu: false, t: 0 }, v = p.map(x => pasSigne(s, x, DT)), c = changements(v);
        brut += changements(p.map(x => x > 0)).n; signe += c.n; montre = Math.min(montre, c.montre); cache = Math.min(cache, c.cache);
        allume += v.filter(Boolean).length * DT;
        for (let i = 1; i < p.length; i++) saut = Math.max(saut, Math.abs(p[i] - p[i - 1]));
      }
      console.log(`changements : part brute ${brut}, signe ${signe} ; montré ${montre.toFixed(2)} s au moins, caché ${cache.toFixed(2)} s ; ${allume.toFixed(0)} s allumé ; saut ${saut.toFixed(2)}`);
      expect(allume).toBeGreaterThan(20); expect(signe).toBeLessThan(brut / 2);
      expect(montre).toBeGreaterThanOrEqual(1.2); expect(cache).toBeGreaterThanOrEqual(0.25 - 1e-9);
    } finally { desinscrire(COULOIR.nom); for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); }
  }, 120_000);
  it('ignore une pointe d\'un instant et un trou bref, et s\'éteint aussitôt hors course', () => {
    const s: Signe = { vu: false, t: 0 }, joue = (x: number, t: number) => { let v = s.vu; for (let i = 0; i < Math.round(t / DT); i++) v = pasSigne(s, x, DT); return v; };
    expect(joue(1, SIGNE.attente - 2 * DT)).toBe(false); expect(joue(0, DT)).toBe(false);
    expect(joue(0.2, 1)).toBe(false);
    expect(joue(1, SIGNE.attente + DT)).toBe(true);
    expect(joue(0, SIGNE.maintien - 2 * DT)).toBe(true); expect(joue(0.2, DT)).toBe(true);
    expect(joue(0, SIGNE.maintien + DT)).toBe(false);
    joue(1, 1); expect(pasSigne(s, 1, DT, false)).toBe(false); expect(s.t).toBe(0);
  });
});
