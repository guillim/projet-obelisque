// T496 : à la porte (x = 590) le sol du jardin et celui du Carrousel ont la même clarté et la même ombre, à un palier de la feuille
// près (5 et 16 sur 255) ; avant la reprise du sol du jardin, l'ombre des bosquets différait de 124 à 217
import { expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

it('le raccord du sol ne se voit pas', async () => {
  const a = (await charger('tuileries')).paquet, b = (await charger('carrousel')).paquet;
  // T499 : chaque sol s'arrête à la porte : les dix derniers centimètres de l'un, les dix premiers de l'autre
  const moyenne = (p, nom, y, x0) => { let c = 0, o = 0, k = 0; for (let x = x0; x < x0 + 0.1; x += 0.02) for (let d = -1; d <= 1; d += 0.25) { const s = sol(p, [nom], x, y + d); c += s.clarte; o += s.ombre; k++; } return [c / k, o / k]; };
  for (const y of [-100, -60, -30, -9, 0, 5, 9, 30, 64, 100, 120, 145]) {
    const [ca, oa] = moyenne(a, 'tuileries-sol', y, 589.88), [cb, ob] = moyenne(b, 'carrousel-sol', y, 590);
    expect(Math.abs(ca - cb), `clarté en y = ${y}`).toBeLessThan(6); expect(Math.abs(oa - ob), `ombre en y = ${y}`).toBeLessThan(16);
  }
});
