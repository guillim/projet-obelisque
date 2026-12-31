// T621 : place de Clichy. Les neuf constructions d'un niveau du relevé (véranda de la brasserie, socles modernes, boutiques avancées)
// restent basses : au-dessus de chacune, rien ne monte plus haut que sa corniche (T619 y montait les étages de l'immeuble de derrière).
// Non rejoué sur le paquet v2. L'entourage du métro et les enseignes n'ont pas d'essai.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const style = JSON.parse(readFileSync(new URL('../../tools/lieux/clichy/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [ox, oy, cap] = style.repere, c = Math.cos(cap * Math.PI / 180), s = Math.sin(cap * Math.PI / 180);
// repère du lieu (y le long de la rue, x à droite) vers celui du jeu
const jeu = (x, y) => [ox + y * c + x * s, oy + y * s - x * c];

describe('place de Clichy (T621)', () => {
  it('les fronts bas du relevé gardent leur hauteur, sans étage posé dessus', async () => {
    const { paquet: P } = await charger('clichy');
    expect(style.fronts_bas.length).toBe(9);
    for (const [x, y, haut, genre] of style.fronts_bas) {
      const [gx, gy] = jeu(x, y); let dessus = -Infinity, toit = false;
      for (const m of P.mailles) {
        if (m.modele || /platane|feuil|mobilier|sol|peinture|bordure/.test(m.nom)) continue;
        const p = m.att.position.a, I = m.idx?.a ?? m.idx, n = I ? I.length : p.length / 3, v = k => (I ? I[k] : k) * 3;
        for (let k = 0; k < n; k += 3) {
          const [a, b, d] = [v(k), v(k + 1), v(k + 2)], X = [p[a], p[b], p[d]], Z = [-p[a + 2], -p[b + 2], -p[d + 2]];
          const e = i => (X[(i + 1) % 3] - X[i]) * (gy - Z[i]) - (Z[(i + 1) % 3] - Z[i]) * (gx - X[i]), q = [e(0), e(1), e(2)];
          if (!(q.every(w => w >= 0) || q.every(w => w <= 0))) continue;
          dessus = Math.max(dessus, p[a + 1], p[b + 1], p[d + 1]); toit ||= Math.abs(p[a + 1] - haut) < 0.3 && Math.abs(p[b + 1] - haut) < 0.3 && Math.abs(p[d + 1] - haut) < 0.3;
        }
      }
      // le toit plat du front bas couvre le point, à sa corniche (v2 n'en avait aucun : l'immeuble de derrière y montait)
      expect(toit, `toit du front bas (${x}, ${y})`).toBe(true);
      // les boutiques avancées du sud-est sont sous la corniche de l'immeuble de derrière, qui les surplombe à 22 m : rien de tel sur la véranda et les socles
      if (genre !== 'creme') expect(dessus, `au-dessus du front bas (${x}, ${y})`).toBeLessThan(haut + 0.3);
    }
  });
});
