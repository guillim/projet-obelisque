import { describe, expect, it } from 'vitest';
import { collideCars, F1_CAR, makeCar, stepCar, type CarInput, type CarState } from '@shared/car';
import { ASPI, aspiration, nouveauDrs, reglageDrs, stepDrs, ouvrirDrs } from '@shared/drs';
import { BARRIERES, COULOIR, grille, nouvelleCourse, PILOTES, stepCourse } from '@shared/gp';
import { piloter } from '@shared/gp-pilote';
import { STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';

const DT = 1 / 60;
const auto = (x: number, y: number, v: number): CarState => { const a = makeCar(x, y, 0); a.vx = v; return a; };

describe('B1138 : l\'aspiration', () => {
  it('vaut derrière une voiture lancée, pas seul ni au pas, et ajoute de la pointe aux réglages', () => {
    expect(aspiration([auto(0, 0, 50)], 0)).toBe(0);
    expect(aspiration([auto(0, 0, 50), auto(10, 0, 50)], 0)).toBeCloseTo(1, 5);
    // celle qui est devant n'en a pas
    expect(aspiration([auto(0, 0, 50), auto(10, 0, 50)], 1)).toBe(0);
    expect(aspiration([auto(0, 0, 15), auto(10, 0, 50)], 0)).toBe(0);
    const d = nouveauDrs(); d.aspi[0] = 1;
    expect(reglageDrs(d, 0).maxSpeed).toBeCloseTo(F1_CAR.maxSpeed * (1 + ASPI.pointe), 6);
    expect(reglageDrs(d, 1)).toBe(F1_CAR);
  });
  it('n\'apparaît ni ne disparaît d\'un coup, en long, en travers et en vitesse', () => {
    const balayer = (f: (u: number) => CarState[], de: number, a: number, pas: number) => {
      let avant = aspiration(f(de), 0), saut = 0;
      for (let u = de + pas; u <= a; u += pas) { const v = aspiration(f(u), 0); saut = Math.max(saut, Math.abs(v - avant)); avant = v; }
      return saut;
    };
    expect(balayer(d => [auto(0, 0, 50), auto(d, 0, 50)], -2, ASPI.loin + 5, 0.2)).toBeLessThan(0.21);
    expect(balayer(l => [auto(0, 0, 50), auto(10, l, 50)], -4, 4, 0.2)).toBeLessThan(0.21);
    expect(balayer(v => [auto(0, 0, v), auto(10, 0, v)], 15, 35, 0.2)).toBeLessThan(0.09);
  });
});

/** Une course entière à huit, la place du joueur tenue par le même pilote : les places échangées dans les trois larges, et les chocs. */
function courir(rangs: number[]) {
  const c = nouvelleCourse(rangs), autos: CarState[] = c.grille.map(r => { const g = grille(r); return makeCar(g.x, g.y, g.h); });
  const inp: CarInput[] = autos.map(() => ({ steer: 0, throttle: 0, brake: 0, handbrake: false }));
  const drs = nouveauDrs(), gaz = new Float32Array(PILOTES), frein = new Float32Array(PILOTES), calme = Array(PILOTES).fill(0), sens = new Map<number, number>();
  let larges = 0, chocs = 0;
  for (let i = 0; i < 600 / DT && c.ph !== 'fini'; i++) {
    autos.forEach((a, k) => { const f = reglageDrs(drs, k); stepCar(a, piloter(c, autos, k, f, DT, inp[k]), f, DT); gaz[k] = inp[k].throttle; frein[k] = inp[k].brake; a.hit = 0; });
    for (let a = 0; a < PILOTES; a++) for (let b = a + 1; b < PILOTES; b++) collideCars(autos[a], autos[b], F1_CAR);
    // un choc : plus de 3 m/s entre deux voitures, compté une fois par tiers de seconde
    autos.forEach((a, k) => { if (a.hit > 3 && calme[k] <= 0) { chocs++; calme[k] = 20; } else calme[k]--; });
    stepCourse(c, autos, DT); stepDrs(drs, c, autos, gaz, frein, DT); ouvrirDrs(drs, 0, gaz[0], frein[0]);
    for (let a = 0; a < PILOTES; a++) for (let b = a + 1; b < PILOTES; b++) {
      const p = c.pilotes[a], q = c.pilotes[b], e = p.couru - q.couru;
      // 3 m de marge : deux voitures roue dans roue ne comptent pas à chaque centimètre
      if (p.fini !== Infinity || q.fini !== Infinity || Math.abs(e) < 3) continue;
      const cle = a * PILOTES + b, s = Math.sign(e), avant = sens.get(cle); sens.set(cle, s);
      const ou = (e > 0 ? p : q).s;
      // les trois larges de T762 et les 90 m qui les suivent
      if (avant !== undefined && avant !== s && ((ou >= 595 && ou <= 805) || (ou >= 2300 && ou <= 2521) || (ou >= 3394 && ou <= 3643))) larges++;
    }
  }
  return { larges, chocs };
}

describe('B1138 : on se double là où la piste est large', () => {
  // sur ces deux grilles : 2 passages dans les larges avant ce lot, 18 après ; avec la seule aspiration, sans la conduite, 73 chocs, 10 après
  it('au moins huit passages dans les larges sur deux courses, sans s\'emboutir', () => {
    STATICS.push(...BARRIERES); inscrire(COULOIR);
    try {
      const r = [courir([7, 1, 3, 5, 6, 4, 2, 0]), courir([5, 2, 7, 1, 6, 0, 3, 4])];
      expect(r[0].larges + r[1].larges).toBeGreaterThanOrEqual(8);
      expect(r[0].chocs + r[1].chocs).toBeLessThanOrEqual(20);
    } finally { desinscrire(COULOIR.nom); for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); }
  }, 120_000);
});
