// La gardienne qui vient de laver (T865a) : ses traces, son trottoir, ses trois temps, le tour qu'on fait.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CALME, V_PIED, V_TROTT } from '@shared/comportements/caracteres/etat';
import { APAISE, conduiteGardienne, EFFACE, MOUILLE, SEAU, SEAU_COTE, SECHE, traces, TROTTOIR, VEILLE } from '@shared/comportements/caracteres/gardienne';
import { GARDIENNE, POSTES } from '@shared/comportements/caracteres/postes';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { G, P } from '@shared/comportements/caracteres/textes';
import { lullBody } from '@shared/hug';
import { knockPed } from '@shared/peds';
import { WALKER_R } from '@shared/walker';
import { degage, essai, zone } from './essai-caractere';

let z: Awaited<ReturnType<typeof zone>>;
beforeAll(async () => { z = await zone('royale'); z.ouvre(); }, 60000);
afterAll(() => z.ferme());
const Q = POSTES[GARDIENNE];
const vues = (b: ReturnType<typeof essai>) => traces(b.c).filter(t => t.vue);
/** Le joueur au nord de la flaque, à portée de voix. */
const nouvelle = () => essai(GARDIENNE, 12, 234);
/** Traverse la flaque, d'un bout à l'autre. */
const traverse = (b: ReturnType<typeof essai>, chaque?: () => void) => b.marche(12, b.e.y > MOUILLE.y ? 227 : 234, 1.5, chaque);
/** Tout ce qu'elle a fait et dit pendant `sec`. */
function suivi(b: ReturnType<typeof essai>) {
  const gestes = new Set<number>(), phrases = new Set<number>(); let xmin = 99, xmax = 0, gap = 9;
  return { gestes, phrases, note: () => { gestes.add(b.c.geste); if (b.c.phrase >= 0) phrases.add(b.c.phrase); xmin = Math.min(xmin, b.p.st.x); xmax = Math.max(xmax, b.p.st.x); gap = Math.min(gap, degage(b.p.st.x, b.p.st.y)); },
    get xmin() { return xmin; }, get xmax() { return xmax; }, get gap() { return gap; } };
}

