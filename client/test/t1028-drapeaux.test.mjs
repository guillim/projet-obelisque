// T1028 (B1452, docs/lieux/devantures-hd.md) : hors de la rue Tronchet (essai t971), aucune enseigne en drapeau, aucun store de la devanture simple
// ne reste devant une boutique HD. Les paquets publiés, sans rendu.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
const LIEUX = ZONES.filter(z => z.pres?.length && z.nom !== 'tronchet');

/** Triangles des devantures simples en saillie de 20 cm à 3,20 m sur la boutique, du trottoir au premier étage : ceux qui restent quand la HD se montre, ceux qui cèdent. */
function saillies(q, p) {
  const n = { reste: 0, cede: 0 };
  for (const m of q.mailles.filter(m => m.nom.includes('-boutiques'))) {
    const a = m.att.position.a, coupes = m.coupes ?? [], fixe = m.idx.length - 3 * coupes.reduce((s, [, k]) => s + k, 0);
    const devant = t => [0, 1, 2].every(k => {
      const i = 3 * m.idx[t + k], x = a[i] - p.x, y = -a[i + 2] - p.y, s = -x * p.ny + y * p.nx + p.demi, d = x * p.nx + y * p.ny;
      return s > -0.05 && s < 2 * p.demi + 0.05 && d > 0.2 && d < 3.2 && a[i + 1] > 0.25 && a[i + 1] < 4.9;
    });
    for (let t = 0; t < fixe; t += 3) if (devant(t)) n.reste++;
    let o = fixe;
    for (const [nom, k] of coupes) { for (let t = o; t < o + 3 * k; t += 3) if (devant(t)) n[nom === `pres/${p.cle}` ? 'cede' : 'reste']++; o += 3 * k; }
  }
  return n;
}

describe('T1028 : la devanture simple cède tout ce qui dépasse devant la HD', () => {
  it('hors de la rue Tronchet, dans chaque lieu qui a une boutique HD', async () => {
    expect(LIEUX.length).toBeGreaterThan(0); let cede = 0;
    for (const z of LIEUX) { const q = await lire(z); for (const p of z.pres) { const n = saillies(q, p); expect(n.reste, `${z.nom} ${p.cle}`).toBe(0); cede += n.cede; } }
    // témoin : la boîte trouve bien des drapeaux, ceux qui cèdent ; sans leur coupe, ils compteraient dans ce qui reste
    expect(cede).toBeGreaterThan(0);
  }, 60000);
});
