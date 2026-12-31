// T695 : un serveur en ligne qui annonce le niveau 10 (déployé avant les Champs : il arrête les positions à 2 000 m) ouvre la place
// Vendôme et laisse le Rond-Point fermé, barrière dressée ; au niveau 11 les deux s'ouvrent. Vrais paquets, vrai moteur des zones.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../../shared/lieux/index.ts', async () => {
  const c = await import('../../shared/lieux/champs.ts'), r = await import('../../shared/lieux/rondpoint.ts'), a = await import('../../shared/lieux/rivoli.ts'), v = await import('../../shared/lieux/vendome.ts');
  return { LIEUX: [{ ...c.lieu.zone, parent: undefined, repli: undefined }, r.lieu.zone, { ...a.lieu.zone, parent: undefined, repli: undefined }, v.lieu.zone], HORS_JEU: [] };
});
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { niveauZones, ZONES_PROTO } from '@shared/proto';
import { lieu as A } from '@shared/lieux/rivoli';
import { lieu as C } from '@shared/lieux/champs';
import { lieu as R } from '@shared/lieux/rondpoint';
import { lieu as V } from '@shared/lieux/vendome';
import { brancher, H, pas, poser, zone } from './t550-conduite.mjs';
import { portesFermees } from '../src/zones/zones';

const vues = nom => { const r = []; H.scene.traverse(o => { if (o.name === nom) r.push(o.visible); }); return r; };
/** À 12 m de la porte de `z`, côté parent, voiture arrêtée, 20 s avec le niveau `niveau` annoncé par le serveur. */
async function devant(z, p, niveau) {
  H.niveau = Infinity;
  const s = await poser(z.x - z.nx * 12, z.y - z.ny * 12, Math.atan2(z.ny, z.nx), 0, [[p.x + p.nx * 8, p.y + p.ny * 8, p.nom], [z.x - z.nx * 30, z.y - z.ny * 30, p.nom]]);
  H.niveau = niveauZones({ z: niveau });
  for (let i = 0; i < 20 * 60; i++) await pas(s);
}

describe('T695, le niveau du serveur', () => {
  beforeAll(() => brancher(vi)); afterAll(() => { H.niveau = Infinity; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it('le catalogue : les lieux au-delà de 2 000 m demandent 11, Vendôme 10', () => {
    expect([R.zone.proto, V.zone.proto, ZONES_PROTO]).toEqual([11, 10, 24]);   // 13 : les rues de liaison (T684) ; 14 : rue La Fayette (T650) ; 15 : tour de l'Opéra ouvert aux voitures ; 16 : bourbon (T788) ; 17 : esplanade (T789) ; 18 : `arts` (T822) et `colonnade` (T823) ; 19 : les Invalides (T789) ; 20 : Grands Boulevards (T924) ; 21 : `pontneuf` (T824), `orfevres` (T825) et `notredame` (T826) ; 22 : `montmartre` (T941) ; 23 : bd des Batignolles (T880)
  });
  it('serveur à 10 : Vendôme s\'ouvre, le Rond-Point reste fermé, barrière visible', async () => {
    await devant(V.zone, A.zone, 10);
    expect(zone('vendome').etat).toBe('ouverte');
    await devant(R.zone, C.zone, 10);
    expect(zone('rondpoint').etat).toBe('repos');
    expect(vues('zone-champs-porte-rondpoint')).toEqual([true]);
    expect(portesFermees().length).toBeGreaterThan(0);
  }, 200000);
  it('serveur à 11 : les deux s\'ouvrent, la barrière du Rond-Point tombe', async () => {
    await devant(V.zone, A.zone, 11);
    expect(zone('vendome').etat).toBe('ouverte');
    await devant(R.zone, C.zone, 11);
    expect(zone('rondpoint').etat).toBe('ouverte');
    expect(portesFermees().length).toBe(0);
  }, 200000);
});
