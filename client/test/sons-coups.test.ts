// B292 : coups de poing, de pied et prises entre d'autres que moi, plus faibles avec la distance.
import { describe, expect, it } from 'vitest';
import { porteeCoup, COUP_PORTEE, COUP_PRES } from '../src/guet';

const sources = import.meta.glob('../src/jeu/{coups,plaquage,pnj}.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const lu = (f: string) => sources[`../src/jeu/${f}`];

describe('B292 : distance des coups', () => {
  it('plein de près, décroissant sans saut, muet au loin', () => {
    expect(porteeCoup(0)).toBe(1); expect(porteeCoup(COUP_PRES)).toBe(1); expect(porteeCoup(COUP_PORTEE)).toBe(0); expect(porteeCoup(200)).toBe(0);
    for (let d = 0; d < 30; d += 0.1) { const a = porteeCoup(d), b = porteeCoup(d + 0.1); expect(b).toBeLessThanOrEqual(a); expect(a - b).toBeLessThan(0.005); }
  });
  // les modules du jeu demandent un moteur de rendu : le câblage est relu dans les sources
  it('chaque son d\'un geste qui peut ne pas me concerner passe par la distance', () => {
    const coups = lu('coups.ts'), plaquage = lu('plaquage.ts'), pnj = lu('pnj.ts');
    expect(coups).toContain('smack(byMe ? (k === 2 || kick ? 1 : 0.8) : 0.5 * deLoin(to))');
    expect(coups).toContain('smack((moi ? 0.7 : 0.4) * v); thud(0.4 * v)');
    expect(coups.match(/whoosh\(0\.8 \* sonDe\(m\.from, m\.to\)\)/g)).toHaveLength(2);
    expect(plaquage).toContain('else thud(0.6 * deLoin(k))'); expect(plaquage).toContain('whoosh(0.5 * sonDe(k, to))');
    expect(pnj).toContain('whoosh(0.3 * sonDe(k, to))'); expect(pnj).toContain('whoosh(0.6 * deLoin(k))');
  });
});
