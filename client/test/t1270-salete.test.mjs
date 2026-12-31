// T1270 : la saleté des façades (`style.salete`), peinte dans l'atlas et les couleurs des sommets, sur le boulevard Haussmann et autour de l'Opéra ; les autres lieux suivront.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const Z_PIED = 27.1, HAUT = 1.3, ATLAS = 46;
let sale, opera, propre;
beforeAll(async () => { sale = (await charger('haussmann')).paquet; opera = (await charger('opera')).paquet; propre = (await charger('havre')).paquet; });

/** Part des sous-faces des saillies dont la couleur change d'un sommet à l'autre (la suie vers le mur). */
function degrades(P) {
  let n = 0, d = 0;
  for (const m of P.mailles) { if (m.modele || !/^vcFlat/.test(m.mat) || /^(loin|repli|voisin|porte)/.test(m.nom) || !m.att.color) continue; const N = m.att.normal.a, C = m.att.color.a, I = m.idx.a ?? m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]]; if (s.some(v => N[v * 3 + 1] > -0.9)) continue; const c = s.map(v => C[v * 3]); n++; if (Math.min(...c) < 0.85 * Math.max(...c)) d++; } }
  return { n, part: d / n };
}
/** Sommets de mur qui lisent la bande des refends éclaboussés ; l'atlas d'`opera` a 32 rangs de moins dessous (`partage.VIDE`). */
const pieds = P => { const h = P.tex.find(t => t.nom === 'facade').h, b = Z_PIED / ATLAS * 2048 - (h < 2048 ? 32 : 0), c = b + HAUT / ATLAS * 2048;
  return P.mailles.filter(m => /^(haussmann|opera|havre)-murs/.test(m.nom)).reduce((t, m) => { const U = m.att.uv.a; let k = 0; for (let i = 1; i < U.length; i += 2) if (U[i] * h > b && U[i] * h < c) k++; return t + k; }, 0); };

describe('T1270 : saleté des façades', () => {
  it('option éteinte partout, sauf dans les deux moitiés du boulevard Haussmann', () => {
    const oui = fs.readdirSync(LIEUX).filter(n => fs.existsSync(`${LIEUX}/${n}/fiche.json`) && JSON.parse(fs.readFileSync(`${LIEUX}/${n}/fiche.json`, 'utf8')).paquet?.style?.salete);
    expect(oui).toEqual(['haussmann', 'opera']);
  });
  it('les dessous de balcon et de bandeau noircissent vers le mur, le pied du mur est éclaboussé ; pas dans un lieu propre (`havre`)', () => {
    const [a, o, b] = [sale, opera, propre].map(degrades); for (const q of [a, o, b]) expect(q.n).toBeGreaterThan(200);
    // mesuré : 35 % des sous-faces au boulevard, 18 % à l'Opéra (les autres sont des boutiques et des auvents), 0 dans `havre`
    expect(a.part).toBeGreaterThan(0.25); expect(o.part).toBeGreaterThan(0.12); expect(b.part).toBeLessThan(0.05);
    // 319 et 159 sommets
    expect(pieds(sale)).toBeGreaterThan(200); expect(pieds(opera)).toBeGreaterThan(100); expect(pieds(propre)).toBe(0);
  });
  // sans Pillow (GitHub ne l'a pas) : les octets de l'atlas. Celui de `havre`, dont il est tiré, est resté propre ; le masque (vitres, métal) est le même. Les pixels : `lieu-raccord-avant.test.mjs`
  it('l’atlas du boulevard est celui de `havre`, sali : même taille, même masque, autre image ; `havre` et `malesherbes` gardent la même', async () => {
    const tex = (p, n) => p.tex.find(q => q.nom === n), sha = q => createHash('sha1').update(q.data).digest('hex'), havre = (await charger('havre')).paquet, autre = (await charger('malesherbes')).paquet;
    for (const n of ['l', 'h']) expect(tex(sale, 'facade')[n]).toBe(tex(havre, 'facade')[n]);
    expect(sha(tex(sale, 'facade-m'))).toBe(sha(tex(havre, 'facade-m'))); expect(sha(tex(autre, 'facade'))).toBe(sha(tex(havre, 'facade'))); expect(sha(tex(sale, 'facade'))).not.toBe(sha(tex(havre, 'facade')));
  });
});
