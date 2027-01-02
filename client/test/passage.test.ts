// T64a : toilettes de chantier du passage secret. Disposition (dans le fossé, hors de tout le reste), porte atteignable, solides
// (on ne traverse pas une cabine), séquence de durée fixe.
import { describe, expect, it } from 'vitest';
import { ARRET, CABINE_R, CABINES, COURSE, GIVREE, devantPorte, DUREE_PASSAGE, TOUTES_CABINES, ENGAGE, ETAPES, etapeA, finDirecte, ASSAUT, PIGEON, PORTEE, presPorte, SECRETE } from '@shared/passage';
import { staticGap, CHANTIERS, STATICS, surfaceAt } from '@shared/world';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { STAGE } from '@shared/concert';
import { foot } from '../src/tuning';

const DT = 1 / 60;
const ecart = (x: number, y: number, s: typeof STATICS[number]) => staticGap(s, x, y);

describe('passage secret : cabines', () => {
  it('cinq cabines dans l\'ancien fossé, au pied du pavillon de Lyon', () => {
    expect(CABINES.length).toBe(5);
    const lyon = STATICS.find(s => s.tag === 'pavilion' && Math.hypot(s.x - 86.4, s.y + 87.1) < 2)!;
    expect(lyon).toBeTruthy();
    for (const c of CABINES) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(surfaceAt(c.x + dx * CABINE_R, c.y + dy * CABINE_R)).toBe('block');
      expect(Math.hypot(c.x - lyon.x, c.y - lyon.y)).toBeLessThan(15);
    }
  });
  it('chacune laisse un passage à pied avec le reste du décor, hors chantier et hors scène', () => {
    for (const c of CABINES) {
      const autres = STATICS.filter(s => s.tag !== 'cabine');
      expect(Math.min(...autres.map(s => ecart(c.x, c.y, s))) - CABINE_R).toBeGreaterThan(2 * WALKER_R);
      for (const [x0, x1, y0, y1] of CHANTIERS) expect(c.x < x0 - 2 || c.x > x1 + 2 || c.y < y0 - 2 || c.y > y1 + 2).toBe(true);
      expect(Math.abs(c.x - STAGE.x) > STAGE.hw + 3 || Math.abs(c.y - STAGE.y) > STAGE.hh + 3).toBe(true);
    }
  });
  it('les cabines sont solides', () => {
    const solides = STATICS.filter(s => s.tag === 'cabine');
    // celle du Grand Prix est un solide de son lieu, pas de la place (gp.test.ts)
    expect(solides.length).toBe(CABINES.length);
    // on marche droit sur la cabine du passage (poussée en repère du monde, vers elle) : à aucun pas on ne s'en approche plus qu'à son contact
    const c = CABINES[SECRETE], p = devantPorte(c, 1.5);
    const auPlusPres = () => { const w = makeWalker(p.x, p.y, c.h + Math.PI); let d = Infinity; for (let i = 0; i < 180; i++) { stepWalker(w, -Math.cos(c.h), -Math.sin(c.h), foot, [], DT); d = Math.min(d, Math.hypot(w.x - c.x, w.y - c.y)); } return d; };
    expect(auPlusPres()).toBeGreaterThan(CABINE_R + WALKER_R - 0.05);
    // témoin : sans les solides des cabines, la même marche passe à travers
    const retires = STATICS.filter(s => s.tag === 'cabine');
    for (const s of retires) STATICS.splice(STATICS.indexOf(s), 1);
    try { expect(auPlusPres()).toBeLessThan(0.2); } finally { STATICS.push(...retires); }
  });
  it('la porte du passage est atteignable et l\'invite ne paraît que devant elle', () => {
    const c = CABINES[SECRETE], p = devantPorte(c, ARRET);
    expect(surfaceAt(p.x, p.y)).toBe('block');
    expect(Math.min(...STATICS.map(s => ecart(p.x, p.y, s)))).toBeGreaterThan(WALKER_R);
    expect(presPorte(p.x, p.y)).toBe(true);
    expect(presPorte(p.x + Math.cos(c.h) * (PORTEE + 0.1), p.y + Math.sin(c.h) * (PORTEE + 0.1))).toBe(false);
    for (let i = 0; i < CABINES.length; i++) if (i !== SECRETE) { const q = devantPorte(CABINES[i], ARRET); expect(presPorte(q.x, q.y)).toBe(false); }
  });
});

describe('passage secret : séquence', () => {
  it('T736b : seule la cabine de la course mène droit au volant ; festival, Noël et tout retour à Paris ressortent à pied', () => {
    const jouees = (n: number, arrive: boolean) => { const l = ETAPES.map(e => e[0]), i = l.findIndex(e => finDirecte(TOUTES_CABINES[n], arrive, e)); return i < 0 ? l : l.slice(0, i); };
    const tout = ETAPES.map(e => e[0]);
    expect(jouees(COURSE, true)).toEqual(['approche', 'ouvre', 'entre', 'ferme', 'noir', 'titre']);
    expect(jouees(COURSE, false)).toEqual(tout);
    for (const n of [SECRETE, GIVREE]) for (const a of [true, false]) expect(jouees(n, a)).toEqual(tout);
    // T1323 : celle du pigeon aussi, et elle seule avec la course
    expect(jouees(PIGEON, true)).toEqual(jouees(COURSE, true)); expect(jouees(PIGEON, false)).toEqual(tout);
    // T1435, T1464 : et les toilettes des Invalides
    expect(jouees(ASSAUT, true)).toEqual(jouees(COURSE, true)); expect(jouees(ASSAUT, false)).toEqual(tout);
    expect(TOUTES_CABINES.filter(c => c.direct)).toEqual([TOUTES_CABINES[COURSE], TOUTES_CABINES[PIGEON], TOUTES_CABINES[ASSAUT]]);
  });
  it('durée fixe, étapes dans l\'ordre, fin bornée', () => {
    expect(DUREE_PASSAGE).toBeGreaterThan(8); expect(DUREE_PASSAGE).toBeLessThan(13);
    let t = 0; const vues: string[] = [];
    for (; etapeA(t); t += DT) { const e = etapeA(t)!.e; if (vues[vues.length - 1] !== e) vues.push(e); }
    expect(vues).toEqual(ETAPES.map(e => e[0]));
    expect(t).toBeLessThan(DUREE_PASSAGE + DT * 2);
    expect(ETAPES.findIndex(e => e[0] === ENGAGE)).toBe(2);
  });
});
