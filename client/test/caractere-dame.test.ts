// La dame du banc (T867a) : assise, ce qu'elle reproche (jamais le corps), le troisième passage, et l'assis à côté d'elle.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AVEC, APAISE, BOUTS, conduiteBanc, grief, INVITE, PASSE, REPASSE, SIEGE_BANC, VEILLE } from '@shared/comportements/caracteres/banc';
import { entreeVide, V_TROTT, V_VOITURE, CALME } from '@shared/comportements/caracteres/etat';
import { BANC } from '@shared/comportements/caracteres/postes';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { G, P } from '@shared/comportements/caracteres/textes';
import { lullBody } from '@shared/hug';
import { knockPed } from '@shared/peds';
import { siegePris } from '@shared/siege';
import { essai, zone } from './essai-caractere';

let z: Awaited<ReturnType<typeof zone>>;
beforeAll(async () => { z = await zone('champs'); z.ouvre(); }, 60000);
afterAll(() => z.ferme());
/** Devant le banc, sur la promenade. */
const DEVANT = SIEGE_BANC.dy + 3, X = SIEGE_BANC.x;
const nouvelle = () => { const b = essai(BANC, X - 20, DEVANT); b.run(2); return b; };
/** Un passage : on traverse devant elle, de loin à loin. */
function passe(b: ReturnType<typeof nouvelle>, v = 1.5, chaque?: () => void): void {
  b.marche(b.e.x < X ? X + 16 : X - 16, DEVANT, v, chaque); b.run(3, chaque);
}
function suivi(b: ReturnType<typeof nouvelle>) {
  const gestes = new Set<number>(), phrases: number[] = [];
  return { gestes, phrases, note: () => { gestes.add(b.c.geste); if (b.c.phrase >= 0 && phrases[phrases.length - 1] !== b.c.phrase) phrases.push(b.c.phrase); } };
}
/** S'assied à cette place (comme le jeu : le corps au pied du siège). */
function assieds(b: ReturnType<typeof nouvelle>, q: typeof SIEGE_BANC): void { b.saute(q.dx, q.dy); b.e.siege = { ...q }; b.e.h = q.h; }

