// T590 : les commerces de la boucle Vignon, lus dans la fiche et dans le paquet (docs/lieux/vignon.md). Sans eux (paquet v1), les deux essais échouent.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const fiche = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vignon/fiche.json', import.meta.url), 'utf8'));

describe('T590 : commerces de vignon', () => {
  it('la fiche place plus de cent trente devantures, deux voisines jamais pareilles', () => {
    const C = fiche.paquet.style.commerces ?? [];
    expect(C.length).toBeGreaterThanOrEqual(130);
    // la liste suit chaque côté de rue : deux lignes qui se suivent à moins de 20 m sont deux voisines
    const jumelles = C.filter((c, i) => i > 0 && c[2] === C[i - 1][2] && Math.hypot(c[0][0] - C[i - 1][0][0], c[0][1] - C[i - 1][0][1]) < 20);
    expect(jumelles).toEqual([]);
    for (const [[x, y], l] of C) { expect(Number.isFinite(x + y)).toBe(true); expect(l).toBeGreaterThan(2.4); expect(l).toBeLessThanOrEqual(30); }
  });

  it('le paquet les dessine en deux blocs texturés à portée et une nappe de glaces, volumes et relief dans le mobilier', async () => {
    const { paquet } = await charger('vignon'), noms = paquet.mailles.map(m => m.nom);
    const blocs = paquet.mailles.filter(m => m.nom.includes('boutiques-ombre'));
    expect(blocs.length).toBe(2);
    for (const b of blocs) { expect(b.portee).toBe(200); expect(b.tri).toBeGreaterThan(1000); }
    expect(noms.filter(n => n.includes('boutiques-verre')).length).toBe(1);
    expect(noms.filter(n => !n.startsWith('loin-')).filter(n => n.includes('boutiques-soleil') || n.includes('boutiques-relief') || n.includes('-volumes')).length).toBe(0);
    expect(paquet.tex.some(t => t.nom === 'boutiques' && t.l === 1024)).toBe(true);
  });
});
