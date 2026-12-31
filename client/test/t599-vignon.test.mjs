// T599 : maisons et lanternes de la boucle Vignon (docs/lieux/vignon.md). Lit la table du constructeur et la fiche : sans la table, ou avec un paquet d'avant, l'essai échoue.
// Ne lit pas les maillages : le nombre de lanternes posées (29 sur 35) vient du journal de construction, pas de cet essai.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = fs.readFileSync(new URL('../../tools/lieux/commun/boutiques_vignon.py', import.meta.url), 'utf8');
const fiche = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vignon/fiche.json', import.meta.url), 'utf8'));
const bloc = source.slice(source.indexOf('MAISONS = {'), source.indexOf('DESSIN = {'));
const cotes = Object.fromEntries([...bloc.matchAll(/'([VGSM][OENS])': \(((?:\(\d+, '[bpg]', \d\),? ?)+)\)/g)].map(m => [m[1], [...m[2].matchAll(/\((\d+), '([bpg])', (\d)\)/g)].map(q => [+q[1], q[2], +q[3]])]));

describe('T599 : maisons et lanternes de vignon', () => {
  it('les huit côtés de rue ont leurs maisons, rangées le long de l\'axe, aux étages des volumes de la Ville', () => {
    expect(Object.keys(cotes).sort()).toEqual(['GE', 'GO', 'MN', 'MS', 'SN', 'SS', 'VE', 'VO']);
    for (const M of Object.values(cotes)) {
      expect(M.at(-1)[0]).toBe(999);
      for (let i = 1; i < M.length; i++) expect(M[i][0]).toBeGreaterThan(M[i - 1][0] + 3);
      for (const [, , etages] of M) { expect(etages).toBeGreaterThanOrEqual(4); expect(etages).toBeLessThanOrEqual(7); }
    }
  });

  it('les deux longues rues n\'ont jamais plus de quatre façades pareilles de suite, et des corniches à trois hauteurs au moins', () => {
    for (const c of ['VO', 'VE', 'GE', 'GO']) {
      const M = cotes[c]; let suite = 1;
      expect(M.length).toBeGreaterThanOrEqual(14);
      for (let i = 1; i < M.length; i++) { suite = M[i][1] === M[i - 1][1] ? suite + 1 : 1; expect(suite).toBeLessThanOrEqual(4); }
      expect(new Set(M.map(q => q[1])).size).toBe(3);
    }
    expect(new Set([...cotes.GE, ...cotes.GO].map(q => q[2])).size).toBeGreaterThanOrEqual(3);
  });

  it('les lanternes sont celles du relevé de la Ville, et le paquet a changé de version avec elles', () => {
    const C = [...source.slice(source.indexOf('CONSOLES = ('), source.indexOf('\n', source.indexOf('CONSOLES = ('))).matchAll(/\((-?[\d.]+), (-?[\d.]+)\)/g)].map(m => [+m[1], +m[2]]);
    expect(C.length).toBe(35);
    for (const [x, y] of C) { expect(x).toBeGreaterThan(-5); expect(x).toBeLessThan(140); expect(y).toBeGreaterThan(655); expect(y).toBeLessThan(980); }
    expect(fiche.paquet.version).toBeGreaterThanOrEqual(3);
    expect(fs.existsSync(new URL(`../public/zones/vignon-v${fiche.paquet.version}.txt`, import.meta.url))).toBe(true);
  });
});
