// T1270 : la saleté des façades (`style.salete`), peinte dans l'atlas et les couleurs des sommets, sur le boulevard Haussmann seulement.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const Z_PIED = 27.1, HAUT = 1.3, ATLAS = 46;
let sale, propre;
beforeAll(async () => { sale = (await charger('haussmann')).paquet; propre = (await charger('opera')).paquet; });

/** Part des sous-faces des saillies dont la couleur change d'un sommet à l'autre (la suie vers le mur). */
function degrades(P) {
  let n = 0, d = 0;
  for (const m of P.mailles) { if (m.modele || !/^(haussmann|opera)-volumes/.test(m.nom) || !m.att.color) continue; const N = m.att.normal.a, C = m.att.color.a, I = m.idx.a ?? m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]]; if (s.some(v => N[v * 3 + 1] > -0.9)) continue; const c = s.map(v => C[v * 3]); n++; if (Math.min(...c) < 0.85 * Math.max(...c)) d++; } }
  return { n, part: d / n };
}
/** Sommets de mur qui lisent la bande des refends éclaboussés. */
const pieds = P => P.mailles.filter(m => /^(haussmann|opera)-murs/.test(m.nom)).reduce((t, m) => { const U = m.att.uv.a; let k = 0; for (let i = 1; i < U.length; i += 2) if (U[i] * ATLAS > Z_PIED && U[i] * ATLAS < Z_PIED + HAUT) k++; return t + k; }, 0);

describe('T1270 : saleté des façades', () => {
  it('option éteinte partout, sauf sur le boulevard Haussmann', () => {
    const oui = fs.readdirSync(LIEUX).filter(n => fs.existsSync(`${LIEUX}/${n}/fiche.json`) && JSON.parse(fs.readFileSync(`${LIEUX}/${n}/fiche.json`, 'utf8')).paquet?.style?.salete);
    expect(oui).toEqual(['haussmann']);
  });
  // mesuré : 35 % des sous-faces au boulevard (les autres sont des boutiques et des auvents), 0 % à l'Opéra
  it('les dessous de balcon et de bandeau noircissent vers le mur, le pied du mur est éclaboussé ; pas à l\u2019Opéra', () => {
    const a = degrades(sale), b = degrades(propre);
    expect(a.n).toBeGreaterThan(200); expect(b.n).toBeGreaterThan(200); expect(a.part).toBeGreaterThan(0.25); expect(b.part).toBeLessThan(0.05);
    // 319 sommets ; aucun sur le paquet v23, d'avant la saleté
    expect(pieds(sale)).toBeGreaterThan(200);
  });
  // sans Pillow (GitHub ne l'a pas) : les octets de l'atlas. Celui de `havre`, dont il est tiré, est resté propre ; le masque (vitres, métal) est le même. Les pixels : `lieu-raccord-avant.test.mjs`
  it('l’atlas du boulevard est celui de `havre`, sali : même taille, même masque, autre image ; `havre` et `malesherbes` gardent la même', async () => {
    const tex = (p, n) => p.tex.find(q => q.nom === n), sha = q => createHash('sha1').update(q.data).digest('hex'), havre = (await charger('havre')).paquet, autre = (await charger('malesherbes')).paquet;
    for (const n of ['l', 'h']) expect(tex(sale, 'facade')[n]).toBe(tex(havre, 'facade')[n]);
    expect(sha(tex(sale, 'facade-m'))).toBe(sha(tex(havre, 'facade-m'))); expect(sha(tex(autre, 'facade'))).toBe(sha(tex(havre, 'facade'))); expect(sha(tex(sale, 'facade'))).not.toBe(sha(tex(havre, 'facade')));
  });
});
