// T300 : prendre une voiture garée. Solides retirés et reposés (marche et voiture, avec le témoin), voiture sortie conduisible, règles
// de la place (shared/garees.ts), ombre cuite effacée (decor/sol-garees.ts), et le serveur tel qu'il est accepte la prise en ligne.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { choisirReserve, RENTRE_S, sortir, suivre, type Place, type Sorties, type Vue } from '@shared/garees';
import { CAR_SLOTS, CAR_SPAWNS } from '@shared/proto';
import { collideStatics, makeWalker } from '@shared/walker';
import { PARKED, PARKED_OFF, poserRonds, revSolides, SOLIDS, STATICS } from '@shared/world';
import { agrandir, cadre, composer, type Morceau } from '../src/decor/sol-garees';
// @ts-expect-error outils du banc serveur, en JavaScript
import { banc, jusqua, st } from './lien-outils.mjs';

const ronds = (i: number) => { const p = PARKED[i]; return STATICS.filter(s => s.tag === 'garee' && [-PARKED_OFF, 0, PARKED_OFF].some(o => Math.hypot(s.x - p.x - Math.cos(p.h) * o, s.y - p.y - Math.sin(p.h) * o) < 0.01)); };
const tous = PARKED.map((_, i) => ronds(i));
/** Où finit un marcheur posé au milieu de la place i. */
const repousse = (i: number) => { const w = makeWalker(PARKED[i].x + 0.05, PARKED[i].y + 0.05, 0); collideStatics(w); return Math.hypot(w.x - PARKED[i].x, w.y - PARKED[i].y); };

describe('solides d’une place garée (T300)', () => {
  it('retirés, la place se traverse ; reposés, elle arrête de nouveau', () => {
    for (let i = 0; i < PARKED.length; i++) {
      expect(tous[i]).toHaveLength(3);
      expect(repousse(i), `témoin ${i}`).toBeGreaterThan(1);
      const n = STATICS.length, m = SOLIDS.length, r = revSolides();
      poserRonds(tous[i], false); poserRonds(tous[i], false);
      expect([STATICS.length, SOLIDS.length]).toEqual([n - 3, m - 3]);
      expect(revSolides()).not.toBe(r);
      expect(repousse(i), `vide ${i}`).toBeLessThan(0.1);
      poserRonds(tous[i], true); poserRonds(tous[i], true);
      expect([STATICS.length, SOLIDS.length]).toEqual([n, m]);
      expect(repousse(i), `reposée ${i}`).toBeGreaterThan(1);
    }
  });
  it('un retrait puis une pose ne laissent pas la grille des marcheurs périmée', () => {
    poserRonds(tous[0], false); expect(repousse(0)).toBeLessThan(0.1);
    // une place retirée, une autre reposée : même longueur de STATICS
    poserRonds(tous[1], false); poserRonds(tous[0], true);
    expect(repousse(0)).toBeGreaterThan(1); expect(repousse(1)).toBeLessThan(0.1);
    poserRonds(tous[1], true);
  });
  it('la voiture sortie tient au repos à sa place et peut en partir, pour les dix', () => {
    for (let i = 0; i < PARKED.length; i++) {
      const p = PARKED[i]; poserRonds(tous[i], false);
      const repos = makeCar(p.x, p.y, p.h);
      for (let k = 0; k < 60; k++) stepCar(repos, { steer: 0, throttle: 0, brake: 0, handbrake: false }, DEFAULT_CAR, 1 / 60);
      expect(Math.hypot(repos.x - p.x, repos.y - p.y), `repos ${i}`).toBeLessThan(0.05);
      // en avant, sinon en arrière
      const partie = (throttle: number, brake: number) => { const s = makeCar(p.x, p.y, p.h); for (let k = 0; k < 150; k++) stepCar(s, { steer: 0, throttle, brake, handbrake: false }, DEFAULT_CAR, 1 / 60); return Math.hypot(s.x - p.x, s.y - p.y); };
      expect(Math.max(partie(1, 0), partie(0, 1)), `départ ${i}`).toBeGreaterThan(3);
      poserRonds(tous[i], true);
    }
  });
});

