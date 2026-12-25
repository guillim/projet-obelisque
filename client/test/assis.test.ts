// Gens assis des zones (T280, shared/comportements/assis.ts) : sur de vrais sièges des paquets, jambes solides, mêmes places partout.
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { asseoir, ASSIS_JARDIN, ASSIS_RUE } from '@shared/comportements/assis';
import { peupler } from '@shared/comportements/vie-zones';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { fermerZone, ouvrirZone, type SolidShape } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';

const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const lire = async (nom: string) => { const cat = ZONES.find(z => z.nom === nom)!; return { cat, p: lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat) }; };
const dedans = (s: SolidShape, x: number, y: number) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r
  : Math.abs((x - s.x) * (s.ca ?? 1) + (y - s.y) * (s.sa ?? 0)) < s.hw && Math.abs((y - s.y) * (s.ca ?? 1) - (x - s.x) * (s.sa ?? 0)) < s.hh;

describe('gens assis', () => {
  it.each([['tuileries', ASSIS_JARDIN], ['royale', ASSIS_RUE]] as const)('%s : chacun sur un siège du paquet, à 1,2 m des autres, les pieds libres', async (nom, n) => {
    const { p } = await lire(nom), avant = p.sim.solides.slice(), a = asseoir(p.sim, p.vie, p.inst);
    expect(a.length).toBe(n);
    for (const [k, q] of a.entries()) {
      const siege = avant.filter(s => /zone-(chaise|banc)/.test(s.tag) && dedans(s, q.x, q.y));
      expect(siege.length, `siège sous ${q.x},${q.y}`).toBeGreaterThan(0);
      expect(avant.some(s => !siege.includes(s) && dedans(s, q.x + Math.cos(q.h) * 0.45, q.y + Math.sin(q.h) * 0.45))).toBe(false);
      for (const o of a.slice(0, k)) expect(Math.hypot(o.x - q.x, o.y - q.y)).toBeGreaterThanOrEqual(1.2);
    }
    expect(p.sim.solides.filter(s => s.tag === 'zone-assis').length).toBe(n);
    const b = await lire(nom); expect(asseoir(b.p.sim, b.p.vie, b.p.inst)).toEqual(a);
    // les promeneurs, placés ensuite, ne traversent personne
    for (const q of peupler(p.sim, p.vie, b.cat).liste) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.25)
      expect(a.some(o => Math.hypot(o.x - q.x - q.ux * s, o.y - q.y - q.uy * s) < 0.55), `${q.x},${q.y}`).toBe(false);
  });
  it('le joueur qui marche droit sur quelqu\'un s\'arrête avant ses pieds (témoin : sans le rond des jambes, il leur marche dessus)', async () => {
    const { cat, p } = await lire('royale'), a = asseoir(p.sim, p.vie, p.inst), q = a.find(o => Math.cos(o.h) > 0.9)!;
    const approcher = () => {
      ouvrirZone(p.sim, cat.porte);
      try { const w = makeWalker(q.x + 4, q.y, Math.PI); for (let i = 0; i < 300; i++) stepWalker(w, -1, 0, DEFAULT_WALKER, [], 1 / 60); return w.x - q.x; } finally { fermerZone(cat.nom, cat.porte); }
    };
    // pieds à 0,45 m devant le bassin ; le corps du marcheur fait WALKER_R
    expect(approcher()).toBeGreaterThan(0.45 + WALKER_R - 0.01);
    p.sim.solides = p.sim.solides.filter(s => s.tag !== 'zone-assis');
    expect(approcher()).toBeLessThan(0.45 + WALKER_R - 0.05);
  });
});
