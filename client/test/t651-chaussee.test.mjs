// T651, étape 5 (docs/lieux/fayette.md) : la chaussée de la rue La Fayette n'est plus marbrée. `fayette` est un brouillon, `peletier` une croisée, même
// `grain_route` : la croisée lisse l'enrobé après l'avoir grené (T388), le brouillon non. Lu dans les paquets publiés, sans navigateur.
import { expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

/** Écart médian de clarté entre deux points à 2 m, le long d'une file à `t` m de l'axe de la boîte `b` de l'aire, rapporté à la clarté médiane. */
function marbrure(z, b, t) {
  const [cx, cy, , hh, a] = z.cat.aire[b], c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), L = [];
  for (let v = -hh + 45; v <= hh - 12; v += 0.5) { const q = sol(z.paquet, [z.cat.nom + '-sol'], cx + t * c - v * s, cy + t * s + v * c); if (q) L.push(q.clarte); }
  const med = A => [...A].sort((x, y) => x - y)[A.length >> 1]; expect(L.length, z.cat.nom).toBeGreaterThan(200); return med(L.slice(4).map((x, i) => Math.abs(x - L[i]))) / med(L);
}

it('la clarté d’une file varie d’un point à 2 m du suivant comme dans peletier, même réglage', async () => {
  const [F, P] = await Promise.all(['fayette', 'peletier'].map(charger)), f = [0, 1.5, 3].map(t => marbrure(F, 1, t)), p = [0, 1.5, 3].map(t => marbrure(P, 0, t));
  expect(Math.max(...f), `fayette ${f.map(v => v.toFixed(4))}, peletier ${p.map(v => v.toFixed(4))}`).toBeLessThan(Math.max(...p) * 1.5);
});
