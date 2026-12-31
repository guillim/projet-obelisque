// La trace et sa relecture (T706) : les courses honnêtes, jouées avec les règles du jeu, passent toutes ; les trafiquées non.
import { describe, expect, it } from 'vitest';
import { courseEtoiles, courseStade, STADE, tourEnVoiture, TOURS } from './courses';
import { COINS } from '@shared/proto';
import { CLE, debut, finir, lire, makeTrace, noter, POINTS_MAX, sauter, type Point } from '@shared/trace/trace';
import { verifier, V_ROUTE } from '@shared/trace/verif';

/** Réécrit une trace à partir de ses points, après retouche. */
function refaire(l: Point[]): string {
  const r = makeTrace(); debut(r, l[0].x, l[0].y);
  for (let i = 0; i < l.length - 1; i++) { r.t[i] = l[i].t; r.x[i] = l[i].x; r.y[i] = l[i].y; r.k[i] = l[i].k; }
  const f = l[l.length - 1]; r.n = l.length - 1; r.dx = f.x; r.dy = f.y; return finir(r, f.t, f.x, f.y)!;
}
const retoucher = (tr: string, f: (l: Point[]) => Point[]) => refaire(f(lire(tr)!));

describe('courses honnêtes', () => {
  for (const [nom, c] of TOURS) for (const [v, R, choc] of [[14, 40, 0], [24, 40, 0], [24, 40, 8], [34, 45, 0]] as const) {
    it(`tour en ${nom} à ${v} m/s, rayon ${R}${choc ? ', avec un choc' : ''}`, () => { const q = tourEnVoiture(c, v, R, choc); expect(verifier('tour', q.s, q.tr)).toBeNull(); });
  }
  it('les étoiles en voiture, à pied, à pleine vitesse, et avec la page cachée au milieu', () => {
    for (const [v, reach, pause] of [[30, 2.4, 0], [10, 1.3, 0], [62, 2.4, 0], [30, 2.4, 40]]) { const q = courseEtoiles(v, reach, pause); expect(verifier('etoiles', q.s, q.tr), `${v} m/s`).toBeNull(); }
  });
  for (const e of STADE) it(`${e.nom} : lente, rapide, sans faute, avec fautes et sortie de piste`, () => {
    for (const [v, fautes, egares] of [[5.5, 0, 0], [9, 2, 0], [14, 5, 0], [9, 1, 1], [9, 5, 12]] as const) {
      const q = courseStade(e, v, fautes, egares);
      expect(verifier(e.id, q.s, q.tr), `${v} m/s, ${fautes} fautes, ${egares} sorties par tour`).toBeNull();
    }
  });
});