const place: Place = { cle: 'c0', x: 0, y: 0, h: 1, model: 1, color: 1, ronds: [] };
const cachee = () => CAR_SLOTS.map(([x, y, h]) => ({ x, y, h, src: -1, prise: false, bouge: false }));
const vue = (v: Partial<Vue> = {}): Vue => ({ dt: 1, reserves: cachee(), moi: { x: 1, y: 1 }, conduite: -1, voitures: [], gens: [], enLigne: false, places: [place], rentrer: () => {}, ...v });
const J = CAR_SPAWNS.length;
const posee = (x: number, y: number, h = 1, src = -1) => { const r = cachee(); r[J] = { x, y, h, src, prise: false, bouge: false }; return r; };

describe('règles d’une place vidée (shared/garees.ts)', () => {
  const sortie = (): Sorties => { const s: Sorties = new Map(); sortir(s, place, J, -1); return s; };
  it('reste vide tant que sa voiture est dehors', () => {
    const s = sortie(); for (let k = 0; k < 200; k++) suivre(s, vue({ reserves: posee(20, 20), moi: { x: 400, y: 0 }, conduite: J }));
    expect(s.get('c0')!.j).toBe(J);
  });
  it('réserve disparue : regarnie hors de vue seulement, et jamais sur quelqu’un', () => {
    const s = sortie();
    suivre(s, vue()); expect(s.get('c0')!.j).toBe(-1);
    suivre(s, vue({ moi: { x: 400, y: 0 }, gens: [{ x: 1, y: 0 }] })); expect(s.size).toBe(1);
    suivre(s, vue({ moi: { x: 400, y: 0 }, voitures: [{ x: 3, y: 0 }] })); expect(s.size).toBe(1);
    suivre(s, vue({ moi: { x: 400, y: 0 } })); expect(s.size).toBe(0);
  });
  it('le riverain de la place ne la retient pas, sauf là où la voiture le toucherait ; les autres, et ailleurs, comme toujours (B1234)', () => {
    const bornee: Place = { ...place, ronds: [{ kind: 'circle', x: 0, y: 0, r: 0.95, tag: 'garee' }] };
    const reste = (qui: { x: number; y: number }, autres: { x: number; y: number }[] = [], cle = 'c0') => {
      const s: Sorties = new Map(); sortir(s, bornee, J, -1); suivre(s, vue({ moi: { x: 400, y: 0 }, gens: [qui, ...autres], riverain: { cle, qui }, places: [bornee] })); return s.size;
    };
    expect(reste({ x: 0, y: 1.5 })).toBe(0);
    expect(reste({ x: 0, y: 1.2 })).toBe(1);
    expect(reste({ x: 0, y: 1.5 }, [{ x: 2, y: 0 }])).toBe(1);
    expect(reste({ x: 0, y: 1.5 }, [], 'c1')).toBe(1);
  });
  it('réserve reprise (circulation, ou saut) : la place attend son retour', () => {
    for (const reserves of [posee(0, 0, 1, 2001), posee(40, 40)]) { const s = sortie(); suivre(s, vue({ reserves })); expect(s.get('c0')!.j).toBe(-1); }
  });
  it('abandonnée hors de vue : rentre après RENTRE_S, pas avant, ni en ligne, ni en vue', () => {
    const run = (n: number, v: Partial<Vue>) => { const s = sortie(), rentrees: number[] = []; s.get('c0')!.x = 10; for (let k = 0; k < n; k++) suivre(s, vue({ reserves: posee(10, 0), moi: { x: 400, y: 0 }, rentrer: j => rentrees.push(j), ...v })); return rentrees; };
    expect(run(RENTRE_S - 1, {})).toEqual([]);
    expect(run(RENTRE_S + 1, {})).toEqual([J]);
    expect(run(RENTRE_S + 1, { enLigne: true })).toEqual([]);
    expect(run(RENTRE_S + 1, { moi: { x: 50, y: 0 } })).toEqual([]);
  });
  it('en ligne : une réserve à la pose exacte d’une place est la voiture qu’un autre a prise', () => {
    const trouve = (x: number, h: number, enLigne = true) => { const s: Sorties = new Map(); suivre(s, vue({ reserves: posee(x, 0, h), enLigne })); return s.get('c0')?.j; };
    expect(trouve(0.01, 1.01)).toBe(J);
    expect(trouve(0.2, 1)).toBeUndefined();
    expect(trouve(0, 1.2)).toBeUndefined();
    expect(trouve(0, 1, false)).toBeUndefined();
  });
  it('réserve : une cachée d’abord, jamais une abîmée ; toutes à côté de moi, la plus loin', () => {
    const cars = CAR_SLOTS.map(([x, y]) => ({ x, y, owner: -1 }));
    expect(choisirReserve(cars, [{ x: 0, y: 0 }], () => false)).toBe(J);
    expect(choisirReserve(cars, [{ x: 0, y: 0 }], j => j === J)).toBe(J + 1);
    const pres = cars.map((c, j) => (j < J ? c : { x: 7 + j, y: 0, owner: -1 }));
    expect(choisirReserve(pres, [{ x: 0, y: 0 }], () => false)).toBe(cars.length - 1);
    expect(choisirReserve(pres.map(c => ({ ...c, owner: 3 })), [{ x: 0, y: 0 }], () => false)).toBe(-1);
  });
});

