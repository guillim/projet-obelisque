// T361 : contrôle d'acceptation de chaque lieu de `ZONES` et hors du jeu (docs/lieux/controle.md), les mêmes règles que `node test/lieu.mjs <nom>`.
import { describe, expect, it } from 'vitest';
import { charger, controler, EXCEPTIONS, HORS_JEU, juger, preparer, ZONES } from './lieu/index.mjs';

const PARTS = 10, TOUS = [...ZONES, ...HORS_JEU];
/** Un lieu sur PARTS : `lieux(k)` pour chaque k de 0 à PARTS - 1. */
export async function lieux(part) {
  const miens = TOUS.filter((_, i) => i % PARTS === part), resultats = new Map();
  for (const { nom } of miens) { const { cat, paquet } = await charger(nom); resultats.set(nom, controler(preparer(cat, paquet))); }
  describe('lieux', () => {
  for (const { nom } of miens) it(`${nom} : toutes les règles passent, aux exceptions connues près`, () => {
    const r = juger(nom, structuredClone(resultats.get(nom)), EXCEPTIONS);
    expect(Object.entries(r).filter(([, v]) => !v.ok).map(([id, v]) => `${id} : ${v.mesure} ${JSON.stringify(v.points)}`)).toEqual([]);
    // une exception devenue inutile est une ligne à retirer
    for (const e of EXCEPTIONS.filter(e => e.zone === nom)) { expect(resultats.get(nom)[e.regle].ok, `${e.zone} ${e.regle}`).toBe(false); expect(r[e.regle].connu).toBeTruthy(); }
  });
});
}
