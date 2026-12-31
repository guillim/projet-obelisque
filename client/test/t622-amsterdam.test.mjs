// T622 : rue d'Amsterdam, flanc de la gare et commerces. Échoue sur `amsterdam` v3 (aucun commerce de la fiche, vitrages en aplats sans pièce d'atlas).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const fiche = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/amsterdam/fiche.json', import.meta.url), 'utf8')), st = fiche.paquet.style;
// flanc de la gare (fiche, `fronts` de genre g) : aucune devanture sur la rue
const GARE = st.fronts.filter(f => f[5] === 'g').map(f => [f[0], f[1], f[2]]);

describe('T622 : rue d’Amsterdam, flanc de la gare et commerces', () => {
  it('les commerces de la fiche se suivent sans se chevaucher, chacun sous une maison de la fiche, aucun sur le flanc de la gare', () => {
    const C = st.commerces.filter(c => typeof c[0] === 'number'); expect(C.length).toBe(62); expect(new Set(C.map(c => c[3])).size).toBe(C.length);
    for (const cote of [-1, 1]) {
      const L = C.filter(c => c[0] === cote); expect(L.length).toBeGreaterThan(20);
      for (let i = 0; i < L.length; i++) {
        const [, a, b, cle] = L[i]; expect(b - a, cle).toBeGreaterThanOrEqual(2.3); expect(b - a, cle).toBeLessThanOrEqual(8.0);
        if (i) expect(a - L[i - 1][2], cle).toBeGreaterThanOrEqual(0.49);
        expect(st.fronts.some(f => f[0] === cote && f[5] !== 'g' && a >= f[1] && b <= f[2]), `${cle} à cheval ou sans maison`).toBe(true);
        expect(GARE.some(([k, u, v]) => k === cote && a < v && b > u), `${cle} sur le flanc de la gare`).toBe(false);
      }
    }
  });
  it('le paquet porte la feuille des enseignes et des vitrines, et la fiche demande le verre de gare', async () => {
    const { cat, paquet: P } = await charger('amsterdam'), noms = P.tex.map(t => t.nom);
    expect(cat.version).toBeGreaterThanOrEqual(4); expect(st.verre_gare).toBe(true);
    expect(noms).toContain('boutiques'); expect(noms).toContain('vitrine');
    const feuille = P.tex.find(t => t.nom === 'boutiques'); expect(feuille.l).toBe(1024); expect(feuille.h).toBeGreaterThanOrEqual(512);
  });
});
