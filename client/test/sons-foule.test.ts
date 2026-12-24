// B293 : les marcheurs de la foule d'ambiance proches ont des pas, dans les places du guet (pas une voix de plus).
import { describe, expect, it } from 'vitest';
import { creerGuet, voirFoule, PAS_AUTRES, PAS_PORTEE } from '../src/guet';

const DT = 1 / 60, FOULEE = 1.4;
// marcheurs : distance à l'auditeur (m), boucle jouée, retiré ; ils vont à 1,3 m/s
function joue(gens: { d: number; loop?: number; out?: number }[], s = 3) {
  const n = gens.length, sons: { x: number; y: number; t: number }[] = []; let t = 0;
  const g = creerGuet(n, { pas: (x, y) => sons.push({ x, y, t }), chute: () => { throw new Error('chute'); } });
  const c = { hx: new Float32Array(n), hy: Float32Array.from(gens, q => q.d), ox: new Float32Array(n), oy: new Float32Array(n),
    loop: gens.map(q => q.loop ?? 5), out: gens.map(q => q.out ?? 0) };
  const ph = gens.map((_, i) => (i * 0.17) % 1);
  for (let k = 0; k < s / DT; k++, t += DT) {
    for (let i = 0; i < n; i++) { c.ox[i] += 1.3 * DT * (i % 2 ? 0.1 : -0.1); c.hx[i] = 0; ph[i] = (ph[i] + 1.3 * DT / FOULEE) % 1; }
    g.debut(DT, 0, 0); voirFoule(g, c, 0, n, 0, i => ph[i], 0, 0); g.fin();
  }
  return sons;
}

describe('B293 : pas de la foule qui marche', () => {
  it('un marcheur proche : un pas par demi-foulée', () => {
    const n = joue([{ d: 3 }]).length;
    expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(7);
  });
  it('immobile dans sa boucle, retiré ou trop loin : rien', () => {
    expect(joue([{ d: 3, loop: 0 }, { d: 4, out: 1 }, { d: PAS_PORTEE + 1 }])).toEqual([]);
  });
  it('dix marcheurs : on n\'entend que les plus proches', () => {
    const sons = joue(Array.from({ length: 10 }, (_, i) => ({ d: 2 + i * 0.8 })));
    expect(sons.length).toBeGreaterThan(0);
    for (const q of sons) expect(q.y).toBeLessThan(2 + PAS_AUTRES * 0.8 - 0.4);
  });
  it('le jeu montre la foule au guet', () => {
    const src = Object.values(import.meta.glob('../src/jeu/sons.ts', { query: '?raw', import: 'default', eager: true }))[0];
    expect(src).toContain('voirFoule(guet, crowd, SPEC_N, SPEC_N + ambShown, SLOT_MAX, foulee, f.x, f.y)');
    expect(src).toContain('creerGuet(SLOT_MAX + crowd.n,');
  });
});