describe('la dame du banc', () => {
  it('est la conduite de son rang ; les trois places de son banc sont de vrais sièges, distincts', () => {
    expect(CONDUITES[BANC]).toBe(conduiteBanc);
    const s = z.sieges();
    for (const q of [SIEGE_BANC, ...BOUTS]) expect(s.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 0.02 && Math.abs(o.z - q.z) < 0.01), `${q.x}`).toBe(true);
    for (const q of BOUTS) expect(siegePris(q, [SIEGE_BANC.x, SIEGE_BANC.y])).toBe(false);
  });
  it('assise dès qu\'on la voit, et elle le reste quand on s\'éloigne', () => {
    const b = nouvelle(); expect(b.c.siege).toBe(SIEGE_BANC); expect(b.c.assis).toBe(1); b.saute(X - 40, DEVANT); b.run(5); expect(b.c.assis).toBe(1);
  });
  it('ce qu\'elle reproche : ce qu\'on porte ou fait, rien à l\'arrêt ni au volant', () => {
    const e = entreeVide();
    expect(grief(e)).toBe(-1); e.v = 1.4; expect(grief(e)).toBe(P.HM); e.court = true; expect(grief(e)).toBe(P.ON_COURT); e.batte = true; expect(grief(e)).toBe(P.CES_CHAUSSURES);
    e.batte = false; e.court = false; e.vehicule = V_TROTT; expect(grief(e)).toBe(P.CETTE_HEURE); e.vehicule = V_VOITURE; expect(grief(e)).toBe(-1);
  });
  it('un passage : elle ôte ses lunettes, puis le verdict ; un seul par passage', () => {
    for (const [v, phrase] of [[1.5, P.HM], [4.5, P.ON_COURT]] as const) {
      const b = nouvelle(), s = suivi(b); passe(b, v, s.note);
      expect(s.gestes, `${v}`).toContain(G.TOISE); expect(s.phrases).toEqual([phrase]); expect(b.c.temps).toBe(1);
    }
    const b = nouvelle(), s = suivi(b); b.marche(X, DEVANT, 1.5, s.note); b.run(30, s.note); expect(b.c.temps).toBe(1); expect(s.phrases).toEqual([P.HM]);
  });
  it('elle juge de près, où ça se lit : au pas à moins de 5 m, en courant avant qu\'on soit passé, et de plus loin seulement si l\'on repart', () => {
    const depart = (v: number, y: number): { d: number; x: number } => {
      const b = essai(BANC, X - 20, y), l: { d: number; x: number }[] = []; b.run(2);
      b.marche(X + 16, y, v, () => { if (b.c.geste === G.TOISE && !l.length) l.push({ d: Math.hypot(b.e.x - SIEGE_BANC.dx, b.e.y - SIEGE_BANC.dy), x: b.e.x - X }); }); expect(b.c.temps, `${v} ${y}`).toBe(1); return l[0];
    };
    const pas = depart(1.5, DEVANT); expect(pas.d).toBeLessThan(5.2); expect(pas.d).toBeGreaterThan(3); expect(pas.x).toBeLessThan(-2);
    const court = depart(6, DEVANT); expect(court.x).toBeLessThan(-1.5); expect(court.d).toBeLessThan(8);
    // passé à 6 m sans venir plus près : elle le juge dans son dos
    const large = depart(1.5, SIEGE_BANC.dy + 6); expect(large.x).toBeGreaterThan(1.5); expect(large.d).toBeLessThan(7.5);
  });
  it('on s\'arrête pour la regarder : elle finit son geste et dit quand même ce qu\'elle avait vu', () => {
    const b = nouvelle(), s = suivi(b); let t = 0, fin = 0;
    b.marche(X - 3.5, DEVANT - 1, 4.5, s.note); b.run(5, () => { s.note(); t++; if (!fin && b.c.e === VEILLE) fin = t / 60; });
    expect(s.phrases).toEqual([P.ON_COURT]); expect(fin).toBeGreaterThan(2.5); expect(fin).toBeLessThan(5);
  });
  it('le passage a sa marge : rester à la limite ne le recompte pas', () => {
    const b = nouvelle(); b.marche(X - PASSE + 0.3, SIEGE_BANC.dy); b.run(3); expect(b.c.temps).toBe(1);
    for (let i = 0; i < 4; i++) { b.marche(X - PASSE - 0.3, SIEGE_BANC.dy); b.marche(X - PASSE + 0.3, SIEGE_BANC.dy); }
    expect(b.c.temps).toBe(1); b.marche(X - REPASSE - 0.5, SIEGE_BANC.dy); b.marche(X - PASSE + 0.3, SIEGE_BANC.dy); expect(b.c.temps).toBe(2);
  });
  it('au troisième passage, elle se pousse au bout, sans glisser, et tapote le banc ; puis la paix', () => {
    const b = nouvelle(); passe(b); b.run(6); passe(b); b.run(6); expect(b.c.siege).toBe(SIEGE_BANC);
    let saut = 0, debout = false; let avant = b.c.siege;
    const note = () => { if (b.c.siege !== avant) { saut++; expect(b.c.assis).toBeLessThan(0.03); avant = b.c.siege; } debout ||= b.c.assis === 0; };
    b.marche(X, DEVANT, 1.5, note); b.run(5, note);
    expect(saut).toBe(1); expect(debout).toBe(true); expect(b.c.e).toBe(INVITE); expect(BOUTS).toContain(b.c.siege); expect(b.c.assis).toBe(1); expect(b.c.geste).toBe(G.TAPOTE);
    expect(siegePris(SIEGE_BANC, [b.c.siege!.x, b.c.siege!.y])).toBe(false);
    b.saute(X - 20, DEVANT); b.run(30); expect(b.c.e).not.toBe(INVITE);
  });
  it('assis à côté d\'elle : « Et celui-là, alors. », chacun sa place, elle reste assise', () => {
    for (const q of [SIEGE_BANC, ...BOUTS]) {
      const b = nouvelle(), s = suivi(b); assieds(b, q); b.run(20, s.note);
      expect(b.c.e).toBe(AVEC); expect(siegePris(q, [b.c.siege!.x, b.c.siege!.y]), `${q.x}`).toBe(false); expect(b.c.assis).toBe(1); expect(s.phrases).toEqual([P.CELUI_LA]); expect(s.gestes).toContain(G.JUGE);
      b.e.siege = null; b.marche(X - 30, DEVANT, 1.5); b.run(3); expect(b.c.e).toBe(APAISE); expect(b.c.assis).toBe(1);
    }
  });
  it('calmée, plus un mot pendant deux minutes, puis tout recommence', () => {
    const b = nouvelle(); assieds(b, BOUTS[0]); b.run(5); b.e.siege = null; b.saute(X - 30, DEVANT); b.run(3); expect(b.c.e).toBe(APAISE);
    const s = suivi(b); passe(b, 1.5, s.note); expect(s.phrases).toEqual([]); b.saute(X - 30, DEVANT); b.run(CALME); expect(b.c.e).toBe(VEILLE); expect(b.c.temps).toBe(0);
  });
  it('coup, câlin : elle se lève de son banc, réagit comme elle, se rassied', () => {
    for (const [choc, g] of [['coup', G.TOISE], ['câlin', G.PINCE]] as const) {
      const b = nouvelle(); b.marche(X - 4, DEVANT); if (choc === 'coup') knockPed(b.p, 3, 1); else lullBody(b.p);
      const s = suivi(b); b.run(1, s.note); expect(b.c.assis, choc).toBe(0); b.run(14, s.note); expect(s.gestes).toContain(g); expect(b.c.assis).toBe(1);
      expect(Math.hypot(b.p.st.x - SIEGE_BANC.dx, b.p.st.y - SIEGE_BANC.dy), choc).toBeLessThan(1.2);
    }
  });
  it('sa zone fermée, elle rend sa place', () => {
    const b = nouvelle(); passe(b); z.ferme();
    try { b.run(1); expect(b.c.rang).toBe(-1); } finally { z.ouvre(); }
  });
});
