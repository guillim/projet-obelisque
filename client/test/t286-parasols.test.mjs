// T286, point 3 — solides « en hauteur seulement » : les parasols des buvettes comptent pour la caméra, on passe dessous.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { nomPaquet, ZONES } from '@shared/zones';
import { fermerZone, ouvrirZone, SOLIDS, staticGap, STATICS } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { obstrue } from '../src/decor/devant';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { CAM_LARGE } from '../src/tuning';

// T1120 : ces règles ne dépendent pas du recul ; leurs cas sont mesurés dans la vue large (trottinette, neige, cube), celle de tous avant T1120
const foot = { camDist: CAM_LARGE.dist, camHeight: CAM_LARGE.height };

const CAT = ZONES.find(z => z.nom === 'tuileries'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length), sim = paquet.sim;
const tables = sim.solides.filter(s => s.tag === 'zone-table');

describe('parasols des buvettes (B605)', () => {
  it('une coiffe par table, inscrite dans SOLIDS seulement, retirée à la fermeture', () => {
    expect(tables.length).toBeGreaterThan(0); expect(sim.dessus).toHaveLength(tables.length);
    const n = SOLIDS.length, m = STATICS.length;
    ouvrirZone(sim, -1);
    for (const d of sim.dessus) { expect(SOLIDS).toContain(d); expect(STATICS).not.toContain(d); }
    expect(SOLIDS.length).toBe(n + sim.solides.length + sim.dessus.length);
    expect(STATICS.length).toBe(m + sim.solides.length);
    fermerZone(sim.nom, -1);
    expect(SOLIDS.length).toBe(n); expect(STATICS.length).toBe(m);
  });
  it('la caméra la voit, la table seule non (témoin)', () => {
    // caméra de jeu (src/tuning.ts) ; la toile à 1,5 m devant la caméra, à 1,5 m de côté de l'axe de la table
    const d = sim.dessus[0], cam = { x: d.x + 1, y: d.y - 1.5, z: foot.camHeight }, sujet = { x: d.x + 1, y: d.y - 1.5 + foot.camDist, z: 0 };
    expect(obstrue(cam, sujet, [0.3, 0.3], [[d]], false)).toBe(true);
    expect(obstrue(cam, sujet, [0.3, 0.3], [tables], false)).toBe(false);
  });
  it('un marcheur passe sous la toile, à côté de la table ; le même carré au sol l’arrête (témoin)', () => {
    const d = sim.dessus[0], table = tables[0], x = table.x + table.hw + 0.5;
    const marcher = liste => {
      ouvrirZone({ ...sim, solides: liste, dessus: sim.dessus }, -1);
      const w = makeWalker(x, table.y - 3, Math.PI / 2);
      for (let i = 0; i < 180; i++) stepWalker(w, 0, 1, DEFAULT_WALKER, [], 1 / 60);
      fermerZone(sim.nom, -1);
      return w;
    };
    // la place libre : ni table ni rien d'autre du paquet sur le chemin
    expect(sim.solides.filter(s => s !== table && Math.abs(s.x - x) < 0.5 && Math.abs(s.y - table.y) < 3 && staticGap(s, x, s.y) < 0.4)).toEqual([]);
    expect(marcher(sim.solides).y).toBeGreaterThan(table.y + 2);
    expect(marcher([...sim.solides, { ...d, tag: 'zone-table' }]).y).toBeLessThan(table.y);
  });
});
