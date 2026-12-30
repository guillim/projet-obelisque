// La chaisière (T871a) : elle arrive dans le dos de qui s'assied sur une chaise, compte des chaises différentes, renonce s'il se relève.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APAISE, ASSISE_CHAISE, chaiseDe, conduiteChaisiere, PORTEE, RECLAME, VEILLE, VIENT } from '@shared/comportements/caracteres/chaisiere';
import { CALME } from '@shared/comportements/caracteres/etat';
import { CHAISIERE, POSTES } from '@shared/comportements/caracteres/postes';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { G, P } from '@shared/comportements/caracteres/textes';
import { lullBody } from '@shared/hug';
import { knockPed } from '@shared/peds';
import type { Siege } from '@shared/siege';
import { degage, essai, zone } from './essai-caractere';

let z: Awaited<ReturnType<typeof zone>>, chaises: Siege[];
const Q = POSTES[CHAISIERE];
beforeAll(async () => {
  z = await zone('tuileries'); z.ouvre();
  chaises = z.sieges().filter(q => Math.abs(q.z - ASSISE_CHAISE) < 0.005 && Math.hypot(q.x - Q.x, q.y - Q.y) < PORTEE);
}, 60000);
afterAll(() => z.ferme());
const nouvelle = () => essai(CHAISIERE, Q.x - 26, Q.y);
type B = ReturnType<typeof nouvelle>;
/** S'assied comme dans le jeu : au pied du siège. */
function assieds(b: B, q: Siege): void { b.saute(q.dx, q.dy); b.e.siege = { ...q }; b.e.h = q.h; }
const debout = (b: B): void => { b.e.siege = null; };
const proche = (x: number, y: number): Siege => chaises.reduce((a, q) => Math.hypot(q.x - x, q.y - y) < Math.hypot(a.x - x, a.y - y) ? q : a);
const A = () => proche(217.28, 20.73), B_ = () => proche(234.23, 36.03), C = () => proche(248.17, 36.01);
function suivi(b: B) {
  const gestes = new Set<number>(), phrases: number[] = []; let gap = 9;
  return { gestes, phrases, note: () => { gestes.add(b.c.geste); gap = Math.min(gap, degage(b.p.st.x, b.p.st.y)); if (b.c.phrase >= 0 && phrases[phrases.length - 1] !== b.c.phrase) phrases.push(b.c.phrase); }, get gap() { return gap; } };
}
/** La distance devant la chaise (sens du regard) ; négative : dans son dos. */
const devant = (b: B, q: Siege): number => (b.p.st.x - q.x) * Math.cos(q.h) + (b.p.st.y - q.y) * Math.sin(q.h);

