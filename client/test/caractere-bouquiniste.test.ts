// Le bouquiniste qui raconte la fin (T868a) : ses caisses sur le parapet, les deux fins, « C'est pas un musée », la fin qui manque.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APAISE, BOITES, caisse, conduiteBouquiniste, DEVANT, VEILLE } from '@shared/comportements/caracteres/bouquiniste';
import { CALME, entreeVide, V_TROTT } from '@shared/comportements/caracteres/etat';
import { BOUQUINISTE, POSTES } from '@shared/comportements/caracteres/postes';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { G, P } from '@shared/comportements/caracteres/textes';
import { lullBody } from '@shared/hug';
import { knockPed } from '@shared/peds';
import { degage, essai, zone } from './essai-caractere';

let z: Awaited<ReturnType<typeof zone>>;
beforeAll(async () => { z = await zone('galerie'); z.ouvre(); }, 60000);
afterAll(() => z.ferme());
const Q = POSTES[BOUQUINISTE];
/** Sur le trottoir, côté Louvre, à quatre pas de ses caisses. */
const nouvelle = () => essai(BOUQUINISTE, Q.x - 8, Q.y + 2.5);
/** Devant la caisse `i`, côté trottoir. */
const devant = (i: number): [number, number] => [BOITES[i].x - 0.1, BOITES[i].y + 0.9];
function suivi(b: ReturnType<typeof nouvelle>) {
  const gestes = new Set<number>(), phrases: number[] = []; let loin = 0;
  return { gestes, phrases, note: () => { gestes.add(b.c.geste); loin = Math.max(loin, Math.hypot(b.p.st.x - Q.x, b.p.st.y - Q.y)); if (b.c.phrase >= 0 && phrases[phrases.length - 1] !== b.c.phrase) phrases.push(b.c.phrase); }, get loin() { return loin; } };
}

describe('le bouquiniste', () => {
  it('est la conduite de son rang ; ses caisses sont sur le parapet, lui à côté et dégagé', () => {
    expect(CONDUITES[BOUQUINISTE]).toBe(conduiteBouquiniste);
    for (const q of BOITES) expect(degage(q.x, q.y), `${q.x}`).toBeLessThan(0.1);
    expect(Math.min(...BOITES.map(q => Math.hypot(q.x - Q.x, q.y - Q.y)))).toBeLessThan(2);
    // devant chaque caisse, on peut se tenir
    for (let i = 0; i < BOITES.length; i++) expect(degage(...devant(i))).toBeGreaterThan(0.4);
  });
  it('devant une caisse : à l\'arrêt et à pied', () => {
    const e = entreeVide(); [e.x, e.y] = devant(1); expect(caisse(e)).toBe(1);
    e.v = 1; expect(caisse(e)).toBe(-1); e.v = 0; e.vehicule = V_TROTT; expect(caisse(e)).toBe(-1); e.vehicule = 0; e.y += DEVANT; expect(caisse(e)).toBe(-1);
  });
  it('au repos, il lit sans lever les yeux ; qui passe sans s\'arrêter n\'apprend rien', () => {
    const b = nouvelle(), v = suivi(b); b.run(30, v.note); b.marche(Q.x + 8, Q.y + 1.2, 1.5, v.note); b.run(2, v.note);
    expect(v.gestes).toContain(G.LIT); expect(v.phrases).toEqual([]); expect(v.loin).toBeLessThan(0.2); expect(b.c.temps).toBe(0); expect(b.p.st.h).toBeCloseTo(Q.h, 1);
  });
  it('une caisse, une fin ; une autre, l\'autre ; planté là, « C\'est pas un musée », puis la fin manque', () => {
    const b = nouvelle(), v = suivi(b); b.marche(...devant(0), 1.5, v.note); b.jusqua(() => (v.note(), b.c.geste === G.INDEX), 4, 'index'); b.run(5, v.note);
    expect(v.phrases).toEqual([P.LE_MARI]); b.run(12, v.note); expect(v.phrases).toEqual([P.LE_MARI]); expect(b.c.temps).toBe(1);
    b.marche(...devant(1), 1.5, v.note); b.run(9, v.note); expect(v.phrases).toEqual([P.LE_MARI, P.IL_MEURT]); expect(b.c.temps).toBe(2);
    b.run(45, v.note); expect(v.phrases).toEqual([P.LE_MARI, P.IL_MEURT, P.MUSEE, P.MANQUE_FIN]);
    for (const g of [G.INDEX, G.DIVULGUE, G.EXCEDE, G.SECOUE]) expect(v.gestes).toContain(g);
    expect(b.c.e).toBe(APAISE); expect(v.loin).toBeLessThan(0.2);
    const w = suivi(b); b.marche(...devant(3), 1.5, w.note); b.run(20, w.note); expect(w.phrases).toEqual([]);
    b.saute(Q.x - 20, Q.y + 3); b.run(CALME); expect(b.c.e).toBe(VEILLE); expect(b.c.temps).toBe(0);
  });
  it('qui s\'en va après les deux fins n\'a pas la suite ; il se remet à lire', () => {
    const b = nouvelle(), v = suivi(b); b.marche(...devant(0)); b.run(10); b.marche(...devant(1)); b.run(3); b.marche(Q.x - 9, Q.y + 3, 1.5, v.note); b.run(20, v.note);
    expect(b.c.e).toBe(VEILLE); expect(v.phrases).not.toContain(P.MUSEE);
  });
  it('coup, câlin : au milieu comme au repos, il ramasse ses lunettes ou s\'indigne, et revient à son parapet', () => {
    for (const [choc, g] of [['coup', G.CHERCHE], ['câlin', G.EXCEDE]] as const) {
      const b = nouvelle(); b.marche(...devant(0)); b.run(1.2); if (choc === 'coup') knockPed(b.p, 2, 1); else lullBody(b.p);
      const v = suivi(b); b.run(12, v.note); expect(v.gestes, choc).toContain(g); b.saute(Q.x - 20, Q.y + 3); b.run(10); expect(b.chezLui(), choc).toBe(true); expect(b.c.e).toBe(VEILLE);
    }
  });
  it('sa zone fermée, il rend sa place', () => {
    const b = nouvelle(); b.marche(...devant(0)); b.run(1.2); z.ferme();
    try { b.run(1); expect(b.c.rang).toBe(-1); } finally { z.ouvre(); }
  });
});
