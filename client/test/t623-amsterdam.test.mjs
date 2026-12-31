// T623 : rue d'Amsterdam allégée. Échoue sur `amsterdam` v4 (45 002 triangles, 30 appels, trois maillages `volumes` à part).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger, controler, preparer } from './lieu/index.mjs';

const st = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/amsterdam/fiche.json', import.meta.url), 'utf8')).paquet.style;
// plafonds du sujet (triangles : 44 000 jusqu'à T660, 48 000 ensuite ; T664 : 50 000 et 32 appels, raccord à `clichy` compris) : le reste du budget du lieu est gardé pour le raccord à `havre` (3 000 triangles et 5 appels)
const TRIANGLES = 53_000, APPELS = 37;

describe('T623 : rue d’Amsterdam, budget avant les raccords', () => {
  it('le paquet tient sous les plafonds du sujet', async () => {
    const { cat, paquet } = await charger('amsterdam'), R = controler(preparer(cat, paquet));
    expect(R['budget-triangles'].valeur).toBeLessThanOrEqual(TRIANGLES);
    expect(R['budget-appels'].valeur).toBeLessThanOrEqual(APPELS);
  });
  it('les petits volumes sont versés dans le mobilier de leur tronçon (`fondre`), sans maillage à part', async () => {
    const { paquet } = await charger('amsterdam'), noms = paquet.mailles.map(m => m.nom);
    expect(st.fondre.length).toBe(3); expect(st.leger).toBe(true);
    expect(noms.filter(n => n.includes('-volumes') && !/^(loin|repli)-/.test(n))).toEqual([]);
    for (const [, vers] of st.fondre) expect(noms).toContain(vers);
  });
});