describe('la chaisière', () => {
  it('est la conduite de son rang ; les chaises autour du bassin sont de vrais sièges, à sa portée', () => {
    expect(CONDUITES[CHAISIERE]).toBe(conduiteChaisiere);
    expect(chaises.length).toBeGreaterThanOrEqual(15);
    expect(new Set(chaises.map(chaiseDe)).size).toBe(chaises.length);
  });
  it('au repos, elle aligne, compte, note, sans traverser de chaise', () => {
    const b = nouvelle(), v = suivi(b); b.run(30, v.note);
    for (const g of [G.ALIGNE, G.COMPTE_CHAISES, G.NOTE]) expect(v.gestes).toContain(g); expect(v.gap).toBeGreaterThan(0.3); expect(v.phrases).toEqual([]);
  });
  it('dans le dos de chaque chaise : elle arrive hors de vue, puis réclame « Dix sous. », sans rien traverser', () => {
    let vues = 0;
    for (const q of chaises) {
      const b = nouvelle(), v = suivi(b); assieds(b, q);
      let enVue = 0;
      b.jusqua(() => { v.note(); if (b.c.e === VIENT && Math.hypot(b.p.st.x - q.x, b.p.st.y - q.y) < 6) enVue = Math.max(enVue, devant(b, q)); return b.c.e === RECLAME; }, 35, `chaise ${q.x}`);
      if (enVue > 0.5) vues++;
      expect(devant(b, q), `${q.x}`).toBeLessThan(0.3); expect(Math.hypot(b.p.st.x - q.x, b.p.st.y - q.y), `${q.x}`).toBeLessThan(2); expect(v.gap, `${q.x}`).toBeGreaterThan(0.38);
      b.run(5, v.note); expect(v.phrases, `${q.x}`).toEqual([P.DIX_SOUS]);
    }
    // une chaise serrée parmi d'autres la force à passer devant : une seule (mesuré)
    expect(vues).toBeLessThanOrEqual(1);
  }, 60000);
  it('trois chaises différentes : « Dix sous, l\'autre. », puis le ruban traîne : « Trente sous. », « En euros… rien. »', () => {
    const b = nouvelle(), v = suivi(b);
    assieds(b, A()); b.run(40, v.note); expect(v.phrases).toEqual([P.DIX_SOUS]); expect(b.c.n).toBe(1);
    // la même chaise ne se paie pas deux fois
    debout(b); b.run(10); assieds(b, A()); b.run(20, v.note); expect(v.phrases).toEqual([P.DIX_SOUS]); expect(b.c.temps).toBe(1);
    debout(b); b.run(3); assieds(b, B_()); b.run(40, v.note); expect(v.phrases).toEqual([P.DIX_SOUS, P.L_AUTRE]); expect(v.gestes).toContain(G.RUBAN);
    debout(b); b.run(3); assieds(b, C()); b.run(60, v.note); expect(v.phrases).toEqual([P.DIX_SOUS, P.L_AUTRE, P.TRENTE_SOUS, P.EN_EUROS]);
    for (const g of [G.DECHIRE, G.RECLAME, G.RUBAN, G.RUBAN_TRAINE, G.CALCULE]) expect(v.gestes).toContain(g);
    expect(b.c.n).toBe(3); expect(b.c.e).toBe(APAISE);
    const w = suivi(b); debout(b); b.run(3); assieds(b, proche(224.28, 27.69)); b.run(30, w.note); expect(w.phrases).toEqual([]);
    debout(b); b.saute(Q.x - 26, Q.y); b.run(CALME); expect(b.c.e).toBe(VEILLE); expect(b.c.n).toBe(0); expect(b.chezLui()).toBe(true);
  });
  it('debout avant qu\'elle arrive : elle renonce et rentre, sans un mot', () => {
    const b = nouvelle(), v = suivi(b); assieds(b, A()); b.jusqua(() => b.c.e === VIENT, 5, 'vient'); b.run(3, v.note);
    debout(b); b.run(30, v.note); expect(b.c.e).toBe(VEILLE); expect(b.chezLui()).toBe(true); expect(v.phrases).toEqual([]); expect(b.c.n).toBe(0);
  });
  it('un banc, une margelle ou une chaise trop loin de chez elle ne lui doivent rien', () => {
    for (const q of [{ ...chaises[0], z: 0.46 }, { ...chaises[0], x: Q.x + PORTEE + 3, dx: Q.x + PORTEE + 3, y: Q.y, dy: Q.y }]) {
      const b = nouvelle(); assieds(b, q); b.run(8); expect(b.c.e).toBe(VEILLE);
    }
  });
  it('coup, câlin, au milieu de sa route : elle note ou tend un ticket, puis tout revient', () => {
    for (const [choc, g] of [['coup', G.NOTE], ['câlin', G.RECLAME]] as const) {
      const b = nouvelle(); assieds(b, A()); b.jusqua(() => b.c.e === VIENT, 5, 'vient'); b.run(3);
      if (choc === 'coup') knockPed(b.p, 2, 1); else lullBody(b.p);
      const v = suivi(b); b.run(12, v.note); expect(v.gestes, choc).toContain(g);
      debout(b); b.run(40); expect(b.c.e, choc).toBe(VEILLE); expect(b.chezLui(), choc).toBe(true);
    }
  });
  it('sa zone fermée au milieu, elle rend sa place', () => {
    const b = nouvelle(); assieds(b, A()); b.run(5); z.ferme();
    try { b.run(1); expect(b.c.rang).toBe(-1); } finally { z.ouvre(); }
  });
});