describe('traces trafiquées', () => {
  const tour = tourEnVoiture(), etoiles = courseEtoiles(), sprint = courseStade(STADE[0]), indiv = courseStade(STADE[1], 9, 2), glace = courseStade(STADE[3]);
  it('les témoins passent', () => { expect(verifier('tour', tour.s, refaire(lire(tour.tr)!))).toBeNull(); expect(verifier('sprint', sprint.s, refaire(lire(sprint.tr)!))).toBeNull(); });
  it('durée annoncée plus courte que la trace', () => {
    expect(verifier('tour', tour.s - 1, tour.tr)).toBe('duree');
    expect(verifier('etoiles', etoiles.s - 1, etoiles.tr)).toBe('duree');
    expect(verifier('sprint', sprint.s - 1, sprint.tr)).toBe('duree');
    // individuelle : la pénalité ne se retire pas à moitié
    expect(verifier('individuelle', indiv.s - 7, indiv.tr)).toBe('duree');
  });
  it('plus vite que le véhicule ou les skis', () => {
    const vite = (tr: string, k: number) => retoucher(tr, l => l.map(q => ({ ...q, t: q.t / k })));
    expect(verifier('tour', tour.s / 1.5, vite(tour.tr, 1.5))).toBeNull();
    expect(verifier('etoiles', etoiles.s / 3, vite(etoiles.tr, 3))).toBe('vitesse');
    const ecarte = (tr: string) => retoucher(tr, l => l.map((q, i) => (i === Math.floor(l.length / 2) ? { ...q, x: q.x + 100 } : q)));
    expect(verifier('sprint', sprint.s, ecarte(sprint.tr))).toBe('vitesse');
    expect(verifier('vitesse', glace.s, ecarte(glace.tr))).toBe('vitesse');
    expect(verifier('tour', tour.s, retoucher(tour.tr, l => l.map((q, i) => (i === 5 ? { ...q, x: q.x + 200 } : q))))).toBe('vitesse');
    expect(V_ROUTE).toBeGreaterThan(62);
  });
  it('saut : un morceau du parcours retiré', () => {
    const trou = (tr: string, de: number, a: number) => retoucher(tr, l => l.filter((_, i) => i < l.length * de || i > l.length * a));
    expect(verifier('tour', tour.s, trou(tour.tr, 0.2, 0.8))).toBe('tour');
    expect(verifier('sprint', sprint.s, trou(sprint.tr, 0.3, 0.7))).not.toBeNull();
    expect(verifier('vitesse', glace.s, trou(glace.tr, 0.2, 0.5))).not.toBeNull();
  });
  it('des sauts en avant, même petits et au bord de la piste, restent comptés', () => {
    const l = lire(sprint.tr)!, n = l.filter(q => q.k === 2).length;
    // un point ordinaire sur deux devient l'arrivée d'un saut : environ 4,5 m en avant chacun
    const bonds = retoucher(sprint.tr, p => p.map((q, i) => (i % 2 && q.k === 0 ? { ...q, k: 2 } : q)));
    expect(lire(bonds)!.filter(q => q.k === 2).length).toBeGreaterThan(n + 18);
    expect(verifier('sprint', sprint.s, bonds)).toBe('saut');
  });
  it('passage manqué : une étoile, un tour de piste, un tir', () => {
    expect(verifier('etoiles', etoiles.s, retoucher(etoiles.tr, l => l.map(q => (Math.hypot(q.x - COINS[6][0], q.y - COINS[6][1]) < 4 ? { ...q, k: 0 } : q))))).toBe('etoile');
    expect(verifier('sprint', sprint.s, retoucher(sprint.tr, l => l.map(q => ({ ...q, k: q.k === 2 ? CLE : q.k }))))).not.toBeNull();
    expect(verifier('groupe', sprint.s, sprint.tr)).not.toBeNull();
  });
  it('textes qui ne sont pas des traces', () => {
    for (const x of [null, 4, '', '!!!', 'g', 'A'.repeat(30_000), 'AAA'.repeat(2000)]) expect(verifier('tour', 40, x)).toBe('trace');
  });
});

describe('la trace', () => {
  it('une heure de course tient dans ses tableaux et se relit ; un déplacement d\'un coup, non voulu, l\'annule', () => {
    const r = makeTrace(); debut(r, 0, 0);
    for (let i = 1; i <= 3600 * 60; i++) noter(r, i / 60, Math.sin(i / 600) * 20, 0, i % 36_000 === 0);
    const s = finir(r, 3600, Math.sin(360) * 20, 0)!, l = lire(s)!;
    expect(l.length).toBeLessThanOrEqual(POINTS_MAX); expect(l[l.length - 1].t).toBeCloseTo(3600, 1); expect(l.filter(q => q.k === CLE).length).toBeGreaterThanOrEqual(7);
    debut(r, 0, 0); noter(r, 1, 7, 0); expect(finir(r, 2, 7, 0)).toBeNull();
    debut(r, 0, 0); sauter(r); noter(r, 1, 30, 0); expect(lire(finir(r, 2, 30, 0))!.map(q => q.k)).toContain(2);
  });
});
