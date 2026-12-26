// T496 : à la porte (x = 590) le sol du jardin et celui du Carrousel ont la même clarté et la même ombre, à un palier de la feuille
// près (5 et 16 sur 255) ; avant la reprise du sol du jardin, l'ombre des bosquets différait de 124 à 217
import { expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

it('le raccord du sol ne se voit pas', async () => {
  const a = (await charger('tuileries')).paquet, b = (await charger('carrousel')).paquet;
  const moyenne = (p, nom, y) => { let c = 0, o = 0, k = 0; for (let x = 588; x < 590; x += 0.25) for (let d = -1; d <= 1; d += 0.25) { const s = sol(p, [nom], x, y + d); c += s.clarte; o += s.ombre; k++; } return [c / k, o / k]; };
  for (const y of [-100, -60, -30, -9, 0, 5, 9, 30, 64, 100, 120, 145]) {
    const [ca, oa] = moyenne(a, 'tuileries-sol', y), [cb, ob] = moyenne(b, 'carrousel-sol', y);
    expect(Math.abs(ca - cb), `clarté en y = ${y}`).toBeLessThan(6); expect(Math.abs(oa - ob), `ombre en y = ${y}`).toBeLessThan(16);
  }
});