describe('ombre cuite (decor/sol-garees.ts)', () => {
  const carre = (x: number, y: number, c: number): [number, number][] => [[x, y], [x + c, y], [x + c, y + c], [x, y + c]];
  const a = [carre(20, 20, 10)], b = [carre(33, 20, 10)];
  const k = cadre(a, 100, 100), m: Morceau = { ...k, base: new Uint8Array(k.w * k.h), fut: new Uint8Array(4 * k.w * k.h), lum: new Uint8Array(4 * k.w * k.h).fill(77) };
  const lit = (polys: [number, number][][], x: number, y: number) => { const { rg } = composer(m, polys), i = 2 * (x - k.x0), j = 2 * (k.h) - 1 - 2 * (y - k.y0), o = (j * 2 * k.w + i) * 2; return [rg[o], rg[o + 1]]; };
  it('avec la voiture : ombre ; sans : soleil, la luminance intacte ; la voisine garde la sienne', () => {
    expect(lit([...a, ...b], 25, 25)).toEqual([77, 255]);
    expect(lit(b, 25, 25)).toEqual([77, 0]);
    expect(lit(b, 33, 25)[1]).toBeGreaterThan(100); expect(lit(a, 33, 25)[1]).toBeLessThan(100);
  });
  it('agrandir garde un aplat et ne décale pas un bord', () => {
    expect(Math.min(...agrandir(new Uint8Array(16).fill(200), 4, 4))).toBe(200);
    const bord = agrandir(Uint8Array.from({ length: 64 }, (_, i) => (i % 8 < 4 ? 255 : 0)), 8, 8);
    expect([bord[2], bord[13]]).toEqual([255, 0]); expect(Math.abs(bord[7] + bord[8] - 255)).toBeLessThan(3);
  });
});

describe('le serveur tel qu’il est', () => {
  const b = banc('t300'); beforeAll(() => b.construire()); afterAll(() => b.ranger());
  it('donne une réserve à qui la réclame (`re`), la pose sur lui puis suit son volant ; l’autre téléphone la voit à la place garée', async () => {
    const s = await b.serveur(), a = await b.phone(s), o = await b.phone(s), p = PARKED[0];
    const ligne = () => o.l.filter((m: { t: string }) => m.t === 's').at(-1)?.c[J];
    a.send(st(p.x + 2, p.y)); await a.vu(); a.send({ t: 'claim', i: J, re: true });
    await jusqua(() => a.a('claimed'));
    expect(a.a('claimed')).toMatchObject({ i: J, ok: true });
    a.send({ t: 'st', m: 1, x: p.x, y: p.y, h: p.h, steer: 0 });
    await jusqua(() => Math.abs((ligne()?.[0] ?? 1e9) - p.x) < 0.02 && ligne()[3] !== -1);
    const [x, y, h, owner] = ligne(), autre: Sorties = new Map(), reserves = cachee();
    expect(owner).toBeGreaterThanOrEqual(0);
    reserves[J] = { x, y, h, src: -1, prise: true, bouge: false };
    suivre(autre, vue({ reserves, enLigne: true, places: [{ ...place, x: p.x, y: p.y, h: p.h }] }));
    expect(autre.get('c0')!.j).toBe(J);
  });
});