describe('la gardienne', () => {
  it('est la conduite de son rang, et sa flaque est devant sa porte, avec de quoi en faire le tour', () => {
    expect(CONDUITES[GARDIENNE]).toBe(conduiteGardienne);
    expect(Q.x - (MOUILLE.x + MOUILLE.hw)).toBeLessThan(0.5);
    // entre la chaussée (trottoir à partir de 9,3) et la flaque, puis entre la flaque et la façade (14,4)
    expect(MOUILLE.x - MOUILLE.hw - 9.3).toBeGreaterThan(2 * WALKER_R); expect(14.4 - MOUILLE.x - MOUILLE.hw).toBeGreaterThan(2 * WALKER_R);
    expect(TROTTOIR.x0).toBeGreaterThan(9.3 + WALKER_R); expect(TROTTOIR.x1).toBeLessThan(14.4);
  });
  it('au repos, elle lave, recule, admire, frotte, sans quitter son trottoir ni traverser une borne', () => {
    const b = essai(GARDIENNE, 12, 240), v = suivi(b); b.run(40, v.note);
    for (const g of [G.LAVE, G.ADMIRE, G.FROTTE]) expect(v.gestes).toContain(g);
    expect(v.xmin).toBeGreaterThan(TROTTOIR.x0 - 0.2); expect(v.xmax).toBeLessThan(TROTTOIR.x1 + 0.2); expect(v.gap).toBeGreaterThan(0.3); expect(vues(b)).toHaveLength(0); expect(v.phrases.size).toBe(0);
  });
  it('les traces : sur le mouillé et deux pas après, en alternant les pieds, pas avant', () => {
    const b = nouvelle(); b.marche(12, MOUILLE.y + MOUILLE.hh + 0.1); expect(vues(b)).toHaveLength(0);
    const posees = new Map<number, ReturnType<typeof vues>[number]>();
    // toutes les semelles posées, même celles qu'elle efface derrière lui
    b.marche(12, 224.5, 1.5, () => { for (const k of vues(b)) posees.set(k.t0, { ...k }); });
    const t = [...posees.values()].sort((u, w) => u.t0 - w.t0); expect(t.length).toBeGreaterThanOrEqual(6); expect(t.length).toBeLessThanOrEqual(10);
    for (const k of t) { expect(k.y).toBeLessThan(MOUILLE.y + MOUILLE.hh + 0.05); expect(k.y).toBeGreaterThan(MOUILLE.y - MOUILLE.hh - 2.5); expect(Math.abs(k.x - 12)).toBeCloseTo(0.12, 2); }
    for (let i = 1; i < t.length; i++) expect(t[i].pied).toBe(-t[i - 1].pied);
  });
  it('ni en voiture ni sur une trottinette on ne laisse de semelles', () => {
    for (const v of [V_TROTT, 1]) { const b = nouvelle(); b.e.vehicule = v; traverse(b); expect(vues(b)).toHaveLength(0); expect(b.c.temps).toBe(0); }
    expect(V_PIED).toBe(0);
  });
  it('première fois : elle se tourne, regarde, le dit, puis efface derrière vous et rentre', () => {
    const b = nouvelle(), v = suivi(b); traverse(b, v.note);
    b.jusqua(() => b.c.e === EFFACE, 6, 'efface'); b.run(20, v.note);
    expect(v.gestes).toContain(G.SEMELLES); expect(v.gestes).toContain(G.EFFACE); expect([...v.phrases]).toEqual([P.LAVER]);
    expect(b.c.temps).toBe(1); expect(vues(b)).toHaveLength(0); expect(b.c.e).toBe(VEILLE); expect(v.xmin).toBeGreaterThan(TROTTOIR.x0 - 0.2);
  });
  it('elle efface en suivant : une trace à la fois, à portée de serpillière', () => {
    const b = nouvelle(); traverse(b); let avant = vues(b).map(t => ({ ...t })), effacees = 0;
    b.run(20, () => {
      const n = vues(b), partie = avant.filter(a => !n.some(t => t.t0 === a.t0));
      expect(partie.length).toBeLessThanOrEqual(1);
      for (const t of partie) { effacees++; expect(Math.hypot(t.x - b.p.st.x, t.y - b.p.st.y)).toBeLessThan(1.35); }
      avant = n.map(t => ({ ...t }));
    });
    expect(effacees).toBeGreaterThan(5);
  });
  it('à la troisième, qui file sur la chaussée ne l\'y entraîne pas', () => {
    const b = nouvelle(), v = suivi(b); traverse(b); b.run(10); traverse(b); b.run(10); b.marche(11, MOUILLE.y, 1.5); expect(b.c.temps).toBe(3);
    b.marche(6, MOUILLE.y, 2, v.note); b.run(12, v.note); expect(v.xmin).toBeGreaterThan(TROTTOIR.x0 - 0.2);
  });
  it('sur la chaussée, elle reste sur son trottoir', () => {
    const b = nouvelle(), v = suivi(b); traverse(b); b.marche(5, 230.4, 2, v.note); b.run(15, v.note);
    expect(v.xmin).toBeGreaterThan(TROTTOIR.x0 - 0.2);
  });
  it('trois fois : « Je viens de laver ! », « Levez les pieds. », puis assise sur son seau, devant vous ; puis deux minutes de paix', () => {
    const b = nouvelle(), v = suivi(b);
    traverse(b, v.note); b.run(10, v.note); traverse(b, v.note); b.run(10, v.note); expect([...v.phrases]).toEqual([P.LAVER, P.LEVEZ]); expect(v.gestes).toContain(G.LEVEZ);
    b.marche(12, 230.4, 1.5, v.note); b.jusqua(() => b.c.phrase === P.A_VOUS, 15, 'à vous'); v.note();
    expect(b.c.e).toBe(SEAU); expect(b.c.geste).toBe(G.SEAU); expect(b.c.temps).toBe(3);
    const d = Math.hypot(b.p.st.x - b.e.x, b.p.st.y - b.e.y); expect(d).toBeGreaterThan(0.6); expect(d).toBeLessThan(1.8); expect(b.p.st.x).toBeGreaterThan(TROTTOIR.x0 - 0.2);
    b.run(22); expect(b.c.e).toBe(APAISE);
    const w = suivi(b); b.marche(12, 234, 1.5, w.note); traverse(b, w.note); b.run(20, w.note); expect(w.phrases.size).toBe(0); expect(b.c.e).toBe(APAISE);
    b.run(CALME); expect(b.c.e).toBe(VEILLE); expect(b.c.temps).toBe(0);
  });
  it('à la troisième, assise à côté de vous à la caméra, pas derrière votre dos ni devant la porte', () => {
    for (const [cdx, cdy] of [[0, 1], [0, -1]]) {
      const b = nouvelle(); traverse(b); b.run(10); traverse(b); b.run(10);
      Object.assign(b.e, { cdx, cdy }); b.marche(12, 230.4, 1.5); b.jusqua(() => b.c.phrase === P.A_VOUS, 15, 'à vous');
      const travers = Math.abs((b.p.st.y - b.e.y) * cdx - (b.p.st.x - b.e.x) * cdy);
      expect(travers).toBeGreaterThan(SEAU_COTE - 0.4);
      expect(b.p.st.x).toBeGreaterThan(TROTTOIR.x0 - 0.2); expect(b.p.st.x < 12.9 || Math.abs(b.p.st.y - Q.y) > 1.2).toBe(true);
    }
  });
  it('qui fait le tour est remercié ; qui passe au travers ne l\'est pas', () => {
    const b = nouvelle(), v = suivi(b);
    b.marche(10, 232.6, 1.5, v.note); b.marche(10, 228.4, 1.5, v.note); b.run(4, v.note);
    expect([...v.phrases]).toEqual([P.MERCI]); expect(v.gestes).toContain(G.MERCI); expect(vues(b)).toHaveLength(0);
    const c = nouvelle(), w = suivi(c); traverse(c, w.note); c.run(4, w.note); expect(w.phrases).not.toContain(P.MERCI); expect(w.gestes).not.toContain(G.MERCI);
  });
  it('au milieu de la scène, coup ou câlin : relevée elle frotte, câlinée elle remercie ; toujours elle reprend son seuil', () => {
    for (const [choc, g] of [['coup', G.FROTTE], ['câlin', G.MERCI]] as const) {
      const b = nouvelle(); traverse(b); b.jusqua(() => b.c.e === EFFACE, 6, 'efface');
      if (choc === 'coup') knockPed(b.p, 3, 1); else lullBody(b.p);
      const v = suivi(b); b.run(15, v.note); expect(v.gestes).toContain(g);
      b.saute(12, 240); b.run(SECHE); expect(b.c.e, choc).toBe(VEILLE); expect(Math.hypot(b.p.st.x - Q.x, b.p.st.y - Q.y), choc).toBeLessThan(2.5);
    }
    const b = nouvelle(), v = suivi(b); lullBody(b.p); b.run(8, v.note); expect([...v.phrases]).toEqual([P.MERCI]);
  });
  it('le joueur parti au milieu, elle rentre ; les traces sèchent', () => {
    const b = nouvelle(); traverse(b); b.jusqua(() => b.c.e === EFFACE, 6, 'efface'); b.saute(12, 290); b.run(10);
    expect(b.chezLui()).toBe(true); b.run(SECHE); b.saute(12, 240); b.run(5); expect(vues(b)).toHaveLength(0); expect(b.c.e).toBe(VEILLE);
  });
  it('sa zone fermée au milieu de la scène, elle rend sa place sans reste', () => {
    const b = nouvelle(); traverse(b); b.run(3); z.ferme();
    try { b.run(1); expect(b.c.rang).toBe(-1); } finally { z.ouvre(); }
  });
});
