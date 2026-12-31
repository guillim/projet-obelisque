// T788 : page neuve, serveur d'avant (niveau 15) : le pont reste fermé et rien n'est demandé, sans erreur ; niveau 16 : le lieu se charge.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { niveauZones } from '@shared/proto';
import { stepClosures } from '@shared/world';
import { brancherZones, etatZones, pasZones } from '../src/zones/zones';

const demandes: string[] = [], DT = 1 / 60;
let t = 5000;
beforeAll(() => {
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' });
  vi.stubGlobal('document', { baseURI: 'http://essai/', hidden: false, addEventListener() {} });
  vi.stubGlobal('fetch', (u: string) => { demandes.push(String(u)); return new Promise(() => {}); });
  brancherZones({ scene: new THREE.Scene(), renderer: { initTexture() {}, compileAsync: async () => {} }, camera: new THREE.PerspectiveCamera(), veille() {} } as unknown as Parameters<typeof brancherZones>[0]);
});
afterAll(() => vi.unstubAllGlobals());
async function attendre(niveau: number) {
  for (let i = 0; i < 180; i++) { t += DT; pasZones(t, 0, -160, 0, -2, true, false, [], niveau); stepClosures([], DT); if (i % 6 === 0) await new Promise(r => setTimeout(r)); }
  return { etat: etatZones().find(z => z.nom === 'bourbon')!.etat, demandes: demandes.filter(u => u.includes('bourbon')).length };
}
it('le pont suit le niveau du serveur', async () => {
  const sait = (z: number) => niveauZones({ t: 'welcome', v: 1, id: 3, room: 1, jeton: 'x', z } as never);
  expect([sait(15), sait(16)]).toEqual([15, 16]);
  expect(await attendre(15)).toEqual({ etat: 'repos', demandes: 0 });
  expect(await attendre(16)).toEqual({ etat: 'charge', demandes: 1 });
});
