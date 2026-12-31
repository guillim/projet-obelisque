// T680 : toute voiture garée d'un lieu est le long d'un bord. `garer` posait, sur un bord de trottoir où x monte quand y descend (rues en
// diagonale), les voitures sur l'autre diagonale de son rectangle : boulevard Malesherbes, plusieurs en pleine voie. Vrais paquets, vraie
// règle de stationnement, tous les lieux du catalogue : son axe est parallèle à un bord de trottoir (ou à la grille qu'il longe, T281) et
// son flanc à moins de 1,5 m de lui.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { asseoir } from '@shared/comportements/assis';
import { garer, passagesPeints } from '@shared/comportements/vie-zones';
import { PARKED_R } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';

/** Axe de la voiture au plus à sa demi-largeur et 1,5 m du bord. */
const PRES = PARKED_R + 1.5;
const PARALLELE = Math.cos(3 * Math.PI / 180);

const LIEUX = [];
for (const z of ZONES) {
  if (z.pietons) continue;
  const p = lirePaquet(await decompresser(deBase64(readFileSync(new URL(`../public/zones/${nomPaquet(z)}`, import.meta.url), 'utf8'))), z);
  const sim = { ...p.sim, solides: [...p.sim.solides] };
  asseoir(sim, p.vie, p.inst);
  LIEUX.push({ nom: z.nom, sim, passages: passagesPeints(p.mailles), garees: p.vie.garees.length ? [] : garer(sim, p.vie, z, passagesPeints(p.mailles)) });
}

/** Écart (m) d'un point au segment ab, s'il est parallèle au cap `h` et que le point est en face de lui. */
function ecart(x, y, h, [ax, ay], [bx, by]) {
  const L = Math.hypot(bx - ax, by - ay); if (L < 1) return Infinity;
  const ux = (bx - ax) / L, uy = (by - ay) / L, d = (x - ax) * ux + (y - ay) * uy;
  return Math.abs(ux * Math.cos(h) + uy * Math.sin(h)) < PARALLELE || d < 0 || d > L ? Infinity : Math.abs((x - ax) * uy - (y - ay) * ux);
}
/** Les grilles longues d'un lieu, à 3,6 m desquelles on se gare sur le dallage (T281) : leurs deux flancs. */
const grilles = sim => sim.solides.filter(s => s.kind === 'box' && s.tag === 'zone-grille' && s.hw <= 0.5 && s.hh >= 20 && s.ca === undefined);
const auBord = (sim, g) => sim.trottoirs.some(p => p.some((a, i) => ecart(g.x, g.y, g.h, a, p[(i + 1) % p.length]) <= PRES))
  || grilles(sim).some(s => Math.abs(Math.sin(g.h)) > PARALLELE && Math.abs(g.y - s.y) < s.hh && Math.abs(Math.abs(g.x - s.x) - s.hw - 3.6) < 0.01);

describe('T680 : les voitures garées sont le long d\'un bord', () => {
  for (const l of LIEUX) it(`${l.nom} : ${l.garees.length} voitures`, () => {
    expect(l.garees.filter(g => !auBord(l.sim, g)).map(g => `${g.cle} (${g.x.toFixed(1)} ; ${g.y.toFixed(1)}) cap ${(g.h * 180 / Math.PI).toFixed(0)}°`)).toEqual([]);
  });
  it('boulevard Malesherbes : aucune voiture sur un passage piéton peint', () => {
    const l = LIEUX.find(q => q.nom === 'malesherbes');
    expect(l.passages.length).toBeGreaterThan(20);
    // des points le long de la voiture (4 m sur 1,8 m), contre chaque triangle
    const dedans = (t, x, y) => { const s = [0, 2, 4].map(i => (t[(i + 2) % 6] - t[i]) * (y - t[i + 1]) - (t[(i + 3) % 6] - t[i + 1]) * (x - t[i])); return s.every(v => v >= 0) || s.every(v => v <= 0); };
    const dessus = l.garees.filter(g => [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].some(u => [-0.8, 0, 0.8].some(v =>
      l.passages.some(t => dedans(t, g.x + u * Math.cos(g.h) - v * Math.sin(g.h), g.y + u * Math.sin(g.h) + v * Math.cos(g.h))))));
    expect(dessus.map(g => `${g.cle} (${g.x.toFixed(1)} ; ${g.y.toFixed(1)})`)).toEqual([]);
  });
  it('la règle a de quoi juger : des bords « en travers » (x monte, y descend) portent des voitures', () => {
    const enTravers = LIEUX.flatMap(l => l.garees.filter(g => Math.sin(2 * g.h) < -0.5));
    expect(enTravers.length).toBeGreaterThan(20);
  });
});
